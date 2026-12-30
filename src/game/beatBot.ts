import type {
  BeatmapAnalysis,
  BiomeId,
  BiomeSection,
  MapMode,
  PatternStyle,
  SongTrack,
} from '../types/game';
import { BIOME_PALETTES } from './biomes';

function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface GenreProfile {
  keyMood: BeatmapAnalysis['keyMood'];
  bpmMin: number;
  bpmMax: number;
  label: string;
}

function detectProfileFromTitle(title: string, artist: string): GenreProfile {
  const text = `${title} ${artist}`.toLowerCase();

  if (/(nightcore|speed|eurobeat|hardcore|phonk|metal|rock|shinzou|sasageyo|gurenge|unravel|opening|op\b|remix|dnb|drum and bass|tekno|edm|drop|dubstep|trap)/.test(text)) {
    return { keyMood: 'intense', bpmMin: 138, bpmMax: 162, label: 'สปีด/ร็อก/อนิเมะ' };
  }
  if (/(yoasobi|idol|dance|pop|party|funk|disco|house|k-?pop|j-?pop|t-?pop|bling|upbeat|happy|electro|synthwave|arcade)/.test(text)) {
    return { keyMood: 'energetic', bpmMin: 124, bpmMax: 146, label: 'แดนซ์/ป๊อป/อิเล็กโทร' };
  }
  if (/(lofi|lo-fi|chill|acoustic|piano|ballad|slow|sad|sleep|rain|jazz|bossa|cover|เพลงช้า|เศร้า|ฟังสบาย)/.test(text)) {
    return { keyMood: 'chill', bpmMin: 86, bpmMax: 108, label: 'ชิลล์/เปียโน/อคูสติก' };
  }
  if (/(epic|orchestra|theme|ost|battle|boss|soundtrack|anthem|march|hero|final)/.test(text)) {
    return { keyMood: 'heroic', bpmMin: 128, bpmMax: 148, label: 'มหากาพย์/ธีมต่อสู้' };
  }
  return { keyMood: 'euphoric', bpmMin: 118, bpmMax: 138, label: 'จังหวะกลางสนุก' };
}

const PHASES: Array<{
  subtitle: string;
  pat: PatternStyle;
  intensity: number;
}> = [
  { subtitle: 'WARM UP THE BEAT', pat: 'intro', intensity: 0.48 },
  { subtitle: 'INTO THE FLOW', pat: 'groove', intensity: 0.66 },
  { subtitle: 'BUILD IT UP', pat: 'build', intensity: 0.78 },
  { subtitle: 'FULL DROP!', pat: 'drop', intensity: 0.94 },
  { subtitle: 'KEEP THE RHYTHM', pat: 'chorus', intensity: 0.86 },
  { subtitle: 'FINAL CHARGE!', pat: 'finale', intensity: 0.98 },
];

export function resolveSectionBiome(mapMode: MapMode, idx: number): BiomeId {
  if (mapMode === 'desert_dunes') return 'desert_dunes';
  if (mapMode === 'ocean_breeze') return 'ocean_breeze';
  if (mapMode === 'space_cosmos') return 'space_cosmos';
  if (mapMode === 'heaven_sanctuary') return 'heaven_sanctuary';
  if (mapMode === 'bright_horizon') return 'charge_emerald';
  // 'auto': cycle across 5 maps -> Bright Horizon -> Desert -> Ocean -> Space -> Heaven
  const mod = idx % 5;
  return mod === 0
    ? 'charge_emerald'
    : mod === 1
    ? 'desert_dunes'
    : mod === 2
    ? 'ocean_breeze'
    : mod === 3
    ? 'space_cosmos'
    : 'heaven_sanctuary';
}

export function formatZoneName(biome: BiomeId): string {
  if (biome === 'desert_dunes') return 'DESERT DUNES';
  if (biome === 'ocean_breeze') return 'OCEAN BREEZE';
  if (biome === 'space_cosmos') return 'DEEP SPACE';
  if (biome === 'heaven_sanctuary') return 'HEAVEN';
  return 'BRIGHT HORIZON';
}

export function runAlgorithmicBeatBot(
  song: SongTrack,
  overrideBpm?: number,
  chapters?: Array<{ title: string; startSec: number }>,
  mapMode: MapMode = 'auto'
): BeatmapAnalysis {
  const durationSec = Math.max(30, Math.min(480, song.durationSec || 180));
  const seed = hashString(`${song.id}|${song.title}|${song.artist}`);
  const rng = makeRng(seed);
  const profile = detectProfileFromTitle(song.title, song.artist);

  const estimatedBpm = overrideBpm
    ? Math.max(70, Math.min(190, Math.round(overrideBpm)))
    : Math.round(profile.bpmMin + rng() * (profile.bpmMax - profile.bpmMin));

  const hasUsefulChapters = Array.isArray(chapters) && chapters.length >= 3;

  let sections: BiomeSection[];
  if (hasUsefulChapters) {
    const cleanChapters = chapters
      .filter((c) => Number.isFinite(c.startSec) && c.startSec >= 0 && c.startSec < durationSec - 4)
      .sort((a, b) => a.startSec - b.startSec)
      .slice(0, 8);

    if (cleanChapters.length > 0) cleanChapters[0].startSec = 0;

    sections = cleanChapters.map((ch, idx) => {
      const tpl = PHASES[idx % PHASES.length];
      const biome = resolveSectionBiome(mapMode, idx);
      const nextStart = cleanChapters[idx + 1]?.startSec ?? durationSec;
      return {
        name: formatZoneName(biome),
        subtitle: (ch.title || tpl.subtitle).toUpperCase().slice(0, 26),
        startSec: ch.startSec,
        endSec: Math.max(ch.startSec + 4, nextStart),
        biome,
        intensity: tpl.intensity,
        transition: 'none',
        patternStyle: idx === cleanChapters.length - 1 ? 'finale' : tpl.pat,
        color: BIOME_PALETTES[biome].swatch,
      };
    });
  } else {
    const step = durationSec / PHASES.length;
    sections = PHASES.map((tpl, idx) => {
      const biome = resolveSectionBiome(mapMode, idx);
      return {
        name: formatZoneName(biome),
        subtitle: tpl.subtitle,
        startSec: Math.round(idx * step * 10) / 10,
        endSec: Math.round((idx + 1) * step * 10) / 10,
        biome,
        intensity: tpl.intensity,
        transition: 'none',
        patternStyle: tpl.pat,
        color: BIOME_PALETTES[biome].swatch,
      };
    });
  }

  const energyCurve: number[] = Array.from({ length: 32 }, (_, i) => {
    const t = (i / 31) * durationSec;
    let active = sections[0];
    for (let s = sections.length - 1; s >= 0; s--) {
      if (t >= sections[s].startSec) {
        active = sections[s];
        break;
      }
    }
    const ripple = Math.sin(i * 1.15) * 0.08 + (rng() - 0.5) * 0.06;
    return Math.max(0.2, Math.min(1, active.intensity + ripple));
  });

  const dropSection = sections.find((s) => s.patternStyle === 'drop') ?? sections[Math.floor(sections.length * 0.4)];
  const dropTimeSec = dropSection ? dropSection.startSec : durationSec * 0.35;
  const firstBeatOffset = Math.max(0.8, Math.min(2.2, (60 / estimatedBpm) * 2));

  const mapLabel =
    mapMode === 'desert_dunes'
      ? 'Desert Dunes'
      : mapMode === 'ocean_breeze'
      ? 'Ocean Breeze'
      : mapMode === 'space_cosmos'
      ? 'Deep Space'
      : mapMode === 'heaven_sanctuary'
      ? 'Heaven'
      : mapMode === 'auto'
      ? 'สลับ 5 แมพอัตโนมัติ'
      : 'Bright Horizon';

  return {
    bpm: estimatedBpm,
    keyMood: profile.keyMood,
    firstBeatOffset,
    dropTimeSec,
    energyCurve,
    sections,
    aiSummary: `บอตอัลกอริทึมโทน${profile.label} · ${estimatedBpm} BPM · แมพ ${mapLabel}`,
    source: 'algorithmic',
  };
}
