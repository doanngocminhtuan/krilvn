export type RarityTier = 'miss' | 'plankton' | 'schooler' | 'rare' | 'deepcut' | 'krillion';

export type ScreenMode =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'EVALUATING'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER'
  | 'CUSTOM_SETUP'
  | 'ARCHIVE'
  | 'HOW_TO_PLAY';

export interface DivePrompt {
  id: string;
  prompt: string;
  hint: string;
  category: string;
}

export interface DivePack {
  id: string;
  number: number | null;
  dateLabel: string;
  title: string;
  subtitle: string;
  isCustom?: boolean;
  prompts: DivePrompt[];
}

export interface SampleAnswer {
  text: string;
  percent: number;
  depth: number;
}

export interface RoundEvaluation {
  isValid: boolean;
  canonicalAnswer: string;
  estimatedPercent: number;
  depth: number;
  tier: RarityTier;
  reason: string;
  funFact: string;
  samples: SampleAnswer[];
}

export interface RoundRecord {
  prompt: DivePrompt;
  userAnswer: string;
  timedOut: boolean;
  evaluation: RoundEvaluation;
  timeTakenSec: number;
}

export interface DiveBuddy {
  id: string;
  name: string;
  scientificName: string;
  unlockDepth: number;
  image: string;
  description: string;
  fallbackColor: string;
}

export interface CompletedDiveSummary {
  packId: string;
  title: string;
  dateKey: string;
  completedAt: string;
  totalDepth: number;
  maxDepth: number;
  validCount: number;
  krillionCount: number;
  rounds: RoundRecord[];
  isCustom?: boolean;
}

export interface LocalGameStats {
  streak: number;
  lastDailyKey: string | null;
  bestDepth: number;
  totalDives: number;
  completedPacks: Record<string, CompletedDiveSummary>;
  unlockedBuddies: string[];
  relaxedMode: boolean;
  soundEnabled: boolean;
}

export interface TierMeta {
  id: RarityTier;
  label: string;
  shortLabel: string;
  rangeLabel: string;
  description: string;
  color: string;
  bgTint: string;
  borderTint: string;
  emoji: string;
}

export const TIER_META: Record<RarityTier, TierMeta> = {
  miss: {
    id: 'miss',
    label: 'Hụt Sóng',
    shortLabel: 'Hụt',
    rangeLabel: '0m',
    description: 'Chưa đúng hoặc hết giờ — không tính độ sâu.',
    color: '#f87171',
    bgTint: 'rgba(248, 113, 113, 0.12)',
    borderTint: 'rgba(248, 113, 113, 0.3)',
    emoji: '⬜',
  },
  plankton: {
    id: 'plankton',
    label: 'Phù Du',
    shortLabel: 'Phù Du',
    rangeLabel: '50–199m',
    description: 'Đáp án quá quen thuộc, ai cũng nghĩ ra ngay.',
    color: '#94a3b8',
    bgTint: 'rgba(148, 163, 184, 0.12)',
    borderTint: 'rgba(148, 163, 184, 0.28)',
    emoji: '🟦',
  },
  schooler: {
    id: 'schooler',
    label: 'Theo Đàn',
    shortLabel: 'Theo Đàn',
    rangeLabel: '200–399m',
    description: 'Đáp án khá phổ biến trong số đông người chơi.',
    color: '#5eead4',
    bgTint: 'rgba(94, 234, 212, 0.12)',
    borderTint: 'rgba(94, 234, 212, 0.3)',
    emoji: '🟩',
  },
  rare: {
    id: 'rare',
    label: 'Hiếm Gặp',
    shortLabel: 'Hiếm Gặp',
    rangeLabel: '400–649m',
    description: 'Một lựa chọn sắc sảo, ít người chợt nhớ tới.',
    color: '#60a5fa',
    bgTint: 'rgba(96, 165, 250, 0.13)',
    borderTint: 'rgba(96, 165, 250, 0.32)',
    emoji: '🔷',
  },
  deepcut: {
    id: 'deepcut',
    label: 'Đáy Sâu',
    shortLabel: 'Đáy Sâu',
    rangeLabel: '650–849m',
    description: 'Kiến thức sâu rộng, bạn đã lặn vượt xa đám đông.',
    color: '#c084fc',
    bgTint: 'rgba(192, 132, 252, 0.13)',
    borderTint: 'rgba(192, 132, 252, 0.32)',
    emoji: '🟪',
  },
  krillion: {
    id: 'krillion',
    label: 'Độc Nhất',
    shortLabel: 'Độc Nhất',
    rangeLabel: '850–1.000m',
    description: 'Một trong triệu! Gần như chỉ có bạn nghĩ ra đáp án này.',
    color: '#fbbf24',
    bgTint: 'rgba(251, 191, 36, 0.14)',
    borderTint: 'rgba(251, 191, 36, 0.38)',
    emoji: '🟨',
  },
};

export const DEPTH_ZONES = [
  { min: 0, label: 'Mặt Biển', bgTop: '#0d3652', bgBottom: '#081829' },
  { min: 1500, label: 'Tầng Chạng Vạng', bgTop: '#0b2c4a', bgBottom: '#061524' },
  { min: 3000, label: 'Tầng Đêm Tối', bgTop: '#0a2240', bgBottom: '#050f1d' },
  { min: 4500, label: 'Tầng Vực Thẳm', bgTop: '#0c1936', bgBottom: '#040a16' },
  { min: 6000, label: 'Rãnh Sâu Vô Cực', bgTop: '#12122f', bgBottom: '#03060f' },
];

export function getDepthZone(depth: number) {
  let current = DEPTH_ZONES[0];
  for (const zone of DEPTH_ZONES) {
    if (depth >= zone.min) current = zone;
  }
  return current;
}

export const MASCOT_IMAGE = '/src/assets/images/vucsau_squid_mascot_1797683216868.jpg';

export const DIVE_BUDDIES: DiveBuddy[] = [
  {
    id: 'nautilus',
    name: 'Ốc Anh Vũ',
    scientificName: 'Nautilus pompilius',
    unlockDepth: 1500,
    image: '/src/assets/images/vucsau_creature_nautilus_1797683217622.jpg',
    description: 'Sinh vật hóa thạch sống tồn tại hơn 500 triệu năm, nổi tiếng với lớp vỏ xoắn tỷ lệ vàng.',
    fallbackColor: '#7c3f34',
  },
  {
    id: 'angler',
    name: 'Cá Đèn Lồng',
    scientificName: 'Melanocetus johnsonii',
    unlockDepth: 3500,
    image: '/src/assets/images/vucsau_creature_angler_1797683217657.jpg',
    description: 'Chiến binh tầng đêm sâu mang chiếc đèn phát quang sinh học dẫn lối trong bóng tối tuyệt đối.',
    fallbackColor: '#1c5358',
  },
  {
    id: 'dumbo',
    name: 'Bạch Tuộc Dumbo',
    scientificName: 'Grimpoteuthis',
    unlockDepth: 5200,
    image: '/src/assets/images/vucsau_creature_dumbo_1797683219555.jpg',
    description: 'Loài bạch tuộc quý hiếm sống sâu nhất đại dương, vẫy đôi vây mềm như đôi tai nhỏ.',
    fallbackColor: '#7d4d42',
  },
];
