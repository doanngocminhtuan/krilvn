import { useState } from 'react';
import { Check, Copy, RotateCcw, Compass } from 'lucide-react';
import {
  CompletedDiveSummary,
  DIVE_BUDDIES,
  LocalGameStats,
  TIER_META,
  getDepthZone,
} from '../types';
import { buildShareText, formatDepth } from '../lib/storage';
import { CreatureImage } from './CreatureImage';

interface CatchResultsViewProps {
  summary: CompletedDiveSummary;
  stats: LocalGameStats;
  newlyUnlocked: string[];
  onPlayAgain: () => void;
  onOpenCustom: () => void;
  onOpenArchive: () => void;
}

export function CatchResultsView({
  summary,
  stats,
  newlyUnlocked,
  onPlayAgain,
  onOpenCustom,
  onOpenArchive,
}: CatchResultsViewProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const zone = getDepthZone(summary.totalDepth);
  const activeRound = summary.rounds[selectedIdx] || summary.rounds[0];
  const activeTier = activeRound ? TIER_META[activeRound.evaluation.tier] : null;
  const pctTotal = Math.round((summary.totalDepth / summary.maxDepth) * 100);

  const tierEmojis = summary.rounds.map((r) => TIER_META[r.evaluation.tier].emoji);
  const unlockedNow = DIVE_BUDDIES.filter((b) => newlyUnlocked.includes(b.id));

  const handleCopyShare = async () => {
    const text = buildShareText(summary, tierEmojis);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback copy via textarea
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2400);
      } catch {
        // Ignore
      }
      document.body.removeChild(ta);
    }
  };

  return (
    <div className="fade-up max-w-4xl mx-auto space-y-6">
      {/* Main Catch Card */}
      <section className="bg-[#0d2136]/90 border border-sky-200/15 rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mb-3">
          <span>
            Mẻ Lưới Hôm Nay
            <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
            {summary.title}
          </span>
          <span className="font-mono text-slate-300 tabular-nums">{zone.label}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end pb-6 border-b border-sky-200/10">
          <div className="md:col-span-7">
            <h1 className="font-display text-4xl sm:text-6xl font-bold text-white tracking-tight font-mono tabular-nums">
              {formatDepth(summary.totalDepth)}
            </h1>
            <p className="text-sm text-slate-300 mt-2">
              Đạt <span className="font-mono text-white tabular-nums">{pctTotal}%</span> độ sâu tối đa ({formatDepth(summary.maxDepth)})
              <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
              {summary.validCount}/{summary.rounds.length} câu hợp lệ
              {summary.krillionCount > 0 && (
                <>
                  <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                  <span className="text-amber-300 font-medium">
                    {summary.krillionCount} đáp án Độc Nhất
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="md:col-span-5 flex flex-wrap md:justify-end gap-2.5">
            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#f05a46] hover:bg-[#ff6e5a] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Đã sao chép kết quả' : 'Chia sẻ kết quả'}</span>
            </button>
            <button
              type="button"
              onClick={onPlayAgain}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-100 border border-sky-200/15 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Lặn lại</span>
            </button>
          </div>
        </div>

        {/* Summary stats row */}
        <div className="grid grid-cols-3 gap-4 py-5 border-b border-sky-200/10 text-center sm:text-left">
          <div>
            <div className="text-xs text-slate-400">Chuỗi ngày</div>
            <div className="font-mono text-2xl font-bold text-white tabular-nums mt-0.5">
              {stats.streak}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Kỷ lục sâu nhất</div>
            <div className="font-mono text-2xl font-bold text-white tabular-nums mt-0.5">
              {formatDepth(stats.bestDepth)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Tổng chuyến lặn</div>
            <div className="font-mono text-2xl font-bold text-white tabular-nums mt-0.5">
              {stats.totalDives}
            </div>
          </div>
        </div>

        {/* Newly unlocked deep-sea buddies */}
        {unlockedNow.length > 0 && (
          <div className="py-5 border-b border-sky-200/10">
            <div className="text-xs font-medium text-amber-300 mb-3">
              Bạn đồng hành mới mở khóa
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {unlockedNow.map((buddy) => (
                <div
                  key={buddy.id}
                  className="flex items-center gap-4 bg-[#081829] rounded-xl p-3 border border-amber-300/20"
                >
                  <CreatureImage
                    src={buddy.image}
                    alt={buddy.name}
                    fallbackColor={buddy.fallbackColor}
                    className="w-16 h-16 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-white">{buddy.name}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{buddy.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dive Profile Bar Chart (interactive) */}
        <div className="pt-6">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-4">
            <span>Biểu đồ chuyến lặn (chọn cột để xem chi tiết)</span>
            <span className="font-mono">0m – 1.000m / câu</span>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-44 px-1 pb-2 border-b border-sky-200/10">
            {summary.rounds.map((r, i) => {
              const tier = TIER_META[r.evaluation.tier];
              const heightPct = r.evaluation.isValid
                ? Math.max(12, (r.evaluation.depth / 1000) * 100)
                : 6;
              const isSelected = i === selectedIdx;
              return (
                <button
                  key={`${r.prompt.id}-${i}`}
                  type="button"
                  onClick={() => setSelectedIdx(i)}
                  className="group flex flex-col items-center justify-end h-full gap-2 cursor-pointer focus-visible:outline-none"
                  aria-label={`Câu ${i + 1}: ${r.evaluation.depth}m`}
                >
                  <span
                    className={`font-mono text-[11px] tabular-nums transition-colors ${
                      isSelected ? 'text-white font-semibold' : 'text-slate-400'
                    }`}
                  >
                    {r.evaluation.depth}m
                  </span>
                  <div className="w-full max-w-[52px] h-28 bg-[#061321] rounded-lg flex items-end overflow-hidden p-0.5 transition-transform group-hover:scale-[1.03]">
                    <div
                      className={`w-full rounded-md transition-all duration-500 ${
                        isSelected ? 'ring-2 ring-white/80' : 'opacity-85 group-hover:opacity-100'
                      }`}
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: tier.color,
                      }}
                    />
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      isSelected ? 'text-white' : 'text-slate-400'
                    }`}
                  >
                    C{i + 1}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Round Breakdown */}
          {activeRound && activeTier && (
            <div className="pt-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-400 mb-1">
                    Câu {selectedIdx + 1} · {activeRound.prompt.category}
                  </div>
                  <h3 className="text-base sm:text-lg font-semibold text-white">
                    {activeRound.prompt.prompt}
                  </h3>
                </div>
                <span
                  className="font-mono text-sm font-semibold tabular-nums shrink-0"
                  style={{ color: activeTier.color }}
                >
                  {activeTier.label} · +{activeRound.evaluation.depth}m
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
                <span>
                  <span className="text-slate-400">Bạn trả lời: </span>
                  <span className="font-semibold text-white">
                    {activeRound.timedOut ? 'Hết giờ' : activeRound.evaluation.canonicalAnswer}
                  </span>
                </span>
                {activeRound.evaluation.isValid && (
                  <span className="text-slate-400">
                    Ước tính <span className="font-mono text-slate-200 tabular-nums">{activeRound.evaluation.estimatedPercent}%</span> người chọn
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">
                {activeRound.evaluation.reason} {activeRound.evaluation.funFact}
              </p>

              {activeRound.evaluation.samples.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                  {activeRound.evaluation.samples.map((sample, idx) => (
                    <div
                      key={`${sample.text}-${idx}`}
                      className="bg-[#081829]/90 border border-sky-200/10 rounded-xl p-3"
                    >
                      <div className="font-medium text-sm text-white truncate">{sample.text}</div>
                      <div className="font-mono text-xs text-slate-400 tabular-nums mt-1">
                        {sample.percent}% · {sample.depth}m
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Secondary Actions */}
      <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
        <button
          type="button"
          onClick={onOpenCustom}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0d2136] hover:bg-[#132d48] text-white border border-sky-200/15 font-medium transition-colors cursor-pointer"
        >
          <Compass className="w-4 h-4 text-[#f05a46]" />
          <span>Tạo chủ đề tự do</span>
        </button>
        <button
          type="button"
          onClick={onOpenArchive}
          className="px-5 py-2.5 rounded-xl text-slate-300 hover:text-white underline-offset-4 hover:underline transition-colors cursor-pointer"
        >
          Khám phá Kho lưu trữ
        </button>
      </div>
    </div>
  );
}
