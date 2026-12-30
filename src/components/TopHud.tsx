import { memo, useMemo } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot } from '../game/GameCanvas';
import type { PlayableChart } from '../types/game';

interface TopHudProps {
  chart: PlayableChart;
  hud: HudSnapshot;
  muted: boolean;
  paused: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onExitHome: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

// Static memoized 40-bar SVG waveform — only the parent clipPath updates during playback!
const WaveformBarsSvg = memo(function WaveformBarsSvg({
  waveform,
  fill,
  opacity = 1,
}: {
  waveform: number[];
  fill: string;
  opacity?: number;
}) {
  const rects = useMemo(() => {
    const count = 40;
    const step = Math.max(1, waveform.length / count);
    const out: Array<{ x: number; y: number; h: number }> = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.min(waveform.length - 1, Math.floor(i * step));
      const amp = Math.max(0.2, Math.min(1, waveform[idx] ?? 0.5));
      const h = amp * 16;
      out.push({ x: i * 4.8, y: (18 - h) / 2, h });
    }
    return out;
  }, [waveform]);

  return (
    <svg className="h-full w-full" viewBox="0 0 192 18" preserveAspectRatio="none" aria-hidden="true">
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={3} height={r.h} fill={fill} opacity={opacity} />
      ))}
    </svg>
  );
});

export default function TopHud({
  chart,
  hud,
  muted,
  paused,
  onToggleMute,
  onTogglePause,
}: TopHudProps) {
  const progressPct = Math.max(0, Math.min(100, Math.round(hud.progress * 1000) / 10));

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col items-center px-2 pt-1.5 sm:px-3 sm:pt-2.5">
      <div className="flex w-full max-w-5xl items-start justify-between gap-2">
        {/* Compact Score & Accuracy (visible on tablet/landscape phones >= 560px) */}
        <div className="hidden min-[560px]:flex min-w-[104px] flex-col items-start border-2 border-[#141020] bg-[#1b1629]/95 px-2.5 py-1">
          <span className="font-pixel text-[9px] tracking-wider text-amber-300">SCORE</span>
          <span className="font-mono text-sm sm:text-base font-bold leading-tight text-white tabular-nums">
            {hud.score.toLocaleString()}
          </span>
          <span className="font-mono text-[10px] text-slate-300 tabular-nums">
            {hud.accuracy.toFixed(1)}% · {hud.combo}x
          </span>
        </div>

        {/* Ultra-lightweight Framed Song Banner */}
        <div className="flex w-full max-w-sm sm:max-w-md flex-col items-center border-[3px] border-[#141020] bg-[#231d36]/95 px-2 py-1 sm:px-3 sm:py-1.5">
          <div className="w-full truncate text-center font-pixel text-[10px] sm:text-xs font-bold tracking-wide text-white">
            {chart.song.title.toUpperCase()}
          </div>

          <div className="relative mt-0.5 sm:mt-1 h-4 sm:h-5 w-full overflow-hidden bg-[#151024] px-1">
            <WaveformBarsSvg waveform={chart.waveform} fill="#9c93b0" opacity={0.68} />
            <div
              className="absolute inset-0 px-1"
              style={{ clipPath: `inset(0 ${100 - progressPct}% 0 0)` }}
            >
              <WaveformBarsSvg waveform={chart.waveform} fill="#ef5b5b" />
            </div>
          </div>

          <div className="mt-1 flex w-full items-center justify-between gap-2 text-[10px]">
            <span className="truncate font-pixel text-amber-200/90 max-w-[130px]">
              {chart.song.artist.toUpperCase()}
            </span>
            <span className="font-mono text-[10px] text-emerald-300 tabular-nums shrink-0">
              {chart.analysis.bpm} BPM
            </span>
            <span className="font-mono text-[10px] text-slate-300 tabular-nums shrink-0">
              {formatClock(hud.songTime)}/{formatClock(chart.durationSec)}
            </span>
          </div>
        </div>

        {/* Right Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center border-2 border-[#141020] bg-[#231d36]/95 text-white cursor-pointer active:translate-y-0.5"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            aria-label={paused ? 'Resume game' : 'Pause game'}
            className="flex h-10 w-10 items-center justify-center border-2 border-[#141020] bg-[#231d36]/95 text-white cursor-pointer active:translate-y-0.5"
          >
            {paused ? <Play className="h-4 w-4 text-amber-300" /> : <Pause className="h-4 w-4 text-slate-100" />}
          </button>
        </div>
      </div>

      {/* Zone Announcement */}
      {hud.bannerText && hud.bannerAlpha > 0.02 && (
        <div
          className="mt-3 sm:mt-4 flex flex-col items-center text-center"
          style={{ opacity: hud.bannerAlpha }}
        >
          <div className="font-pixel text-lg sm:text-2xl font-bold tracking-wider text-white pixel-outline-sm">
            {hud.bannerText}
          </div>
          <div className="mt-0.5 bg-[#141020]/70 px-2.5 py-0.5 font-pixel text-[10px] tracking-widest text-amber-200">
            {hud.bannerSub}
          </div>
        </div>
      )}

      {/* Compact fallback score strip for ultra-narrow views */}
      <div className="mt-1 flex min-[560px]:hidden items-center gap-2 font-mono text-[11px] font-bold text-white pixel-outline-sm tabular-nums">
        <span>{hud.score.toLocaleString()}</span>
        <span>·</span>
        <span className="text-amber-300">{hud.accuracy.toFixed(1)}%</span>
      </div>
    </div>
  );
}
