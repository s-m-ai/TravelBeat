import {
  FEATURED_SONGS,
  KEY_MODES,
  NOTE_SKINS,
  type DifficultyId,
  type KeyModeId,
  type MapMode,
  type NoteSkinId,
  type SongTrack,
} from '../types/game';

export const STORAGE_KEYS = {
  BEST_SCORES: 'stepbeat_best_scores_v1',
  SYNC_OFFSET_MS: 'stepbeat_sync_offset_ms_v1',
  COINS: 'stepbeat_coins_v1',
  MAP_MODE: 'stepbeat_map_mode_v1',
  UNLOCKED_SKINS: 'stepbeat_unlocked_skins_v1',
  SELECTED_SKIN: 'stepbeat_selected_skin_v1',
  UNLOCKED_MODES: 'stepbeat_unlocked_modes_v1',
  SELECTED_MODE: 'stepbeat_selected_mode_v1',
  DIFFICULTY: 'stepbeat_difficulty_v1',
  MUTED: 'stepbeat_muted_v1',
  LITE_MODE: 'stepbeat_lite_mode_v1',
  SELECTED_SONG: 'stepbeat_selected_song_v1',
  YT_RECENT: 'stepbeat_yt_recent_v1',
} as const;

export interface BestScoreEntry {
  score: number;
  rank: string;
}

export interface StoredYtRecent {
  query: string;
  results: SongTrack[];
}

export function readStorageRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorageRaw(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore quota or privacy mode errors
  }
}

export function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorageJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota or privacy mode errors
  }
}

export function loadBestScores(): Record<string, BestScoreEntry> {
  const parsed = readStorageJson<Record<string, BestScoreEntry>>(STORAGE_KEYS.BEST_SCORES, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

export function loadCoins(): number {
  const n = Number(readStorageRaw(STORAGE_KEYS.COINS));
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

export function loadSyncOffsetMs(): number {
  const n = Number(readStorageRaw(STORAGE_KEYS.SYNC_OFFSET_MS));
  return Number.isFinite(n) ? Math.max(-250, Math.min(250, n)) : 0;
}

export function loadMapMode(): MapMode {
  const saved = readStorageRaw(STORAGE_KEYS.MAP_MODE);
  if (
    saved === 'bright_horizon' ||
    saved === 'desert_dunes' ||
    saved === 'ocean_breeze' ||
    saved === 'space_cosmos' ||
    saved === 'heaven_sanctuary' ||
    saved === 'auto'
  ) {
    return saved;
  }
  return 'auto';
}

export function loadDifficulty(): DifficultyId {
  const saved = readStorageRaw(STORAGE_KEYS.DIFFICULTY);
  if (saved === 'easy' || saved === 'normal' || saved === 'hard' || saved === 'extreme') {
    return saved;
  }
  return 'normal';
}

export function loadUnlockedSkins(): NoteSkinId[] {
  const parsed = readStorageJson<unknown[]>(STORAGE_KEYS.UNLOCKED_SKINS, []);
  if (Array.isArray(parsed) && parsed.length > 0) {
    const valid = parsed.filter((id): id is NoteSkinId => typeof id === 'string' && id in NOTE_SKINS);
    return valid.includes('classic') ? valid : ['classic', ...valid];
  }
  return ['classic'];
}

export function loadSelectedSkin(unlockedSkins: NoteSkinId[]): NoteSkinId {
  const saved = readStorageRaw(STORAGE_KEYS.SELECTED_SKIN) as NoteSkinId | null;
  if (saved && saved in NOTE_SKINS && unlockedSkins.includes(saved)) {
    return saved;
  }
  return 'classic';
}

export function loadUnlockedModes(): KeyModeId[] {
  const parsed = readStorageJson<unknown[]>(STORAGE_KEYS.UNLOCKED_MODES, []);
  if (Array.isArray(parsed) && parsed.length > 0) {
    const valid = parsed.filter((m): m is KeyModeId => m === '2k' || m === '3k' || m === '4k');
    return valid.includes('2k') ? valid : ['2k', ...valid];
  }
  return ['2k'];
}

export function loadSelectedKeyMode(unlockedModes: KeyModeId[]): KeyModeId {
  const saved = readStorageRaw(STORAGE_KEYS.SELECTED_MODE) as KeyModeId | null;
  if (saved && saved in KEY_MODES && unlockedModes.includes(saved)) {
    return saved;
  }
  return '2k';
}

export function loadMuted(): boolean {
  return readStorageRaw(STORAGE_KEYS.MUTED) === '1';
}

export function loadLiteMode(defaultValue: boolean): boolean {
  const raw = readStorageRaw(STORAGE_KEYS.LITE_MODE);
  if (raw === '1') return true;
  if (raw === '0') return false;
  return defaultValue;
}

export function loadSelectedSong(): SongTrack {
  const parsed = readStorageJson<Partial<SongTrack> | null>(STORAGE_KEYS.SELECTED_SONG, null);
  if (!parsed || typeof parsed !== 'object' || !parsed.id || !parsed.title) {
    return FEATURED_SONGS[0];
  }
  if (parsed.source === 'synth') {
    const found = FEATURED_SONGS.find((s) => s.id === parsed.id);
    return found ?? FEATURED_SONGS[0];
  }
  if (parsed.source === 'youtube' && parsed.videoId) {
    return {
      id: String(parsed.id),
      source: 'youtube',
      videoId: String(parsed.videoId),
      title: String(parsed.title),
      artist: String(parsed.artist || 'YouTube'),
      durationSec: Number(parsed.durationSec) || 180,
      thumbnailUrl: parsed.thumbnailUrl ? String(parsed.thumbnailUrl) : undefined,
    };
  }
  return FEATURED_SONGS[0];
}

export function saveSelectedSong(song: SongTrack): void {
  // Local uploaded File objects cannot survive page reload; persist synth/youtube tracks cleanly.
  if (song.source === 'local') return;
  const serializable: SongTrack = {
    id: song.id,
    source: song.source,
    title: song.title,
    artist: song.artist,
    durationSec: song.durationSec,
    thumbnailUrl: song.thumbnailUrl,
    videoId: song.videoId,
    defaultBpm: song.defaultBpm,
    synthPreset: song.synthPreset,
  };
  writeStorageJson(STORAGE_KEYS.SELECTED_SONG, serializable);
}

export function loadRecentYtSearch(): StoredYtRecent {
  const parsed = readStorageJson<Partial<StoredYtRecent> | null>(STORAGE_KEYS.YT_RECENT, null);
  if (!parsed || typeof parsed !== 'object') {
    return { query: '', results: [] };
  }
  const results = Array.isArray(parsed.results)
    ? parsed.results.filter(
        (r): r is SongTrack =>
          Boolean(r && typeof r === 'object' && r.source === 'youtube' && r.videoId && r.title)
      )
    : [];
  return {
    query: typeof parsed.query === 'string' ? parsed.query : '',
    results: results.slice(0, 10),
  };
}

export function saveRecentYtSearch(query: string, results: SongTrack[]): void {
  writeStorageJson(STORAGE_KEYS.YT_RECENT, {
    query,
    results: results.slice(0, 10),
  });
}
