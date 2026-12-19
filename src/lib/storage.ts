import { CompletedDiveSummary, DIVE_BUDDIES, LocalGameStats } from '../types';

const STORAGE_KEY = 'vucsau_game_state_v1';

const DEFAULT_STATS: LocalGameStats = {
  streak: 0,
  lastDailyKey: null,
  bestDepth: 0,
  totalDives: 0,
  completedPacks: {},
  unlockedBuddies: [],
  relaxedMode: false,
  soundEnabled: true,
};

export function loadStats(): LocalGameStats {
  if (typeof window === 'undefined') return { ...DEFAULT_STATS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<LocalGameStats>;
    return {
      ...DEFAULT_STATS,
      ...parsed,
      completedPacks: parsed.completedPacks || {},
      unlockedBuddies: Array.isArray(parsed.unlockedBuddies) ? parsed.unlockedBuddies : [],
    };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function saveStats(stats: LocalGameStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function recordCompletedDive(
  current: LocalGameStats,
  summary: CompletedDiveSummary,
  isTodayDaily: boolean
): { nextStats: LocalGameStats; newlyUnlocked: string[] } {
  const prevBest = current.bestDepth;
  const bestDepth = Math.max(prevBest, summary.totalDepth);
  const totalDives = current.totalDives + 1;

  let streak = current.streak;
  let lastDailyKey = current.lastDailyKey;

  if (isTodayDaily) {
    const today = getTodayKey();
    if (lastDailyKey !== today) {
      if (lastDailyKey) {
        const lastDate = new Date(`${lastDailyKey}T00:00:00`);
        const todayDate = new Date(`${today}T00:00:00`);
        const diffDays = Math.round((todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
        streak = diffDays === 1 ? streak + 1 : 1;
      } else {
        streak = 1;
      }
      lastDailyKey = today;
    }
  }

  const prevUnlocked = new Set(current.unlockedBuddies);
  const newlyUnlocked: string[] = [];
  for (const buddy of DIVE_BUDDIES) {
    if (summary.totalDepth >= buddy.unlockDepth && !prevUnlocked.has(buddy.id)) {
      prevUnlocked.add(buddy.id);
      newlyUnlocked.push(buddy.id);
    }
  }

  const completedPacks = { ...current.completedPacks };
  if (!summary.isCustom) {
    const existing = completedPacks[summary.packId];
    if (!existing || summary.totalDepth >= existing.totalDepth) {
      completedPacks[summary.packId] = summary;
    }
  }

  const nextStats: LocalGameStats = {
    ...current,
    streak,
    lastDailyKey,
    bestDepth,
    totalDives,
    completedPacks,
    unlockedBuddies: Array.from(prevUnlocked),
  };

  saveStats(nextStats);
  return { nextStats, newlyUnlocked };
}

export function formatDepth(meters: number): string {
  return `${Math.round(meters).toLocaleString('vi-VN')} m`;
}

export function buildShareText(summary: CompletedDiveSummary, tierEmojis: string[]): string {
  const header = summary.isCustom
    ? `Vực Sâu · Tự Do: ${summary.title}`
    : `Vực Sâu · ${summary.title}`;
  const score = `${formatDepth(summary.totalDepth)} / ${formatDepth(summary.maxDepth)}`;
  const bars = tierEmojis.join('');
  return `${header}\n${bars}\nĐộ sâu: ${score} (${summary.validCount}/${summary.rounds.length} đúng)\nĐáp án càng hiếm, lặn càng sâu.`;
}
