import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Compass, Loader2, Send, Volume2, VolumeX } from 'lucide-react';
import {
  CompletedDiveSummary,
  DivePack,
  LocalGameStats,
  MASCOT_IMAGE,
  RoundEvaluation,
  RoundRecord,
  ScreenMode,
  TIER_META,
} from './types';
import { getTodayDailyPack } from './data/dailyDives';
import {
  formatDepth,
  getTodayKey,
  loadStats,
  recordCompletedDive,
  saveStats,
} from './lib/storage';
import {
  playDiveComplete,
  playDiveStart,
  playRoundResult,
  playSubmit,
  playTick,
} from './lib/sound';
import { OceanBackdrop } from './components/OceanBackdrop';
import { TopBar } from './components/TopBar';
import { DepthGauge } from './components/DepthGauge';
import { RoundSummaryView } from './components/RoundSummaryView';
import { CatchResultsView } from './components/CatchResultsView';
import {
  ArchiveView,
  CustomSetupView,
  HowToPlayView,
} from './components/SecondaryViews';
import { CreatureImage } from './components/CreatureImage';

const QUESTION_DURATION_SEC = 35;

export default function App() {
  const [todayPack] = useState<DivePack>(() => getTodayDailyPack());
  const [stats, setStats] = useState<LocalGameStats>(() => loadStats());

  const [screen, setScreen] = useState<ScreenMode>('TITLE_MENU');
  const [activePack, setActivePack] = useState<DivePack>(todayPack);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [rounds, setRounds] = useState<RoundRecord[]>([]);
  const [answerInput, setAnswerInput] = useState('');
  const [timeLeft, setTimeLeft] = useState(QUESTION_DURATION_SEC);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [rejectedAttempts, setRejectedAttempts] = useState<Array<{ answer: string; reason: string }>>([]);
  const [completedSummary, setCompletedSummary] = useState<CompletedDiveSummary | null>(null);
  const [newlyUnlocked, setNewlyUnlocked] = useState<string[]>([]);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const questionStartedAtRef = useRef<number>(Date.now());
  const submittedRef = useRef(false);

  const totalDepth = rounds.reduce((sum, r) => sum + r.evaluation.depth, 0);
  const maxDepth = activePack.prompts.length * 1000;
  const currentPrompt = activePack.prompts[currentIndex];
  const hasCompletedToday = Boolean(stats.completedPacks[todayPack.id]);
  const isPlaying =
    screen === 'PLAYING' || screen === 'EVALUATING' || screen === 'ROUND_SUMMARY';

  const startPack = useCallback(
    (pack: DivePack) => {
      setActivePack(pack);
      setCurrentIndex(0);
      setRounds([]);
      setAnswerInput('');
      setEvalError(null);
      setRejectedAttempts([]);
      setNewlyUnlocked([]);
      setCompletedSummary(null);
      setTimeLeft(QUESTION_DURATION_SEC);
      submittedRef.current = false;
      questionStartedAtRef.current = Date.now();
      setScreen('PLAYING');
      playDiveStart(stats.soundEnabled);
    },
    [stats.soundEnabled]
  );

  const handleStartDailyOrResults = useCallback(() => {
    if (hasCompletedToday && screen === 'TITLE_MENU') {
      setCompletedSummary(stats.completedPacks[todayPack.id]);
      setNewlyUnlocked([]);
      setScreen('GAME_OVER');
      return;
    }
    startPack(todayPack);
  }, [hasCompletedToday, screen, startPack, stats.completedPacks, todayPack]);

  const finishDive = useCallback(
    (finalRounds: RoundRecord[]) => {
      const sumDepth = finalRounds.reduce((s, r) => s + r.evaluation.depth, 0);
      const validCount = finalRounds.filter((r) => r.evaluation.isValid).length;
      const krillionCount = finalRounds.filter((r) => r.evaluation.tier === 'krillion').length;
      const summary: CompletedDiveSummary = {
        packId: activePack.id,
        title: activePack.title,
        dateKey: getTodayKey(),
        completedAt: new Date().toISOString(),
        totalDepth: sumDepth,
        maxDepth: activePack.prompts.length * 1000,
        validCount,
        krillionCount,
        rounds: finalRounds,
        isCustom: activePack.isCustom,
      };
      const isTodayDaily = !activePack.isCustom && activePack.id === todayPack.id;
      const { nextStats, newlyUnlocked: unlocked } = recordCompletedDive(
        stats,
        summary,
        isTodayDaily
      );
      setStats(nextStats);
      setNewlyUnlocked(unlocked);
      setCompletedSummary(summary);
      setScreen('GAME_OVER');
      playDiveComplete(stats.soundEnabled);
    },
    [activePack, stats, todayPack.id]
  );

  const handleTimeout = useCallback(() => {
    if (submittedRef.current || !currentPrompt) return;
    submittedRef.current = true;
    const timeoutRecord: RoundRecord = {
      prompt: currentPrompt,
      userAnswer: '',
      timedOut: true,
      timeTakenSec: QUESTION_DURATION_SEC,
      evaluation: {
        isValid: false,
        canonicalAnswer: 'Hết giờ',
        estimatedPercent: 0,
        depth: 0,
        tier: 'miss',
        reason: 'Đồng hồ đã điểm 0 trước khi bạn kịp gửi đáp án.',
        funFact: 'Mẹo nhỏ: ở các câu sau hãy chốt phương án bất chợt đầu tiên trước khi đồng hồ về 5 giây cuối.',
        samples: [],
      },
    };
    setRounds((prev) => [...prev, timeoutRecord]);
    playRoundResult(stats.soundEnabled, 0, false);
    setScreen('ROUND_SUMMARY');
  }, [currentPrompt, stats.soundEnabled]);

  const handleSubmitAnswer = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (submittedRef.current || !currentPrompt) return;
      const trimmed = answerInput.trim();
      if (!trimmed) {
        setEvalError('Hãy nhập một đáp án trước khi gửi.');
        inputRef.current?.focus();
        return;
      }

      const normalized = trimmed.toLowerCase();
      if (rejectedAttempts.some((a) => a.answer.trim().toLowerCase() === normalized)) {
        setEvalError('Bạn vừa thử đáp án này rồi. Hãy nhập một đáp án khác nhé.');
        inputRef.current?.select();
        return;
      }

      submittedRef.current = true;
      setEvalError(null);
      setScreen('EVALUATING');
      playSubmit(stats.soundEnabled);

      const elapsedSec = stats.relaxedMode
        ? Math.max(1, Math.round((Date.now() - questionStartedAtRef.current) / 1000))
        : Math.max(1, QUESTION_DURATION_SEC - timeLeft);

      try {
        const res = await fetch('/api/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: currentPrompt.prompt,
            hint: currentPrompt.hint,
            category: currentPrompt.category,
            answer: trimmed,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'Không thể chấm điểm lúc này.');
        }

        const evaluation = data as RoundEvaluation;

        // If answer is invalid / off-topic, let the player try again with remaining time!
        if (!evaluation.isValid) {
          submittedRef.current = false;
          setRejectedAttempts((prev) => [
            {
              answer: trimmed,
              reason:
                evaluation.reason ||
                'Đáp án chưa khớp với yêu cầu câu hỏi. Hãy thử lại!',
            },
            ...prev,
          ]);
          setAnswerInput('');
          setEvalError(
            `${evaluation.reason || 'Đáp án chưa khớp với câu hỏi.'} Hãy thử đoán lại khi còn thời gian!`
          );
          playRoundResult(stats.soundEnabled, 0, false);
          setScreen('PLAYING');
          return;
        }

        const record: RoundRecord = {
          prompt: currentPrompt,
          userAnswer: trimmed,
          timedOut: false,
          timeTakenSec: elapsedSec,
          evaluation,
        };
        setRejectedAttempts([]);
        setRounds((prev) => [...prev, record]);
        playRoundResult(stats.soundEnabled, evaluation.depth, true);
        setScreen('ROUND_SUMMARY');
      } catch (err) {
        submittedRef.current = false;
        setEvalError(
          err instanceof Error
            ? err.message
            : 'Không thể kết nối máy chủ chấm điểm. Vui lòng thử lại.'
        );
        setScreen('PLAYING');
      }
    },
    [answerInput, currentPrompt, rejectedAttempts, stats.relaxedMode, stats.soundEnabled, timeLeft]
  );

  const handleNextRound = useCallback(() => {
    if (currentIndex + 1 >= activePack.prompts.length) {
      finishDive(rounds);
      return;
    }
    setCurrentIndex((prev) => prev + 1);
    setAnswerInput('');
    setEvalError(null);
    setRejectedAttempts([]);
    setTimeLeft(QUESTION_DURATION_SEC);
    submittedRef.current = false;
    questionStartedAtRef.current = Date.now();
    setScreen('PLAYING');
  }, [activePack.prompts.length, currentIndex, finishDive, rounds]);

  // Countdown timer effect during active PLAYING state
  useEffect(() => {
    if (screen !== 'PLAYING' || stats.relaxedMode) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          handleTimeout();
          return 0;
        }
        if (prev <= 6) {
          playTick(stats.soundEnabled, prev <= 3);
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screen, stats.relaxedMode, stats.soundEnabled, handleTimeout]);

  // Focus text input whenever a new question opens
  useEffect(() => {
    if (screen === 'PLAYING') {
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(id);
    }
  }, [screen, currentIndex]);

  const toggleSound = () => {
    setStats((prev) => {
      const next = { ...prev, soundEnabled: !prev.soundEnabled };
      saveStats(next);
      return next;
    });
  };

  const toggleRelaxed = () => {
    setStats((prev) => {
      const next = { ...prev, relaxedMode: !prev.relaxedMode };
      saveStats(next);
      return next;
    });
  };

  const latestRound = rounds[rounds.length - 1];
  const timerRatio = Math.max(0, Math.min(1, timeLeft / QUESTION_DURATION_SEC));
  const timerUrgent = !stats.relaxedMode && timeLeft <= 7;

  return (
    <div className="min-h-screen flex flex-col relative text-[#eaf3fb]">
      <OceanBackdrop
        currentDepth={
          screen === 'GAME_OVER' && completedSummary
            ? completedSummary.totalDepth
            : isPlaying
              ? totalDepth
              : 0
        }
      />

      <TopBar
        screen={screen}
        onNavigate={(target) => {
          setEvalError(null);
          setScreen(target);
        }}
        onStartDaily={handleStartDailyOrResults}
        hasCompletedToday={hasCompletedToday}
        isPlaying={isPlaying}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* ── TITLE MENU ──────────────────────────────── */}
        {screen === 'TITLE_MENU' && (
          <div className="fade-up flex flex-col items-center text-center pt-4 sm:pt-10 pb-8">
            <div className="relative mb-6 sm:mb-8 squid-float">
              <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-3xl overflow-hidden bg-[#081829] border border-sky-200/15 shadow-2xl shadow-black/40">
                <CreatureImage
                  src={MASCOT_IMAGE}
                  alt="Linh vật mực đỏ Vực Sâu"
                  fallbackColor="#0b243d"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="text-xs sm:text-sm text-sky-200/80 mb-3">
              {todayPack.dateLabel}
              <span className="mx-2.5 text-sky-200/35" aria-hidden="true">·</span>
              {todayPack.title}
              {stats.streak > 0 && (
                <>
                  <span className="mx-2.5 text-sky-200/35" aria-hidden="true">·</span>
                  Chuỗi {stats.streak} ngày
                </>
              )}
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-bold text-white tracking-tight max-w-2xl leading-[1.08]">
              Đáp án càng hiếm, lặn càng sâu.
            </h1>

            <p className="mt-5 text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
              7 câu hỏi mở mỗi ngày bằng tiếng Việt. Trả lời đúng điều ít người chợt nhớ nhất để chìm xuống tới đáy vực 7.000 mét.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => startPack(todayPack)}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-[#f05a46] hover:bg-[#ff6e5a] text-white font-semibold text-base transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f05a46] focus-visible:ring-offset-2 focus-visible:ring-offset-[#081829]"
              >
                <span>{hasCompletedToday ? 'Lặn lại hôm nay' : 'Bắt đầu lặn'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {hasCompletedToday ? (
                <button
                  type="button"
                  onClick={() => {
                    setCompletedSummary(stats.completedPacks[todayPack.id]);
                    setNewlyUnlocked([]);
                    setScreen('GAME_OVER');
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0e2236]/90 hover:bg-[#15314d] border border-sky-200/20 text-white font-medium text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Xem Mẻ Lưới hôm nay</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setScreen('CUSTOM_SETUP')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#0e2236]/90 hover:bg-[#15314d] border border-sky-200/20 text-white font-medium text-base transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Compass className="w-4 h-4 text-[#f05a46]" />
                  <span>Chế độ tự do</span>
                </button>
              )}
            </div>

            {/* Quiet inline settings strip */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-5 text-xs text-slate-400">
              <button
                type="button"
                onClick={toggleRelaxed}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Đồng hồ: <span className="text-slate-200 font-medium">{stats.relaxedMode ? 'Thư giãn (tắt)' : '35 giây / câu'}</span>
              </button>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <button
                type="button"
                onClick={toggleSound}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
              >
                {stats.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{stats.soundEnabled ? 'Âm thanh bật' : 'Đã tắt tiếng'}</span>
              </button>
              {stats.bestDepth > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span>
                    Kỷ lục: <span className="font-mono text-slate-200 tabular-nums">{formatDepth(stats.bestDepth)}</span>
                  </span>
                </>
              )}
            </div>

            {/* Depth Tier Spectrum Legend — clean unboxed typography */}
            <div className="mt-14 pt-8 border-t border-sky-200/12 w-full max-w-3xl">
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs sm:text-sm">
                {(['plankton', 'schooler', 'rare', 'deepcut', 'krillion'] as const).map((tierId) => {
                  const meta = TIER_META[tierId];
                  return (
                    <div key={tierId} className="inline-flex items-center gap-2 text-slate-300">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="font-medium text-white">{meta.label}</span>
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        {meta.rangeLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ── ACTIVE DIVE (PLAYING / EVALUATING / ROUND SUMMARY) ── */}
        {isPlaying && (
          <div className="flex flex-col lg:flex-row gap-6 lg:gap-10 items-stretch lg:items-start">
            <div className="flex-1 min-w-0">
              {/* Mobile depth strip */}
              <div className="lg:hidden">
                <DepthGauge
                  totalDepth={totalDepth}
                  maxDepth={maxDepth}
                  rounds={rounds}
                  currentIndex={currentIndex}
                  totalQuestions={activePack.prompts.length}
                />
              </div>

              {(screen === 'PLAYING' || screen === 'EVALUATING') && currentPrompt && (
                <div className="fade-up w-full bg-[#0d2136]/90 border border-sky-200/15 rounded-2xl p-6 sm:p-8">
                  {/* Prompt Header */}
                  <div className="flex items-center justify-between gap-4 mb-5">
                    <div className="text-xs sm:text-sm text-slate-400">
                      Câu <span className="font-mono text-white tabular-nums">{currentIndex + 1}/{activePack.prompts.length}</span>
                      <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                      <span>{currentPrompt.category}</span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={toggleSound}
                        aria-label={stats.soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
                      >
                        {stats.soundEnabled ? (
                          <Volume2 className="w-4 h-4" />
                        ) : (
                          <VolumeX className="w-4 h-4" />
                        )}
                      </button>

                      {!stats.relaxedMode && (
                        <div className="flex items-center gap-2">
                          {screen === 'EVALUATING' && (
                            <span className="text-xs text-sky-300/90 font-medium whitespace-nowrap">
                              Tạm dừng
                            </span>
                          )}
                          <div
                            className={`font-mono text-lg sm:text-xl font-bold tabular-nums min-w-[3.25rem] text-right ${
                              screen === 'EVALUATING'
                                ? 'text-sky-300'
                                : timerUrgent
                                  ? 'text-rose-400'
                                  : 'text-white'
                            }`}
                          >
                            {timeLeft}s
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Clean Countdown Bar */}
                  {!stats.relaxedMode && (
                    <div className="h-1.5 w-full rounded-full bg-[#061321] overflow-hidden mb-8">
                      <div
                        className={`h-full rounded-full ${
                          screen === 'EVALUATING' ? 'transition-none' : 'transition-all duration-1000 linear'
                        }`}
                        style={{
                          width: `${timerRatio * 100}%`,
                          backgroundColor:
                            screen === 'EVALUATING'
                              ? '#7dd3fc'
                              : timerUrgent
                                ? '#f87171'
                                : '#5eead4',
                        }}
                      />
                    </div>
                  )}

                  {/* Question Text */}
                  <h1 className="font-display text-2xl sm:text-4xl font-bold text-white leading-snug tracking-tight">
                    {currentPrompt.prompt}
                  </h1>
                  <p className="text-sm text-slate-400 mt-3 leading-relaxed">
                    {currentPrompt.hint}
                  </p>

                  {/* Open-Ended Vietnamese Input */}
                  <form onSubmit={handleSubmitAnswer} className="mt-8 space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        ref={inputRef}
                        type="text"
                        value={answerInput}
                        disabled={screen === 'EVALUATING'}
                        onChange={(e) => {
                          setAnswerInput(e.target.value);
                          if (evalError) setEvalError(null);
                        }}
                        placeholder="Gõ đáp án của bạn (có dấu hay không dấu đều được)..."
                        autoComplete="off"
                        className="flex-1 px-4 sm:px-5 py-4 rounded-xl bg-[#061423] border border-sky-200/20 text-white placeholder:text-slate-500 text-base sm:text-lg focus:outline-none focus:border-[#f05a46] focus:ring-2 focus:ring-[#f05a46]/30 transition-colors disabled:opacity-60"
                      />
                      <button
                        type="submit"
                        disabled={screen === 'EVALUATING'}
                        className="inline-flex items-center justify-center gap-2 px-7 py-4 rounded-xl bg-[#f05a46] hover:bg-[#ff6e5a] disabled:opacity-65 text-white font-semibold text-base transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f05a46]"
                      >
                        {screen === 'EVALUATING' ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Đang dò độ sâu...</span>
                          </>
                        ) : (
                          <>
                            <span>Gửi đáp án</span>
                            <Send className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </div>

                    {evalError && (
                      <div
                        className="rounded-xl bg-rose-500/10 border border-rose-400/25 px-4 py-3 text-sm text-rose-200 leading-relaxed"
                        role="alert"
                      >
                        {evalError}
                      </div>
                    )}

                    {rejectedAttempts.length > 0 && (
                      <div className="text-xs text-slate-400 space-y-1">
                        <span>Đã thử: </span>
                        <span className="inline-flex flex-wrap gap-x-3 gap-y-1 align-baseline">
                          {rejectedAttempts.map((item, idx) => (
                            <span
                              key={`${item.answer}-${idx}`}
                              className="line-through text-slate-400/90"
                              title={item.reason}
                            >
                              {item.answer}
                            </span>
                          ))}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-1">
                      <span>Nhấn Enter để kiểm tra · Chưa đúng vẫn được đoán lại khi còn giờ</span>
                      <span>
                        Chủ đề: <span className="text-slate-300">{activePack.title}</span>
                      </span>
                    </div>
                  </form>
                </div>
              )}

              {screen === 'ROUND_SUMMARY' && latestRound && (
                <RoundSummaryView
                  record={latestRound}
                  roundNumber={rounds.length}
                  totalQuestions={activePack.prompts.length}
                  onNext={handleNextRound}
                />
              )}
            </div>

            {/* Desktop vertical bathymetric rail */}
            <div className="hidden lg:block">
              <DepthGauge
                totalDepth={totalDepth}
                maxDepth={maxDepth}
                rounds={rounds}
                currentIndex={screen === 'ROUND_SUMMARY' ? rounds.length : currentIndex}
                totalQuestions={activePack.prompts.length}
              />
            </div>
          </div>
        )}

        {/* ── GAME OVER / MẺ LƯỚI HÔM NAY ──────────────── */}
        {screen === 'GAME_OVER' && completedSummary && (
          <CatchResultsView
            summary={completedSummary}
            stats={stats}
            newlyUnlocked={newlyUnlocked}
            onPlayAgain={() => startPack(activePack)}
            onOpenCustom={() => setScreen('CUSTOM_SETUP')}
            onOpenArchive={() => setScreen('ARCHIVE')}
          />
        )}

        {/* ── CUSTOM TOPIC SETUP ───────────────────────── */}
        {screen === 'CUSTOM_SETUP' && (
          <CustomSetupView onStartPack={startPack} />
        )}

        {/* ── ARCHIVE & BUDDIES ────────────────────────── */}
        {screen === 'ARCHIVE' && (
          <ArchiveView stats={stats} onSelectPack={startPack} />
        )}

        {/* ── HOW TO PLAY & SETTINGS ───────────────────── */}
        {screen === 'HOW_TO_PLAY' && (
          <HowToPlayView
            stats={stats}
            onToggleRelaxed={toggleRelaxed}
            onToggleSound={toggleSound}
            onStartDaily={() => startPack(todayPack)}
          />
        )}
      </main>

      <footer className="w-full border-t border-sky-200/8 py-6 mt-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span>Vực Sâu — Đố vui độ hiếm đại dương bằng tiếng Việt</span>
          <span>Lưu tiến trình trực tiếp trên trình duyệt của bạn</span>
        </div>
      </footer>
    </div>
  );
}
