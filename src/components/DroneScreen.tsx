import type { RefObject } from 'react';
import type { SongTrack } from '../types/game';

interface DroneScreenProps {
  visible: boolean;
  song: SongTrack | null;
  useSynthFallback: boolean;
  bpm: number;
  isPlaying: boolean;
  liteMode: boolean;
  ytContainerRef: RefObject<HTMLDivElement | null>;
}

/**
 * Lightweight CSS/SVG pixel-art hovering Drone positioned over the right meadow
 * beside the road. Holds the live YouTube video iframe (or compact song readout
 * for Synth / Local audio tracks). Pure GPU transform animations only — zero
 * Canvas2D overhead so even low-end phones stay silky smooth.
 */
export default function DroneScreen({
  visible,
  song,
  useSynthFallback,
  bpm,
  isPlaying,
  liteMode,
  ytContainerRef,
}: DroneScreenProps) {
  const showYoutube = Boolean(visible && song?.source === 'youtube' && !useSynthFallback);

  return (
    <div
      className={`absolute z-20 transition-opacity duration-200 ${
        visible
          ? 'opacity-100 right-2 top-[22%] md:right-5 md:top-[28%] pointer-events-auto'
          : 'opacity-0 pointer-events-none right-0 top-0'
      }`}
      style={{
        width: visible ? undefined : 1,
        height: visible ? undefined : 1,
        overflow: visible ? 'visible' : 'hidden',
      }}
    >
      <div className={`flex flex-col items-center ${visible ? 'drone-orbit' : ''}`}>
        {/* Pixel Quadcopter Drone Top Frame */}
        <svg
          className="w-[120px] md:w-[190px] h-auto block select-none pointer-events-none"
          viewBox="0 0 196 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Left & Right Propeller Blur Bars */}
          <rect x="6" y="6" width="52" height="5" fill="#e2e8f0" stroke="#141020" strokeWidth="2.5" className={isPlaying && !liteMode ? 'rotor-flicker' : ''} />
          <rect x="138" y="6" width="52" height="5" fill="#e2e8f0" stroke="#141020" strokeWidth="2.5" className={isPlaying && !liteMode ? 'rotor-flicker' : ''} />

          {/* Rotor Posts */}
          <rect x="28" y="11" width="8" height="10" fill="#475569" stroke="#141020" strokeWidth="2.5" />
          <rect x="160" y="11" width="8" height="10" fill="#475569" stroke="#141020" strokeWidth="2.5" />

          {/* Drone Arms */}
          <polygon points="24,20 74,16 74,26 24,28" fill="#64748b" stroke="#141020" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="172,20 122,16 122,26 172,28" fill="#64748b" stroke="#141020" strokeWidth="2.5" strokeLinejoin="round" />

          {/* Main Drone Body */}
          <rect x="66" y="12" width="64" height="20" rx="3" fill="#f8fafc" stroke="#141020" strokeWidth="3" />
          <rect x="74" y="17" width="48" height="9" fill="#1e1b2e" stroke="#141020" strokeWidth="2" />
          {/* Eye Lights */}
          <rect x="82" y="19" width="8" height="5" fill="#a855f7" />
          <rect x="106" y="19" width="8" height="5" fill="#f59e0b" />

          {/* Hanging Cables Holding the Screen */}
          <rect x="44" y="28" width="4" height="20" fill="#334155" stroke="#141020" strokeWidth="2" />
          <rect x="148" y="28" width="4" height="20" fill="#334155" stroke="#141020" strokeWidth="2" />
        </svg>

        {/* Hanging Screen Bezel */}
        <div className="relative -mt-[2px] w-[120px] h-[68px] md:w-[190px] md:h-[108px] border-[3px] border-[#141020] bg-[#120d21] p-[2px]">
          {/* Real YouTube IFrame stays mounted inside here when playing YT songs */}
          <div
            ref={ytContainerRef}
            className={`h-full w-full bg-black ${showYoutube ? 'block' : 'hidden'}`}
          />

          {/* Lightweight Song Monitor for Synth / Local Audio / Fallback */}
          {!showYoutube && song && (
            <div className="flex h-full w-full flex-col items-center justify-center bg-[#181329] px-1.5 text-center">
              <div className="w-full truncate font-pixel text-[8px] sm:text-[10px] font-bold text-amber-300">
                {song.title.toUpperCase()}
              </div>
              <div className="mt-1.5 flex items-end gap-[3px] h-5 sm:h-7">
                {[0.5, 0.9, 0.65, 1.0, 0.55, 0.85, 0.7].map((h, i) => (
                  <span
                    key={i}
                    className={`w-[5px] sm:w-[7px] ${i % 2 === 0 ? 'bg-purple-400' : 'bg-amber-400'} ${
                      isPlaying && !liteMode ? 'eq-bar' : ''
                    }`}
                    style={{
                      height: `${Math.round(h * 100)}%`,
                      animationDelay: `${i * 110}ms`,
                    }}
                  />
                ))}
              </div>
              <div className="mt-1 font-mono text-[8px] sm:text-[10px] font-bold text-emerald-300 tabular-nums">
                {bpm} BPM
              </div>
            </div>
          )}

          {/* Small Pixel Corner LEDs */}
          <span className="pointer-events-none absolute -bottom-[5px] left-2 h-2 w-2 border border-[#141020] bg-emerald-400" />
          <span className="pointer-events-none absolute -bottom-[5px] right-2 h-2 w-2 border border-[#141020] bg-amber-400" />
        </div>
      </div>
    </div>
  );
}
