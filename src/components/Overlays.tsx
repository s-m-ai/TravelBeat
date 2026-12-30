import { Check, Home, Play, RotateCcw, Trophy, X } from 'lucide-react';
import type { DifficultyId, GameStats, KeyModeId, PlayableChart, SongTrack } from '../types/game';
import { DIFFICULTY_CONFIGS, KEY_MODES, calculateCoinReward } from '../types/game';

interface PauseModalProps {
  chart: PlayableChart;
  syncOffsetMs: number;
  useSynthFallback: boolean;
  liteMode: boolean;
  embedError: string | null;
  onSyncOffsetChange: (val: number) => void;
  onChangeBpm: (bpm: number) => void;
  onToggleSynthFallback: () => void;
  onToggleLiteMode: () => void;
  onResume: () => void;
  onRestart: () => void;
  onHome: () => void;
}

export function PauseModal({
  chart,
  syncOffsetMs,
  useSynthFallback,
  liteMode,
  embedError,
  onSyncOffsetChange,
  onChangeBpm,
  onToggleSynthFallback,
  onToggleLiteMode,
  onResume,
  onRestart,
  onHome,
}: PauseModalProps) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0f0b1a]/75 p-2.5 sm:p-4">
      <div className="w-full max-w-md max-h-[94%] overflow-y-auto bg-[#231d36] p-4 sm:p-6 pixel-box game-scroll">
        <h2 className="text-center font-pixel text-2xl font-bold text-white pixel-outline">
          PAUSED
        </h2>
        <div className="mt-1 truncate text-center text-xs text-slate-300">
          {chart.song.title} · {DIFFICULTY_CONFIGS[chart.difficulty].label} · {KEY_MODES[chart.keyMode].label}
        </div>

        {embedError && (
          <div className="mt-4 border-2 border-amber-400/70 bg-amber-950/60 p-3 text-xs text-amber-100">
            <div className="font-bold">วิดีโอนี้จำกัดการเล่นนอก YouTube</div>
            <div className="mt-1 text-amber-200/90">
              สลับเป็นโหมดเสียงสังเคราะห์ (Synth Mode) เพื่อเล่นต่อตามจังหวะ BPM เดิมได้ทันที
            </div>
          </div>
        )}

        {/* Sync Offset Calibration */}
        <div className="mt-5 border-2 border-[#141020] bg-[#161126] p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">ปรับซิงค์จังหวะ (Sync Offset)</span>
            <span className="font-mono font-bold text-amber-300 tabular-nums">
              {syncOffsetMs > 0 ? `+${syncOffsetMs}` : syncOffsetMs} ms
            </span>
          </div>
          <input
            type="range"
            min={-250}
            max={250}
            step={10}
            value={syncOffsetMs}
            onChange={(e) => onSyncOffsetChange(Number(e.target.value))}
            className="mt-2 w-full accent-purple-400 cursor-pointer"
          />
          <div className="mt-1 flex justify-between text-[10px] text-slate-400">
            <span>โน้ตมาเร็วขึ้น</span>
            <span>โน้ตมาช้าลง</span>
          </div>
        </div>

        {/* Live BPM Calibration for algorithmic bot */}
        <div className="mt-2.5 border-2 border-[#141020] bg-[#161126] p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">ปรับความเร็วเพลง (BPM)</span>
            <span className="font-mono font-bold text-purple-300 tabular-nums">
              {chart.analysis.bpm} BPM
            </span>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {[-5, -1, 1, 5].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => onChangeBpm(chart.analysis.bpm + delta)}
                className="bg-[#2c2345] py-1.5 font-mono text-xs font-bold text-white border-2 border-[#141020] hover:bg-purple-600 cursor-pointer"
              >
                {delta > 0 ? `+${delta}` : delta}
              </button>
            ))}
          </div>
        </div>

        {/* Lite Mode Toggle for Low-End Phones */}
        <button
          type="button"
          onClick={onToggleLiteMode}
          className="mt-2.5 w-full bg-[#31284a] px-3 py-2 text-xs font-semibold text-slate-100 border-2 border-[#141020] cursor-pointer hover:bg-[#3e335c]"
        >
          {liteMode
            ? 'โหมดประหยัดเครื่อง (Lite): เปิดอยู่ — ถนนตรงลื่นสุดสำหรับมือถือทุนต่ำ'
            : 'โหมดประหยัดเครื่อง (Lite): ปิดอยู่ — กดเพื่อเปิดโหมดลื่นพิเศษ'}
        </button>

        {/* Audio Source Toggle for YouTube tracks */}
        {chart.song.source === 'youtube' && (
          <button
            type="button"
            onClick={onToggleSynthFallback}
            className="mt-3 w-full bg-[#31284a] px-3 py-2 text-xs font-semibold text-slate-100 pixel-btn cursor-pointer"
          >
            {useSynthFallback
              ? 'เสียงเพลง: Synth Mode (กดเพื่อกลับไปใช้ YouTube)'
              : 'เสียงเพลง: YouTube จริง (กดเพื่อสลับเป็น Synth Mode)'}
          </button>
        )}

        <div className="mt-5 grid grid-cols-1 gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex items-center justify-center gap-2 bg-emerald-500 px-4 py-2.5 text-sm font-bold text-[#141020] pixel-btn cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            เล่นต่อ (Resume)
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center justify-center gap-1.5 bg-purple-600 px-4 py-2 text-xs font-bold text-white pixel-btn cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              เริ่มใหม่
            </button>
            <button
              type="button"
              onClick={onHome}
              className="flex items-center justify-center gap-1.5 bg-[#3c3358] px-4 py-2 text-xs font-bold text-white pixel-btn cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
              เลือกเพลงอื่น
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ResultsModalProps {
  chart: PlayableChart;
  stats: GameStats;
  isNewBest: boolean;
  coinsEarned: number;
  totalCoins: number;
  onReplay: () => void;
  onHome: () => void;
}

export function ResultsModal({
  chart,
  stats,
  isNewBest,
  coinsEarned,
  totalCoins,
  onReplay,
  onHome,
}: ResultsModalProps) {
  const rankColor =
    stats.rank === 'S+'
      ? '#fde047'
      : stats.rank === 'S'
      ? '#facc15'
      : stats.rank === 'A+'
      ? '#6ee7b7'
      : stats.rank === 'A'
      ? '#4ade80'
      : stats.rank === 'B'
      ? '#60a5fa'
      : stats.rank === 'C'
      ? '#fb923c'
      : '#f87171';

  const allRanks: Array<GameStats['rank']> = ['S+', 'S', 'A+', 'A', 'B', 'C', 'D'];

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0f0b1a]/82 p-2.5 sm:p-4">
      <div className="w-full max-w-lg max-h-[94%] overflow-y-auto bg-[#231d36] p-4 sm:p-6 pixel-box game-scroll">
        <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 font-pixel text-xs text-amber-300">
              <span>STAGE CLEAR</span>
              {isNewBest && (
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Trophy className="h-3 w-3" /> NEW BEST
                </span>
              )}
            </div>
            <h2 className="mt-1 truncate text-xl font-bold text-white">{chart.song.title}</h2>
            <div className="mt-0.5 text-xs text-slate-300">
              {chart.song.artist} · {DIFFICULTY_CONFIGS[chart.difficulty].label} · {KEY_MODES[chart.keyMode].label} · {chart.analysis.bpm} BPM
            </div>
            {/* Rank tier strip */}
            <div className="mt-2.5 flex items-center gap-1.5 font-pixel text-[10px]">
              {allRanks.map((r) => {
                const earned = r === stats.rank;
                return (
                  <span
                    key={r}
                    className={
                      earned
                        ? 'font-bold underline underline-offset-4'
                        : 'text-slate-500'
                    }
                    style={earned ? { color: rankColor } : undefined}
                  >
                    {r}
                  </span>
                );
              })}
            </div>
          </div>

          <div
            className="flex h-20 w-20 shrink-0 items-center justify-center border-4 border-[#141020] bg-[#151024] font-pixel text-3xl sm:text-4xl font-bold pixel-outline"
            style={{ color: rankColor }}
          >
            {stats.rank}
          </div>
        </div>

        {/* Key Metrics */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
          <div className="border-2 border-[#141020] bg-[#161126] py-2.5 px-2">
            <div className="font-pixel text-[10px] text-slate-400">SCORE</div>
            <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
              {stats.score.toLocaleString()}
            </div>
          </div>
          <div className="border-2 border-[#141020] bg-[#161126] py-2.5 px-2">
            <div className="font-pixel text-[10px] text-slate-400">ACCURACY</div>
            <div className="mt-1 font-mono text-lg font-bold text-emerald-300 tabular-nums">
              {stats.accuracy.toFixed(1)}%
            </div>
          </div>
          <div className="border-2 border-[#141020] bg-[#161126] py-2.5 px-2">
            <div className="font-pixel text-[10px] text-slate-400">MAX COMBO</div>
            <div className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
              {stats.maxCombo}
            </div>
          </div>
        </div>

        {/* Judgment Breakdown */}
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
          <div className="bg-[#1b152b] py-1.5 border border-[#141020]">
            <div className="font-pixel text-[10px] text-amber-300">PERFECT</div>
            <div className="font-mono font-bold text-white tabular-nums">{stats.perfect}</div>
          </div>
          <div className="bg-[#1b152b] py-1.5 border border-[#141020]">
            <div className="font-pixel text-[10px] text-emerald-300">GREAT</div>
            <div className="font-mono font-bold text-white tabular-nums">{stats.great}</div>
          </div>
          <div className="bg-[#1b152b] py-1.5 border border-[#141020]">
            <div className="font-pixel text-[10px] text-sky-300">GOOD</div>
            <div className="font-mono font-bold text-white tabular-nums">{stats.good}</div>
          </div>
          <div className="bg-[#1b152b] py-1.5 border border-[#141020]">
            <div className="font-pixel text-[10px] text-rose-400">MISS</div>
            <div className="font-mono font-bold text-white tabular-nums">{stats.miss}</div>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs text-slate-300 px-1">
          <span>
            รวมสเต็ป: <strong className="font-mono text-amber-200 tabular-nums">{stats.steps} STEPS</strong>
          </span>
          <span>
            โน้ตกดค้างสำเร็จ: <strong className="font-mono text-purple-300 tabular-nums">{stats.holdsCompleted}/{stats.totalHolds}</strong>
          </span>
        </div>

        {/* Win Coin Reward Box */}
        <div className="mt-3 flex items-center justify-between gap-2 border-2 border-[#141020] bg-[#161126] px-3 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0">
              <circle cx="8" cy="8" r="6.5" fill="#fbbf24" stroke="#141020" strokeWidth="2" />
              <rect x="7" y="4.5" width="2" height="7" fill="#fef3c7" />
            </svg>
            {coinsEarned > 0 ? (
              <div className="min-w-0">
                <div className="font-pixel font-bold text-amber-300">
                  WIN REWARD: +{coinsEarned} COINS
                </div>
                <div className="text-[10px] text-slate-300">
                  {DIFFICULTY_CONFIGS[chart.difficulty].label} +{DIFFICULTY_CONFIGS[chart.difficulty].coinReward}C
                  {KEY_MODES[chart.keyMode].coinBonus > 0
                    ? ` · ${KEY_MODES[chart.keyMode].label} +${KEY_MODES[chart.keyMode].coinBonus}C`
                    : ` · ${KEY_MODES[chart.keyMode].label}`}
                </div>
              </div>
            ) : (
              <span className="text-slate-400">
                ยังไม่ผ่านเกณฑ์ Rank C (ไม่ได้รับคอยน์)
              </span>
            )}
          </div>
          <span className="font-mono font-bold text-slate-200 tabular-nums shrink-0">
            รวม {totalCoins.toLocaleString()} คอยน์
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onReplay}
            className="flex items-center justify-center gap-2 bg-purple-600 px-4 py-2.5 text-sm font-bold text-white pixel-btn cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            เล่นอีกครั้ง
          </button>
          <button
            type="button"
            onClick={onHome}
            className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-2.5 text-sm font-bold text-[#141020] pixel-btn cursor-pointer"
          >
            <Home className="h-4 w-4" />
            เลือกเพลงใหม่
          </button>
        </div>
      </div>
    </div>
  );
}

interface StartCoinConfirmModalProps {
  song: SongTrack;
  difficulty: DifficultyId;
  keyMode: KeyModeId;
  onConfirm: () => void;
  onCancel: () => void;
}

export function StartCoinConfirmModal({
  song,
  difficulty,
  keyMode,
  onConfirm,
  onCancel,
}: StartCoinConfirmModalProps) {
  const diffCfg = DIFFICULTY_CONFIGS[difficulty];
  const keyCfg = KEY_MODES[keyMode];
  const reward = calculateCoinReward(difficulty, keyMode);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0f0b1a]/82 p-3 sm:p-4">
      <div className="w-full max-w-md bg-[#231d36] p-4 sm:p-5 pixel-box">
        <div className="flex items-start justify-between gap-2 border-b border-white/15 pb-3">
          <div className="min-w-0">
            <div className="font-pixel text-[11px] font-bold text-amber-300">
              รางวัลคอยน์รอบนี้
            </div>
            <h2 className="mt-1 truncate text-base font-bold text-white">{song.title}</h2>
            <div className="mt-0.5 text-xs text-slate-300">
              {diffCfg.label} · {keyCfg.laneCount} ปุ่ม ({keyCfg.keyLabels.join(' ')})
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            aria-label="ยกเลิก"
            className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#32294b] text-white pixel-btn cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3.5 border-2 border-[#141020] bg-[#161126] p-3.5 text-center">
          <div className="text-xs text-slate-300">หากเล่นผ่านเกณฑ์ (Rank C ขึ้นไป) จะได้รับทั้งหมด</div>
          <div className="mt-2 flex items-center justify-center gap-2">
            <svg width="26" height="26" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="8" cy="8" r="6.5" fill="#fbbf24" stroke="#141020" strokeWidth="2" />
              <rect x="7" y="4.5" width="2" height="7" fill="#fef3c7" />
            </svg>
            <span className="font-pixel text-2xl font-bold text-amber-300 tabular-nums pixel-outline-sm">
              +{reward.total} คอยน์
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 tabular-nums">
            ความยาก {diffCfg.label} (+{reward.diffCoins})
            {reward.keyBonus > 0 ? ` + โหมด ${keyCfg.laneCount} ปุ่ม (+${reward.keyBonus})` : ` + โหมด ${keyCfg.laneCount} ปุ่ม (+0)`}
          </div>
        </div>

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center justify-center bg-[#32294b] px-4 py-2.5 text-xs font-bold text-slate-200 pixel-btn cursor-pointer"
          >
            กลับ
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex flex-1 items-center justify-center gap-1.5 bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2.5 text-sm font-extrabold text-[#141020] pixel-btn cursor-pointer"
          >
            <Check className="h-4 w-4 stroke-[3]" />
            โอเค
          </button>
        </div>
      </div>
    </div>
  );
}

export function ResumeCountdownOverlay({ count }: { count: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#0f0b1a]/48">
      <div
        key={count}
        className="font-pixel text-7xl sm:text-8xl font-bold text-amber-300 pixel-outline tabular-nums"
      >
        {count}
      </div>
      <div className="mt-2 font-pixel text-xs sm:text-sm font-bold tracking-wider text-white pixel-outline-sm">
        เตรียมตัว... บีทกำลังลงมาต่อ
      </div>
    </div>
  );
}
