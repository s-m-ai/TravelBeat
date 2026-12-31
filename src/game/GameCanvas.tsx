import { useEffect, useRef } from 'react';
import {
  WorldRenderer,
  getLaneOffsetFactor,
  judgmentColor,
  type HitRipple,
  type JudgmentPopup,
  type Particle,
} from './worldRenderer';
import { GameAudioEngine } from './audioEngine';
import {
  DIFFICULTY_CONFIGS,
  KEY_MODES,
  NOTE_SKINS,
  type BeatNote,
  type BiomeId,
  type BiomeSection,
  type GameStats,
  type Judgment,
  type KeyModeId,
  type Lane,
  type MapMode,
  type NoteSkinId,
  type PlayableChart,
} from '../types/game';

export interface HudSnapshot {
  songTime: number;
  durationSec: number;
  progress: number;
  steps: number;
  combo: number;
  score: number;
  accuracy: number;
  activeSectionIndex: number;
  activeSection: BiomeSection | null;
  bannerText: string;
  bannerSub: string;
  bannerAlpha: number;
  waitingStart: boolean;
}

interface GameCanvasProps {
  mode: 'DEMO' | 'PLAYING' | 'PAUSED' | 'RESULTS';
  chart: PlayableChart | null;
  audioEngine: GameAudioEngine;
  syncOffsetMs: number;
  useSynthFallback: boolean;
  liteMode: boolean;
  virtualRotated?: boolean;
  previewMapMode?: MapMode;
  previewKeyMode?: KeyModeId;
  noteSkin?: NoteSkinId;
  getExternalTime: () => number | null;
  onHudUpdate: (snap: HudSnapshot) => void;
  onFinish: (stats: GameStats) => void;
  onTogglePause?: () => void;
  restartNonce: number;
}

function mapKeyToLane(code: string, laneCount: 2 | 3 | 4): Lane | null {
  if (laneCount === 2) {
    if (code === 'KeyD' || code === 'KeyF' || code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyZ') return 0;
    if (code === 'KeyJ' || code === 'KeyK' || code === 'KeyL' || code === 'ArrowRight' || code === 'KeyX' || code === 'Slash') return 1;
    return null;
  }
  if (laneCount === 3) {
    if (code === 'KeyD' || code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyZ') return 0;
    if (code === 'Space' || code === 'KeyF' || code === 'KeyG' || code === 'KeyH' || code === 'ArrowDown' || code === 'ArrowUp') return 1;
    if (code === 'KeyK' || code === 'KeyL' || code === 'ArrowRight' || code === 'KeyX' || code === 'Slash') return 2;
    return null;
  }
  // 4 lanes: D / F / J / K
  if (code === 'KeyD' || code === 'KeyA' || code === 'KeyZ' || code === 'ArrowLeft') return 0;
  if (code === 'KeyF' || code === 'KeyS' || code === 'KeyX' || code === 'ArrowDown') return 1;
  if (code === 'KeyJ' || code === 'KeyH' || code === 'Comma' || code === 'ArrowUp') return 2;
  if (code === 'KeyK' || code === 'KeyL' || code === 'Period' || code === 'Slash' || code === 'ArrowRight') return 3;
  return null;
}

function getLaneColor(skinId: NoteSkinId, lane: Lane, laneCount: 2 | 3 | 4): string {
  const sk = NOTE_SKINS[skinId] || NOTE_SKINS.classic;
  if (lane === 0) return sk.leftTop;
  if (lane === laneCount - 1) return sk.rightTop;
  return sk.midTop;
}

function getLaneActiveColor(skinId: NoteSkinId, lane: Lane, laneCount: 2 | 3 | 4): string {
  const sk = NOTE_SKINS[skinId] || NOTE_SKINS.classic;
  if (lane === 0) return sk.leftActiveTop;
  if (lane === laneCount - 1) return sk.rightActiveTop;
  return sk.midActiveTop;
}

function computeRank(acc: number): GameStats['rank'] {
  if (acc >= 97) return 'S+';
  if (acc >= 92) return 'S';
  if (acc >= 87) return 'A+';
  if (acc >= 80) return 'A';
  if (acc >= 70) return 'B';
  if (acc >= 55) return 'C';
  return 'D';
}

export default function GameCanvas({
  mode,
  chart,
  audioEngine,
  syncOffsetMs,
  useSynthFallback,
  liteMode,
  virtualRotated = false,
  previewMapMode = 'auto',
  previewKeyMode = '2k',
  noteSkin = 'classic',
  getExternalTime,
  onHudUpdate,
  onFinish,
  onTogglePause,
  restartNonce,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WorldRenderer>(new WorldRenderer());

  const simRef = useRef({
    worldTime: 0,
    songTime: 0,
    scrollDistance: 0,
    lastFrameMs: 0,
    lastHudMs: 0,
    biome: 'charge_emerald' as BiomeId,
    prevBiome: 'charge_emerald' as BiomeId,
    biomeBlend: 1,
    activeSectionIndex: -1,
    bannerTimer: 0,
    bannerText: '',
    bannerSub: '',
    flashAlpha: 0,
    blackoutAlpha: 0,
    lightningFlash: 0,
    gateProgress: 0,
    showGate: false,
    laneHeld: [false, false, false, false],
    laneBounce: [0, 0, 0, 0],
    laneGlow: [0, 0, 0, 0],
    shakeMag: 0,
    particles: [] as Particle[],
    ripples: [] as HitRipple[],
    popups: [] as JudgmentPopup[],
    notes: [] as BeatNote[],
    noteCursor: 0,
    steps: 0,
    combo: 0,
    maxCombo: 0,
    score: 0,
    perfect: 0,
    great: 0,
    good: 0,
    miss: 0,
    holdsCompleted: 0,
    totalHolds: 0,
    finished: false,
    demoStepTimer: 0,
    demoLane: 0 as Lane,
    demoBiomeIdx: 0,
    demoBiomeTimer: 0,
    holdTickAccum: [0, 0, 0, 0],
    activePointers: new Map<number, Lane>(),
  });

  useEffect(() => {
    const s = simRef.current;
    s.songTime = 0;
    s.scrollDistance = 0;
    s.activeSectionIndex = -1;
    s.bannerTimer = 0;
    s.bannerText = '';
    s.bannerSub = '';
    s.flashAlpha = 0;
    s.blackoutAlpha = 0;
    s.lightningFlash = 0;
    s.gateProgress = 0;
    s.showGate = false;
    s.laneHeld = [false, false, false, false];
    s.laneBounce = [0, 0, 0, 0];
    s.laneGlow = [0, 0, 0, 0];
    s.shakeMag = 0;
    s.particles = [];
    s.ripples = [];
    s.popups = [];
    s.noteCursor = 0;
    s.steps = 0;
    s.combo = 0;
    s.maxCombo = 0;
    s.score = 0;
    s.perfect = 0;
    s.great = 0;
    s.good = 0;
    s.miss = 0;
    s.holdsCompleted = 0;
    s.finished = false;
    s.holdTickAccum = [0, 0, 0, 0];

    if (chart) {
      s.notes = chart.notes.map((n) => ({
        ...n,
        hit: false,
        missed: false,
        holding: false,
        holdCompleted: false,
        holdBroken: false,
        holdProgress: 0,
      }));
      s.totalHolds = s.notes.filter((n) => n.duration > 0.04).length;
      const firstBiome = chart.analysis.sections[0]?.biome ?? 'charge_emerald';
      s.biome = firstBiome;
      s.prevBiome = firstBiome;
      s.biomeBlend = 1;
    } else {
      s.notes = [];
      s.totalHolds = 0;
    }
    audioEngine.resetMusicCursor();
  }, [chart, restartNonce, audioEngine]);

  const propsRef = useRef({
    mode,
    chart,
    syncOffsetMs,
    useSynthFallback,
    liteMode,
    virtualRotated,
    previewMapMode,
    previewKeyMode,
    noteSkin,
    getExternalTime,
    onHudUpdate,
    onFinish,
    onTogglePause,
  });
  propsRef.current = {
    mode,
    chart,
    syncOffsetMs,
    useSynthFallback,
    liteMode,
    virtualRotated,
    previewMapMode,
    previewKeyMode,
    noteSkin,
    getExternalTime,
    onHudUpdate,
    onFinish,
    onTogglePause,
  };

  useEffect(() => {
    const getActiveKeyMode = (): KeyModeId => {
      return propsRef.current.chart?.keyMode ?? propsRef.current.previewKeyMode ?? '2k';
    };

    const spawnBurst = (lane: Lane, laneCount: 2 | 3 | 4, color: string, count: number, big = false) => {
      const s = simRef.current;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const isLite = propsRef.current.liteMode;
      const maxParticles = isLite ? 8 : 18;
      if (s.particles.length >= maxParticles) return;
      const available = maxParticles - s.particles.length;
      const spawnCount = Math.min(available, isLite ? Math.min(count, 2) : Math.min(count, 5));
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const { hitY, roadBaseHalfW } = rendererRef.current.getLayout(cw, ch);
      const px = cw * 0.5 + roadBaseHalfW * getLaneOffsetFactor(lane, laneCount);
      for (let i = 0; i < spawnCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (big ? 135 : 85) + Math.random() * (big ? 170 : 120);
        s.particles.push({
          x: px + (Math.random() - 0.5) * roadBaseHalfW * 0.30,
          y: hitY + (Math.random() - 0.5) * 14,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (big ? 85 : 45),
          size: (big ? 8 : 6) + Math.random() * 4,
          color: Math.random() < 0.35 ? '#ffffff' : color,
          life: 0.22 + Math.random() * 0.14,
          maxLife: 0.36,
        });
      }
    };

    const spawnPopup = (text: string, lane: Lane | -1, color: string) => {
      const s = simRef.current;
      if (s.popups.length > 10) s.popups.shift();
      s.popups.push({ text, lane, color, life: 0.58, maxLife: 0.58 });
    };

    const calcAccuracy = () => {
      const s = simRef.current;
      const totalJudged = s.perfect + s.great + s.good + s.miss;
      if (totalJudged === 0) return 100;
      return Math.round(((s.perfect * 1 + s.great * 0.72 + s.good * 0.42) / totalJudged) * 1000) / 10;
    };

    const buildStats = (): GameStats => {
      const s = simRef.current;
      const accuracy = calcAccuracy();
      const maxScore = Math.max(1000, s.notes.length * 1000);
      return {
        score: Math.round(s.score),
        maxScore,
        steps: s.steps,
        combo: s.combo,
        maxCombo: s.maxCombo,
        perfect: s.perfect,
        great: s.great,
        good: s.good,
        miss: s.miss,
        holdsCompleted: s.holdsCompleted,
        totalHolds: s.totalHolds,
        accuracy,
        rank: computeRank(accuracy),
      };
    };

    const triggerLaneDown = (lane: Lane) => {
      const s = simRef.current;
      const { mode: currMode, chart: currChart, syncOffsetMs: offset, noteSkin: skinId } = propsRef.current;
      const laneCount = KEY_MODES[getActiveKeyMode()].laneCount;
      if (lane >= laneCount) return;

      s.laneHeld[lane] = true;
      s.laneBounce[lane] = 1.0;
      s.laneGlow[lane] = 1.0;

      if (currMode !== 'PLAYING' || !currChart) {
        return;
      }

      const cfg = DIFFICULTY_CONFIGS[currChart.difficulty];
      const adjTime = s.songTime - offset / 1000;

      let bestNote: BeatNote | null = null;
      let bestDelta = Infinity;
      for (let i = s.noteCursor; i < s.notes.length; i++) {
        const n = s.notes[i];
        if (n.lane !== lane || n.hit || n.missed) continue;
        const delta = Math.abs(n.time - adjTime);
        if (delta <= cfg.hitWindowGood && delta < bestDelta) {
          bestDelta = delta;
          bestNote = n;
        }
        if (n.time > adjTime + cfg.hitWindowGood + 0.1) break;
      }

      const color = getLaneColor(skinId, lane, laneCount);
      if (!bestNote) {
        if (s.ripples.length > 4) s.ripples.shift();
        s.ripples.push({
          lane,
          life: 0.24,
          maxLife: 0.24,
          color,
        });
        return;
      }

      let judgment: Judgment = 'GOOD';
      if (bestDelta <= cfg.hitWindowPerfect) judgment = 'PERFECT';
      else if (bestDelta <= cfg.hitWindowGreat) judgment = 'GREAT';

      bestNote.hit = true;
      bestNote.judgment = judgment;
      s.steps += 1;
      s.combo += 1;
      if (s.combo > s.maxCombo) s.maxCombo = s.combo;

      const mult = 1 + Math.min(4, Math.floor(s.combo / 12)) * 0.25;
      const basePts = judgment === 'PERFECT' ? 1000 : judgment === 'GREAT' ? 700 : 400;
      s.score += basePts * mult;

      if (judgment === 'PERFECT') s.perfect += 1;
      else if (judgment === 'GREAT') s.great += 1;
      else s.good += 1;

      if (s.ripples.length > 4) s.ripples.shift();
      s.ripples.push({ lane, life: 0.28, maxLife: 0.28, color: judgment === 'PERFECT' ? '#ffffff' : color });
      spawnBurst(lane, laneCount, color, judgment === 'PERFECT' ? 6 : 4, judgment === 'PERFECT');
      spawnPopup(bestNote.duration > 0.04 ? 'HOLD!' : judgment, lane, judgmentColor(judgment));
      s.shakeMag = Math.max(s.shakeMag, judgment === 'PERFECT' ? 4.5 : 2.8);

      audioEngine.playHitSfx(lane, judgment, bestNote.duration > 0.04);

      if (bestNote.duration > 0.04) {
        bestNote.holding = true;
        s.holdTickAccum[lane] = 0;
        audioEngine.startHoldTone(lane);
      }
    };

    const triggerLaneUp = (lane: Lane) => {
      const s = simRef.current;
      const { mode: currMode, syncOffsetMs: offset, noteSkin: skinId } = propsRef.current;
      const laneCount = KEY_MODES[getActiveKeyMode()].laneCount;
      s.laneHeld[lane] = false;
      audioEngine.stopHoldTone(lane);

      if (currMode !== 'PLAYING') return;
      const adjTime = s.songTime - offset / 1000;

      for (let i = s.noteCursor; i < s.notes.length; i++) {
        const n = s.notes[i];
        if (n.time > adjTime + 0.5) break;
        if (n.lane === lane && n.holding && !n.holdCompleted && !n.holdBroken) {
          const tail = n.time + n.duration;
          if (adjTime >= tail - 0.20) {
            n.holding = false;
            n.holdCompleted = true;
            s.holdsCompleted += 1;
            s.steps += 2;
            s.score += 650;
            spawnBurst(lane, laneCount, getLaneActiveColor(skinId, lane, laneCount), 10, true);
            spawnPopup('NICE HOLD', lane, '#fde047');
            s.shakeMag = Math.max(s.shakeMag, 6);
            audioEngine.playHoldCompleteBurst(lane);
          } else {
            n.holding = false;
            n.holdBroken = true;
            s.combo = 0;
            spawnPopup('EARLY!', lane, '#f87171');
            audioEngine.playHitSfx(lane, 'MISS');
          }
          break;
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (propsRef.current.mode === 'PLAYING' || propsRef.current.mode === 'PAUSED') {
          e.preventDefault();
          propsRef.current.onTogglePause?.();
        }
        return;
      }

      if (e.repeat) return;
      const laneCount = KEY_MODES[getActiveKeyMode()].laneCount;
      const lane = mapKeyToLane(e.code, laneCount);
      if (lane !== null) {
        if (propsRef.current.mode === 'PLAYING') e.preventDefault();
        triggerLaneDown(lane);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const laneCount = KEY_MODES[getActiveKeyMode()].laneCount;
      const lane = mapKeyToLane(e.code, laneCount);
      if (lane !== null) triggerLaneUp(lane);
    };

    const handleBlur = () => {
      simRef.current.laneHeld = [false, false, false, false];
      simRef.current.activePointers.clear();
      for (let i = 0; i < 4; i++) audioEngine.stopHoldTone(i as Lane);
    };

    const canvas = canvasRef.current;
    const handlePointerDown = (e: PointerEvent) => {
      if (propsRef.current.mode !== 'PLAYING' || !canvas) return;
      audioEngine.ensureContext();
      const rect = canvas.getBoundingClientRect();
      const cw = canvas.clientWidth || rect.width || window.innerWidth;
      const laneCount = KEY_MODES[getActiveKeyMode()].laneCount;
      const relX = propsRef.current.virtualRotated
        ? Math.max(0, Math.min(0.9999, (e.clientY - rect.top) / Math.max(1, rect.height)))
        : Math.max(0, Math.min(0.9999, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const lane = rendererRef.current.getLaneAtScreenX(relX * cw, laneCount);
      simRef.current.activePointers.set(e.pointerId, lane);
      triggerLaneDown(lane);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore pointer capture issues
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const lane = simRef.current.activePointers.get(e.pointerId);
      if (lane !== undefined) {
        simRef.current.activePointers.delete(e.pointerId);
        let stillHeld = false;
        simRef.current.activePointers.forEach((l) => {
          if (l === lane) stillHeld = true;
        });
        if (!stillHeld) triggerLaneUp(lane);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    canvas?.addEventListener('pointerdown', handlePointerDown);
    canvas?.addEventListener('pointerup', handlePointerUp);
    canvas?.addEventListener('pointercancel', handlePointerUp);

    let rafId = 0;
    const renderLoop = (nowMs: number) => {
      const s = simRef.current;
      const { mode: currMode, chart: currChart, syncOffsetMs: offset, useSynthFallback: synthFallback, liteMode: isLite, getExternalTime: getExtTime, onHudUpdate: pushHud, onFinish: pushFinish } = propsRef.current;
      const keyModeCfg = KEY_MODES[getActiveKeyMode()];
      const laneCount = keyModeCfg.laneCount;

      const rawDt = s.lastFrameMs ? (nowMs - s.lastFrameMs) / 1000 : 0.016;
      const dt = Math.min(rawDt, 0.05);
      s.lastFrameMs = nowMs;

      const c = canvasRef.current;
      if (c) {
        const cw = c.clientWidth || window.innerWidth;
        const ch = c.clientHeight || window.innerHeight;
        const maxDpr = isLite || cw < 1024 ? 1 : 1.2;
        const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
        const targetW = Math.round(cw * dpr);
        const targetH = Math.round(ch * dpr);
        if (c.width !== targetW || c.height !== targetH) {
          c.width = targetW;
          c.height = targetH;
        }

        let ctx: CanvasRenderingContext2D | null = null;
        try {
          ctx = c.getContext('2d', { alpha: false, desynchronized: true });
        } catch {
          ctx = null;
        }
        if (!ctx) ctx = c.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.imageSmoothingEnabled = false;

          if (currMode === 'DEMO' || !currChart) {
            const mapChoice = propsRef.current.previewMapMode;
            s.worldTime += dt;
            s.scrollDistance += dt * 3.1;
            s.demoStepTimer += dt;
            if (s.demoStepTimer >= 0.45) {
              s.demoStepTimer -= 0.45;
              s.demoLane = ((s.demoLane + 1) % laneCount) as Lane;
              s.laneBounce[s.demoLane] = 0.85;
              s.laneGlow[s.demoLane] = 0.72;
              if (s.ripples.length > 3) s.ripples.shift();
              s.ripples.push({
                lane: s.demoLane,
                life: 0.30,
                maxLife: 0.30,
                color: getLaneColor(propsRef.current.noteSkin, s.demoLane, laneCount),
              });
            }
            let targetBiome: BiomeId = s.biome;
            if (mapChoice === 'bright_horizon') {
              targetBiome = 'charge_emerald';
            } else if (mapChoice === 'desert_dunes') {
              targetBiome = 'desert_dunes';
            } else if (mapChoice === 'ocean_breeze') {
              targetBiome = 'ocean_breeze';
            } else if (mapChoice === 'space_cosmos') {
              targetBiome = 'space_cosmos';
            } else if (mapChoice === 'heaven_sanctuary') {
              targetBiome = 'heaven_sanctuary';
            } else {
              s.demoBiomeTimer += dt;
              if (s.demoBiomeTimer >= 6.0) {
                s.demoBiomeTimer = 0;
                s.demoBiomeIdx = (s.demoBiomeIdx + 1) % 5;
              }
              targetBiome =
                s.demoBiomeIdx === 0
                  ? 'charge_emerald'
                  : s.demoBiomeIdx === 1
                  ? 'desert_dunes'
                  : s.demoBiomeIdx === 2
                  ? 'ocean_breeze'
                  : s.demoBiomeIdx === 3
                  ? 'space_cosmos'
                  : 'heaven_sanctuary';
            }
            if (targetBiome !== s.biome) {
              s.prevBiome = s.biome;
              s.biome = targetBiome;
              s.biomeBlend = 0;
              s.flashAlpha = 0.25;
            }
            if (s.biomeBlend < 1) {
              s.biomeBlend = Math.min(1, s.biomeBlend + dt * 1.45);
            }
          } else if (currMode === 'PLAYING') {
            s.worldTime += dt;

            const extT = getExtTime();
            if (extT !== null && extT >= 0) {
              const diff = extT - s.songTime;
              if (Math.abs(diff) > 0.25) {
                s.songTime = extT;
              } else {
                s.songTime += dt + diff * Math.min(1, dt * 8);
              }
            } else {
              s.songTime += dt;
            }

            const bpm = currChart.analysis.bpm;
            const sections = currChart.analysis.sections;

            let secIdx = 0;
            for (let i = sections.length - 1; i >= 0; i--) {
              if (s.songTime >= sections[i].startSec) {
                secIdx = i;
                break;
              }
            }
            const activeSec = sections[secIdx];
            if (secIdx !== s.activeSectionIndex && activeSec) {
              const prevSec = sections[s.activeSectionIndex];
              s.activeSectionIndex = secIdx;
              s.prevBiome = prevSec ? prevSec.biome : activeSec.biome;
              s.biome = activeSec.biome;
              s.biomeBlend = prevSec ? 0 : 1;
              s.bannerText = activeSec.name;
              s.bannerSub = activeSec.subtitle;
              s.bannerTimer = 3.2;

              if (prevSec) {
                if (activeSec.biome !== prevSec.biome) {
                  s.flashAlpha = 0.34;
                  s.shakeMag = Math.max(s.shakeMag, 6);
                  audioEngine.playTransitionSfx('flash');
                } else if (activeSec.transition === 'flash') {
                  s.flashAlpha = 0.45;
                  s.shakeMag = Math.max(s.shakeMag, 6);
                  audioEngine.playTransitionSfx(activeSec.transition);
                }
              }
            }

            if (s.biomeBlend < 1) s.biomeBlend = Math.min(1, s.biomeBlend + dt * 1.35);
            if (s.showGate && s.biome !== 'tunnel_gate') {
              s.gateProgress = Math.min(1, s.gateProgress + dt * 2.2);
              if (s.gateProgress >= 1) s.showGate = false;
            }
            if (s.biome === 'tunnel_gate') {
              s.showGate = true;
              const secDur = Math.max(1, activeSec.endSec - activeSec.startSec);
              const prog = (s.songTime - activeSec.startSec) / secDur;
              s.gateProgress = prog > 0.88 ? (prog - 0.88) / 0.12 : 0;
            }

            if (s.bannerTimer > 0) s.bannerTimer = Math.max(0, s.bannerTimer - dt);

            const speedMul = 2.6 + (activeSec?.intensity ?? 0.7) * 2.4;
            s.scrollDistance += dt * speedMul;

            if (currChart.song.source === 'synth' || synthFallback) {
              audioEngine.tickSynthMusic(
                s.songTime,
                bpm,
                currChart.song.synthPreset || 'heroic',
                activeSec
              );
            }

            const cfg = DIFFICULTY_CONFIGS[currChart.difficulty];
            const adjTime = s.songTime - offset / 1000;

            while (s.noteCursor < s.notes.length) {
              const cn = s.notes[s.noteCursor];
              const doneTap = cn.hit && !cn.holding;
              const doneHold = cn.holdCompleted || cn.holdBroken;
              if (doneTap || doneHold || cn.missed) {
                s.noteCursor += 1;
              } else {
                break;
              }
            }

            const scanLimitTime = adjTime + cfg.hitWindowGood + 0.15;
            for (let i = s.noteCursor; i < s.notes.length; i++) {
              const n = s.notes[i];
              if (n.time > scanLimitTime && !n.holding) break;

              if (n.holding && !n.holdCompleted && !n.holdBroken) {
                const tail = n.time + n.duration;
                s.laneHeld[n.lane] = true;
                s.laneGlow[n.lane] = 0.95;
                s.holdTickAccum[n.lane] += dt;
                if (s.holdTickAccum[n.lane] >= 0.11) {
                  s.holdTickAccum[n.lane] -= 0.11;
                  s.steps += 1;
                  s.score += 120;
                  spawnBurst(n.lane, laneCount, getLaneActiveColor(propsRef.current.noteSkin, n.lane, laneCount), 3, false);
                }
                if (adjTime >= tail) {
                  n.holding = false;
                  n.holdCompleted = true;
                  s.holdsCompleted += 1;
                  s.steps += 2;
                  s.score += 650;
                  audioEngine.stopHoldTone(n.lane);
                  audioEngine.playHoldCompleteBurst(n.lane);
                  spawnBurst(n.lane, laneCount, getLaneActiveColor(propsRef.current.noteSkin, n.lane, laneCount), 10, true);
                  spawnPopup('HOLD!', n.lane, '#fde047');
                  s.shakeMag = Math.max(s.shakeMag, 6);
                }
              } else if (!n.hit && !n.missed && adjTime > n.time + cfg.hitWindowGood) {
                n.missed = true;
                s.miss += 1;
                s.combo = 0;
                spawnPopup('MISS', n.lane, '#f87171');
                audioEngine.playHitSfx(n.lane, 'MISS');
              }
            }

            if (!s.finished && s.songTime >= currChart.durationSec + 0.6) {
              s.finished = true;
              for (let i = 0; i < 4; i++) audioEngine.stopHoldTone(i as Lane);
              pushFinish(buildStats());
            }

            if (nowMs - s.lastHudMs > 220) {
              s.lastHudMs = nowMs;
              const bannerAlpha =
                s.bannerTimer > 2.8
                  ? (3.2 - s.bannerTimer) / 0.4
                  : s.bannerTimer < 0.6
                  ? s.bannerTimer / 0.6
                  : 1;
              pushHud({
                songTime: s.songTime,
                durationSec: currChart.durationSec,
                progress: Math.max(0, Math.min(1, s.songTime / Math.max(1, currChart.durationSec))),
                steps: s.steps,
                combo: s.combo,
                score: Math.round(s.score),
                accuracy: calcAccuracy(),
                activeSectionIndex: Math.max(0, s.activeSectionIndex),
                activeSection: activeSec || null,
                bannerText: s.bannerText,
                bannerSub: s.bannerSub,
                bannerAlpha: s.bannerTimer > 0 ? Math.max(0, Math.min(1, bannerAlpha)) : 0,
                waitingStart: false,
              });
            }
          }

          for (let l = 0; l < 4; l++) {
            s.laneBounce[l] = Math.max(0, s.laneBounce[l] - dt * 5.8);
            s.laneGlow[l] = Math.max(0, s.laneGlow[l] - dt * 3.8);
          }
          s.flashAlpha = Math.max(0, s.flashAlpha - dt * 2.2);
          s.blackoutAlpha = Math.max(0, s.blackoutAlpha - dt * 2.4);
          s.lightningFlash = Math.max(0, s.lightningFlash - dt * 2.6);
          s.shakeMag = Math.max(0, s.shakeMag - dt * 28);

          for (let i = s.particles.length - 1; i >= 0; i--) {
            const p = s.particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 420 * dt;
            p.life -= dt;
            if (p.life <= 0) s.particles.splice(i, 1);
          }

          for (let i = s.ripples.length - 1; i >= 0; i--) {
            s.ripples[i].life -= dt;
            if (s.ripples[i].life <= 0) s.ripples.splice(i, 1);
          }

          for (let i = s.popups.length - 1; i >= 0; i--) {
            s.popups[i].life -= dt;
            if (s.popups[i].life <= 0) s.popups.splice(i, 1);
          }

          const shakeX = s.shakeMag > 0.2 ? (Math.random() - 0.5) * s.shakeMag * 2 : 0;
          const shakeY = s.shakeMag > 0.2 ? (Math.random() - 0.5) * s.shakeMag * 2 : 0;

          const scrollTime = currChart ? DIFFICULTY_CONFIGS[currChart.difficulty].scrollTime : 1.7;

          rendererRef.current.render(ctx, cw, ch, {
            time: s.worldTime,
            songTime: s.songTime - offset / 1000,
            scrollDistance: s.scrollDistance,
            scrollTime,
            bpm: currChart?.analysis.bpm ?? 132,
            biome: s.biome,
            prevBiome: s.prevBiome,
            biomeBlend: s.biomeBlend,
            flashAlpha: s.flashAlpha,
            blackoutAlpha: s.blackoutAlpha,
            lightningFlash: s.lightningFlash,
            gateProgress: s.gateProgress,
            showGate: s.showGate,
            laneCount,
            laneHeld: s.laneHeld,
            laneBounce: s.laneBounce,
            laneGlow: s.laneGlow,
            shakeX,
            shakeY,
            notes: currMode === 'DEMO' ? [] : s.notes,
            noteCursor: currMode === 'DEMO' ? 0 : s.noteCursor,
            noteSkin: propsRef.current.noteSkin,
            particles: s.particles,
            ripples: s.ripples,
            popups: s.popups,
            steps: s.steps,
            combo: s.combo,
            isDemoMode: currMode === 'DEMO',
            keyLabels: keyModeCfg.keyLabels,
            liteMode: isLite,
          });
        }
      }

      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      canvas?.removeEventListener('pointerdown', handlePointerDown);
      canvas?.removeEventListener('pointerup', handlePointerUp);
      canvas?.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [audioEngine]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full block cursor-pointer touch-none"
      aria-label="TravelBeat rhythm game canvas"
    />
  );
}
