import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import { RoundRecord, TIER_META } from '../types';
import { formatDepth } from '../lib/storage';

interface RoundSummaryViewProps {
  record: RoundRecord;
  roundNumber: number;
  totalQuestions: number;
  onNext: () => void;
}

export function RoundSummaryView({
  record,
  roundNumber,
  totalQuestions,
  onNext,
}: RoundSummaryViewProps) {
  const { evaluation, userAnswer, timedOut, prompt } = record;
  const tier = TIER_META[evaluation.tier];
  const isLast = roundNumber >= totalQuestions;

  const [displayDepth, setDisplayDepth] = useState(0);

  useEffect(() => {
    const target = evaluation.depth;
    if (target <= 0) {
      setDisplayDepth(0);
      return;
    }
    const start = performance.now();
    const duration = 680;
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayDepth(Math.round(target * eased));
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [evaluation.depth]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onNext]);

  // Combine user answer with sample answers for spectrum comparison
  const spectrum = [
    ...evaluation.samples.map((s) => ({ ...s, isUser: false })),
    ...(evaluation.isValid
      ? [
          {
            text: evaluation.canonicalAnswer,
            percent: evaluation.estimatedPercent,
            depth: evaluation.depth,
            isUser: true,
          },
        ]
      : []),
  ].sort((a, b) => a.depth - b.depth);

  return (
    <div className="fade-up w-full bg-[#0d2136]/90 border border-sky-200/15 rounded-2xl p-6 sm:p-8">
      {/* Quiet metadata line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mb-5">
        <span>
          Câu {roundNumber} / {totalQuestions}
          <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
          {prompt.category}
        </span>
        <span
          className="inline-flex items-center gap-1.5 font-semibold"
          style={{ color: tier.color }}
        >
          {evaluation.isValid ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 shrink-0" />
          )}
          {tier.label}
          {evaluation.isValid && (
            <span className="font-mono font-normal text-slate-300 tabular-nums">
              · {evaluation.estimatedPercent}% người chọn
            </span>
          )}
        </span>
      </div>

      {/* Prompt recap */}
      <p className="text-sm sm:text-base text-slate-300 mb-5 leading-relaxed">{prompt.prompt}</p>

      {/* Main result focal block */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-6 border-b border-sky-200/10">
        <div className="min-w-0">
          <div className="text-xs text-slate-400 mb-1">
            {timedOut ? 'Hết giờ trước khi gửi' : 'Đáp án của bạn'}
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight break-words">
            {timedOut ? 'Chưa kịp trả lời' : evaluation.canonicalAnswer}
          </h2>
          {!timedOut &&
            evaluation.isValid &&
            userAnswer.trim().toLowerCase() !== evaluation.canonicalAnswer.trim().toLowerCase() && (
              <p className="text-xs text-slate-400 mt-1">
                Đã nhận diện từ: &ldquo;{userAnswer}&rdquo;
              </p>
            )}
        </div>

        <div className="shrink-0 sm:text-right">
          <div className="text-xs text-slate-400 mb-1">Lặn xuống thêm</div>
          <div
            className="font-mono text-4xl sm:text-5xl font-bold tabular-nums leading-none"
            style={{ color: evaluation.isValid ? tier.color : '#f87171' }}
          >
            +{formatDepth(displayDepth)}
          </div>
        </div>
      </div>

      {/* Explanation & fun fact */}
      <div className="py-5 space-y-2 text-sm leading-relaxed">
        <p className="text-slate-100">{evaluation.reason}</p>
        {evaluation.funFact && <p className="text-slate-400">{evaluation.funFact}</p>}
      </div>

      {/* Rarity comparison spectrum */}
      {spectrum.length > 0 && (
        <div className="pt-4 pb-6 border-t border-sky-200/10">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
            <span>Thang độ hiếm ước tính</span>
            <span className="font-mono">Mặt biển → Vực sâu</span>
          </div>
          <div className="space-y-2.5">
            {spectrum.map((item, idx) => {
              const widthPct = Math.max(8, Math.min(100, (item.depth / 1000) * 100));
              const barColor = item.isUser ? tier.color : 'rgba(125, 211, 252, 0.35)';
              return (
                <div key={`${item.text}-${idx}`} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-xs sm:text-sm">
                    <span
                      className={`truncate ${
                        item.isUser ? 'font-semibold text-white' : 'text-slate-300'
                      }`}
                    >
                      {item.text}
                      {item.isUser && (
                        <span className="ml-2 text-xs font-normal text-slate-400">(bạn)</span>
                      )}
                    </span>
                    <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                      {item.percent}% · {item.depth}m
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#061321] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Next button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <span className="text-xs text-slate-400">Nhấn Enter để tiếp tục nhanh</span>
        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#f05a46] hover:bg-[#ff6e5a] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f05a46] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d2136]"
        >
          <span>{isLast ? 'Xem Mẻ Lưới Hôm Nay' : 'Câu tiếp theo'}</span>
          <ArrowRight className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </div>
  );
}
