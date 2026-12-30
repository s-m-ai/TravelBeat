import { AlertTriangle, Check, Loader2, RefreshCw, Sparkles, ArrowLeft } from 'lucide-react';
import type { BeatmapAnalysis, DifficultyId, SongTrack } from '../types/game';
import { DIFFICULTY_CONFIGS } from '../types/game';

interface AnalyzerScreenProps {
  song: SongTrack;
  difficulty: DifficultyId;
  stageIndex: number;
  progressText: string;
  analysis: BeatmapAnalysis | null;
  errorMessage: string | null;
  onRetry: () => void;
  onUseLocalFallback: () => void;
  onBack: () => void;
}

const STEPS = [
  'ตรวจสอบข้อมูลเพลงและโครงสร้างจังหวะ',
  'คำนวณ BPM · แบ่ง Chapter / ท่อนดรอป (ไม่ใช้ AI)',
  'เตรียมสนาม Bright Horizon แบบโล่งชัด',
  'สร้างโน้ตกด (Tap) และกดค้าง (Hold)',
];

export default function AnalyzerScreen({
  song,
  difficulty,
  stageIndex,
  progressText,
  analysis,
  errorMessage,
  onRetry,
  onUseLocalFallback,
  onBack,
}: AnalyzerScreenProps) {
  const diffCfg = DIFFICULTY_CONFIGS[difficulty];

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#120e1e]/75 p-2.5 sm:p-4">
      <div className="w-full max-w-lg max-h-[94%] overflow-y-auto bg-[#201934] p-4 sm:p-6 pixel-box game-scroll">
        {/* Song Header */}
        <div className="flex items-center gap-4 border-b border-white/15 pb-4">
          <div className="relative h-16 w-24 shrink-0 overflow-hidden border-2 border-[#141020] bg-[#141020]">
            {song.thumbnailUrl ? (
              <img
                src={song.thumbnailUrl}
                alt={song.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-purple-700 to-amber-500 font-pixel text-xs text-white">
                {song.source === 'local' ? 'MP3' : 'SYNTH'}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-pixel text-sm font-bold text-white">{song.title}</div>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-300">
              <span className="truncate">{song.artist}</span>
              <span aria-hidden="true">·</span>
              <span className="font-pixel font-bold" style={{ color: diffCfg.accentColor }}>
                {diffCfg.label}
              </span>
            </div>
          </div>
        </div>

        {/* Scanning Waveform Visualizer */}
        <div className="mt-5 flex h-16 items-end justify-center gap-1 overflow-hidden border-2 border-[#141020] bg-[#120d21] px-2 py-2">
          {Array.from({ length: 32 }).map((_, i) => {
            const amp = analysis
              ? analysis.energyCurve[i] ?? 0.55
              : 0.25 + Math.abs(Math.sin(i * 0.45 + stageIndex * 1.4)) * 0.7;
            const active = i <= (stageIndex + 1) * 8;
            return (
              <div
                key={i}
                className="flex-1 transition-all duration-300"
                style={{
                  height: `${Math.round(amp * 100)}%`,
                  backgroundColor: errorMessage
                    ? '#f87171'
                    : active
                    ? i % 2 === 0
                      ? '#a855f7'
                      : '#f59e0b'
                    : '#37304d',
                }}
              />
            );
          })}
        </div>

        {/* Title & Status */}
        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            {errorMessage ? (
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
            ) : analysis ? (
              <Sparkles className="h-4 w-4 text-amber-300 shrink-0" />
            ) : (
              <Loader2 className="h-4 w-4 animate-spin text-purple-300 shrink-0" />
            )}
            <span>{errorMessage ? 'แกะบีทไม่สำเร็จ' : progressText}</span>
          </div>
          {analysis && (
            <span className="font-mono text-xs font-bold text-amber-300 tabular-nums shrink-0">
              {analysis.bpm} BPM
            </span>
          )}
        </div>

        {/* Step List */}
        {!errorMessage ? (
          <div className="mt-4 space-y-2">
            {STEPS.map((label, idx) => {
              const done = idx < stageIndex || Boolean(analysis);
              const current = idx === stageIndex && !analysis;
              return (
                <div
                  key={label}
                  className={`flex items-center gap-2.5 text-xs ${
                    done ? 'text-emerald-300' : current ? 'text-white font-semibold' : 'text-slate-400'
                  }`}
                >
                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center border border-[#141020] ${
                      done ? 'bg-emerald-500 text-[#141020]' : current ? 'bg-purple-500 text-white' : 'bg-[#31284a]'
                    }`}
                  >
                    {done ? <Check className="h-3 w-3 stroke-[3]" /> : <span className="font-mono text-[10px]">{idx + 1}</span>}
                  </div>
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 border-2 border-rose-500/60 bg-rose-950/50 p-3 text-xs leading-relaxed text-rose-100">
            {errorMessage}
          </div>
        )}

        {/* AI Summary Preview */}
        {analysis && !errorMessage && (
          <div className="mt-4 border-2 border-[#141020] bg-[#161126] p-3 text-xs text-amber-100">
            <div className="font-medium leading-relaxed">{analysis.aiSummary}</div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {analysis.sections.map((sec, i) => (
                <span
                  key={`${sec.biome}-${i}`}
                  className="inline-flex items-center gap-1 text-[10px] text-slate-300"
                >
                  <span
                    className="inline-block h-2 w-2 border border-[#141020]"
                    style={{ backgroundColor: sec.color }}
                  />
                  {sec.name}
                  {i < analysis.sections.length - 1 && <span aria-hidden="true">→</span>}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Error Recovery Controls */}
        {errorMessage && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 bg-[#31284a] px-3.5 py-2 text-xs font-bold text-white pixel-btn cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              กลับหน้าแรก
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRetry}
                className="flex items-center gap-1.5 bg-purple-600 px-3.5 py-2 text-xs font-bold text-white pixel-btn cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                ลองแกะบีทอีกครั้ง
              </button>
              <button
                type="button"
                onClick={onUseLocalFallback}
                className="bg-amber-500 px-3.5 py-2 text-xs font-bold text-[#141020] pixel-btn cursor-pointer"
              >
                ใช้จังหวะมาตรฐานเล่นเลย
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
