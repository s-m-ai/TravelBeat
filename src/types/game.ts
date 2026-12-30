export type BiomeId =
  | 'village_dusk'
  | 'ruins_storm'
  | 'castle_night'
  | 'tunnel_gate'
  | 'meadow_day'
  | 'giant_forest'
  | 'wall_sunset'
  | 'storm_battle'
  | 'charge_emerald'
  | 'desert_dunes'
  | 'ocean_breeze'
  | 'space_cosmos'
  | 'heaven_sanctuary';

export type MapMode =
  | 'bright_horizon'
  | 'desert_dunes'
  | 'ocean_breeze'
  | 'space_cosmos'
  | 'heaven_sanctuary'
  | 'auto';

export type KeyModeId = '2k' | '3k' | '4k';

export interface KeyModeConfig {
  id: KeyModeId;
  laneCount: 2 | 3 | 4;
  label: string;
  labelTh: string;
  cost: number;
  coinBonus: number;
  keyLabels: string[];
  touchHintTh: string;
}

export const KEY_MODES: Record<KeyModeId, KeyModeConfig> = {
  '2k': {
    id: '2k',
    laneCount: 2,
    label: '2 KEYS',
    labelTh: '2 ปุ่ม · ซ้าย-ขวา',
    cost: 0,
    coinBonus: 0,
    keyLabels: ['D', 'K'],
    touchHintTh: 'แตะซ้าย / ขวา',
  },
  '3k': {
    id: '3k',
    laneCount: 3,
    label: '3 KEYS',
    labelTh: '3 ปุ่ม · ซ้าย-กลาง-ขวา',
    cost: 6,
    coinBonus: 2,
    keyLabels: ['D', 'SP', 'K'],
    touchHintTh: 'แตะซ้าย / กลาง / ขวา',
  },
  '4k': {
    id: '4k',
    laneCount: 4,
    label: '4 KEYS',
    labelTh: '4 ปุ่ม · D F J K เต็มรูปแบบ',
    cost: 12,
    coinBonus: 4,
    keyLabels: ['D', 'F', 'J', 'K'],
    touchHintTh: 'แตะ 4 ช่องเรียงซ้ายไปขวา',
  },
};

export const KEY_MODE_ORDER: KeyModeId[] = ['2k', '3k', '4k'];

export type NoteSkinId =
  | 'classic'
  | 'neon_cyber'
  | 'ocean_coral'
  | 'royal_gold'
  | 'sunset_blaze'
  | 'sakura_dream'
  | 'deep_galaxy'
  | 'heaven_light';

export interface NoteSkinConfig {
  id: NoteSkinId;
  name: string;
  nameTh: string;
  cost: number;
  leftTop: string;
  leftFront: string;
  leftActiveTop: string;
  leftRibbon: string;
  leftRibbonActive: string;
  leftRibbonShine: string;
  leftBorder: string;
  leftPadRgba: string;
  midTop: string;
  midFront: string;
  midActiveTop: string;
  midRibbon: string;
  midRibbonActive: string;
  midRibbonShine: string;
  midBorder: string;
  midPadRgba: string;
  rightTop: string;
  rightFront: string;
  rightActiveTop: string;
  rightRibbon: string;
  rightRibbonActive: string;
  rightRibbonShine: string;
  rightBorder: string;
  rightPadRgba: string;
}

export const NOTE_SKINS: Record<NoteSkinId, NoteSkinConfig> = {
  classic: {
    id: 'classic',
    name: 'CLASSIC',
    nameTh: 'ม่วง-ทอง ดั้งเดิม',
    cost: 0,
    leftTop: '#b76dff',
    leftFront: '#5b21b6',
    leftActiveTop: '#f3e8ff',
    leftRibbon: '#9333ea',
    leftRibbonActive: '#c084fc',
    leftRibbonShine: '#f3e8ff',
    leftBorder: '#4c1d95',
    leftPadRgba: '168,85,247',
    midTop: '#38bdf8',
    midFront: '#0369a1',
    midActiveTop: '#e0f2fe',
    midRibbon: '#0284c7',
    midRibbonActive: '#38bdf8',
    midRibbonShine: '#f0f9ff',
    midBorder: '#0c4a6e',
    midPadRgba: '56,189,248',
    rightTop: '#fbbf24',
    rightFront: '#c2410c',
    rightActiveTop: '#fef3c7',
    rightRibbon: '#ea580c',
    rightRibbonActive: '#fbbf24',
    rightRibbonShine: '#fef3c7',
    rightBorder: '#9a3412',
    rightPadRgba: '245,158,11',
  },
  neon_cyber: {
    id: 'neon_cyber',
    name: 'NEON CYBER',
    nameTh: 'ไซเบอร์ ฟ้า-ชมพู',
    cost: 3,
    leftTop: '#22d3ee',
    leftFront: '#0e7490',
    leftActiveTop: '#cffafe',
    leftRibbon: '#0891b2',
    leftRibbonActive: '#22d3ee',
    leftRibbonShine: '#ecfeff',
    leftBorder: '#164e63',
    leftPadRgba: '34,211,238',
    midTop: '#a3e635',
    midFront: '#3f6212',
    midActiveTop: '#ecfccb',
    midRibbon: '#65a30d',
    midRibbonActive: '#a3e635',
    midRibbonShine: '#f7fee7',
    midBorder: '#365314',
    midPadRgba: '163,230,53',
    rightTop: '#fb7185',
    rightFront: '#be123c',
    rightActiveTop: '#ffe4e6',
    rightRibbon: '#e11d48',
    rightRibbonActive: '#fb7185',
    rightRibbonShine: '#fff1f2',
    rightBorder: '#881337',
    rightPadRgba: '251,113,133',
  },
  ocean_coral: {
    id: 'ocean_coral',
    name: 'OCEAN PEARL',
    nameTh: 'ทะเลฟ้า-ส้มปะการัง',
    cost: 6,
    leftTop: '#38bdf8',
    leftFront: '#0369a1',
    leftActiveTop: '#e0f2fe',
    leftRibbon: '#0284c7',
    leftRibbonActive: '#38bdf8',
    leftRibbonShine: '#f0f9ff',
    leftBorder: '#0c4a6e',
    leftPadRgba: '56,189,248',
    midTop: '#2dd4bf',
    midFront: '#0f766e',
    midActiveTop: '#ccfbf1',
    midRibbon: '#0d9488',
    midRibbonActive: '#2dd4bf',
    midRibbonShine: '#f0fdfa',
    midBorder: '#134e4a',
    midPadRgba: '45,212,191',
    rightTop: '#fdba74',
    rightFront: '#c2410c',
    rightActiveTop: '#ffedd5',
    rightRibbon: '#ea580c',
    rightRibbonActive: '#fb923c',
    rightRibbonShine: '#fff7ed',
    rightBorder: '#7c2d12',
    rightPadRgba: '251,146,60',
  },
  royal_gold: {
    id: 'royal_gold',
    name: 'EMERALD GOLD',
    nameTh: 'มรกต-ทองคำหรู',
    cost: 9,
    leftTop: '#34d399',
    leftFront: '#047857',
    leftActiveTop: '#d1fae5',
    leftRibbon: '#059669',
    leftRibbonActive: '#34d399',
    leftRibbonShine: '#ecfdf5',
    leftBorder: '#064e3b',
    leftPadRgba: '52,211,153',
    midTop: '#f472b6',
    midFront: '#9d174d',
    midActiveTop: '#fce7f3',
    midRibbon: '#db2777',
    midRibbonActive: '#f472b6',
    midRibbonShine: '#fdf2f8',
    midBorder: '#831843',
    midPadRgba: '244,114,182',
    rightTop: '#fde047',
    rightFront: '#a16207',
    rightActiveTop: '#fef9c3',
    rightRibbon: '#ca8a04',
    rightRibbonActive: '#facc15',
    rightRibbonShine: '#fefce8',
    rightBorder: '#713f12',
    rightPadRgba: '250,204,21',
  },
  sunset_blaze: {
    id: 'sunset_blaze',
    name: 'SUNSET BLAZE',
    nameTh: 'เปลวเพลิงอาทิตย์อัสดง',
    cost: 12,
    leftTop: '#fb7185',
    leftFront: '#9f1239',
    leftActiveTop: '#ffe4e6',
    leftRibbon: '#e11d48',
    leftRibbonActive: '#fb7185',
    leftRibbonShine: '#fff1f2',
    leftBorder: '#881337',
    leftPadRgba: '244,63,94',
    midTop: '#fb923c',
    midFront: '#c2410c',
    midActiveTop: '#ffedd5',
    midRibbon: '#ea580c',
    midRibbonActive: '#fb923c',
    midRibbonShine: '#fff7ed',
    midBorder: '#7c2d12',
    midPadRgba: '251,146,60',
    rightTop: '#fde047',
    rightFront: '#ca8a04',
    rightActiveTop: '#fef9c3',
    rightRibbon: '#eab308',
    rightRibbonActive: '#fde047',
    rightRibbonShine: '#fefce8',
    rightBorder: '#713f12',
    rightPadRgba: '253,224,71',
  },
  sakura_dream: {
    id: 'sakura_dream',
    name: 'SAKURA DREAM',
    nameTh: 'ซากุระพาสเทลละมุน',
    cost: 14,
    leftTop: '#f9a8d4',
    leftFront: '#be185d',
    leftActiveTop: '#fdf2f8',
    leftRibbon: '#ec4899',
    leftRibbonActive: '#f472b6',
    leftRibbonShine: '#fff1f2',
    leftBorder: '#831843',
    leftPadRgba: '244,114,182',
    midTop: '#f8fafc',
    midFront: '#94a3b8',
    midActiveTop: '#ffffff',
    midRibbon: '#cbd5e1',
    midRibbonActive: '#f1f5f9',
    midRibbonShine: '#ffffff',
    midBorder: '#475569',
    midPadRgba: '248,250,252',
    rightTop: '#c4b5fd',
    rightFront: '#6d28d9',
    rightActiveTop: '#f5f3ff',
    rightRibbon: '#8b5cf6',
    rightRibbonActive: '#a78bfa',
    rightRibbonShine: '#f5f3ff',
    rightBorder: '#4c1d95',
    rightPadRgba: '167,139,250',
  },
  deep_galaxy: {
    id: 'deep_galaxy',
    name: 'DEEP GALAXY',
    nameTh: 'เนบิวลาอวกาศลึก',
    cost: 16,
    leftTop: '#a855f7',
    leftFront: '#4c1d95',
    leftActiveTop: '#f3e8ff',
    leftRibbon: '#7e22ce',
    leftRibbonActive: '#c084fc',
    leftRibbonShine: '#faf5ff',
    leftBorder: '#3b0764',
    leftPadRgba: '168,85,247',
    midTop: '#e879f9',
    midFront: '#86198f',
    midActiveTop: '#fae8ff',
    midRibbon: '#c026d3',
    midRibbonActive: '#e879f9',
    midRibbonShine: '#fdf4ff',
    midBorder: '#701a75',
    midPadRgba: '232,121,249',
    rightTop: '#22d3ee',
    rightFront: '#0e7490',
    rightActiveTop: '#cffafe',
    rightRibbon: '#06b6d4',
    rightRibbonActive: '#22d3ee',
    rightRibbonShine: '#ecfeff',
    rightBorder: '#164e63',
    rightPadRgba: '34,211,238',
  },
  heaven_light: {
    id: 'heaven_light',
    name: 'HEAVEN LIGHT',
    nameTh: 'แสงคริสตัลสวรรค์',
    cost: 18,
    leftTop: '#7dd3fc',
    leftFront: '#0284c7',
    leftActiveTop: '#f0f9ff',
    leftRibbon: '#38bdf8',
    leftRibbonActive: '#7dd3fc',
    leftRibbonShine: '#ffffff',
    leftBorder: '#0369a1',
    leftPadRgba: '125,211,252',
    midTop: '#ffffff',
    midFront: '#93c5fd',
    midActiveTop: '#fefce8',
    midRibbon: '#dbeafe',
    midRibbonActive: '#ffffff',
    midRibbonShine: '#ffffff',
    midBorder: '#3b82f6',
    midPadRgba: '255,255,255',
    rightTop: '#fef08a',
    rightFront: '#ca8a04',
    rightActiveTop: '#fefce8',
    rightRibbon: '#facc15',
    rightRibbonActive: '#fef08a',
    rightRibbonShine: '#ffffff',
    rightBorder: '#854d0e',
    rightPadRgba: '254,240,138',
  },
};

export const NOTE_SKIN_ORDER: NoteSkinId[] = [
  'classic',
  'neon_cyber',
  'ocean_coral',
  'royal_gold',
  'sunset_blaze',
  'sakura_dream',
  'deep_galaxy',
  'heaven_light',
];

export type DifficultyId = 'easy' | 'normal' | 'hard' | 'extreme';

export type Lane = 0 | 1 | 2 | 3; // Up to 4 lanes (2K, 3K, 4K)

export type TransitionStyle = 'none' | 'flash' | 'lightning' | 'gate' | 'blackout';

export type PatternStyle =
  | 'intro'
  | 'groove'
  | 'build'
  | 'drop'
  | 'chorus'
  | 'bridge'
  | 'finale';

export interface SongTrack {
  id: string;
  source: 'youtube' | 'synth' | 'local';
  videoId?: string;
  title: string;
  artist: string;
  durationSec: number;
  thumbnailUrl?: string;
  defaultBpm?: number;
  synthPreset?: 'heroic' | 'midnight' | 'meadow' | 'storm';
  localAudioUrl?: string;
  localFile?: File;
}

export interface BeatNote {
  id: number;
  lane: Lane;
  time: number;      // hit start time in seconds
  duration: number;  // 0 for tap, > 0 for hold note in seconds
  hit?: boolean;
  missed?: boolean;
  holding?: boolean;
  holdCompleted?: boolean;
  holdBroken?: boolean;
  holdProgress?: number; // 0..1
  judgment?: Judgment;
}

export type Judgment = 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS';

export interface BiomeSection {
  name: string;
  subtitle: string;
  startSec: number;
  endSec: number;
  biome: BiomeId;
  intensity: number; // 0.1..1.0
  transition: TransitionStyle;
  patternStyle: PatternStyle;
  color: string;
}

export interface BeatmapAnalysis {
  bpm: number;
  keyMood: 'heroic' | 'energetic' | 'melancholic' | 'intense' | 'chill' | 'euphoric';
  firstBeatOffset: number;
  dropTimeSec: number;
  energyCurve: number[];
  sections: BiomeSection[];
  aiSummary: string;
  source: 'algorithmic' | 'webaudio' | 'preset';
}

export interface PlayableChart {
  song: SongTrack;
  difficulty: DifficultyId;
  keyMode: KeyModeId;
  analysis: BeatmapAnalysis;
  notes: BeatNote[];
  waveform: number[]; // ~120 normalized bars 0..1 for HUD bar
  durationSec: number;
}

export interface GameStats {
  score: number;
  maxScore: number;
  steps: number; // total successful hits + ticks
  combo: number;
  maxCombo: number;
  perfect: number;
  great: number;
  good: number;
  miss: number;
  holdsCompleted: number;
  totalHolds: number;
  accuracy: number; // 0..100
  rank: 'S+' | 'S' | 'A+' | 'A' | 'B' | 'C' | 'D';
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  labelTh: string;
  stars: number;
  coinReward: number;
  scrollTime: number; // seconds from horizon to hit pad
  minGapBeats: number;
  doubleChance: number;
  holdChance: number;
  accentColor: string;
  hitWindowPerfect: number;
  hitWindowGreat: number;
  hitWindowGood: number;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'EASY',
    labelTh: 'ง่าย · จังหวะหลัก',
    stars: 1,
    coinReward: 2,
    scrollTime: 2.05,
    minGapBeats: 1.0,
    doubleChance: 0.04,
    holdChance: 0.22,
    accentColor: '#34d399',
    hitWindowPerfect: 0.085,
    hitWindowGreat: 0.145,
    hitWindowGood: 0.21,
  },
  normal: {
    id: 'normal',
    label: 'NORMAL',
    labelTh: 'ปกติ · กดและค้างกำลังดี',
    stars: 2,
    coinReward: 3,
    scrollTime: 1.72,
    minGapBeats: 0.5,
    doubleChance: 0.12,
    holdChance: 0.26,
    accentColor: '#60a5fa',
    hitWindowPerfect: 0.072,
    hitWindowGreat: 0.128,
    hitWindowGood: 0.185,
  },
  hard: {
    id: 'hard',
    label: 'HARD',
    labelTh: 'ยาก · บีทแน่นต่อเนื่อง',
    stars: 3,
    coinReward: 5,
    scrollTime: 1.42,
    minGapBeats: 0.5,
    doubleChance: 0.22,
    holdChance: 0.24,
    accentColor: '#fb923c',
    hitWindowPerfect: 0.062,
    hitWindowGreat: 0.112,
    hitWindowGood: 0.165,
  },
  extreme: {
    id: 'extreme',
    label: 'EXTREME',
    labelTh: 'โหด · สปีดเต็มแม็กซ์',
    stars: 4,
    coinReward: 7,
    scrollTime: 1.18,
    minGapBeats: 0.25,
    doubleChance: 0.30,
    holdChance: 0.20,
    accentColor: '#f43f5e',
    hitWindowPerfect: 0.052,
    hitWindowGreat: 0.095,
    hitWindowGood: 0.142,
  },
};

export function calculateCoinReward(
  difficulty: DifficultyId,
  keyMode: KeyModeId,
  rank?: GameStats['rank']
): { total: number; diffCoins: number; keyBonus: number } {
  const diffCoins = DIFFICULTY_CONFIGS[difficulty]?.coinReward ?? 3;
  const keyBonus = KEY_MODES[keyMode]?.coinBonus ?? 0;
  if (rank === 'D') {
    return { total: 0, diffCoins, keyBonus };
  }
  return { total: diffCoins + keyBonus, diffCoins, keyBonus };
}

export interface FeaturedSong extends SongTrack {
  badge: string;
  description: string;
}

export const FEATURED_SONGS: FeaturedSong[] = [
  {
    id: 'synth-crimson-march',
    source: 'synth',
    title: 'Crimson Wall March',
    artist: 'TravelBeat Original',
    durationSec: 88,
    defaultBpm: 142,
    synthPreset: 'heroic',
    badge: 'Arcade Synth',
    description: 'เดินทัพไต่ระดับจากหมู่บ้านยามเย็นสู่ประตูยักษ์และทุ่งเขียว',
  },
  {
    id: 'synth-midnight-spire',
    source: 'synth',
    title: 'Midnight Spire Run',
    artist: 'TravelBeat Original',
    durationSec: 82,
    defaultBpm: 128,
    synthPreset: 'midnight',
    badge: 'Arcade Synth',
    description: 'จังหวะปานกลางเน้นกดค้างสลับซ้ายขวาในปราสาทยามค่ำคืน',
  },
  {
    id: 'synth-emerald-horizon',
    source: 'synth',
    title: 'Emerald Horizon',
    artist: 'TravelBeat Original',
    durationSec: 80,
    defaultBpm: 136,
    synthPreset: 'meadow',
    badge: 'Arcade Synth',
    description: 'เมโลดี้สดใสสปีดสนุก ท่องป่าใหญ่และกำแพงตะวันตกดิน',
  },
  {
    id: 'synth-thunder-front',
    source: 'synth',
    title: 'Thunder Frontline',
    artist: 'TravelBeat Original',
    durationSec: 84,
    defaultBpm: 154,
    synthPreset: 'storm',
    badge: 'Arcade Synth',
    description: 'บีทเข้มสายสปีด พร้อมสายฟ้าฟาดและดรอปจัดหนัก',
  },
];

export type ScreenMode = 'HOME' | 'ANALYZING' | 'PLAYING' | 'RESULTS';
