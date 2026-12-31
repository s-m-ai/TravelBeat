import { BIOME_PALETTES, lerpColor } from './biomes';
import {
  NOTE_SKINS,
  type BeatNote,
  type BiomeId,
  type Judgment,
  type Lane,
  type NoteSkinConfig,
  type NoteSkinId,
} from '../types/game';

import cactusAssetUrl from '../assets/images/pixel_cactus_sprite_1798428071465.jpg';

const OUTLINE = '#141020';
const CACTUS_ASSET_URL = cactusAssetUrl;

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface HitRipple {
  lane: Lane;
  life: number;
  maxLife: number;
  color: string;
}

export interface JudgmentPopup {
  text: string;
  lane: Lane | -1;
  color: string;
  life: number;
  maxLife: number;
}

export interface RenderState {
  time: number;
  songTime: number;
  scrollDistance: number;
  scrollTime: number;
  bpm: number;
  biome: BiomeId;
  prevBiome: BiomeId;
  biomeBlend: number;
  flashAlpha: number;
  blackoutAlpha: number;
  lightningFlash: number;
  gateProgress: number;
  showGate: boolean;
  laneCount?: 2 | 3 | 4;
  laneHeld: boolean[];
  laneBounce: number[];
  laneGlow: number[];
  shakeX: number;
  shakeY: number;
  notes: BeatNote[];
  noteCursor?: number;
  noteSkin?: NoteSkinId;
  particles: Particle[];
  ripples: HitRipple[];
  popups: JudgmentPopup[];
  steps: number;
  combo: number;
  isDemoMode?: boolean;
  keyLabels?: string[];
  liteMode?: boolean;
}

const MAX_Z = 5.4;
const MIN_SCALE = 1 / (1 + MAX_Z);

type SupportedMapBiome =
  | 'charge_emerald'
  | 'desert_dunes'
  | 'ocean_breeze'
  | 'space_cosmos'
  | 'heaven_sanctuary';
type LaneRole = 'left' | 'mid' | 'right';

function normalizeMapBiome(biome: BiomeId): SupportedMapBiome {
  if (biome === 'desert_dunes') return 'desert_dunes';
  if (biome === 'ocean_breeze') return 'ocean_breeze';
  if (biome === 'space_cosmos') return 'space_cosmos';
  if (biome === 'heaven_sanctuary') return 'heaven_sanctuary';
  return 'charge_emerald';
}

export function getLaneOffsetFactor(lane: Lane, laneCount: 2 | 3 | 4): number {
  if (laneCount === 3) {
    return lane === 0 ? -0.64 : lane === 1 ? 0 : 0.64;
  }
  if (laneCount === 4) {
    return lane === 0 ? -0.72 : lane === 1 ? -0.24 : lane === 2 ? 0.24 : 0.72;
  }
  return lane === 0 ? -0.52 : 0.52;
}

function getLaneWidthScale(laneCount: 2 | 3 | 4): number {
  return laneCount === 4 ? 0.52 : laneCount === 3 ? 0.70 : 1.0;
}

function getLaneRole(lane: Lane, laneCount: 2 | 3 | 4): LaneRole {
  if (lane === 0) return 'left';
  if (lane === laneCount - 1) return 'right';
  return 'mid';
}

function getSkinColorsForRole(sk: NoteSkinConfig, role: LaneRole) {
  if (role === 'left') {
    return {
      top: sk.leftTop,
      front: sk.leftFront,
      activeTop: sk.leftActiveTop,
      ribbon: sk.leftRibbon,
      ribbonActive: sk.leftRibbonActive,
      ribbonShine: sk.leftRibbonShine,
      border: sk.leftBorder,
      padRgba: sk.leftPadRgba,
    };
  }
  if (role === 'mid') {
    return {
      top: sk.midTop,
      front: sk.midFront,
      activeTop: sk.midActiveTop,
      ribbon: sk.midRibbon,
      ribbonActive: sk.midRibbonActive,
      ribbonShine: sk.midRibbonShine,
      border: sk.midBorder,
      padRgba: sk.midPadRgba,
    };
  }
  return {
    top: sk.rightTop,
    front: sk.rightFront,
    activeTop: sk.rightActiveTop,
    ribbon: sk.rightRibbon,
    ribbonActive: sk.rightRibbonActive,
    ribbonShine: sk.rightRibbonShine,
    border: sk.rightBorder,
    padRgba: sk.rightPadRgba,
  };
}

// Precompute road slice colors per supported biome once at module load
const PRE_SLICES = 16;
const ROAD_SLICES: Record<SupportedMapBiome, { even: string[]; odd: string[] }> = {
  charge_emerald: { even: [], odd: [] },
  desert_dunes: { even: [], odd: [] },
  ocean_breeze: { even: [], odd: [] },
  space_cosmos: { even: [], odd: [] },
  heaven_sanctuary: { even: [], odd: [] },
};

(['charge_emerald', 'desert_dunes', 'ocean_breeze', 'space_cosmos', 'heaven_sanctuary'] as SupportedMapBiome[]).forEach((bId) => {
  const pal = BIOME_PALETTES[bId];
  for (let i = 0; i < PRE_SLICES; i++) {
    const u = Math.min(1, i / (PRE_SLICES - 2));
    ROAD_SLICES[bId].even.push(lerpColor(pal.roadBase, pal.fogColor, u * 0.42));
    ROAD_SLICES[bId].odd.push(lerpColor(pal.roadAlt, pal.fogColor, u * 0.42));
  }
});

function hashFloat(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Pre-baked offscreen note sprite dimensions
const NOTE_SPRITE_W = 160;
const NOTE_SPRITE_BH = 50;
const NOTE_SPRITE_DEPTH = 32;
const NOTE_SPRITE_H = NOTE_SPRITE_BH + NOTE_SPRITE_DEPTH + 10;
const NOTE_SPRITE_ANCHOR_Y = NOTE_SPRITE_BH + 5;

function createNoteSprite(
  skinId: NoteSkinId,
  role: LaneRole,
  isHold: boolean,
  activeHold: boolean
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = NOTE_SPRITE_W;
  c.height = NOTE_SPRITE_H;
  const g = c.getContext('2d');
  if (!g) return c;

  const sk = NOTE_SKINS[skinId] || NOTE_SKINS.classic;
  const rc = getSkinColorsForRole(sk, role);
  const padX = 6;
  const bw = NOTE_SPRITE_W - padX * 2;
  const cx = NOTE_SPRITE_W * 0.5;
  const ny = NOTE_SPRITE_ANCHOR_Y;
  const bh = NOTE_SPRITE_BH;
  const depth = NOTE_SPRITE_DEPTH;

  g.fillStyle = activeHold ? '#ffffff' : rc.front;
  g.fillRect(cx - bw * 0.5, ny, bw, depth);

  g.fillStyle = activeHold ? rc.activeTop : rc.top;
  g.strokeStyle = OUTLINE;
  g.lineWidth = 4;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(cx - bw * 0.44, ny - bh);
  g.lineTo(cx + bw * 0.44, ny - bh);
  g.lineTo(cx + bw * 0.5, ny);
  g.lineTo(cx - bw * 0.5, ny);
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeRect(cx - bw * 0.5, ny, bw, depth);

  const sqW = bw * 0.28;
  const sqH = bh * 0.46;
  g.fillStyle = '#ffffff';
  g.fillRect(cx - sqW * 0.5, ny - bh * 0.72, sqW, sqH);

  if (isHold) {
    g.fillStyle = rc.border;
    g.fillRect(cx - bw * 0.34, ny - bh * 0.22, bw * 0.68, Math.max(4, bh * 0.16));
  }

  return c;
}

export class WorldRenderer {
  private lastW = 0;
  private lastH = 0;
  private lastHitX = 0;
  private lastRoadHalfW = 160;
  private bgCacheByBiome = new Map<string, HTMLCanvasElement>();
  private noteSpritesBySkin = new Map<NoteSkinId, HTMLCanvasElement[]>();
  private popupSprites = new Map<string, HTMLCanvasElement>();
  private cactusSprites: [HTMLCanvasElement, HTMLCanvasElement] | null = null;
  private cactusLoadStarted = false;

  private tmpProj = { x: 0, y: 0, scale: 1, halfW: 150 };
  private visibleNotesBuf: BeatNote[] = [];
  private ribLeftX = new Float32Array(8);
  private ribRightX = new Float32Array(8);
  private ribPtsY = new Float32Array(8);
  private ribHalf = new Float32Array(8);

  private sliceX = new Float32Array(16);
  private sliceY = new Float32Array(16);
  private sliceHW = new Float32Array(16);
  private sliceS = new Float32Array(16);

  private ensureCactusSprites() {
    if (this.cactusLoadStarted || typeof Image === 'undefined') return;
    this.cactusLoadStarted = true;

    const img = new Image();
    img.onload = () => {
      const size = 96;
      const base = document.createElement('canvas');
      base.width = size;
      base.height = size;
      const g = base.getContext('2d');
      if (!g) return;

      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0, size, size);

      try {
        const imgData = g.getImageData(0, 0, size, size);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const gr = d[i + 1];
          const b = d[i + 2];
          const maxC = r > gr ? (r > b ? r : b) : gr > b ? gr : b;
          const minC = r < gr ? (r < b ? r : b) : gr < b ? gr : b;
          if (minC > 224 && maxC - minC < 24) {
            d[i + 3] = 0;
          } else if (minC > 196 && maxC - minC < 20) {
            d[i + 3] = Math.round(((228 - minC) / 32) * 255);
          }
        }
        g.putImageData(imgData, 0, 0);
      } catch {
        // ignore if canvas read is restricted
      }

      const flipped = document.createElement('canvas');
      flipped.width = size;
      flipped.height = size;
      const fg = flipped.getContext('2d');
      if (fg) {
        fg.imageSmoothingEnabled = false;
        fg.translate(size, 0);
        fg.scale(-1, 1);
        fg.drawImage(base, 0, 0);
      }

      this.cactusSprites = [base, flipped];
    };
    img.src = CACTUS_ASSET_URL;
  }

  private ensureNoteSprites(skinId: NoteSkinId): HTMLCanvasElement[] {
    let list = this.noteSpritesBySkin.get(skinId);
    if (!list) {
      // [0..2]=left(tap,hold,active), [3..5]=mid(tap,hold,active), [6..8]=right(tap,hold,active)
      const roles: LaneRole[] = ['left', 'mid', 'right'];
      list = [];
      for (const role of roles) {
        list.push(createNoteSprite(skinId, role, false, false));
        list.push(createNoteSprite(skinId, role, true, false));
        list.push(createNoteSprite(skinId, role, true, true));
      }
      this.noteSpritesBySkin.set(skinId, list);
    }
    return list;
  }

  private getPopupSprite(text: string, color: string): HTMLCanvasElement {
    const key = `${text}|${color}`;
    const existing = this.popupSprites.get(key);
    if (existing) return existing;

    const c = document.createElement('canvas');
    c.width = 180;
    c.height = 40;
    const g = c.getContext('2d');
    if (g) {
      g.font = '700 22px "Silkscreen", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 6;
      g.strokeStyle = OUTLINE;
      g.strokeText(text, 90, 20);
      g.fillStyle = color;
      g.fillText(text, 90, 20);
    }
    if (this.popupSprites.size > 24) {
      this.popupSprites.clear();
    }
    this.popupSprites.set(key, c);
    return c;
  }

  public getLayout(w: number, h: number) {
    const isPortrait = w < h;
    const horizonY = isPortrait ? h * 0.28 : h * 0.30;
    const hitY = isPortrait ? h * 0.74 : h * 0.78;
    const roadBaseHalfW = isPortrait
      ? Math.min(w * 0.45, Math.max(138, h * 0.24))
      : Math.min(w * 0.38, Math.max(160, h * 0.26));
    const laneOffset = roadBaseHalfW * 0.50;
    return { horizonY, hitY, roadBaseHalfW, laneOffset, isPortrait };
  }

  private ensureBgCache(biome: SupportedMapBiome, w: number, h: number): HTMLCanvasElement | null {
    const rw = Math.max(1, Math.round(w));
    const rh = Math.max(1, Math.round(h));
    const key = `${biome}_${rw}_${rh}`;
    const existing = this.bgCacheByBiome.get(key);
    if (existing) return existing;

    if (this.bgCacheByBiome.size >= 8) {
      this.bgCacheByBiome.clear();
    }

    const canvas = document.createElement('canvas');
    canvas.width = rw;
    canvas.height = rh;
    const bctx = canvas.getContext('2d', { alpha: false });
    if (!bctx) return null;

    const pal = BIOME_PALETTES[biome];
    const { horizonY } = this.getLayout(w, h);
    const isDesert = biome === 'desert_dunes';
    const isOcean = biome === 'ocean_breeze';
    const isSpace = biome === 'space_cosmos';
    const isHeaven = biome === 'heaven_sanctuary';

    const skyGrad = bctx.createLinearGradient(0, 0, 0, horizonY + 8);
    skyGrad.addColorStop(0, pal.skyTop);
    skyGrad.addColorStop(0.55, pal.skyMid);
    skyGrad.addColorStop(1, pal.skyHorizon);
    bctx.fillStyle = skyGrad;
    bctx.fillRect(0, 0, w, horizonY + 8);

    if (isHeaven) {
      // Golden radiant halo & sunbeams
      const hx = w * 0.5;
      const hy = horizonY * 0.56;
      const hr = Math.min(w, h) * 0.16;
      const hGlow = bctx.createRadialGradient(hx, hy, hr * 0.15, hx, hy, hr * 2.8);
      hGlow.addColorStop(0, 'rgba(255,255,255,0.95)');
      hGlow.addColorStop(0.35, 'rgba(253,224,71,0.45)');
      hGlow.addColorStop(1, 'rgba(254,249,195,0)');
      bctx.fillStyle = hGlow;
      bctx.beginPath();
      bctx.arc(hx, hy, hr * 2.8, 0, Math.PI * 2);
      bctx.fill();

      bctx.fillStyle = '#ffffff';
      bctx.beginPath();
      bctx.arc(hx, hy, hr * 0.58, 0, Math.PI * 2);
      bctx.fill();

      // Heavenly sunbeams
      bctx.fillStyle = 'rgba(254,240,138,0.16)';
      for (let i = 0; i < 3; i++) {
        const bx = w * (0.2 + i * 0.3);
        bctx.beginPath();
        bctx.moveTo(bx, 0);
        bctx.lineTo(bx + 56, 0);
        bctx.lineTo(bx - 130, horizonY + h * 0.45);
        bctx.lineTo(bx - 210, horizonY + h * 0.45);
        bctx.closePath();
        bctx.fill();
      }

      // Floating marble temple sanctuaries on left & right clouds
      const temples = [
        { cx: w * 0.17, baseY: horizonY - 8, scale: Math.max(0.7, Math.min(1.25, w / 920)) },
        { cx: w * 0.83, baseY: horizonY - 12, scale: Math.max(0.7, Math.min(1.25, w / 920)) },
      ];
      for (const t of temples) {
        const sc = t.scale;
        const tw = 74 * sc;
        // Cloud base under temple
        bctx.fillStyle = '#dbeafe';
        bctx.fillRect(Math.round(t.cx - tw * 0.72), Math.round(t.baseY + 2), Math.round(tw * 1.44), Math.round(12 * sc));
        bctx.fillStyle = '#ffffff';
        bctx.fillRect(Math.round(t.cx - tw * 0.62), Math.round(t.baseY - 4 * sc), Math.round(tw * 1.24), Math.round(12 * sc));

        // Golden plinth
        bctx.fillStyle = '#facc15';
        bctx.fillRect(Math.round(t.cx - tw * 0.46), Math.round(t.baseY - 8 * sc), Math.round(tw * 0.92), Math.round(5 * sc));

        // White marble columns
        const colH = 26 * sc;
        const colW = Math.max(4, Math.round(6 * sc));
        for (let cIdx = 0; cIdx < 4; cIdx++) {
          const pxCol = Math.round(t.cx - tw * 0.36 + cIdx * (tw * 0.24) - colW * 0.5);
          bctx.fillStyle = '#f8fafc';
          bctx.fillRect(pxCol, Math.round(t.baseY - 8 * sc - colH), colW, Math.round(colH));
          bctx.fillStyle = '#cbd5e1';
          bctx.fillRect(pxCol + colW - 2, Math.round(t.baseY - 8 * sc - colH), 2, Math.round(colH));
        }

        // Golden roof pediment
        bctx.fillStyle = '#eab308';
        bctx.beginPath();
        bctx.moveTo(t.cx - tw * 0.52, t.baseY - 8 * sc - colH);
        bctx.lineTo(t.cx, t.baseY - 22 * sc - colH);
        bctx.lineTo(t.cx + tw * 0.52, t.baseY - 8 * sc - colH);
        bctx.closePath();
        bctx.fill();
        bctx.fillStyle = '#fef08a';
        bctx.fillRect(Math.round(t.cx - tw * 0.46), Math.round(t.baseY - 10 * sc - colH), Math.round(tw * 0.92), Math.max(3, Math.round(4 * sc)));
      }

      // Soft distant cloud ridge along horizon
      bctx.fillStyle = '#ffffff';
      const cStep = Math.max(42, w / 10);
      for (let x = -cStep; x <= w + cStep; x += cStep) {
        const idx = Math.floor(x / cStep);
        const r = 14 + hashFloat(idx * 4.1 + 1.9) * 14;
        bctx.beginPath();
        bctx.arc(x + cStep * 0.5, horizonY + 2, r, Math.PI, 0);
        bctx.fill();
      }

      // Sea of clouds ground
      const cloudSea = bctx.createLinearGradient(0, horizonY, 0, h);
      cloudSea.addColorStop(0, '#e0f2fe');
      cloudSea.addColorStop(0.35, '#f8fafc');
      cloudSea.addColorStop(1, '#dbeafe');
      bctx.fillStyle = cloudSea;
      bctx.fillRect(0, horizonY, w, h - horizonY);

      // Fluffy cloud puffs & golden sparkles on sides
      for (let i = 0; i < 16; i++) {
        const pyC = horizonY + 14 + hashFloat(i * 6.7 + 1.1) * (h - horizonY - 32);
        const side = i % 2 === 0 ? 0.14 : 0.86;
        const pxC = w * (side + (hashFloat(i * 3.9) - 0.5) * 0.18);
        const cw = 22 + hashFloat(i * 5.1) * 28;
        bctx.fillStyle = '#bae6fd';
        bctx.fillRect(Math.round(pxC - cw * 0.5), Math.round(pyC + 4), Math.round(cw), 5);
        bctx.fillStyle = '#ffffff';
        bctx.fillRect(Math.round(pxC - cw * 0.42), Math.round(pyC), Math.round(cw * 0.84), 6);
        if (i % 3 === 0) {
          bctx.fillStyle = '#fde047';
          bctx.fillRect(Math.round(pxC), Math.round(pyC - 6), 3, 3);
        }
      }

      this.bgCacheByBiome.set(key, canvas);
      return canvas;
    }

    if (isSpace) {
      for (let i = 0; i < 55; i++) {
        const sx = Math.round(hashFloat(i * 13.7 + 1.2) * w);
        const sy = Math.round(hashFloat(i * 29.3 + 4.8) * (horizonY - 6));
        const sz = hashFloat(i * 7.1) > 0.78 ? 3 : 2;
        bctx.fillStyle =
          i % 7 === 0 ? '#a5f3fc' : i % 5 === 0 ? '#f0abfc' : i % 3 === 0 ? '#fef08a' : '#ffffff';
        bctx.fillRect(sx, sy, sz, sz);
      }

      const nebGrad = bctx.createRadialGradient(w * 0.3, horizonY * 0.45, 10, w * 0.3, horizonY * 0.45, w * 0.36);
      nebGrad.addColorStop(0, 'rgba(192,132,252,0.22)');
      nebGrad.addColorStop(0.6, 'rgba(56,189,248,0.1)');
      nebGrad.addColorStop(1, 'rgba(24,16,58,0)');
      bctx.fillStyle = nebGrad;
      bctx.fillRect(0, 0, w, horizonY);

      const px = w * 0.74;
      const py = horizonY * 0.44;
      const pr = Math.min(w, h) * 0.095;
      const pGlow = bctx.createRadialGradient(px, py, pr * 0.3, px, py, pr * 2.1);
      pGlow.addColorStop(0, 'rgba(168,85,247,0.45)');
      pGlow.addColorStop(1, 'rgba(168,85,247,0)');
      bctx.fillStyle = pGlow;
      bctx.beginPath();
      bctx.arc(px, py, pr * 2.1, 0, Math.PI * 2);
      bctx.fill();

      bctx.fillStyle = '#c084fc';
      bctx.beginPath();
      bctx.arc(px, py, pr, 0, Math.PI * 2);
      bctx.fill();

      bctx.fillStyle = '#7e22ce';
      bctx.fillRect(Math.round(px - pr * 0.7), Math.round(py - pr * 0.15), Math.round(pr * 1.4), Math.max(4, Math.round(pr * 0.25)));

      bctx.strokeStyle = '#67e8f9';
      bctx.lineWidth = Math.max(3, Math.round(pr * 0.18));
      bctx.beginPath();
      bctx.ellipse(px, py, pr * 1.85, pr * 0.42, -0.22, 0, Math.PI * 2);
      bctx.stroke();

      const mx = w * 0.18;
      const my = horizonY * 0.38;
      const mr = pr * 0.52;
      bctx.fillStyle = '#e0e7ff';
      bctx.beginPath();
      bctx.arc(mx, my, mr, 0, Math.PI * 2);
      bctx.fill();
      bctx.fillStyle = '#94a3b8';
      bctx.fillRect(Math.round(mx - mr * 0.45), Math.round(my - mr * 0.2), Math.max(3, Math.round(mr * 0.35)), Math.max(3, Math.round(mr * 0.35)));
      bctx.fillRect(Math.round(mx + mr * 0.15), Math.round(my + mr * 0.22), Math.max(2, Math.round(mr * 0.25)), Math.max(2, Math.round(mr * 0.25)));

      bctx.fillStyle = '#24174d';
      bctx.beginPath();
      bctx.moveTo(0, horizonY + 4);
      const stepSpace = Math.max(54, w / 7);
      for (let x = -stepSpace; x <= w + stepSpace; x += stepSpace) {
        const idx = Math.floor(x / stepSpace);
        const mh = 10 + hashFloat(idx * 6.3 + 1.5) * 20;
        bctx.lineTo(x + stepSpace * 0.5, horizonY - mh);
        bctx.lineTo(x + stepSpace, horizonY - mh * 0.3);
      }
      bctx.lineTo(w, horizonY + 4);
      bctx.closePath();
      bctx.fill();

      const spaceGround = bctx.createLinearGradient(0, horizonY, 0, h);
      spaceGround.addColorStop(0, pal.groundFar);
      spaceGround.addColorStop(0.4, pal.groundNear);
      spaceGround.addColorStop(1, '#1c1936');
      bctx.fillStyle = spaceGround;
      bctx.fillRect(0, horizonY, w, h - horizonY);

      for (let i = 0; i < 14; i++) {
        const pyC = horizonY + 14 + hashFloat(i * 5.9 + 2.1) * (h - horizonY - 30);
        const side = i % 2 === 0 ? 0.14 : 0.86;
        const pxC = w * (side + (hashFloat(i * 3.1) - 0.5) * 0.18);
        const cw = 16 + hashFloat(i * 4.7) * 24;
        bctx.fillStyle = '#120f24';
        bctx.fillRect(Math.round(pxC - cw * 0.5), Math.round(pyC), Math.round(cw), 5);
        bctx.fillStyle = '#3f3a66';
        bctx.fillRect(Math.round(pxC - cw * 0.38), Math.round(pyC + 5), Math.round(cw * 0.76), 2);
      }

      this.bgCacheByBiome.set(key, canvas);
      return canvas;
    }

    const sunX = isDesert ? w * 0.68 : isOcean ? w * 0.28 : w * 0.5;
    const sunY = isDesert ? horizonY - h * 0.06 : isOcean ? horizonY - h * 0.05 : horizonY - h * 0.01;
    const sunR = Math.min(w, h) * (isDesert || isOcean ? 0.11 : 0.14);
    const glow = bctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 2.2);
    glow.addColorStop(0, pal.sunGlow || '#9ef2cc');
    glow.addColorStop(
      1,
      isDesert ? 'rgba(253,230,138,0)' : isOcean ? 'rgba(186,230,253,0)' : 'rgba(158,242,204,0)'
    );
    bctx.fillStyle = glow;
    bctx.beginPath();
    bctx.arc(sunX, sunY, sunR * 2.2, 0, Math.PI * 2);
    bctx.fill();

    bctx.fillStyle = pal.sunColor || '#fffde0';
    bctx.beginPath();
    if (isDesert || isOcean) {
      bctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    } else {
      bctx.arc(sunX, sunY, sunR, Math.PI, 0);
    }
    bctx.fill();

    const clouds = isDesert
      ? [
          { fx: 0.20, fy: 0.34, cw: 96, ch: 20 },
          { fx: 0.82, fy: 0.28, cw: 84, ch: 18 },
        ]
      : [
          { fx: 0.16, fy: 0.36, cw: 100, ch: 24 },
          { fx: 0.78, fy: 0.32, cw: 112, ch: 26 },
          { fx: 0.56, fy: 0.48, cw: 80, ch: 18 },
        ];
    for (const c of clouds) {
      const cx = w * c.fx;
      const cy = horizonY * c.fy;
      const sc = Math.max(0.65, Math.min(1.25, w / 900));
      const cw = c.cw * sc;
      const ch = c.ch * sc;
      bctx.fillStyle = pal.cloudShade;
      bctx.fillRect(Math.round(cx - cw * 0.5), Math.round(cy + ch * 0.25), Math.round(cw), Math.round(ch * 0.65));
      bctx.fillStyle = pal.cloudColor;
      bctx.fillRect(Math.round(cx - cw * 0.44), Math.round(cy), Math.round(cw * 0.88), Math.round(ch * 0.72));
      bctx.fillRect(Math.round(cx - cw * 0.24), Math.round(cy - ch * 0.4), Math.round(cw * 0.48), Math.round(ch * 0.58));
    }

    bctx.fillStyle = isDesert ? 'rgba(255,248,210,0.09)' : 'rgba(255,255,255,0.10)';
    for (let i = 0; i < 2; i++) {
      const bx = w * (0.25 + i * 0.45);
      bctx.beginPath();
      bctx.moveTo(bx, 0);
      bctx.lineTo(bx + 70, 0);
      bctx.lineTo(bx - 120, horizonY + h * 0.45);
      bctx.lineTo(bx - 210, horizonY + h * 0.45);
      bctx.closePath();
      bctx.fill();
    }

    if (isOcean) {
      bctx.fillStyle = '#0d9488';
      const islands = [
        { fx: 0.14, rx: w * 0.14, rh: 18 },
        { fx: 0.82, rx: w * 0.17, rh: 22 },
      ];
      for (const isl of islands) {
        bctx.beginPath();
        bctx.moveTo(w * isl.fx - isl.rx, horizonY + 2);
        bctx.lineTo(w * isl.fx - isl.rx * 0.25, horizonY - isl.rh);
        bctx.lineTo(w * isl.fx + isl.rx * 0.35, horizonY - isl.rh * 0.72);
        bctx.lineTo(w * isl.fx + isl.rx, horizonY + 2);
        bctx.closePath();
        bctx.fill();
      }
      bctx.fillStyle = '#0369a1';
      bctx.fillRect(0, horizonY - 2, w, 4);
    } else if (isDesert) {
      bctx.fillStyle = '#d99a4a';
      bctx.beginPath();
      bctx.moveTo(0, horizonY + 4);
      const stepBack = Math.max(70, w / 6);
      for (let x = -stepBack; x <= w + stepBack; x += stepBack) {
        const idx = Math.floor(x / stepBack);
        const dh = 14 + hashFloat(idx * 3.1 + 7) * 26;
        bctx.lineTo(x + stepBack * 0.42, horizonY - dh);
        bctx.lineTo(x + stepBack, horizonY - dh * 0.35);
      }
      bctx.lineTo(w, horizonY + 4);
      bctx.closePath();
      bctx.fill();

      bctx.fillStyle = '#c98738';
      bctx.beginPath();
      bctx.moveTo(0, horizonY + 4);
      const stepFront = Math.max(60, w / 5);
      for (let x = -stepFront; x <= w + stepFront; x += stepFront) {
        const idx = Math.floor(x / stepFront);
        const dh = 10 + hashFloat(idx * 5.7 + 2) * 18;
        bctx.lineTo(x + stepFront * 0.55, horizonY - dh);
        bctx.lineTo(x + stepFront, horizonY - 2);
      }
      bctx.lineTo(w, horizonY + 4);
      bctx.closePath();
      bctx.fill();
    } else {
      bctx.fillStyle = '#53b888';
      bctx.beginPath();
      bctx.moveTo(0, horizonY + 4);
      const hillStep = Math.max(48, w / 8);
      for (let x = -hillStep; x <= w + hillStep; x += hillStep) {
        const idx = Math.floor(x / hillStep);
        const hh = 12 + hashFloat(idx * 4.3) * 18;
        bctx.lineTo(x, horizonY - hh);
        bctx.lineTo(x + hillStep * 0.6, horizonY - hh * 0.75);
      }
      bctx.lineTo(w, horizonY + 4);
      bctx.closePath();
      bctx.fill();
    }

    if (isOcean) {
      const seaGrad = bctx.createLinearGradient(0, horizonY, 0, h);
      seaGrad.addColorStop(0, '#0284c7');
      seaGrad.addColorStop(0.45, '#06b6d4');
      seaGrad.addColorStop(1, '#22d3ee');
      bctx.fillStyle = seaGrad;
      bctx.fillRect(0, horizonY, w, h - horizonY);

      bctx.fillStyle = 'rgba(255,255,255,0.42)';
      for (let i = 0; i < 16; i++) {
        const py = horizonY + 12 + hashFloat(i * 4.7 + 1.3) * (h - horizonY - 28);
        const spread = 0.08 + ((py - horizonY) / Math.max(1, h - horizonY)) * 0.22;
        const side = i % 2 === 0 ? 0.14 : 0.82;
        const px = w * (side + (hashFloat(i * 8.1) - 0.5) * spread);
        const pw = 10 + hashFloat(i * 2.3) * 18;
        bctx.fillRect(Math.round(px), Math.round(py), Math.round(pw), 3);
      }

      const boats = [
        { x: w * 0.18, y: horizonY + 8, s: 1 },
        { x: w * 0.86, y: horizonY + 14, s: 1.2 },
      ];
      for (const bt of boats) {
        bctx.fillStyle = '#fef3c7';
        bctx.fillRect(Math.round(bt.x), Math.round(bt.y - 12 * bt.s), Math.round(2 * bt.s), Math.round(12 * bt.s));
        bctx.beginPath();
        bctx.moveTo(bt.x + 2 * bt.s, bt.y - 12 * bt.s);
        bctx.lineTo(bt.x + 11 * bt.s, bt.y - 3 * bt.s);
        bctx.lineTo(bt.x + 2 * bt.s, bt.y - 3 * bt.s);
        bctx.closePath();
        bctx.fill();
        bctx.fillStyle = '#78350f';
        bctx.fillRect(Math.round(bt.x - 4 * bt.s), Math.round(bt.y - 2 * bt.s), Math.round(16 * bt.s), Math.round(4 * bt.s));
      }
    } else if (isDesert) {
      const sandGrad = bctx.createLinearGradient(0, horizonY, 0, h);
      sandGrad.addColorStop(0, pal.groundFar);
      sandGrad.addColorStop(0.32, pal.groundNear);
      sandGrad.addColorStop(1, '#efc67d');
      bctx.fillStyle = sandGrad;
      bctx.fillRect(0, horizonY, w, h - horizonY);
    } else {
      bctx.fillStyle = pal.groundNear;
      bctx.fillRect(0, horizonY, w, h - horizonY);
    }

    this.bgCacheByBiome.set(key, canvas);
    return canvas;
  }

  public project(
    u: number,
    w: number,
    h: number,
    curvePhase: number,
    curveAmp: number
  ): { x: number; y: number; scale: number; halfW: number } {
    const { horizonY, hitY, roadBaseHalfW } = this.getLayout(w, h);
    const clampedU = u < -0.15 ? -0.15 : u;
    const z = 1 + clampedU * MAX_Z;
    const safeZ = z < 0.55 ? 0.55 : z;
    const scale = 1 / safeZ;
    const norm = (scale - MIN_SCALE) / (1 - MIN_SCALE);
    const y = horizonY + (hitY - horizonY) * norm;

    let x = w * 0.5;
    if (curveAmp > 0.01 && clampedU > 0) {
      const wave =
        Math.sin(clampedU * 2.4 + curvePhase) * 0.82 +
        Math.sin(clampedU * 1.15 - curvePhase * 0.55) * 0.32;
      x += wave * clampedU * clampedU * curveAmp * Math.min(w * 0.22, roadBaseHalfW * 1.35);
    }

    const p = this.tmpProj;
    p.x = x;
    p.y = y;
    p.scale = scale;
    p.halfW = roadBaseHalfW * scale;
    return p;
  }

  private drawEnvironmentPass(
    ctx: CanvasRenderingContext2D,
    biome: SupportedMapBiome,
    w: number,
    h: number,
    horizonY: number,
    scrollDistance: number,
    curvePhase: number,
    curveAmp: number,
    laneCount: 2 | 3 | 4,
    lite: boolean
  ) {
    const bgCanvas = this.ensureBgCache(biome, w, h);
    if (bgCanvas) {
      ctx.drawImage(bgCanvas, 0, 0, w, h);
    }

    const numSlices = lite ? 10 : 12;
    const denom = numSlices - 2;
    const stripeBase = Math.floor(scrollDistance * 2.0);
    const pal = BIOME_PALETTES[biome];
    const slices = ROAD_SLICES[biome];

    for (let i = 0; i < numSlices; i++) {
      const uNear = i / denom;
      const pN = this.project(uNear, w, h, curvePhase, curveAmp);
      this.sliceX[i] = pN.x;
      this.sliceY[i] = pN.y;
      this.sliceHW[i] = pN.halfW;
      this.sliceS[i] = pN.scale;
    }

    for (let i = numSlices - 2; i >= 0; i--) {
      const nY = this.sliceY[i];
      if (nY < horizonY - 1) continue;
      const fX = this.sliceX[i + 1];
      const fY = this.sliceY[i + 1];
      const fHW = this.sliceHW[i + 1];
      const nX = this.sliceX[i];
      const nHW = this.sliceHW[i];

      const isAlt = ((i + stripeBase) & 1) === 0;
      const cIdx = i < PRE_SLICES ? i : PRE_SLICES - 1;
      ctx.fillStyle = isAlt ? slices.even[cIdx] : slices.odd[cIdx];
      ctx.beginPath();
      ctx.moveTo(fX - fHW, fY);
      ctx.lineTo(fX + fHW, fY);
      ctx.lineTo(nX + nHW, nY + 1);
      ctx.lineTo(nX - nHW, nY + 1);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = pal.roadEdge;
    ctx.beginPath();
    for (let i = numSlices - 1; i >= 0; i--) {
      const px = this.sliceX[i] - this.sliceHW[i] - (7 * this.sliceS[i] + 1);
      if (i === numSlices - 1) ctx.moveTo(px, this.sliceY[i]);
      else ctx.lineTo(px, this.sliceY[i]);
    }
    for (let i = 0; i < numSlices; i++) {
      ctx.lineTo(this.sliceX[i] - this.sliceHW[i], this.sliceY[i]);
    }
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    for (let i = numSlices - 1; i >= 0; i--) {
      const px = this.sliceX[i] + this.sliceHW[i];
      if (i === numSlices - 1) ctx.moveTo(px, this.sliceY[i]);
      else ctx.lineTo(px, this.sliceY[i]);
    }
    for (let i = 0; i < numSlices; i++) {
      ctx.lineTo(this.sliceX[i] + this.sliceHW[i] + (7 * this.sliceS[i] + 1), this.sliceY[i]);
    }
    ctx.closePath();
    ctx.fill();

    // Draw divider lines matching laneCount (2=1 line, 3=2 lines, 4=3 lines)
    const dividers =
      laneCount === 3 ? [-0.33, 0.33] : laneCount === 4 ? [-0.48, 0, 0.48] : [0];
    ctx.fillStyle = pal.roadLine;
    for (let d = 0; d < dividers.length; d++) {
      const divFrac = dividers[d];
      ctx.beginPath();
      for (let i = numSlices - 1; i >= 0; i--) {
        const cx = this.sliceX[i] + this.sliceHW[i] * divFrac;
        const lw = 2.2 * this.sliceS[i] + 0.7;
        if (i === numSlices - 1) ctx.moveTo(cx - lw, this.sliceY[i]);
        else ctx.lineTo(cx - lw, this.sliceY[i]);
      }
      for (let i = 0; i < numSlices; i++) {
        const cx = this.sliceX[i] + this.sliceHW[i] * divFrac;
        const lw = 2.2 * this.sliceS[i] + 0.7;
        ctx.lineTo(cx + lw, this.sliceY[i]);
      }
      ctx.closePath();
      ctx.fill();
    }

    const hitX = this.sliceX[0];
    const hitY = this.sliceY[0];
    const hitHW = this.sliceHW[0];

    ctx.fillStyle = pal.roadBase;
    ctx.fillRect(hitX - hitHW, hitY, hitHW * 2, h - hitY + 4);
    ctx.fillStyle = pal.roadEdge;
    ctx.fillRect(hitX - hitHW - 8, hitY, 8, h - hitY + 4);
    ctx.fillRect(hitX + hitHW, hitY, 8, h - hitY + 4);
    ctx.fillStyle = pal.roadLine;
    for (let d = 0; d < dividers.length; d++) {
      ctx.fillRect(hitX + hitHW * dividers[d] - 2.5, hitY, 5, h - hitY + 4);
    }

    if (biome === 'desert_dunes') {
      this.drawDesertCacti(ctx, w, h, scrollDistance, curvePhase, curveAmp, lite);
    }
  }

  private drawDesertCacti(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scrollDistance: number,
    curvePhase: number,
    curveAmp: number,
    lite: boolean
  ) {
    this.ensureCactusSprites();
    if (!this.cactusSprites) return;

    const spacing = 0.25;
    const phase = scrollDistance * 0.16;
    const firstIdx = Math.floor(phase / spacing);
    const count = lite ? 3 : 4;

    for (let k = count - 1; k >= 0; k--) {
      const slot = firstIdx + k;
      const u = (slot * spacing - phase) + 0.04;
      if (u < 0.02 || u > 0.96) continue;

      const p = this.project(u, w, h, curvePhase, curveAmp);
      const side = hashFloat(slot * 3.7 + 1.1) > 0.5 ? 1 : -1;
      const lateral = 1.46 + hashFloat(slot * 7.3 + 4.2) * 0.72;
      const cx = p.x + side * p.halfW * lateral;
      const sizeMul = 0.85 + hashFloat(slot * 9.1 + 2.5) * 0.35;
      const spriteSize = Math.max(24, p.halfW * 0.62 * sizeMul);
      const sprite = this.cactusSprites[side > 0 ? 0 : 1];

      ctx.fillStyle = 'rgba(107,77,46,0.28)';
      ctx.fillRect(
        cx - spriteSize * 0.28,
        p.y - spriteSize * 0.04,
        spriteSize * 0.56,
        Math.max(3, spriteSize * 0.1)
      );

      ctx.drawImage(sprite, cx - spriteSize * 0.5, p.y - spriteSize * 0.92, spriteSize, spriteSize);
    }
  }

  public render(ctx: CanvasRenderingContext2D, w: number, h: number, state: RenderState) {
    this.lastW = w;
    this.lastH = h;

    const mapBiome = normalizeMapBiome(state.biome);
    const prevMapBiome = normalizeMapBiome(state.prevBiome);
    const skinId: NoteSkinId = state.noteSkin ?? 'classic';
    const laneCount: 2 | 3 | 4 = state.laneCount ?? 2;

    const lite = Boolean(state.liteMode);
    const { horizonY, roadBaseHalfW } = this.getLayout(w, h);
    const curvePhase = state.scrollDistance * 0.19;
    const curveAmp = lite ? 0.62 : 0.78;
    const beatDur = 60 / Math.max(60, state.bpm);
    const beatPulse = lite ? 0 : Math.pow(1 - ((state.time % beatDur) / beatDur), 3);

    const isTransitioning = state.biomeBlend < 0.999 && prevMapBiome !== mapBiome;
    if (isTransitioning) {
      this.drawEnvironmentPass(
        ctx,
        prevMapBiome,
        w,
        h,
        horizonY,
        state.scrollDistance,
        curvePhase,
        curveAmp,
        laneCount,
        lite
      );

      const t = 1 - Math.pow(1 - Math.max(0, Math.min(1, state.biomeBlend)), 3);
      const wipeY = -24 + (h + 64) * t;
      const waveAmp = (1 - Math.abs(t * 2 - 1)) * 18 + 6;
      const waveSegs = lite ? 5 : 8;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, wipeY);
      for (let i = waveSegs; i >= 0; i--) {
        const px = (w * i) / waveSegs;
        const py = wipeY + Math.sin(i * 1.15 + state.time * 12) * waveAmp;
        ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.clip();

      this.drawEnvironmentPass(
        ctx,
        mapBiome,
        w,
        h,
        horizonY,
        state.scrollDistance,
        curvePhase,
        curveAmp,
        laneCount,
        lite
      );
      ctx.restore();

      ctx.save();
      ctx.strokeStyle =
        mapBiome === 'desert_dunes'
          ? '#fde047'
          : mapBiome === 'ocean_breeze'
          ? '#38bdf8'
          : mapBiome === 'space_cosmos'
          ? '#e879f9'
          : mapBiome === 'heaven_sanctuary'
          ? '#fef08a'
          : '#6ee7b7';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let i = 0; i <= waveSegs; i++) {
        const px = (w * i) / waveSegs;
        const py = wipeY + Math.sin(i * 1.15 + state.time * 12) * waveAmp;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    } else {
      this.drawEnvironmentPass(
        ctx,
        mapBiome,
        w,
        h,
        horizonY,
        state.scrollDistance,
        curvePhase,
        curveAmp,
        laneCount,
        lite
      );
    }

    const pHitObj = this.project(0, w, h, curvePhase, curveAmp);
    const hitX = pHitObj.x;
    const hitY = pHitObj.y;
    this.lastHitX = hitX;
    this.lastRoadHalfW = roadBaseHalfW;

    this.drawHitPads(
      ctx,
      hitX,
      hitY,
      roadBaseHalfW,
      laneCount,
      state.laneHeld,
      state.laneGlow,
      state.laneBounce,
      beatPulse,
      skinId,
      state.keyLabels,
      state.isDemoMode
    );

    if (!lite && state.ripples.length > 0) {
      this.drawHitRipples(ctx, hitX, hitY, roadBaseHalfW, laneCount, state.ripples);
    }

    if (state.notes.length > 0) {
      this.drawNotes(ctx, w, h, curvePhase, curveAmp, state, skinId, laneCount);
    }

    if (state.particles.length > 0) {
      this.drawParticles(ctx, state.particles, lite);
    }

    if (!state.isDemoMode) {
      const stepsY =
        laneCount === 3 ? hitY + roadBaseHalfW * 0.25 : hitY + roadBaseHalfW * 0.02;
      this.drawCenterSteps(ctx, hitX, stepsY, state.steps, state.combo, roadBaseHalfW);
    }

    if (state.popups.length > 0) {
      this.drawPopups(ctx, hitX, hitY, roadBaseHalfW, laneCount, state.popups);
    }

    if (state.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.32, state.flashAlpha)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawHitPads(
    ctx: CanvasRenderingContext2D,
    cx: number,
    hitY: number,
    roadHalfW: number,
    laneCount: 2 | 3 | 4,
    laneHeld: boolean[],
    laneGlow: number[],
    laneBounce: number[],
    beatPulse: number,
    skinId: NoteSkinId,
    keyLabels: string[] = ['D', 'K'],
    isDemo = false
  ) {
    const sk = NOTE_SKINS[skinId] || NOTE_SKINS.classic;
    const wScale = getLaneWidthScale(laneCount);
    const padHalfWTop = roadHalfW * 0.36 * wScale;
    const padHalfWBot = roadHalfW * 0.43 * wScale;
    const padHalfH = roadHalfW * 0.18;

    for (let l = 0; l < laneCount; l++) {
      const lane = l as Lane;
      const role = getLaneRole(lane, laneCount);
      const rc = getSkinColorsForRole(sk, role);
      const px = cx + roadHalfW * getLaneOffsetFactor(lane, laneCount);
      const glow = Math.max(laneHeld[lane] ? 0.95 : 0, laneGlow[lane] ?? 0);
      const py = hitY + (laneHeld[lane] ? 4 : 0) + (laneBounce[lane] ?? 0) * 2.5;

      ctx.beginPath();
      ctx.moveTo(px - padHalfWTop, py - padHalfH);
      ctx.lineTo(px + padHalfWTop, py - padHalfH);
      ctx.lineTo(px + padHalfWBot, py + padHalfH);
      ctx.lineTo(px - padHalfWBot, py + padHalfH);
      ctx.closePath();

      ctx.fillStyle =
        glow > 0.15
          ? `rgba(${rc.padRgba},${0.48 + glow * 0.35})`
          : `rgba(26,21,39,${0.66 + beatPulse * 0.08})`;
      ctx.fill();

      ctx.lineWidth = laneCount === 4 ? 3.5 : 4.5;
      ctx.strokeStyle = OUTLINE;
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.strokeStyle = glow > 0.25 ? '#ffffff' : rc.activeTop;
      ctx.stroke();

      if (!isDemo) {
        const fontSize = Math.max(
          10,
          Math.round(roadHalfW * (laneCount === 4 ? 0.068 : laneCount === 3 ? 0.075 : 0.085))
        );
        ctx.font = `700 ${fontSize}px "Silkscreen", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = glow > 0.25 ? '#ffffff' : 'rgba(248,250,252,0.85)';
        ctx.fillText(keyLabels[lane] ?? '', px, py);
      }
    }
  }

  private drawHitRipples(
    ctx: CanvasRenderingContext2D,
    cx: number,
    hitY: number,
    roadHalfW: number,
    laneCount: 2 | 3 | 4,
    ripples: HitRipple[]
  ) {
    const wScale = getLaneWidthScale(laneCount);
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i];
      const p = 1 - r.life / r.maxLife;
      const rx = cx + roadHalfW * getLaneOffsetFactor(r.lane, laneCount);
      const radX = roadHalfW * (0.28 + p * 0.34) * wScale;
      const radY = roadHalfW * (0.12 + p * 0.15);

      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, (1 - p) * 0.72);
      ctx.lineWidth = 2.5;
      ctx.strokeRect(rx - radX, hitY - radY, radX * 2, radY * 2);
    }
    ctx.globalAlpha = 1;
  }

  private drawNotes(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    curvePhase: number,
    curveAmp: number,
    state: RenderState,
    skinId: NoteSkinId,
    laneCount: 2 | 3 | 4
  ) {
    const { scrollTime, songTime, notes } = state;
    const lite = Boolean(state.liteMode);
    const maxVisible = lite ? 12 : 16;
    const startIdx = Math.max(0, state.noteCursor ?? 0);

    const visible = this.visibleNotesBuf;
    visible.length = 0;

    for (let i = startIdx; i < notes.length; i++) {
      const n = notes[i];
      if (n.hit && !n.holding) continue;
      if (n.holdCompleted || n.holdBroken || n.missed) continue;

      const headU = (n.time - songTime) / scrollTime;
      if (headU > 1.0) break;

      const tailU = (n.time + n.duration - songTime) / scrollTime;
      if (n.duration > 0.04 ? tailU < -0.02 : headU < -0.035) continue;

      visible.push(n);
      if (visible.length >= maxVisible) break;
    }

    if (visible.length === 0) return;

    const sprites = this.ensureNoteSprites(skinId);
    const spriteBodyScale = NOTE_SPRITE_W / (NOTE_SPRITE_W - 12);
    const spriteAnchorRatio = NOTE_SPRITE_ANCHOR_Y / NOTE_SPRITE_H;
    const wScale = getLaneWidthScale(laneCount);

    for (let i = visible.length - 1; i >= 0; i--) {
      const n = visible[i];
      const role = getLaneRole(n.lane, laneCount);
      const roleIdx = role === 'left' ? 0 : role === 'mid' ? 1 : 2;
      const isHold = n.duration > 0.04;
      const activeHold = Boolean(n.holding && !n.holdCompleted && !n.holdBroken);
      const rawHeadU = (n.time - songTime) / scrollTime;
      const headU = activeHold ? 0 : rawHeadU;
      const tailU = (n.time + n.duration - songTime) / scrollTime;

      if (isHold) {
        this.drawHoldRibbon(
          ctx,
          w,
          h,
          curvePhase,
          curveAmp,
          n.lane,
          laneCount,
          role,
          headU < 0 ? 0 : headU,
          tailU > 1 ? 1 : tailU,
          activeHold,
          lite,
          skinId
        );
      }

      if (headU <= 1.0 && headU >= -0.035) {
        const p = this.project(headU, w, h, curvePhase, curveAmp);
        const nx = p.x + p.halfW * getLaneOffsetFactor(n.lane, laneCount);
        const ny = p.y;
        const bw = p.halfW * 0.72 * wScale;
        const drawW = bw * spriteBodyScale;
        const drawH = drawW * (NOTE_SPRITE_H / NOTE_SPRITE_W);

        const stateIdx = activeHold ? 2 : isHold ? 1 : 0;
        const spriteIdx = roleIdx * 3 + stateIdx;

        ctx.drawImage(
          sprites[spriteIdx],
          nx - drawW * 0.5,
          ny - drawH * spriteAnchorRatio,
          drawW,
          drawH
        );
      }
    }
  }

  private drawHoldRibbon(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    curvePhase: number,
    curveAmp: number,
    lane: Lane,
    laneCount: 2 | 3 | 4,
    role: LaneRole,
    startU: number,
    endU: number,
    activeHold: boolean,
    lite: boolean,
    skinId: NoteSkinId
  ) {
    if (endU <= startU + 0.01) return;
    const sk = NOTE_SKINS[skinId] || NOTE_SKINS.classic;
    const rc = getSkinColorsForRole(sk, role);
    const segs = lite ? 2 : 3;
    const offFrac = getLaneOffsetFactor(lane, laneCount);
    const wScale = getLaneWidthScale(laneCount);

    for (let s = 0; s <= segs; s++) {
      const u = startU + ((endU - startU) * s) / segs;
      const p = this.project(u, w, h, curvePhase, curveAmp);
      const cx = p.x + p.halfW * offFrac;
      const r = p.halfW * 0.19 * wScale;
      this.ribLeftX[s] = cx - r;
      this.ribRightX[s] = cx + r;
      this.ribPtsY[s] = p.y;
      this.ribHalf[s] = r;
    }

    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(this.ribLeftX[0] - 2, this.ribPtsY[0]);
    for (let i = 1; i <= segs; i++) ctx.lineTo(this.ribLeftX[i] - 2, this.ribPtsY[i]);
    for (let i = segs; i >= 0; i--) ctx.lineTo(this.ribRightX[i] + 2, this.ribPtsY[i]);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = activeHold ? rc.ribbonActive : rc.ribbon;
    ctx.beginPath();
    ctx.moveTo(this.ribLeftX[0], this.ribPtsY[0]);
    for (let i = 1; i <= segs; i++) ctx.lineTo(this.ribLeftX[i], this.ribPtsY[i]);
    for (let i = segs; i >= 0; i--) ctx.lineTo(this.ribRightX[i], this.ribPtsY[i]);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = activeHold ? '#ffffff' : rc.ribbonShine;
    ctx.beginPath();
    ctx.moveTo(this.ribLeftX[0] + this.ribHalf[0] * 0.58, this.ribPtsY[0]);
    for (let i = 1; i <= segs; i++) ctx.lineTo(this.ribLeftX[i] + this.ribHalf[i] * 0.58, this.ribPtsY[i]);
    for (let i = segs; i >= 0; i--) ctx.lineTo(this.ribRightX[i] - this.ribHalf[i] * 0.58, this.ribPtsY[i]);
    ctx.closePath();
    ctx.fill();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[], lite: boolean) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const alpha = p.life / p.maxLife;
      ctx.globalAlpha = alpha > 0 ? alpha : 0;
      ctx.fillStyle = p.color;
      const sz = p.size * (0.6 + alpha * 0.4);
      ctx.fillRect(p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      if (!lite) {
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawCenterSteps(
    ctx: CanvasRenderingContext2D,
    cx: number,
    y: number,
    steps: number,
    combo: number,
    roadHalfW: number
  ) {
    const numSize = Math.max(16, Math.round(roadHalfW * 0.12));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `700 ${numSize}px "Silkscreen", monospace`;
    ctx.fillStyle = OUTLINE;
    ctx.fillText(String(steps), cx + 2, y - numSize * 0.16 + 2);
    ctx.fillStyle = combo >= 20 ? '#fde047' : '#fbbf24';
    ctx.fillText(String(steps), cx, y - numSize * 0.16);

    ctx.font = `700 ${Math.max(9, Math.round(numSize * 0.42))}px "Silkscreen", sans-serif`;
    ctx.fillStyle = OUTLINE;
    ctx.fillText('STEPS', cx + 1.5, y + numSize * 0.54 + 1.5);
    ctx.fillStyle = '#fef3c7';
    ctx.fillText('STEPS', cx, y + numSize * 0.54);
  }

  private drawPopups(
    ctx: CanvasRenderingContext2D,
    cx: number,
    hitY: number,
    roadHalfW: number,
    laneCount: 2 | 3 | 4,
    popups: JudgmentPopup[]
  ) {
    const targetH = Math.max(20, Math.round(roadHalfW * (laneCount === 4 ? 0.12 : 0.15)));
    const targetW = targetH * (180 / 40);

    for (let i = 0; i < popups.length; i++) {
      const pop = popups[i];
      const progress = 1 - pop.life / pop.maxLife;
      const py = hitY - roadHalfW * 0.34 - progress * 24;
      const px =
        pop.lane === -1
          ? cx
          : cx + roadHalfW * getLaneOffsetFactor(pop.lane, laneCount);

      const sprite = this.getPopupSprite(pop.text, pop.color);
      ctx.globalAlpha = Math.max(0, 1 - progress * progress);
      ctx.drawImage(sprite, px - targetW * 0.5, py - targetH * 0.5, targetW, targetH);
    }
    ctx.globalAlpha = 1;
  }

  public getLastSize() {
    return { w: this.lastW, h: this.lastH };
  }

  public getLaneAtScreenX(screenX: number, laneCount: 2 | 3 | 4): Lane {
    const cx = this.lastHitX || this.lastW * 0.5;
    const hw = this.lastRoadHalfW || 160;
    let bestLane: Lane = 0;
    let bestDist = Infinity;
    for (let l = 0; l < laneCount; l++) {
      const lane = l as Lane;
      const px = cx + hw * getLaneOffsetFactor(lane, laneCount);
      const d = Math.abs(screenX - px);
      if (d < bestDist) {
        bestDist = d;
        bestLane = lane;
      }
    }
    return bestLane;
  }
}

export function judgmentColor(j: Judgment): string {
  if (j === 'PERFECT') return '#fde047';
  if (j === 'GREAT') return '#86efac';
  if (j === 'GOOD') return '#7dd3fc';
  return '#f87171';
}
