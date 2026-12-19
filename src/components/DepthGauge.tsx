import { DIVE_BUDDIES, RoundRecord, TIER_META } from '../types';
import { formatDepth } from '../lib/storage';

interface DepthGaugeProps {
  totalDepth: number;
  maxDepth: number;
  rounds: RoundRecord[];
  currentIndex: number;
  totalQuestions: number;
}

export function DepthGauge({
  totalDepth,
  maxDepth,
  rounds,
  currentIndex,
  totalQuestions,
}: DepthGaugeProps) {
  const ratio = Math.min(1, Math.max(0, totalDepth / maxDepth));
  const markerTop = `${Math.round(ratio * 100)}%`;

  return (
    <>
      {/* Mobile compact horizontal gauge */}
      <div className="lg:hidden mb-6 bg-[#0d2136]/85 border border-sky-200/15 rounded-xl p-4">
        <div className="flex items-baseline justify-between gap-4 mb-2.5">
          <div className="text-xs text-slate-400">
            Câu <span className="font-mono text-slate-100 tabular-nums">{Math.min(currentIndex + 1, totalQuestions)}/{totalQuestions}</span>
          </div>
          <div className="font-mono text-lg font-semibold text-white tabular-nums">
            {formatDepth(totalDepth)}
            <span className="text-xs font-normal text-slate-400"> / {formatDepth(maxDepth)}</span>
          </div>
        </div>
        <div className="relative h-2 w-full rounded-full bg-slate-900/90 overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 rounded-full transition-all duration-700 ease-out"
            style={{
              width: `${Math.max(2, ratio * 100)}%`,
              background: 'linear-gradient(90deg, #5eead4 0%, #60a5fa 45%, #c084fc 75%, #fbbf24 100%)',
            }}
          />
        </div>
        <div className="mt-3 flex items-center gap-1.5">
          {Array.from({ length: totalQuestions }).map((_, i) => {
            const rec = rounds[i];
            const tier = rec ? TIER_META[rec.evaluation.tier] : null;
            return (
              <div
                key={i}
                className="flex-1 h-1.5 rounded-full transition-colors"
                style={{
                  backgroundColor: tier
                    ? tier.color
                    : i === currentIndex
                      ? 'rgba(240, 90, 70, 0.85)'
                      : 'rgba(148, 163, 184, 0.2)',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Desktop vertical bathymetric rail */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 bg-[#0c1f33]/80 border border-sky-200/12 rounded-2xl p-5 self-start sticky top-24">
        <div className="flex items-baseline justify-between mb-1">
          <span className="text-xs font-medium text-slate-400">Độ sâu hiện tại</span>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {Math.min(currentIndex + 1, totalQuestions)}/{totalQuestions}
          </span>
        </div>
        <div className="font-mono text-3xl font-bold text-white tabular-nums tracking-tight mb-5">
          {formatDepth(totalDepth)}
        </div>

        {/* Vertical trench track */}
        <div className="relative h-[300px] flex gap-4 mb-5">
          {/* Scale labels */}
          <div className="flex flex-col justify-between text-[11px] font-mono text-slate-400 tabular-nums text-right w-12 py-0.5">
            <span>0m</span>
            <span>1.750</span>
            <span>3.500</span>
            <span>5.250</span>
            <span>7.000</span>
          </div>

          {/* Track bar */}
          <div className="relative w-3 rounded-full bg-[#061321] border border-sky-200/15 overflow-visible">
            <div
              className="w-full rounded-full transition-all duration-700 ease-out"
              style={{
                height: `${ratio * 100}%`,
                background:
                  'linear-gradient(180deg, #5eead4 0%, #60a5fa 40%, #c084fc 72%, #fbbf24 100%)',
              }}
            />

            {/* Milestone ticks for dive buddies */}
            {DIVE_BUDDIES.map((buddy) => {
              const pct = (buddy.unlockDepth / maxDepth) * 100;
              const unlocked = totalDepth >= buddy.unlockDepth;
              return (
                <div
                  key={buddy.id}
                  className="absolute left-5 -translate-y-1/2 flex items-center gap-2 whitespace-nowrap"
                  style={{ top: `${pct}%` }}
                >
                  <span
                    className={`w-1.5 h-px ${unlocked ? 'bg-amber-300' : 'bg-slate-600'}`}
                  />
                  <span
                    className={`text-[11px] transition-colors ${
                      unlocked ? 'text-amber-200 font-medium' : 'text-slate-500'
                    }`}
                  >
                    {buddy.name}
                  </span>
                </div>
              );
            })}

            {/* Current diver pin */}
            <div
              className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-700 ease-out"
              style={{ top: markerTop }}
            >
              <span className="block w-4 h-4 rounded-full bg-[#f05a46] border-2 border-white shadow-md" />
            </div>
          </div>
        </div>

        {/* 7-step ledger */}
        <div className="border-t border-sky-200/10 pt-4 space-y-2">
          {Array.from({ length: totalQuestions }).map((_, i) => {
            const rec = rounds[i];
            const tier = rec ? TIER_META[rec.evaluation.tier] : null;
            return (
              <div key={i} className="flex items-center justify-between text-xs gap-2">
                <span
                  className={`truncate ${
                    i === currentIndex && !rec ? 'text-white font-semibold' : 'text-slate-400'
                  }`}
                >
                  {i + 1}. {rec ? rec.evaluation.canonicalAnswer : i === currentIndex ? 'Đang trả lời...' : '—'}
                </span>
                <span
                  className="font-mono tabular-nums shrink-0 font-medium"
                  style={{ color: tier ? tier.color : '#475569' }}
                >
                  {rec ? (rec.evaluation.isValid ? `+${rec.evaluation.depth}m` : '0m') : ''}
                </span>
              </div>
            );
          })}
        </div>
      </aside>
    </>
  );
}
