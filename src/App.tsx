import { useCallback, useEffect, useRef, useState } from 'react';
import GameCanvas, { type HudSnapshot } from './game/GameCanvas';
import TopHud from './components/TopHud';
import HomeScreen from './components/HomeScreen';
import AnalyzerScreen from './components/AnalyzerScreen';
import DroneScreen from './components/DroneScreen';
import SkinShopModal from './components/SkinShopModal';
import AboutModal from './components/AboutModal';
import {
  PauseModal,
  ResultsModal,
  ResumeCountdownOverlay,
  StartCoinConfirmModal,
} from './components/Overlays';
import { GameAudioEngine } from './game/audioEngine';
import {
  analyzeLocalAudioFile,
  buildPlayableChart,
  buildPresetAnalysis,
} from './game/beatmapBuilder';
import { runAlgorithmicBeatBot } from './game/beatBot';
import { loadYouTubeApi } from './game/youtubePlayer';
import {
  KEY_MODES,
  NOTE_SKINS,
  calculateCoinReward,
  type BeatmapAnalysis,
  type DifficultyId,
  type GameStats,
  type KeyModeId,
  type MapMode,
  type NoteSkinId,
  type PlayableChart,
  type ScreenMode,
  type SongTrack,
} from './types/game';
import {
  STORAGE_KEYS,
  loadBestScores,
  loadCoins,
  loadDifficulty,
  loadLiteMode,
  loadMapMode,
  loadMuted,
  loadRecentYtSearch,
  loadSelectedKeyMode,
  loadSelectedSkin,
  loadSelectedSong,
  loadSyncOffsetMs,
  loadUnlockedModes,
  loadUnlockedSkins,
  saveRecentYtSearch,
  saveSelectedSong,
  writeStorageJson,
  writeStorageRaw,
  type BestScoreEntry,
} from './utils/storage';

const INITIAL_HUD: HudSnapshot = {
  songTime: 0,
  durationSec: 88,
  progress: 0,
  steps: 0,
  combo: 0,
  score: 0,
  accuracy: 100,
  activeSectionIndex: 0,
  activeSection: null,
  bannerText: '',
  bannerSub: '',
  bannerAlpha: 0,
  waitingStart: false,
};

function detectMobileTouch(vw: number, vh: number): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
  return (coarse || hasTouch) && Math.min(vw, vh) <= 920;
}

async function enterLandscapeFullscreen(): Promise<void> {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      }
    }
  } catch {
    // ignore fullscreen permission rejections
  }

  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation?.lock) {
      await orientation.lock('landscape');
    }
  } catch {
    // ignore unsupported orientation lock (e.g. iOS Safari / desktop)
  }
}

async function exitLandscapeFullscreen(): Promise<void> {
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      unlock?: () => void;
    };
    orientation?.unlock?.();
  } catch {
    // ignore
  }
  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // ignore
  }
}

export default function App() {
  const [viewport, setViewport] = useState<{ vw: number; vh: number }>(() =>
    typeof window !== 'undefined'
      ? { vw: window.innerWidth, vh: window.innerHeight }
      : { vw: 1280, vh: 720 }
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  useEffect(() => {
    const onResize = () => {
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const isMobileDevice = detectMobileTouch(viewport.vw, viewport.vh);
  const virtualRotated = isMobileDevice && viewport.vh > viewport.vw;
  const stageWidth = virtualRotated ? viewport.vh : viewport.vw;
  const stageHeight = virtualRotated ? viewport.vw : viewport.vh;
  const isCompactLandscape = stageHeight <= 560 || isMobileDevice;

  const [screen, setScreen] = useState<ScreenMode>('HOME');
  const [paused, setPaused] = useState(false);

  const [selectedSong, setSelectedSong] = useState<SongTrack>(loadSelectedSong);
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyId>(loadDifficulty);
  const [selectedMapMode, setSelectedMapMode] = useState<MapMode>(loadMapMode);

  const [unlockedSkins, setUnlockedSkins] = useState<NoteSkinId[]>(loadUnlockedSkins);
  const [selectedSkin, setSelectedSkin] = useState<NoteSkinId>(() =>
    loadSelectedSkin(loadUnlockedSkins())
  );

  const [unlockedModes, setUnlockedModes] = useState<KeyModeId[]>(loadUnlockedModes);
  const [selectedKeyMode, setSelectedKeyMode] = useState<KeyModeId>(() =>
    loadSelectedKeyMode(loadUnlockedModes())
  );

  const [recentYt] = useState(loadRecentYtSearch);
  const [shopOpen, setShopOpen] = useState(false);
  const [shopTab, setShopTab] = useState<'modes' | 'skins'>('modes');
  const [aboutOpen, setAboutOpen] = useState(false);
  const [pendingStart, setPendingStart] = useState<{ song: SongTrack; diff: DifficultyId } | null>(null);
  const [resumeCountdown, setResumeCountdown] = useState<number | null>(null);
  const [activeChart, setActiveChart] = useState<PlayableChart | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [results, setResults] = useState<GameStats | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [bestScores, setBestScores] = useState<Record<string, BestScoreEntry>>(loadBestScores);
  const [muted, setMuted] = useState<boolean>(loadMuted);
  const [syncOffsetMs, setSyncOffsetMs] = useState<number>(loadSyncOffsetMs);
  const [restartNonce, setRestartNonce] = useState(0);
  const [liteMode, setLiteMode] = useState<boolean>(() =>
    loadLiteMode(typeof window !== 'undefined' ? window.innerWidth < 768 : false)
  );
  const [coins, setCoins] = useState<number>(loadCoins);
  const [coinsEarned, setCoinsEarned] = useState(0);

  // Beat Bot Analyzer state (pure non-AI algorithmic bot!)
  const [analyzeStage, setAnalyzeStage] = useState(0);
  const [analyzeText, setAnalyzeText] = useState('กำลังเริ่มต้นบอตแกะบีท...');
  const [analyzeAnalysis, setAnalyzeAnalysis] = useState<BeatmapAnalysis | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const ytChaptersRef = useRef<Array<{ title: string; startSec: number }>>([]);

  // External audio playback (YouTube IFrame + Local Audio Element)
  const [useSynthFallback, setUseSynthFallback] = useState(false);
  const [ytEmbedError, setYtEmbedError] = useState<string | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<any>(null);
  const ytReadyRef = useRef(false);
  const localAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioEngineRef = useRef<GameAudioEngine | null>(null);

  if (!audioEngineRef.current) {
    audioEngineRef.current = new GameAudioEngine();
    audioEngineRef.current.setMuted(muted);
  }
  const audioEngine = audioEngineRef.current;

  useEffect(() => {
    return () => {
      try {
        ytPlayerRef.current?.destroy?.();
      } catch {
        // ignore
      }
      audioEngine.dispose();
    };
  }, [audioEngine]);

  const handleToggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void exitLandscapeFullscreen();
    } else {
      void enterLandscapeFullscreen();
    }
  }, []);

  const handleSelectSong = useCallback((song: SongTrack) => {
    setSelectedSong(song);
    saveSelectedSong(song);
  }, []);

  const handleSelectDifficulty = useCallback((diff: DifficultyId) => {
    setSelectedDifficulty(diff);
    writeStorageRaw(STORAGE_KEYS.DIFFICULTY, diff);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioEngine.setMuted(next);
      if (localAudioRef.current) localAudioRef.current.muted = next;
      try {
        if (ytPlayerRef.current && ytReadyRef.current) {
          if (next) ytPlayerRef.current.mute();
          else ytPlayerRef.current.unMute();
        }
      } catch {
        // ignore
      }
      writeStorageRaw(STORAGE_KEYS.MUTED, next ? '1' : '0');
      return next;
    });
  }, [audioEngine]);

  const handleToggleLiteMode = useCallback(() => {
    setLiteMode((prev) => {
      const next = !prev;
      writeStorageRaw(STORAGE_KEYS.LITE_MODE, next ? '1' : '0');
      return next;
    });
  }, []);

  const handleSelectMapMode = useCallback((mode: MapMode) => {
    setSelectedMapMode(mode);
    writeStorageRaw(STORAGE_KEYS.MAP_MODE, mode);
  }, []);

  const handleSelectSkin = useCallback((skinId: NoteSkinId) => {
    setSelectedSkin(skinId);
    writeStorageRaw(STORAGE_KEYS.SELECTED_SKIN, skinId);
  }, []);

  const handleBuySkin = useCallback(
    (skinId: NoteSkinId) => {
      const sk = NOTE_SKINS[skinId];
      if (!sk || unlockedSkins.includes(skinId)) return;
      if (coins < sk.cost) return;

      const nextCoins = coins - sk.cost;
      const nextUnlocked: NoteSkinId[] = [...unlockedSkins, skinId];
      setCoins(nextCoins);
      setUnlockedSkins(nextUnlocked);
      setSelectedSkin(skinId);
      audioEngine.playHoldCompleteBurst(0);

      writeStorageRaw(STORAGE_KEYS.COINS, String(nextCoins));
      writeStorageJson(STORAGE_KEYS.UNLOCKED_SKINS, nextUnlocked);
      writeStorageRaw(STORAGE_KEYS.SELECTED_SKIN, skinId);
    },
    [audioEngine, coins, unlockedSkins]
  );

  const handleSelectKeyMode = useCallback(
    (modeId: KeyModeId) => {
      if (!unlockedModes.includes(modeId)) return;
      setSelectedKeyMode(modeId);
      writeStorageRaw(STORAGE_KEYS.SELECTED_MODE, modeId);
    },
    [unlockedModes]
  );

  const handleBuyMode = useCallback(
    (modeId: KeyModeId) => {
      const mode = KEY_MODES[modeId];
      if (!mode || unlockedModes.includes(modeId)) return;
      if (coins < mode.cost) return;

      const nextCoins = coins - mode.cost;
      const nextUnlocked: KeyModeId[] = [...unlockedModes, modeId];
      setCoins(nextCoins);
      setUnlockedModes(nextUnlocked);
      setSelectedKeyMode(modeId);
      audioEngine.playHoldCompleteBurst(1);

      writeStorageRaw(STORAGE_KEYS.COINS, String(nextCoins));
      writeStorageJson(STORAGE_KEYS.UNLOCKED_MODES, nextUnlocked);
      writeStorageRaw(STORAGE_KEYS.SELECTED_MODE, modeId);
    },
    [audioEngine, coins, unlockedModes]
  );

  const handleSyncOffsetChange = useCallback((val: number) => {
    setSyncOffsetMs(val);
    writeStorageRaw(STORAGE_KEYS.SYNC_OFFSET_MS, String(val));
  }, []);

  const stopAllMedia = useCallback(() => {
    try {
      if (ytPlayerRef.current && ytReadyRef.current) {
        ytPlayerRef.current.pauseVideo?.();
      }
    } catch {
      // ignore
    }
    if (localAudioRef.current) {
      localAudioRef.current.pause();
    }
    audioEngine.resetMusicCursor();
  }, [audioEngine]);

  const destroyYtPlayer = useCallback(() => {
    try {
      ytPlayerRef.current?.destroy?.();
    } catch {
      // ignore
    }
    ytPlayerRef.current = null;
    ytReadyRef.current = false;
  }, []);

  const setupYouTubePlayer = useCallback(
    async (videoId: string) => {
      destroyYtPlayer();
      setYtEmbedError(null);
      try {
        const YT = await loadYouTubeApi();
        if (!ytContainerRef.current) return;
        ytContainerRef.current.innerHTML = '';
        const mountEl = document.createElement('div');
        ytContainerRef.current.appendChild(mountEl);

        await new Promise<void>((resolve) => {
          const timeout = setTimeout(() => resolve(), 5000);
          ytPlayerRef.current = new YT.Player(mountEl, {
            width: '100%',
            height: '100%',
            videoId,
            playerVars: {
              autoplay: 1,
              controls: 0,
              disablekb: 1,
              modestbranding: 1,
              playsinline: 1,
              rel: 0,
              origin: window.location.origin,
            },
            events: {
              onReady: (ev: any) => {
                clearTimeout(timeout);
                ytReadyRef.current = true;
                if (muted) ev.target.mute();
                else ev.target.unMute();
                ev.target.seekTo?.(0, true);
                ev.target.playVideo?.();
                resolve();
              },
              onError: (ev: any) => {
                clearTimeout(timeout);
                const code = Number(ev?.data);
                if (code === 101 || code === 150 || code === 100) {
                  setYtEmbedError('วิดีโอนี้จำกัดการเล่นแบบฝัง');
                  setUseSynthFallback(true);
                }
                resolve();
              },
            },
          });
        });
      } catch {
        setYtEmbedError('โหลดเครื่องเล่น YouTube ไม่สำเร็จ');
        setUseSynthFallback(true);
      }
    },
    [destroyYtPlayer, muted]
  );

  const launchChart = useCallback(
    async (chart: PlayableChart) => {
      audioEngine.ensureContext();
      setActiveChart(chart);
      setResults(null);
      setPaused(false);
      setUseSynthFallback(false);
      setYtEmbedError(null);
      setHud({ ...INITIAL_HUD, durationSec: chart.durationSec });
      setRestartNonce((n) => n + 1);

      if (chart.song.source === 'youtube' && chart.song.videoId) {
        setScreen('PLAYING');
        await setupYouTubePlayer(chart.song.videoId);
      } else if (chart.song.source === 'local' && chart.song.localAudioUrl) {
        destroyYtPlayer();
        if (localAudioRef.current) {
          localAudioRef.current.src = chart.song.localAudioUrl;
          localAudioRef.current.currentTime = 0;
          localAudioRef.current.muted = muted;
          localAudioRef.current.play().catch(() => {});
        }
        setScreen('PLAYING');
      } else {
        destroyYtPlayer();
        setScreen('PLAYING');
      }
    },
    [audioEngine, destroyYtPlayer, muted, setupYouTubePlayer]
  );

  const runAnalysisAndPlay = useCallback(
    async (song: SongTrack, diff: DifficultyId) => {
      audioEngine.ensureContext();
      if (isMobileDevice) {
        void enterLandscapeFullscreen();
      }
      handleSelectSong(song);
      handleSelectDifficulty(diff);
      setScreen('ANALYZING');
      setAnalyzeStage(0);
      setAnalyzeAnalysis(null);
      setAnalyzeError(null);
      setAnalyzeText('กำลังตรวจสอบข้อมูลเพลง...');
      ytChaptersRef.current = [];

      try {
        if (song.source === 'synth') {
          setAnalyzeStage(1);
          setAnalyzeText('กำลังจัดเตรียมบีทและโซนฉาก...');
          await new Promise((r) => setTimeout(r, 320));
          const analysis = buildPresetAnalysis(song, selectedMapMode);
          setAnalyzeAnalysis(analysis);
          setAnalyzeStage(3);
          setAnalyzeText('พร้อมลุยแล้ว!');
          const chart = buildPlayableChart(song, diff, analysis, undefined, undefined, selectedKeyMode);
          await new Promise((r) => setTimeout(r, 380));
          await launchChart(chart);
          return;
        }

        if (song.source === 'local' && song.localFile) {
          const { analysis, durationSec, waveform, onsetTimes } = await analyzeLocalAudioFile(
            song.localFile,
            (pct, label) => {
              setAnalyzeStage(pct < 40 ? 0 : pct < 65 ? 1 : 2);
              setAnalyzeText(label);
            },
            selectedMapMode
          );
          const updatedSong = { ...song, durationSec };
          setAnalyzeAnalysis(analysis);
          setAnalyzeStage(3);
          setAnalyzeText('สร้างโน้ตจากคลื่นเสียงจริงสำเร็จ!');
          const chart = buildPlayableChart(
            updatedSong,
            diff,
            analysis,
            waveform,
            onsetTimes,
            selectedKeyMode
          );
          await new Promise((r) => setTimeout(r, 450));
          await launchChart(chart);
          return;
        }

        // YouTube track -> Pure algorithmic beat bot (no AI!) + optional chapter timestamps fetch
        setAnalyzeStage(1);
        setAnalyzeText('บอตกำลังดึงความยาวเพลง & Chapter (ไม่ใช้ AI)...');
        let resolvedSong = song;
        let chapters: Array<{ title: string; startSec: number }> = [];

        if (song.videoId) {
          try {
            const metaRes = await fetch(`/api/yt-meta?videoId=${encodeURIComponent(song.videoId)}`);
            if (metaRes.ok) {
              const meta = await metaRes.json();
              if (meta?.durationSec && Number.isFinite(meta.durationSec)) {
                resolvedSong = { ...song, durationSec: meta.durationSec };
              }
              if (Array.isArray(meta?.chapters)) {
                chapters = meta.chapters;
                ytChaptersRef.current = chapters;
              }
            }
          } catch {
            // proceed cleanly with search duration
          }
        }

        setAnalyzeStage(2);
        setAnalyzeText('กำลังคำนวณ BPM และวางโน้ตกด/กดค้าง...');
        await new Promise((r) => setTimeout(r, 260));
        const analysis = runAlgorithmicBeatBot(resolvedSong, undefined, chapters, selectedMapMode);
        setAnalyzeAnalysis(analysis);
        setAnalyzeStage(3);
        setAnalyzeText('แกะบีทสำเร็จ! กำลังเปิดสนาม...');
        const chart = buildPlayableChart(
          resolvedSong,
          diff,
          analysis,
          undefined,
          undefined,
          selectedKeyMode
        );
        await new Promise((r) => setTimeout(r, 600));
        await launchChart(chart);
      } catch (err: any) {
        setAnalyzeError(err?.message || 'เกิดข้อผิดพลาดในการแกะบีท');
      }
    },
    [
      audioEngine,
      handleSelectDifficulty,
      handleSelectSong,
      isMobileDevice,
      launchChart,
      selectedKeyMode,
      selectedMapMode,
    ]
  );

  // Live BPM re-chart right from Pause modal (no AI!)
  const handleChangeBpm = useCallback(
    (newBpm: number) => {
      if (!activeChart) return;
      const clamped = Math.max(70, Math.min(190, Math.round(newBpm)));
      const nextAnalysis =
        activeChart.song.source === 'youtube'
          ? runAlgorithmicBeatBot(activeChart.song, clamped, ytChaptersRef.current, selectedMapMode)
          : { ...activeChart.analysis, bpm: clamped };
      const rebuilt = buildPlayableChart(
        activeChart.song,
        activeChart.difficulty,
        nextAnalysis,
        undefined,
        undefined,
        activeChart.keyMode
      );
      setActiveChart(rebuilt);
      setHud({ ...INITIAL_HUD, durationSec: rebuilt.durationSec });
      setRestartNonce((n) => n + 1);
      audioEngine.resetMusicCursor();
      if (activeChart.song.source === 'youtube' && !useSynthFallback) {
        try {
          ytPlayerRef.current?.seekTo?.(0, true);
        } catch {
          // ignore
        }
      }
      if (activeChart.song.source === 'local' && localAudioRef.current) {
        localAudioRef.current.currentTime = 0;
      }
    },
    [activeChart, audioEngine, selectedMapMode, useSynthFallback]
  );

  const handleUseLocalFallback = useCallback(async () => {
    const analysis = runAlgorithmicBeatBot(selectedSong, selectedSong.defaultBpm || 132, [], selectedMapMode);
    const chart = buildPlayableChart(
      selectedSong,
      selectedDifficulty,
      analysis,
      undefined,
      undefined,
      selectedKeyMode
    );
    await launchChart(chart);
  }, [launchChart, selectedDifficulty, selectedKeyMode, selectedMapMode, selectedSong]);

  const getExternalTime = useCallback((): number | null => {
    if (!activeChart) return null;
    if (activeChart.song.source === 'youtube' && !useSynthFallback) {
      try {
        if (ytPlayerRef.current && ytReadyRef.current && ytPlayerRef.current.getCurrentTime) {
          const playerState = ytPlayerRef.current.getPlayerState?.();
          if (playerState !== undefined && playerState !== 1) return null;
          const t = Number(ytPlayerRef.current.getCurrentTime());
          return Number.isFinite(t) && t > 0 ? t : null;
        }
      } catch {
        return null;
      }
    }
    if (activeChart.song.source === 'local' && localAudioRef.current) {
      return localAudioRef.current.currentTime;
    }
    return null;
  }, [activeChart, useSynthFallback]);

  useEffect(() => {
    if (resumeCountdown === null) return;
    if (screen !== 'PLAYING' || !paused) {
      setResumeCountdown(null);
      return;
    }

    audioEngine.playCountdownBeep(resumeCountdown);
    const timer = window.setTimeout(() => {
      if (resumeCountdown > 1) {
        setResumeCountdown(resumeCountdown - 1);
      } else {
        setResumeCountdown(null);
        setPaused(false);
        if (!useSynthFallback) {
          try {
            ytPlayerRef.current?.playVideo?.();
          } catch {
            // ignore
          }
        }
        if (activeChart?.song.source === 'local') {
          localAudioRef.current?.play().catch(() => {});
        }
      }
    }, 780);

    return () => window.clearTimeout(timer);
  }, [activeChart, audioEngine, paused, resumeCountdown, screen, useSynthFallback]);

  const handleTogglePause = useCallback(() => {
    if (!paused) {
      setResumeCountdown(null);
      setPaused(true);
      try {
        ytPlayerRef.current?.pauseVideo?.();
      } catch {
        // ignore
      }
      localAudioRef.current?.pause();
      audioEngine.stopHoldTone(0);
      audioEngine.stopHoldTone(1);
      audioEngine.stopHoldTone(2);
      audioEngine.stopHoldTone(3);
      return;
    }

    if (resumeCountdown !== null) {
      setResumeCountdown(null);
      return;
    }

    audioEngine.ensureContext();
    setResumeCountdown(3);
  }, [audioEngine, paused, resumeCountdown]);

  const handleRestart = useCallback(() => {
    if (!activeChart) return;
    setResumeCountdown(null);
    setPaused(false);
    setResults(null);
    setHud({ ...INITIAL_HUD, durationSec: activeChart.durationSec });
    setRestartNonce((n) => n + 1);
    audioEngine.resetMusicCursor();
    if (activeChart.song.source === 'youtube' && !useSynthFallback) {
      try {
        ytPlayerRef.current?.seekTo?.(0, true);
        ytPlayerRef.current?.playVideo?.();
      } catch {
        // ignore
      }
    }
    if (activeChart.song.source === 'local' && localAudioRef.current) {
      localAudioRef.current.currentTime = 0;
      localAudioRef.current.play().catch(() => {});
    }
    setScreen('PLAYING');
  }, [activeChart, audioEngine, useSynthFallback]);

  const handleGoHome = useCallback(() => {
    stopAllMedia();
    destroyYtPlayer();
    setResumeCountdown(null);
    setPaused(false);
    setResults(null);
    setScreen('HOME');
  }, [destroyYtPlayer, stopAllMedia]);

  const handleFinish = useCallback(
    (stats: GameStats) => {
      stopAllMedia();
      setResults(stats);
      setScreen('RESULTS');
      const rewardInfo = calculateCoinReward(
        activeChart?.difficulty ?? selectedDifficulty,
        activeChart?.keyMode ?? selectedKeyMode,
        stats.rank
      );
      const reward = rewardInfo.total;
      setCoinsEarned(reward);
      if (reward > 0) {
        setCoins((prev) => {
          const next = prev + reward;
          writeStorageRaw(STORAGE_KEYS.COINS, String(next));
          return next;
        });
      }
      if (activeChart) {
        const key = `${activeChart.song.id}:${activeChart.difficulty}:${activeChart.keyMode}`;
        setBestScores((prev) => {
          const prevEntry = prev[key];
          if (!prevEntry || stats.score > prevEntry.score) {
            setIsNewBest(true);
            const next = { ...prev, [key]: { score: stats.score, rank: stats.rank } };
            writeStorageJson(STORAGE_KEYS.BEST_SCORES, next);
            return next;
          }
          setIsNewBest(false);
          return prev;
        });
      }
    },
    [activeChart, stopAllMedia]
  );

  const handleToggleSynthFallback = useCallback(() => {
    setUseSynthFallback((prev) => {
      const next = !prev;
      try {
        if (ytPlayerRef.current && ytReadyRef.current) {
          if (next) ytPlayerRef.current.pauseVideo?.();
          else ytPlayerRef.current.playVideo?.();
        }
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const canvasMode =
    screen === 'PLAYING' ? (paused ? 'PAUSED' : 'PLAYING') : screen === 'RESULTS' ? 'RESULTS' : 'DEMO';

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#161224]">
      {/* Auto-Landscape Tablet Stage Wrapper: forces landscape & fits tablet-style on mobile even when locked portrait */}
      <div
        style={
          virtualRotated
            ? {
                position: 'fixed',
                top: '50%',
                left: '50%',
                width: `${stageWidth}px`,
                height: `${stageHeight}px`,
                transform: 'translate(-50%, -50%) rotate(90deg)',
                transformOrigin: 'center center',
                overflow: 'hidden',
              }
            : {
                position: 'fixed',
                inset: 0,
                width: '100%',
                height: '100%',
                overflow: 'hidden',
              }
        }
      >
        {/* Isolated Full-Viewport 60fps Pixel-Art Game Canvas */}
        <GameCanvas
          mode={canvasMode}
          chart={activeChart}
          audioEngine={audioEngine}
          syncOffsetMs={syncOffsetMs}
          useSynthFallback={useSynthFallback}
          liteMode={liteMode}
          virtualRotated={virtualRotated}
          previewMapMode={selectedMapMode}
          previewKeyMode={selectedKeyMode}
          noteSkin={selectedSkin}
          getExternalTime={getExternalTime}
          onHudUpdate={setHud}
          onFinish={handleFinish}
          onTogglePause={handleTogglePause}
          restartNonce={restartNonce}
        />

        {/* Flying Pixel Drone hovering over the right meadow holding the song/YouTube screen! */}
        <DroneScreen
          visible={screen === 'PLAYING'}
          song={activeChart?.song ?? null}
          useSynthFallback={useSynthFallback}
          bpm={activeChart?.analysis.bpm ?? 132}
          isPlaying={screen === 'PLAYING' && !paused}
          liteMode={liteMode}
          ytContainerRef={ytContainerRef}
        />

        {/* Hidden HTML5 Audio Element for Local File Uploads */}
        <audio ref={localAudioRef} className="hidden" preload="auto" />

        {/* Homepage with direct YouTube search */}
        {screen === 'HOME' && (
          <HomeScreen
            selectedSong={selectedSong}
            selectedDifficulty={selectedDifficulty}
            selectedMapMode={selectedMapMode}
            selectedSkin={selectedSkin}
            selectedKeyMode={selectedKeyMode}
            unlockedModes={unlockedModes}
            bestScores={bestScores}
            coins={coins}
            muted={muted}
            isCompactLandscape={isCompactLandscape}
            isMobileDevice={isMobileDevice}
            isFullscreen={isFullscreen}
            initialYtQuery={recentYt.query}
            initialYtResults={recentYt.results}
            onSaveYtSearch={saveRecentYtSearch}
            onToggleFullscreen={handleToggleFullscreen}
            onSelectSong={handleSelectSong}
            onSelectDifficulty={handleSelectDifficulty}
            onSelectMapMode={handleSelectMapMode}
            onSelectKeyMode={handleSelectKeyMode}
            onOpenShop={(tab = 'modes') => {
              setShopTab(tab);
              setShopOpen(true);
            }}
            onOpenAbout={() => setAboutOpen(true)}
            onStartAnalyze={(song, diff) => {
              handleSelectDifficulty(diff);
              setPendingStart({ song, diff });
            }}
            onToggleMute={handleToggleMute}
          />
        )}

        {/* Coin Shop Modal (Key Modes & Beat Skins) */}
        {screen === 'HOME' && shopOpen && (
          <SkinShopModal
            coins={coins}
            unlockedSkins={unlockedSkins}
            selectedSkin={selectedSkin}
            unlockedModes={unlockedModes}
            selectedKeyMode={selectedKeyMode}
            initialTab={shopTab}
            onBuySkin={handleBuySkin}
            onSelectSkin={handleSelectSkin}
            onBuyMode={handleBuyMode}
            onSelectMode={handleSelectKeyMode}
            onClose={() => setShopOpen(false)}
          />
        )}

        {/* About Modal (Play Guide & How It Works) */}
        {screen === 'HOME' && aboutOpen && (
          <AboutModal onClose={() => setAboutOpen(false)} />
        )}

        {/* Pre-Start Coin Reward Confirmation Modal */}
        {screen === 'HOME' && pendingStart && (
          <StartCoinConfirmModal
            song={pendingStart.song}
            difficulty={pendingStart.diff}
            keyMode={selectedKeyMode}
            onCancel={() => setPendingStart(null)}
            onConfirm={() => {
              const target = pendingStart;
              setPendingStart(null);
              void runAnalysisAndPlay(target.song, target.diff);
            }}
          />
        )}

        {/* Non-AI Algorithmic Beat Bot Screen */}
        {screen === 'ANALYZING' && (
          <AnalyzerScreen
            song={selectedSong}
            difficulty={selectedDifficulty}
            stageIndex={analyzeStage}
            progressText={analyzeText}
            analysis={analyzeAnalysis}
            errorMessage={analyzeError}
            onRetry={() => void runAnalysisAndPlay(selectedSong, selectedDifficulty)}
            onUseLocalFallback={() => void handleUseLocalFallback()}
            onBack={handleGoHome}
          />
        )}

        {/* Active Gameplay HUD */}
        {screen === 'PLAYING' && activeChart && (
          <>
            <TopHud
              chart={activeChart}
              hud={hud}
              muted={muted}
              paused={paused}
              onToggleMute={handleToggleMute}
              onTogglePause={handleTogglePause}
              onExitHome={handleGoHome}
            />
            {/* Mobile / Tablet Touch Zone Hint Strip (visible across 2K / 3K / 4K zones) */}
            {(isMobileDevice || isCompactLandscape) && (
              <div className="pointer-events-none absolute inset-x-0 bottom-1.5 z-10 flex items-center justify-around px-4">
                {KEY_MODES[activeChart.keyMode].keyLabels.map((lbl, idx, arr) => (
                  <span
                    key={`${lbl}-${idx}`}
                    className={`font-pixel text-[10px] pixel-outline-sm ${
                      idx === 0
                        ? 'text-purple-200/85'
                        : idx === arr.length - 1
                        ? 'text-amber-200/85'
                        : 'text-sky-200/85'
                    }`}
                  >
                    โซน {idx + 1} ({lbl})
                  </span>
                ))}
              </div>
            )}
          </>
        )}

        {/* Subtle notice if YouTube restricted embedding and Synth Mode kicked in */}
        {screen === 'PLAYING' && !paused && ytEmbedError && useSynthFallback && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-20 max-w-[230px] border-2 border-[#141020] bg-[#201934]/95 px-3 py-1.5 text-[10px] sm:text-[11px] text-amber-200 pixel-box-subtle">
            {ytEmbedError} · สลับเป็นโหมด Synth อัตโนมัติ
          </div>
        )}

        {/* Pause Modal with Sync + Live BPM + Lite Mode toggle */}
        {screen === 'PLAYING' && paused && resumeCountdown === null && activeChart && (
          <PauseModal
            chart={activeChart}
            syncOffsetMs={syncOffsetMs}
            useSynthFallback={useSynthFallback}
            liteMode={liteMode}
            embedError={ytEmbedError}
            onSyncOffsetChange={handleSyncOffsetChange}
            onChangeBpm={handleChangeBpm}
            onToggleSynthFallback={handleToggleSynthFallback}
            onToggleLiteMode={handleToggleLiteMode}
            onResume={handleTogglePause}
            onRestart={handleRestart}
            onHome={handleGoHome}
          />
        )}

        {/* 3, 2, 1 Resume Countdown Overlay */}
        {screen === 'PLAYING' && paused && resumeCountdown !== null && (
          <ResumeCountdownOverlay count={resumeCountdown} />
        )}

        {/* Results Modal */}
        {screen === 'RESULTS' && activeChart && results && (
          <ResultsModal
            chart={activeChart}
            stats={results}
            isNewBest={isNewBest}
            coinsEarned={coinsEarned}
            totalCoins={coins}
            onReplay={handleRestart}
            onHome={handleGoHome}
          />
        )}
      </div>
    </div>
  );
}
