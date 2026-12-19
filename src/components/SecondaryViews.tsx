import { useState } from 'react';
import { ArrowRight, Loader2, Volume2, VolumeX, Clock } from 'lucide-react';
import {
  DIVE_BUDDIES,
  DivePack,
  LocalGameStats,
  TIER_META,
  RarityTier,
} from '../types';
import { CUSTOM_TOPIC_SUGGESTIONS, DAILY_DIVE_PACKS } from '../data/dailyDives';
import { formatDepth } from '../lib/storage';
import { CreatureImage } from './CreatureImage';

/* ── Custom Topic Setup View ─────────────────────────────── */
interface CustomSetupViewProps {
  onStartPack: (pack: DivePack) => void;
}

export function CustomSetupView({ onStartPack }: CustomSetupViewProps) {
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async (chosenTopic?: string) => {
    const clean = (chosenTopic ?? topic).trim();
    if (clean.length < 2) {
      setError('Vui lòng nhập một chủ đề (ít nhất 2 ký tự).');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/generate-pack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Không thể tạo bộ câu hỏi.');
      }
      const pack: DivePack = {
        id: data.id || `custom-${Date.now()}`,
        number: null,
        dateLabel: 'Tự do',
        title: data.title || clean,
        subtitle: data.subtitle || '',
        isCustom: true,
        prompts: data.prompts,
      };
      onStartPack(pack);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fade-up max-w-2xl mx-auto">
      <div className="bg-[#0d2136]/90 border border-sky-200/15 rounded-2xl p-6 sm:p-8">
        <div className="text-xs text-slate-400 mb-2">Chế độ tự do</div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
          Lặn theo chủ đề bạn thích
        </h1>
        <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed">
          Nhập bất kỳ chủ đề nào bằng tiếng Việt. Hệ thống sẽ tạo ngay 7 câu hỏi mở để bạn thử tài tìm đáp án hiếm nhất.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleGenerate();
          }}
          className="mt-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ví dụ: Ẩm thực miền Tây, Phim Marvel..."
              disabled={loading}
              className="flex-1 px-4 py-3.5 rounded-xl bg-[#071525] border border-sky-200/20 text-white placeholder:text-slate-500 text-sm sm:text-base focus:outline-none focus:border-[#f05a46] focus:ring-2 focus:ring-[#f05a46]/30 transition-colors"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#f05a46] hover:bg-[#ff6e5a] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang tạo...</span>
                </>
              ) : (
                <>
                  <span>Tạo chuyến lặn</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

          {error && (
            <p className="text-sm text-rose-300" role="alert">
              {error}
            </p>
          )}
        </form>

        <div className="mt-7 pt-6 border-t border-sky-200/10">
          <div className="text-xs text-slate-400 mb-3">Gợi ý nhanh</div>
          <div className="flex flex-wrap gap-2">
            {CUSTOM_TOPIC_SUGGESTIONS.map((item) => (
              <button
                key={item}
                type="button"
                disabled={loading}
                onClick={() => {
                  setTopic(item);
                  handleGenerate(item);
                }}
                className="px-3.5 py-2 rounded-lg bg-[#081829] hover:bg-[#122a44] border border-sky-200/15 text-xs sm:text-sm text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Archive & Dive Buddies View ─────────────────────────── */
interface ArchiveViewProps {
  stats: LocalGameStats;
  onSelectPack: (pack: DivePack) => void;
}

export function ArchiveView({ stats, onSelectPack }: ArchiveViewProps) {
  const [filter, setFilter] = useState<'all' | 'unplayed' | 'done'>('all');
  const [query, setQuery] = useState('');

  const completedCount = DAILY_DIVE_PACKS.filter((p) => Boolean(stats.completedPacks[p.id])).length;
  const trimmedQuery = query.trim().toLowerCase();

  const filteredPacks = DAILY_DIVE_PACKS.filter((pack) => {
    const isDone = Boolean(stats.completedPacks[pack.id]);
    if (filter === 'done' && !isDone) return false;
    if (filter === 'unplayed' && isDone) return false;
    if (!trimmedQuery) return true;
    return (
      pack.title.toLowerCase().includes(trimmedQuery) ||
      pack.subtitle.toLowerCase().includes(trimmedQuery) ||
      pack.dateLabel.toLowerCase().includes(trimmedQuery) ||
      pack.prompts.some((pr) => pr.category.toLowerCase().includes(trimmedQuery))
    );
  });

  return (
    <div className="fade-up max-w-4xl mx-auto space-y-10">
      <section>
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs text-slate-400 mb-1">
              Thư viện bộ câu hỏi · {DAILY_DIVE_PACKS.length} bộ ({completedCount} đã hoàn thành)
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Kho lưu trữ chuyến lặn
            </h1>
          </div>
        </div>

        {/* Clean filter bar & search */}
        <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#081829] border border-sky-200/12 self-start">
            {(
              [
                { id: 'all', label: `Tất cả (${DAILY_DIVE_PACKS.length})` },
                { id: 'unplayed', label: `Chưa chơi (${DAILY_DIVE_PACKS.length - completedCount})` },
                { id: 'done', label: `Đã chơi (${completedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#15314d] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm chủ đề, thể loại..."
            className="w-full sm:w-64 px-3.5 py-2 rounded-xl bg-[#081829] border border-sky-200/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#f05a46] focus:ring-2 focus:ring-[#f05a46]/25 transition-colors"
          />
        </div>

        <div className="divide-y divide-sky-200/12 border-y border-sky-200/12">
          {filteredPacks.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              Không tìm thấy bộ câu hỏi nào khớp với bộ lọc hiện tại.
            </div>
          ) : (
            filteredPacks.map((pack) => {
              const done = stats.completedPacks[pack.id];
              return (
                <div
                  key={pack.id}
                  className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-slate-400 mb-1">
                      {pack.dateLabel}
                      <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                      {pack.prompts.length} câu hỏi
                      {done && (
                        <>
                          <span className="mx-2 text-slate-600" aria-hidden="true">·</span>
                          <span className="font-mono text-teal-300 tabular-nums">
                            Cao nhất: {formatDepth(done.totalDepth)}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-xl font-bold text-white">{pack.title}</h2>
                    <p className="text-sm text-slate-400 mt-1">{pack.subtitle}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPack(pack)}
                    className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0d2136] hover:bg-[#f05a46] border border-sky-200/15 hover:border-[#f05a46] text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{done ? 'Lặn lại' : 'Chơi bộ này'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Deep-sea buddies collection */}
      <section>
        <div className="mb-5">
          <div className="text-xs text-slate-400 mb-1">Bộ sưu tập đáy biển</div>
          <h2 className="font-display text-2xl font-bold text-white">
            Bạn đồng hành ({stats.unlockedBuddies.length}/{DIVE_BUDDIES.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {DIVE_BUDDIES.map((buddy) => {
            const unlocked = stats.unlockedBuddies.includes(buddy.id);
            return (
              <div
                key={buddy.id}
                className="bg-[#0d2136]/80 border border-sky-200/12 rounded-2xl p-5 flex flex-col"
              >
                <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#0b1e33] mb-4">
                  <CreatureImage
                    src={buddy.image}
                    alt={buddy.name}
                    fallbackColor={buddy.fallbackColor}
                    className={`w-full h-full object-cover transition-all ${
                      unlocked ? '' : 'grayscale opacity-30'
                    }`}
                  />
                </div>
                <div className="text-xs font-mono text-slate-400 tabular-nums mb-1">
                  {unlocked ? 'Đã gặp gỡ' : `Mở khóa ở ${formatDepth(buddy.unlockDepth)}`}
                </div>
                <h3 className="font-display text-lg font-bold text-white">{buddy.name}</h3>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  {buddy.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ── How To Play & Settings View ─────────────────────────── */
interface HowToPlayViewProps {
  stats: LocalGameStats;
  onToggleRelaxed: () => void;
  onToggleSound: () => void;
  onStartDaily: () => void;
}

export function HowToPlayView({
  stats,
  onToggleRelaxed,
  onToggleSound,
  onStartDaily,
}: HowToPlayViewProps) {
  const tierOrder: RarityTier[] = ['plankton', 'schooler', 'rare', 'deepcut', 'krillion'];

  return (
    <div className="fade-up max-w-3xl mx-auto space-y-8">
      <div className="bg-[#0d2136]/90 border border-sky-200/15 rounded-2xl p-6 sm:p-8 space-y-6">
        <div>
          <div className="text-xs text-slate-400 mb-1">Luật chơi</div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Đáp án càng hiếm, lặn càng sâu
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed">
            Mỗi chuyến lặn gồm 7 câu hỏi mở. Trả lời đúng bất kỳ đáp án nào đều được tính điểm — đáp án quen thuộc giữ bạn ở gần mặt biển, còn đáp án ít ai nghĩ ra sẽ đưa bạn chìm sâu tới đáy vực. Nếu trả lời sai hoặc lệch câu hỏi, bạn được đoán lại ngay khi còn thời gian và đồng hồ sẽ tạm dừng trong lúc kiểm tra.
          </p>
        </div>

        <div className="space-y-3 pt-4 border-t border-sky-200/10">
          <div className="text-xs text-slate-400 mb-2">Các tầng độ hiếm</div>
          {tierOrder.map((tierId) => {
            const meta = TIER_META[tierId];
            return (
              <div
                key={tierId}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5 border-b border-sky-200/8 last:border-b-0"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span className="font-semibold text-white text-sm">{meta.label}</span>
                  <span className="text-xs text-slate-400">{meta.description}</span>
                </div>
                <span className="font-mono text-xs text-slate-300 tabular-nums shrink-0 pl-6 sm:pl-0">
                  {meta.rangeLabel}
                </span>
              </div>
            );
          })}
        </div>

        <div className="pt-4 border-t border-sky-200/10 space-y-3">
          <div className="text-xs text-slate-400">Tùy chọn trải nghiệm</div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onToggleRelaxed}
              className={`flex-1 flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm transition-colors cursor-pointer ${
                stats.relaxedMode
                  ? 'bg-[#112c46] border-teal-400/40 text-white'
                  : 'bg-[#081829] border-sky-200/15 text-slate-300'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Chế độ thư giãn (tắt đếm ngược)
              </span>
              <span className="font-mono text-xs">
                {stats.relaxedMode ? 'BẬT' : 'TẮT'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className={`flex-1 flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm transition-colors cursor-pointer ${
                stats.soundEnabled
                  ? 'bg-[#112c46] border-teal-400/40 text-white'
                  : 'bg-[#081829] border-sky-200/15 text-slate-300'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {stats.soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
                Âm thanh hiệu ứng
              </span>
              <span className="font-mono text-xs">
                {stats.soundEnabled ? 'BẬT' : 'TẮT'}
              </span>
            </button>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={onStartDaily}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#f05a46] hover:bg-[#ff6e5a] text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            <span>Bắt đầu chuyến lặn hôm nay</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
