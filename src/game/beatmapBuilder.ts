import { BIOME_PALETTES } from './biomes';
import { formatZoneName, resolveSectionBiome } from './beatBot';
import {
  DIFFICULTY_CONFIGS,
  KEY_MODES,
  type BeatNote,
  type BeatmapAnalysis,
  type BiomeSection,
  type DifficultyId,
  type KeyModeId,
  type Lane,
  type MapMode,
  type PlayableChart,
  type SongTrack,
} from '../types/game';

function seededRandom(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += h << 13;
    h ^= h >>> 7;
    h += h << 3;
    h ^= h >>> 17;
    h += h << 5;
    return (h >>> 0) / 4294967296;
  };
}

export function buildPresetAnalysis(song: SongTrack, mapMode: MapMode = 'auto'): BeatmapAnalysis {
  const dur = Math.max(45, song.durationSec || 84);
  const bpm = song.defaultBpm || 138;
  const preset = song.synthPreset || 'heroic';

  const makeSection = (
    idx: number,
    subtitle: string,
    fracStart: number,
    fracEnd: number,
    intensity: number,
    patternStyle: BiomeSection['patternStyle']
  ): BiomeSection => {
    const biome = resolveSectionBiome(mapMode, idx);
    return {
      name: formatZoneName(biome),
      subtitle,
      startSec: Math.round(dur * fracStart * 10) / 10,
      endSec: Math.round(dur * fracEnd * 10) / 10,
      biome,
      intensity,
      transition: 'none',
      patternStyle,
      color: BIOME_PALETTES[biome].swatch,
    };
  };

  const sections: BiomeSection[] = [
    makeSection(0, 'WARM UP THE BEAT', 0, 0.16, 0.46, 'intro'),
    makeSection(1, 'INTO THE FLOW', 0.16, 0.30, 0.66, 'groove'),
    makeSection(2, 'BUILD IT UP', 0.30, 0.42, 0.78, 'build'),
    makeSection(3, 'FULL DROP!', 0.42, 0.64, 0.94, 'drop'),
    makeSection(4, 'KEEP THE RHYTHM', 0.64, 0.84, 0.86, 'chorus'),
    makeSection(5, 'FINAL CHARGE!', 0.84, 1.0, 0.98, 'finale'),
  ];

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
    bpm,
    keyMood:
      preset === 'midnight'
        ? 'melancholic'
        : preset === 'meadow'
        ? 'euphoric'
        : preset === 'storm'
        ? 'intense'
        : 'heroic',
    firstBeatOffset: 1.0,
    dropTimeSec: dur * 0.42,
    energyCurve: Array.from({ length: 32 }, (_, i) => {
      const p = i / 31;
      if (p < 0.16) return 0.46;
      if (p < 0.3) return 0.66;
      if (p < 0.42) return 0.78;
      if (p < 0.64) return 0.94;
      if (p < 0.84) return 0.86;
      return 0.98;
    }),
    sections,
    aiSummary: `จังหวะ ${bpm} BPM · แมพ ${mapLabel} โล่งชัด ลื่นไหล 60fps`,
    source: 'preset',
  };
}

export async function analyzeLocalAudioFile(
  file: File,
  onProgress?: (pct: number, label: string) => void,
  mapMode: MapMode = 'auto'
): Promise<{ analysis: BeatmapAnalysis; durationSec: number; waveform: number[]; onsetTimes: number[] }> {
  onProgress?.(18, 'กำลังถอดรหัสคลื่นเสียงจากไฟล์...');
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const buffer = await ctx.decodeAudioData(arrayBuffer);
  await ctx.close();

  const durationSec = Math.max(15, Math.min(480, buffer.duration));
  const data = buffer.getChannelData(0);
  const sampleRate = buffer.sampleRate;

  onProgress?.(45, 'กำลังตรวจจับพีคจังหวะและเบส...');
  // Compute RMS energy frames every 25ms
  const hopSec = 0.025;
  const hopSamples = Math.floor(sampleRate * hopSec);
  const numFrames = Math.floor(data.length / hopSamples);
  const rms: number[] = new Array(numFrames);

  let maxRms = 0.001;
  for (let f = 0; f < numFrames; f++) {
    let sum = 0;
    const start = f * hopSamples;
    const end = Math.min(data.length, start + hopSamples);
    for (let i = start; i < end; i++) {
      const s = data[i];
      sum += s * s;
    }
    const val = Math.sqrt(sum / Math.max(1, end - start));
    rms[f] = val;
    if (val > maxRms) maxRms = val;
  }

  // Normalize waveform to 120 bars
  const waveform: number[] = [];
  const barStep = Math.max(1, Math.floor(numFrames / 120));
  for (let b = 0; b < 120; b++) {
    let peak = 0;
    const s = b * barStep;
    for (let k = s; k < Math.min(numFrames, s + barStep); k++) {
      if (rms[k] > peak) peak = rms[k];
    }
    waveform.push(Math.max(0.12, peak / maxRms));
  }

  // Positive energy flux (onset detection)
  const flux: number[] = new Array(numFrames).fill(0);
  for (let f = 1; f < numFrames; f++) {
    flux[f] = Math.max(0, rms[f] - rms[f - 1]);
  }

  // Local adaptive threshold peak picking
  const onsetTimes: number[] = [];
  const win = 16;
  let lastOnset = -1;
  for (let f = 2; f < numFrames - 2; f++) {
    let mean = 0;
    const w0 = Math.max(0, f - win);
    const w1 = Math.min(numFrames, f + win);
    for (let k = w0; k < w1; k++) mean += flux[k];
    mean /= Math.max(1, w1 - w0);

    const thresh = Math.max(maxRms * 0.09, mean * 1.9);
    const isPeak = flux[f] > thresh && flux[f] >= flux[f - 1] && flux[f] >= flux[f + 1];
    const t = f * hopSec;
    if (isPeak && t - lastOnset >= 0.19) {
      onsetTimes.push(t);
      lastOnset = t;
    }
  }

  onProgress?.(72, 'กำลังคำนวณ BPM และแบ่งโซนฉาก...');
  // Estimate BPM from inter-onset intervals
  const bins = new Array(200).fill(0);
  for (let i = 1; i < onsetTimes.length; i++) {
    const dt = onsetTimes[i] - onsetTimes[i - 1];
    if (dt >= 0.25 && dt <= 1.2) {
      const candidateBpm = 60 / dt;
      let folded = candidateBpm;
      while (folded < 85) folded *= 2;
      while (folded > 170) folded /= 2;
      const idx = Math.round(folded);
      if (idx >= 0 && idx < bins.length) bins[idx] += 1;
    }
  }
  let bestBpm = 128;
  let bestScore = -1;
  for (let b = 85; b <= 170; b++) {
    const score = bins[b] + (bins[b - 1] || 0) * 0.5 + (bins[b + 1] || 0) * 0.5;
    if (score > bestScore) {
      bestScore = score;
      bestBpm = b;
    }
  }

  // 32-point energy curve
  const energyCurve: number[] = [];
  const seg = Math.max(1, Math.floor(numFrames / 32));
  let maxEnergyIdx = 12;
  let maxEnergyVal = 0;
  for (let s = 0; s < 32; s++) {
    let avg = 0;
    const i0 = s * seg;
    const i1 = Math.min(numFrames, i0 + seg);
    for (let k = i0; k < i1; k++) avg += rms[k];
    const norm = Math.max(0.2, Math.min(1, avg / Math.max(1, i1 - i0) / (maxRms * 0.72)));
    energyCurve.push(norm);
    if (s >= 6 && s <= 20 && norm > maxEnergyVal) {
      maxEnergyVal = norm;
      maxEnergyIdx = s;
    }
  }

  const dropTimeSec = Math.max(10, (maxEnergyIdx / 32) * durationSec);
  const phases: Array<{ sub: string; pat: BiomeSection['patternStyle'] }> = [
    { sub: 'FEEL THE BEAT', pat: 'intro' },
    { sub: 'ENERGY RISING', pat: 'groove' },
    { sub: 'BUILD IT UP', pat: 'build' },
    { sub: 'FULL DROP!', pat: 'drop' },
    { sub: 'KEEP THE FLOW', pat: 'chorus' },
    { sub: 'FINAL CHARGE!', pat: 'finale' },
  ];

  const sectionDur = durationSec / phases.length;
  const sections: BiomeSection[] = phases.map((item, idx) => {
    const biome = resolveSectionBiome(mapMode, idx);
    return {
      name: formatZoneName(biome),
      subtitle: item.sub,
      startSec: Math.round(idx * sectionDur * 10) / 10,
      endSec: Math.round((idx + 1) * sectionDur * 10) / 10,
      biome,
      intensity: energyCurve[Math.min(31, Math.floor((idx / phases.length) * 32))] ?? 0.7,
      transition: 'none',
      patternStyle: item.pat,
      color: BIOME_PALETTES[biome].swatch,
    };
  });

  const firstBeatOffset = onsetTimes[0] ? Math.min(4, Math.max(0.4, onsetTimes[0])) : 0.8;

  return {
    analysis: {
      bpm: bestBpm,
      keyMood: bestBpm > 138 ? 'intense' : bestBpm > 120 ? 'energetic' : 'chill',
      firstBeatOffset,
      dropTimeSec,
      energyCurve,
      sections,
      aiSummary: `แกะคลื่นเสียงจริงสำเร็จ · พบ ${onsetTimes.length} จังหวะพีค · ~${bestBpm} BPM`,
      source: 'webaudio',
    },
    durationSec,
    waveform,
    onsetTimes,
  };
}

export function buildPlayableChart(
  song: SongTrack,
  difficulty: DifficultyId,
  analysis: BeatmapAnalysis,
  customWaveform?: number[],
  customOnsets?: number[],
  keyMode: KeyModeId = '2k'
): PlayableChart {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const laneCount = KEY_MODES[keyMode]?.laneCount ?? 2;
  const durationSec = Math.max(30, Math.min(480, song.durationSec || 180));
  const beatDur = 60 / Math.max(70, Math.min(190, analysis.bpm));
  const rng = seededRandom(`${song.id}:${difficulty}:${keyMode}:${analysis.bpm}`);

  const waveform =
    customWaveform && customWaveform.length >= 60
      ? customWaveform
      : Array.from({ length: 110 }, (_, i) => {
          const p = i / 109;
          const idx = Math.min(analysis.energyCurve.length - 1, Math.floor(p * analysis.energyCurve.length));
          const base = analysis.energyCurve[idx] ?? 0.6;
          return Math.max(0.18, Math.min(1, base * (0.6 + rng() * 0.55)));
        });

  const notes: BeatNote[] = [];
  let nextId = 1;
  let lastLane: Lane = 0;
  const occupiedUntil: number[] = new Array(laneCount).fill(-1);

  const pickNextLane = (prev: Lane, isDownbeat: boolean): Lane => {
    if (laneCount === 2) {
      return (isDownbeat && rng() < 0.35 ? prev : prev === 0 ? 1 : 0) as Lane;
    }
    if (rng() < 0.14 && isDownbeat) return prev;
    // Pick any lane different from prev for musical flow across 3 or 4 lanes
    const offset = 1 + Math.floor(rng() * (laneCount - 1));
    return ((prev + offset) % laneCount) as Lane;
  };

  const findFreeLane = (preferred: Lane, t: number, pad: number): Lane | null => {
    if (t >= occupiedUntil[preferred] + pad) return preferred;
    for (let i = 1; i < laneCount; i++) {
      const candidate = ((preferred + i) % laneCount) as Lane;
      if (t >= occupiedUntil[candidate] + pad) return candidate;
    }
    return null;
  };

  const getSectionAt = (t: number): BiomeSection => {
    for (let i = analysis.sections.length - 1; i >= 0; i--) {
      if (t >= analysis.sections[i].startSec) return analysis.sections[i];
    }
    return analysis.sections[0];
  };

  if (customOnsets && customOnsets.length > 15) {
    // Use real detected onsets from local audio file!
    const minSecGap = Math.max(0.22, beatDur * cfg.minGapBeats * 0.88);
    let lastTime = -1;
    for (let i = 0; i < customOnsets.length; i++) {
      const t = customOnsets[i];
      if (t < 1.2 || t > durationSec - 1.8) continue;
      if (t - lastTime < minSecGap) continue;
      const nextT = customOnsets[i + 1] ?? durationSec;
      const gapToNext = nextT - t;
      const sec = getSectionAt(t);
      const lane = pickNextLane(lastLane, i % 4 === 0);

      if (t < occupiedUntil[lane] + 0.08) continue;

      const isHold = gapToNext >= beatDur * 1.65 && rng() < cfg.holdChance * 1.35 && sec.patternStyle !== 'intro';
      const holdDur = isHold ? Math.min(beatDur * 3.0, Math.max(beatDur * 1.0, gapToNext - beatDur * 0.45)) : 0;

      notes.push({ id: nextId++, lane, time: t, duration: holdDur });
      occupiedUntil[lane] = t + holdDur + 0.14;
      lastLane = lane;
      lastTime = t;

      // Occasional double chord on high energy
      if (!isHold && sec.intensity > 0.78 && rng() < cfg.doubleChance * 0.8) {
        const other = findFreeLane(((lane + Math.max(1, laneCount - 1)) % laneCount) as Lane, t, 0.1);
        if (other !== null && other !== lane) {
          notes.push({ id: nextId++, lane: other, time: t, duration: 0 });
          occupiedUntil[other] = t + 0.14;
        }
      }
    }
  } else {
    // Musical quantized phrase generator synchronized to BPM + section energy curve
    const startT = Math.max(1.2, analysis.firstBeatOffset);
    const endT = durationSec - 2.2;
    let beatIndex = 0;
    let t = startT;

    const stepBeats = difficulty === 'extreme' ? 0.5 : difficulty === 'hard' ? 0.5 : difficulty === 'normal' ? 0.5 : 1.0;

    while (t < endT) {
      const sec = getSectionAt(t);
      const localBarBeat = beatIndex % 4;
      const isDownbeat = Math.abs(localBarBeat) < 0.01;
      const isWholeBeat = Math.abs(beatIndex - Math.round(beatIndex)) < 0.01;
      const intensity = sec.intensity;

      let shouldPlace = false;
      if (sec.patternStyle === 'intro') {
        shouldPlace = isDownbeat || (isWholeBeat && (Math.round(beatIndex) % 2 === 0 || difficulty === 'extreme'));
      } else if (sec.patternStyle === 'groove' || sec.patternStyle === 'bridge') {
        shouldPlace = isWholeBeat || (difficulty !== 'easy' && intensity > 0.6 && rng() < 0.35);
      } else if (sec.patternStyle === 'build') {
        const secProg = (t - sec.startSec) / Math.max(1, sec.endSec - sec.startSec);
        if (secProg > 0.88) {
          shouldPlace = false;
        } else if (secProg > 0.62) {
          shouldPlace = isWholeBeat || (difficulty !== 'easy' && rng() < 0.68);
        } else {
          shouldPlace = isWholeBeat;
        }
      } else if (sec.patternStyle === 'drop' || sec.patternStyle === 'chorus' || sec.patternStyle === 'finale') {
        shouldPlace =
          isWholeBeat ||
          (difficulty === 'extreme' && rng() < 0.68) ||
          (difficulty === 'hard' && rng() < 0.48) ||
          (difficulty === 'normal' && rng() < 0.24);
      }

      if (shouldPlace) {
        const preferred = pickNextLane(lastLane, isDownbeat);
        const chosenLane = findFreeLane(preferred, t, beatDur * 0.2);

        const wantHold: boolean =
          isWholeBeat &&
          sec.patternStyle !== 'finale' &&
          ((sec.patternStyle === 'bridge' && rng() < cfg.holdChance * 1.8) ||
            (sec.patternStyle === 'intro' && isDownbeat && rng() < 0.55) ||
            (isDownbeat && rng() < cfg.holdChance * 1.15) ||
            (rng() < cfg.holdChance * 0.55));

        if (chosenLane !== null) {
          if (wantHold && t < endT - beatDur * 2.5) {
            const holdBeats =
              difficulty === 'easy'
                ? rng() < 0.5 ? 2 : 3
                : rng() < 0.45 ? 1.5 : rng() < 0.8 ? 2 : 3;
            const holdDur = holdBeats * beatDur;
            notes.push({ id: nextId++, lane: chosenLane, time: t, duration: holdDur });
            occupiedUntil[chosenLane] = t + holdDur + beatDur * 0.25;
            lastLane = chosenLane;
          } else {
            notes.push({ id: nextId++, lane: chosenLane, time: t, duration: 0 });
            occupiedUntil[chosenLane] = t + beatDur * Math.max(0.32, cfg.minGapBeats * 0.72);
            lastLane = chosenLane;

            const allowDouble =
              isDownbeat &&
              (sec.patternStyle === 'drop' || sec.patternStyle === 'chorus' || sec.patternStyle === 'finale') &&
              rng() < cfg.doubleChance * 1.4;
            if (allowDouble) {
              const otherPref = ((chosenLane + Math.max(1, Math.floor(laneCount / 2))) % laneCount) as Lane;
              const other = findFreeLane(otherPref, t, beatDur * 0.2);
              if (other !== null && other !== chosenLane) {
                notes.push({ id: nextId++, lane: other, time: t, duration: 0 });
                occupiedUntil[other] = t + beatDur * 0.45;
              }
            }
          }
        }
      }

      beatIndex += stepBeats;
      t = startT + beatIndex * beatDur;
    }
  }

  notes.sort((a, b) => a.time - b.time || a.lane - b.lane);

  return {
    song,
    difficulty,
    keyMode,
    analysis,
    notes,
    waveform,
    durationSec,
  };
}
