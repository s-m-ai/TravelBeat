import { useRef, useState, type FormEvent } from 'react';
import {
  Disc3,
  HelpCircle,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Music,
  Palette,
  Play,
  Search,
  Star,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DIFFICULTY_CONFIGS,
  FEATURED_SONGS,
  KEY_MODES,
  KEY_MODE_ORDER,
  NOTE_SKINS,
  type DifficultyId,
  type KeyModeId,
  type MapMode,
  type NoteSkinId,
  type SongTrack,
} from '../types/game';

interface HomeScreenProps {
  selectedSong: SongTrack;
  selectedDifficulty: DifficultyId;
  selectedMapMode: MapMode;
  selectedSkin: NoteSkinId;
  selectedKeyMode: KeyModeId;
  unlockedModes: KeyModeId[];
  bestScores: Record<string, { score: number; rank: string }>;
  coins: number;
  muted: boolean;
  isCompactLandscape: boolean;
  isMobileDevice: boolean;
  isFullscreen: boolean;
  initialYtQuery?: string;
  initialYtResults?: SongTrack[];
  onSaveYtSearch?: (query: string, results: SongTrack[]) => void;
  onToggleFullscreen: () => void;
  onSelectSong: (song: SongTrack) => void;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onSelectMapMode: (mode: MapMode) => void;
  onSelectKeyMode: (mode: KeyModeId) => void;
  onOpenShop: (tab?: 'modes' | 'skins') => void;
  onOpenAbout: () => void;
  onStartAnalyze: (song: SongTrack, diff: DifficultyId) => void;
  onToggleMute: () => void;
}

const QUICK_QUERIES = [
  'Shinzou wo Sasageyo',
  'YOASOBI Idol',
  'Bad Apple!!',
  'Bling Bang Bang Born',
  'Gurenge LiSA',
];

function formatDur(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export default function HomeScreen({
  selectedSong,
  selectedDifficulty,
  selectedMapMode,
  selectedSkin,
  selectedKeyMode,
  unlockedModes,
  bestScores,
  coins,
  muted,
  isCompactLandscape,
  isMobileDevice,
  isFullscreen,
  initialYtQuery = '',
  initialYtResults = [],
  onSaveYtSearch,
  onToggleFullscreen,
  onSelectSong,
  onSelectDifficulty,
  onSelectMapMode,
  onSelectKeyMode,
  onOpenShop,
  onOpenAbout,
  onStartAnalyze,
  onToggleMute,
}: HomeScreenProps) {
  const [tab, setTab] = useState<'youtube' | 'featured' | 'local'>(() =>
    selectedSong.source === 'synth' && initialYtResults.length === 0 ? 'youtube' : 'youtube'
  );
  const [query, setQuery] = useState(initialYtQuery);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [ytResults, setYtResults] = useState<SongTrack[]>(initialYtResults);
  const [hasSearched, setHasSearched] = useState(initialYtResults.length > 0);
  const [failedImgs, setFailedImgs] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const runSearch = async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q) return;
    setTab('youtube');
    setSearching(true);
    setSearchError(null);
    setHasSearched(true);

    try {
      const res = await fetch(`/api/yt-search?q=${encodeURIComponent(q)}`);
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('โฮสต์นี้ไม่รองรับเซิร์ฟเวอร์ค้นหา YouTube — กรุณาใช้แท็บ "เพลงในเกม" หรือ "อัปโหลดไฟล์" แทน');
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ค้นหาเพลงไม่สำเร็จ');
      }
      const mapped: SongTrack[] = (data.results || []).map((r: any) => ({
        id: r.id || `yt-${r.videoId}`,
        source: 'youtube' as const,
        videoId: r.videoId,
        title: r.title,
        artist: r.artist,
        durationSec: r.durationSec || 180,
        thumbnailUrl: r.thumbnailUrl,
      }));
      setYtResults(mapped);
      onSaveYtSearch?.(q, mapped);
      if (mapped.length > 0) {
        onSelectSong(mapped[0]);
      } else {
        setSearchError('ไม่พบเพลงที่ตรงกัน ลองพิมพ์ชื่อศิลปินเพิ่มหรือวางลิงก์ YouTube ตรงๆ');
      }
    } catch (err: any) {
      setSearchError(err?.message || 'เชื่อมต่อค้นหา YouTube ไม่ได้ ลองอีกครั้ง');
      setYtResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const cleanTitle = file.name.replace(/\.[^/.]+$/, '').slice(0, 60);
    const track: SongTrack = {
      id: `local-${file.name}-${file.size}`,
      source: 'local',
      title: cleanTitle || 'Local Audio',
      artist: 'ไฟล์ในเครื่อง',
      durationSec: 180,
      localAudioUrl: url,
      localFile: file,
    };
    onSelectSong(track);
    setTab('local');
  };

  const bestKey = `${selectedSong.id}:${selectedDifficulty}:${selectedKeyMode}`;
  const best =
    bestScores[bestKey] ||
    (selectedKeyMode === '2k' ? bestScores[`${selectedSong.id}:${selectedDifficulty}`] : undefined);

  // Tablet-fit mode activates whenever viewport is landscape mobile (or tablet height <= 560)
  const tabletFit = isCompactLandscape;

  return (
    <div
      className={`absolute inset-0 z-20 flex flex-col items-center ${
        tabletFit
          ? 'justify-between overflow-hidden px-3 py-2'
          : 'justify-between overflow-y-auto px-3 py-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5'
      }`}
    >
      {/* Top Bar: Coins + Shop + Inline Logo (in Tablet Fit) + Fullscreen + Mute */}
      <div className="flex w-full max-w-5xl shrink-0 items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div
            className={`flex items-center gap-1.5 border-2 border-[#141020] bg-[#231d36]/95 px-2.5 pixel-box-subtle ${
              tabletFit ? 'h-8' : 'h-10'
            }`}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="8" cy="8" r="6.5" fill="#fbbf24" stroke="#141020" strokeWidth="2" />
              <rect x="7" y="4.5" width="2" height="7" fill="#fef3c7" />
            </svg>
            <span className="font-mono text-[11px] sm:text-xs font-bold text-amber-300 tabular-nums">
              {coins.toLocaleString()} COINS
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenShop('modes')}
            className={`flex items-center gap-1.5 bg-[#2e2447] px-2.5 sm:px-3 text-[11px] sm:text-xs font-bold text-white pixel-btn cursor-pointer ${
              tabletFit ? 'h-8' : 'h-10'
            }`}
          >
            <Palette className="h-3.5 w-3.5 text-amber-300" />
            <span>ร้านค้าคอยน์</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-slate-300">
              · {KEY_MODES[selectedKeyMode].label} ·
              <span
                className="inline-block h-2.5 w-2.5 border border-[#141020]"
                style={{ backgroundColor: NOTE_SKINS[selectedSkin].leftTop }}
              />
              <span
                className="inline-block h-2.5 w-2.5 border border-[#141020]"
                style={{ backgroundColor: NOTE_SKINS[selectedSkin].rightTop }}
              />
            </span>
          </button>
        </div>

        {/* Inline Title for Tablet Landscape Fit */}
        {tabletFit && (
          <div className="flex items-center gap-1.5">
            <svg
              width="28"
              height="24"
              viewBox="0 0 52 44"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect x="2" y="14" width="22" height="22" fill="#5b21b6" stroke="#141020" strokeWidth="3.5" />
              <polygon points="2,14 8,4 24,4 24,14" fill="#c084fc" stroke="#141020" strokeWidth="3.5" strokeLinejoin="round" />
              <rect x="28" y="18" width="22" height="22" fill="#c2410c" stroke="#141020" strokeWidth="3.5" />
              <polygon points="28,18 34,8 50,8 50,18" fill="#fbbf24" stroke="#141020" strokeWidth="3.5" strokeLinejoin="round" />
            </svg>
            <h1 className="font-pixel text-lg font-bold tracking-wider text-white pixel-outline-sm">
              TRAVEL<span className="text-amber-300">BEAT</span>
            </h1>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {(isMobileDevice || tabletFit) && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'ออกจากเต็มจอ' : 'เต็มจอแนวนอน'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter landscape fullscreen'}
              className={`flex items-center gap-1 bg-[#231d36]/95 px-2 text-[10px] font-bold text-amber-200 pixel-btn cursor-pointer ${
                tabletFit ? 'h-8' : 'h-10'
              }`}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span className="hidden min-[620px]:inline">{isFullscreen ? 'ย่อจอ' : 'เต็มจอ'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAbout}
            aria-label="เกี่ยวกับเกม"
            className={`flex items-center gap-1.5 bg-[#231d36]/95 px-2.5 text-xs font-bold text-sky-200 pixel-btn cursor-pointer ${
              tabletFit ? 'h-8' : 'h-10'
            }`}
          >
            <HelpCircle className="h-4 w-4 text-sky-300" />
            <span>เกี่ยวกับ</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className={`flex items-center justify-center bg-[#231d36]/95 text-white pixel-btn cursor-pointer ${
              tabletFit ? 'h-8 w-8' : 'h-10 w-10'
            }`}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-300" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-300" />
            )}
          </button>
        </div>
      </div>

      {/* Main Centered Game Hub */}
      <div
        className={`flex w-full max-w-5xl flex-col items-center ${
          tabletFit ? 'flex-1 min-h-0 pt-2' : 'my-auto py-2'
        }`}
      >
        {/* Full Title Lockup (shown on tall desktop/tablet screens) */}
        {!tabletFit && (
          <div className="mb-4 flex flex-col items-center text-center">
            <div className="flex items-center gap-3">
              <svg
                width="52"
                height="44"
                viewBox="0 0 52 44"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="shrink-0 drop-shadow-[0_4px_0_#141020]"
              >
                <rect x="2" y="14" width="22" height="22" fill="#5b21b6" stroke="#141020" strokeWidth="3.5" />
                <polygon points="2,14 8,4 24,4 24,14" fill="#c084fc" stroke="#141020" strokeWidth="3.5" strokeLinejoin="round" />
                <rect x="10" y="7" width="8" height="4" fill="#ffffff" />
                <rect x="28" y="18" width="22" height="22" fill="#c2410c" stroke="#141020" strokeWidth="3.5" />
                <polygon points="28,18 34,8 50,8 50,18" fill="#fbbf24" stroke="#141020" strokeWidth="3.5" strokeLinejoin="round" />
                <rect x="36" y="11" width="8" height="4" fill="#ffffff" />
              </svg>
              <h1 className="font-pixel text-3xl sm:text-5xl font-bold tracking-wider text-white pixel-outline">
                TRAVEL<span className="text-amber-300">BEAT</span>
              </h1>
            </div>
            <p className="mt-1.5 bg-[#141020]/75 px-3 py-0.5 text-xs sm:text-sm font-medium text-amber-100">
              ค้นหาเพลงจาก YouTube เลือกระดับความยาก บอตอัลกอริทึมแกะบีทให้ทันที (ไม่ใช้ AI)
            </p>
          </div>
        )}

        {/* Two-Column Tablet / Arcade Console Panel */}
        <div
          className={`grid w-full items-stretch ${
            tabletFit
              ? 'flex-1 min-h-0 grid-cols-12 gap-2.5'
              : 'grid-cols-1 lg:grid-cols-12 gap-4'
          }`}
        >
          {/* LEFT: Search & Song Library (7 cols) */}
          <div
            className={`flex flex-col bg-[#201934]/95 pixel-box ${
              tabletFit ? 'col-span-7 min-h-0 p-2.5' : 'lg:col-span-7 p-4 sm:p-5'
            }`}
          >
            {/* Direct YouTube Search Bar */}
            <form onSubmit={handleSubmit} className="flex shrink-0 gap-1.5 sm:gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-purple-300" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="พิมพ์ชื่อเพลง ศิลปิน หรือวางลิงก์ YouTube..."
                  className={`w-full border-2 border-[#141020] bg-[#120d21] pl-8 pr-2.5 text-white placeholder-slate-400 outline-none focus:border-amber-300 ${
                    tabletFit ? 'h-8 text-xs' : 'h-11 text-sm pl-9 pr-3'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={searching || !query.trim()}
                className={`flex shrink-0 items-center justify-center gap-1.5 bg-purple-600 px-3 sm:px-4 text-xs font-bold text-white pixel-btn cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                  tabletFit ? 'h-8' : 'h-11 sm:text-sm'
                }`}
              >
                {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                ค้นหา
              </button>
            </form>

            {/* Segmented Tabs */}
            <div
              className={`flex shrink-0 items-center gap-1.5 border-b border-white/15 ${
                tabletFit ? 'mt-1.5 pb-1.5' : 'mt-3 pb-3'
              }`}
            >
              <button
                type="button"
                onClick={() => setTab('youtube')}
                className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  tab === 'youtube'
                    ? 'bg-amber-400 text-[#141020] border-2 border-[#141020]'
                    : 'bg-[#151024] text-slate-300 border-2 border-[#141020] hover:text-white'
                }`}
              >
                ผลค้นหา YouTube
              </button>
              <button
                type="button"
                onClick={() => setTab('featured')}
                className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  tab === 'featured'
                    ? 'bg-amber-400 text-[#141020] border-2 border-[#141020]'
                    : 'bg-[#151024] text-slate-300 border-2 border-[#141020] hover:text-white'
                }`}
              >
                เพลงในเกม
              </button>
              <button
                type="button"
                onClick={() => setTab('local')}
                className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  tab === 'local'
                    ? 'bg-amber-400 text-[#141020] border-2 border-[#141020]'
                    : 'bg-[#151024] text-slate-300 border-2 border-[#141020] hover:text-white'
                }`}
              >
                อัปโหลด MP3/WAV
              </button>
            </div>

            {/* Tab Content Area */}
            <div
              className={`overflow-y-auto pr-1 game-scroll ${
                tabletFit
                  ? 'mt-1.5 flex-1 min-h-0'
                  : 'mt-3 max-h-[240px] sm:max-h-[290px] min-h-[180px] sm:min-h-[210px]'
              }`}
            >
              {tab === 'youtube' && (
                <>
                  {searching && (
                    <div className="flex h-36 flex-col items-center justify-center gap-2 text-xs sm:text-sm text-purple-200">
                      <Loader2 className="h-6 w-6 animate-spin text-amber-300" />
                      <span>กำลังค้นหาเพลงจาก YouTube...</span>
                    </div>
                  )}

                  {!searching && searchError && (
                    <div className="border-2 border-rose-500/50 bg-rose-950/40 p-2.5 text-xs text-rose-100">
                      {searchError}
                    </div>
                  )}

                  {!searching && !hasSearched && ytResults.length === 0 && (
                    <div className="flex flex-col gap-2 py-1.5">
                      <div className="text-[11px] text-slate-300">
                        ลองกดค้นหาเพลงฮิตด้านล่าง หรือพิมพ์ชื่อเพลงที่คุณชอบ:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_QUERIES.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => {
                              setQuery(q);
                              void runSearch(q);
                            }}
                            className="bg-[#2c2345] px-2 py-1 text-[11px] font-medium text-amber-100 border-2 border-[#141020] hover:bg-purple-700 hover:text-white cursor-pointer transition-colors"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                      <div className="mt-1 border-t border-white/10 pt-2">
                        <div className="mb-1.5 text-[10px] font-semibold text-slate-400">
                          หรือเลือกเพลง Arcade Synth ด้านล่างเพื่อเล่นทันที:
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {FEATURED_SONGS.slice(0, 2).map((s) => {
                            const active = selectedSong.id === s.id;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => onSelectSong(s)}
                                className={`flex items-center gap-2 p-1.5 text-left border-2 transition-colors cursor-pointer ${
                                  active
                                    ? 'border-amber-300 bg-purple-900/60'
                                    : 'border-[#141020] bg-[#161126] hover:bg-[#241c3c]'
                                }`}
                              >
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center bg-gradient-to-br from-purple-600 to-amber-500 border border-[#141020]">
                                  <Disc3 className="h-4 w-4 text-white" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-[11px] font-bold text-white">{s.title}</div>
                                  <div className="text-[10px] text-amber-200/80 tabular-nums">
                                    {s.defaultBpm} BPM · {formatDur(s.durationSec)}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {!searching && ytResults.length > 0 && (
                    <div className="space-y-1.5">
                      {ytResults.map((song) => {
                        const active = selectedSong.id === song.id;
                        const imgBroken = failedImgs[song.id];
                        return (
                          <button
                            key={song.id}
                            type="button"
                            onClick={() => onSelectSong(song)}
                            className={`flex w-full items-center gap-2.5 p-1.5 text-left border-2 transition-colors cursor-pointer ${
                              active
                                ? 'border-amber-300 bg-purple-900/65'
                                : 'border-[#141020] bg-[#161126] hover:bg-[#261d40]'
                            }`}
                          >
                            <div
                              className={`relative shrink-0 overflow-hidden border-2 border-[#141020] bg-[#0e0a1a] ${
                                tabletFit ? 'h-10 w-16' : 'h-14 w-24'
                              }`}
                            >
                              {song.thumbnailUrl && !imgBroken ? (
                                <img
                                  src={song.thumbnailUrl}
                                  alt={song.title}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedImgs((prev) => ({ ...prev, [song.id]: true }))
                                  }
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-purple-700 to-amber-500">
                                  <Music className="h-4 w-4 text-white" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs sm:text-sm font-bold text-white">
                                {song.title}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-300">
                                <span className="truncate">{song.artist}</span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums shrink-0">
                                  {formatDur(song.durationSec)}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {tab === 'featured' && (
                <div className="space-y-1.5">
                  {FEATURED_SONGS.map((song) => {
                    const active = selectedSong.id === song.id;
                    return (
                      <button
                        key={song.id}
                        type="button"
                        onClick={() => onSelectSong(song)}
                        className={`flex w-full items-center gap-2.5 p-2 text-left border-2 transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-300 bg-purple-900/65'
                            : 'border-[#141020] bg-[#161126] hover:bg-[#261d40]'
                        }`}
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center border-2 border-[#141020] bg-gradient-to-br from-purple-600 via-fuchsia-500 to-amber-400">
                          <Disc3 className="h-5 w-5 text-white" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs sm:text-sm font-bold text-white">{song.title}</span>
                            <span className="font-mono text-[10px] font-bold text-amber-300 tabular-nums shrink-0">
                              {song.defaultBpm} BPM
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-slate-300">{song.description}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {tab === 'local' && (
                <div className="flex min-h-[140px] flex-col items-center justify-center gap-2 border-2 border-dashed border-purple-400/50 bg-[#151024] p-3 text-center">
                  <Upload className="h-6 w-6 text-amber-300" />
                  <div className="text-xs sm:text-sm font-bold text-white">อัปโหลดไฟล์ MP3 / WAV / OGG</div>
                  <div className="max-w-xs text-[11px] text-slate-300">
                    วิเคราะห์คลื่นเสียงจริงในเครื่องด้วย Web Audio Onset Detection 100%
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => handleFileChange(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-[#141020] pixel-btn cursor-pointer"
                  >
                    เลือกไฟล์เสียงจากเครื่อง
                  </button>
                  {selectedSong.source === 'local' && (
                    <div className="text-[11px] font-semibold text-emerald-300 truncate max-w-full">
                      เลือกแล้ว: {selectedSong.title}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Selected Track, Difficulty, Map, Key Mode & Play CTA (5 cols) */}
          <div
            className={`flex flex-col justify-between bg-[#201934]/95 pixel-box ${
              tabletFit
                ? 'col-span-5 min-h-0 overflow-y-auto p-2.5 game-scroll'
                : 'lg:col-span-5 p-4 sm:p-5'
            }`}
          >
            <div>
              {!tabletFit && (
                <div className="font-pixel text-[10px] tracking-widest text-amber-300">
                  SELECTED TRACK
                </div>
              )}
              <div
                className={`flex items-center gap-2 border-b border-white/15 ${
                  tabletFit ? 'pb-1.5' : 'mt-2 pb-3'
                }`}
              >
                <div
                  className={`relative shrink-0 overflow-hidden border-2 border-[#141020] bg-[#141020] ${
                    tabletFit ? 'h-9 w-14' : 'h-14 w-20'
                  }`}
                >
                  {selectedSong.thumbnailUrl && !failedImgs[selectedSong.id] ? (
                    <img
                      src={selectedSong.thumbnailUrl}
                      alt={selectedSong.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-purple-700 to-amber-500 font-pixel text-[9px] text-white">
                      {selectedSong.source === 'local' ? 'AUDIO' : 'SYNTH'}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs sm:text-sm font-bold text-white">
                    {selectedSong.title}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-slate-300">
                    <span className="truncate">{selectedSong.artist}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatDur(selectedSong.durationSec)}
                    </span>
                  </div>
                  {best && (
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-300 tabular-nums">
                      <Trophy className="h-2.5 w-2.5" />
                      สูงสุด {best.score.toLocaleString()} ({best.rank})
                    </div>
                  )}
                </div>
              </div>

              {/* Difficulty Selection */}
              <div
                className={`font-pixel text-[10px] tracking-widest text-slate-300 ${
                  tabletFit ? 'mt-1.5' : 'mt-3.5'
                }`}
              >
                ความยาก
              </div>
              <div
                className={`grid gap-1.5 ${
                  tabletFit ? 'mt-1 grid-cols-4' : 'mt-2 grid-cols-2 gap-2'
                }`}
              >
                {(['easy', 'normal', 'hard', 'extreme'] as DifficultyId[]).map((diffId) => {
                  const cfg = DIFFICULTY_CONFIGS[diffId];
                  const active = selectedDifficulty === diffId;
                  return (
                    <button
                      key={diffId}
                      type="button"
                      onClick={() => onSelectDifficulty(diffId)}
                      className={`flex flex-col items-start text-left border-2 transition-transform cursor-pointer ${
                        tabletFit ? 'p-1.5' : 'p-2.5'
                      } ${
                        active
                          ? 'bg-[#2f264b] -translate-y-0.5'
                          : 'bg-[#161126] border-[#141020] hover:bg-[#231c3a]'
                      }`}
                      style={{
                        borderColor: active ? cfg.accentColor : '#141020',
                        boxShadow: active ? `0 0 0 2px #141020, 0 2px 0 ${cfg.accentColor}` : 'none',
                      }}
                    >
                      <div className="flex w-full items-center justify-between gap-0.5">
                        <span
                          className={`font-pixel font-bold ${
                            tabletFit ? 'text-[9px]' : 'text-xs'
                          }`}
                          style={{ color: cfg.accentColor }}
                        >
                          {cfg.label}
                        </span>
                        {!tabletFit && (
                          <span className="flex items-center gap-0.5">
                            {Array.from({ length: cfg.stars }).map((_, i) => (
                              <Star
                                key={i}
                                className="h-2.5 w-2.5 fill-current"
                                style={{ color: cfg.accentColor }}
                              />
                            ))}
                          </span>
                        )}
                      </div>
                      {!tabletFit && (
                        <span className="mt-1 text-[10px] leading-tight text-slate-300">
                          {cfg.labelTh}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Map Selection (6 choices: 5-map auto + 5 maps) */}
              <div
                className={`font-pixel text-[10px] tracking-widest text-slate-300 ${
                  tabletFit ? 'mt-1.5' : 'mt-3'
                }`}
              >
                แมพสนาม
              </div>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {[
                  {
                    id: 'auto' as MapMode,
                    label: 'สลับ 5 แมพ',
                    dot: 'bg-gradient-to-r from-emerald-400 via-amber-400 via-sky-400 to-yellow-200',
                    ring: '#c084fc',
                  },
                  {
                    id: 'bright_horizon' as MapMode,
                    label: 'Bright Horizon',
                    dot: 'bg-emerald-400',
                    ring: '#34d399',
                  },
                  {
                    id: 'desert_dunes' as MapMode,
                    label: 'Desert Dunes',
                    dot: 'bg-amber-400',
                    ring: '#fbbf24',
                  },
                  {
                    id: 'ocean_breeze' as MapMode,
                    label: 'Ocean Breeze',
                    dot: 'bg-sky-400',
                    ring: '#38bdf8',
                  },
                  {
                    id: 'space_cosmos' as MapMode,
                    label: 'Deep Space',
                    dot: 'bg-purple-500',
                    ring: '#a855f7',
                  },
                  {
                    id: 'heaven_sanctuary' as MapMode,
                    label: 'Heaven',
                    dot: 'bg-yellow-200',
                    ring: '#fef08a',
                  },
                ].map((m) => {
                  const active = selectedMapMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMapMode(m.id)}
                      className={`flex items-center justify-center gap-1.5 border-2 px-1.5 font-bold transition-transform cursor-pointer ${
                        tabletFit ? 'min-h-[28px] py-0.5 text-[10px]' : 'min-h-[38px] py-1.5 text-[11px]'
                      } ${
                        active
                          ? 'bg-[#2f264b] text-white -translate-y-0.5'
                          : 'bg-[#161126] border-[#141020] text-slate-300 hover:bg-[#231c3a] hover:text-white'
                      }`}
                      style={{
                        borderColor: active ? m.ring : '#141020',
                        boxShadow: active ? `0 0 0 2px #141020, 0 2px 0 ${m.ring}` : 'none',
                      }}
                    >
                      <span className={`h-2 w-2 shrink-0 border border-[#141020] ${m.dot}`} />
                      <span className="truncate">{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Key Mode Selection (2K / 3K / 4K) */}
              <div className={`flex items-center justify-between ${tabletFit ? 'mt-1.5' : 'mt-3'}`}>
                <span className="font-pixel text-[10px] tracking-widest text-slate-300">
                  โหมดปุ่ม
                </span>
                <button
                  type="button"
                  onClick={() => onOpenShop('modes')}
                  className="text-[10px] font-bold text-amber-300 hover:underline cursor-pointer"
                >
                  ปลดล็อกเพิ่ม
                </button>
              </div>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {KEY_MODE_ORDER.map((modeId) => {
                  const mode = KEY_MODES[modeId];
                  const unlocked = unlockedModes.includes(modeId);
                  const active = selectedKeyMode === modeId;
                  return (
                    <button
                      key={modeId}
                      type="button"
                      onClick={() => {
                        if (unlocked) onSelectKeyMode(modeId);
                        else onOpenShop('modes');
                      }}
                      className={`flex flex-col items-center justify-center border-2 px-1 text-center transition-transform cursor-pointer ${
                        tabletFit ? 'min-h-[32px] py-0.5' : 'min-h-[42px] py-1'
                      } ${
                        active
                          ? 'bg-[#2f264b] text-white -translate-y-0.5'
                          : unlocked
                          ? 'bg-[#161126] border-[#141020] text-slate-200 hover:bg-[#231c3a]'
                          : 'bg-[#130f20] border-[#141020] text-slate-400 hover:bg-[#201936]'
                      }`}
                      style={{
                        borderColor: active ? '#fbbf24' : '#141020',
                        boxShadow: active ? '0 0 0 2px #141020, 0 2px 0 #fbbf24' : 'none',
                      }}
                    >
                      <span className="flex items-center gap-0.5 font-pixel text-[10px] font-bold">
                        {!unlocked && <Lock className="h-2.5 w-2.5 text-amber-300" />}
                        {mode.laneCount} ปุ่ม
                      </span>
                      <span className="text-[9px] font-mono text-amber-300/90 tabular-nums">
                        {unlocked ? mode.keyLabels.join(' ') : `${mode.cost}C`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start CTA + Controls Hint */}
            <div className={tabletFit ? 'mt-2' : 'mt-4'}>
              <button
                type="button"
                onClick={() => onStartAnalyze(selectedSong, selectedDifficulty)}
                className={`flex w-full items-center justify-center gap-2 bg-gradient-to-r from-amber-400 to-orange-400 px-4 font-extrabold text-[#141020] pixel-btn cursor-pointer ${
                  tabletFit ? 'py-2 text-xs' : 'py-3 text-base'
                }`}
              >
                <Play className="h-4 w-4 fill-current" />
                {selectedSong.source === 'youtube' ? 'บอตแกะบีท & เริ่มเล่น' : 'เริ่มเล่นเลย'}
              </button>
              <div
                className={`text-center font-medium text-slate-300 ${
                  tabletFit ? 'mt-1 text-[9px]' : 'mt-2.5 text-[11px]'
                }`}
              >
                {selectedKeyMode === '2k' && (
                  <>
                    <span className="text-purple-300 font-pixel">D / ←</span> ซ้าย ·{' '}
                    <span className="text-amber-300 font-pixel">K / →</span> ขวา · แตะจอซ้าย/ขวา
                  </>
                )}
                {selectedKeyMode === '3k' && (
                  <>
                    <span className="text-purple-300 font-pixel">D</span> ซ้าย ·{' '}
                    <span className="text-sky-300 font-pixel">SPACE</span> กลาง ·{' '}
                    <span className="text-amber-300 font-pixel">K</span> ขวา · แตะ 3 ช่อง
                  </>
                )}
                {selectedKeyMode === '4k' && (
                  <>
                    <span className="text-purple-300 font-pixel">D F J K</span> (4 ปุ่ม) · แตะ 4 ช่องซ้าย-ขวา
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {!tabletFit && <div className="h-2" />}
    </div>
  );
}
