import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface YtSearchResult {
  id: string;
  videoId: string;
  title: string;
  artist: string;
  durationSec: number;
  thumbnailUrl: string;
}

function parseDurationText(text: string): number {
  if (!text) return 180;
  const parts = text.trim().split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 180;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 180;
}

function extractVideoIdFromUrl(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.slice(1).split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      const embedIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (embedIdx >= 0 && parts[embedIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[embedIdx + 1])) {
        return parts[embedIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

function parseYtInitialData(html: string): YtSearchResult[] {
  const match = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
  const altMatch = !match ? html.match(/ytInitialData"\s*:\s*(\{[\s\S]*?\})\s*,\s*"ytInitialPlayerResponse/) : null;
  const rawJson = match?.[1] ?? altMatch?.[1];
  if (!rawJson) return [];

  let data: any;
  try {
    data = JSON.parse(rawJson);
  } catch {
    return [];
  }

  const results: YtSearchResult[] = [];
  const sections =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents ?? [];

  for (const section of sections) {
    const items = section?.itemSectionRenderer?.contents ?? [];
    for (const item of items) {
      const vr = item?.videoRenderer;
      if (!vr || !vr.videoId) continue;
      const videoId: string = vr.videoId;
      const title: string =
        vr.title?.runs?.map((r: any) => r.text).join('') ?? vr.title?.simpleText ?? 'Unknown Track';
      const artist: string =
        vr.ownerText?.runs?.[0]?.text ?? vr.shortBylineText?.runs?.[0]?.text ?? 'YouTube';
      const durationText: string =
        vr.lengthText?.simpleText ??
        vr.thumbnailOverlays?.find((o: any) => o.thumbnailOverlayTimeStatusRenderer)
          ?.thumbnailOverlayTimeStatusRenderer?.text?.simpleText ??
        '3:00';
      const durationSec = Math.max(30, Math.min(600, parseDurationText(durationText)));
      const thumbs: any[] = vr.thumbnail?.thumbnails ?? [];
      const thumbnailUrl =
        thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      if (!vr.lengthText) continue;

      results.push({
        id: `yt-${videoId}`,
        videoId,
        title,
        artist,
        durationSec,
        thumbnailUrl,
      });

      if (results.length >= 12) return results;
    }
  }
  return results;
}

async function fetchDirectVideoMeta(videoId: string): Promise<YtSearchResult | null> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&format=json`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(5000) }
    );
    if (res.ok) {
      const meta = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
      return {
        id: `yt-${videoId}`,
        videoId,
        title: meta.title || `YouTube Track (${videoId})`,
        artist: meta.author_name || 'YouTube',
        durationSec: 210,
        thumbnailUrl: meta.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      };
    }
  } catch {
    // ignore oembed failure and fall through
  }
  return {
    id: `yt-${videoId}`,
    videoId,
    title: `YouTube Track (${videoId})`,
    artist: 'YouTube',
    durationSec: 210,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

async function searchYouTubeViaHtml(query: string): Promise<YtSearchResult[]> {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en&gl=US`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) throw new Error(`YouTube HTTP ${res.status}`);
  const html = await res.text();
  return parseYtInitialData(html);
}

/**
 * Pure non-AI metadata & chapter parser from YouTube watch page HTML.
 * Extracts real duration and video chapters (timestamps) when available.
 */
async function fetchYouTubeChapters(videoId: string): Promise<{
  durationSec?: number;
  chapters: Array<{ title: string; startSec: number }>;
}> {
  const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&hl=en`, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return { chapters: [] };
  const html = await res.text();

  // Extract lengthSeconds if present
  const lenMatch = html.match(/"lengthSeconds":"(\d+)"/);
  const durationSec = lenMatch ? Math.max(20, Math.min(600, Number(lenMatch[1]))) : undefined;

  // Parse chapter timestamps from description/player data
  const chapters: Array<{ title: string; startSec: number }> = [];
  const chapRegex = /"chapterRenderer":\{"title":\{"simpleText":"([^"]+)"\},"timeRangeStartMillis":(\d+)/g;
  let m: RegExpExecArray | null;
  while ((m = chapRegex.exec(html)) !== null) {
    const title = m[1].trim();
    const startSec = Math.round(Number(m[2]) / 1000);
    if (Number.isFinite(startSec)) {
      chapters.push({ title, startSec });
    }
    if (chapters.length >= 10) break;
  }

  return { durationSec, chapters };
}

const app = express();
app.use(express.json({ limit: '512kb' }));

// Direct YouTube Search (no AI)
app.get('/api/yt-search', async (req, res) => {
  const query = String(req.query.q ?? '').trim();
  if (!query) {
    res.status(400).json({ error: 'กรุณาพิมพ์ชื่อเพลง ศิลปิน หรือวางลิงก์ YouTube' });
    return;
  }

  try {
    const directId = extractVideoIdFromUrl(query);
    if (directId) {
      const meta = await fetchDirectVideoMeta(directId);
      res.json({ results: meta ? [meta] : [], provider: 'direct-url' });
      return;
    }

    const results = await searchYouTubeViaHtml(query);
    res.json({ results, provider: 'youtube' });
  } catch (err) {
    console.error('YT search error:', err);
    res.status(502).json({ error: 'ค้นหา YouTube ไม่สำเร็จ ลองพิมพ์ใหม่อีกครั้งหรือวางลิงก์ตรงๆ' });
  }
});

// Direct YouTube video chapters & exact duration (no AI)
app.get('/api/yt-meta', async (req, res) => {
  const videoId = String(req.query.videoId ?? '').trim();
  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    res.status(400).json({ error: 'Invalid videoId' });
    return;
  }

  try {
    const meta = await fetchYouTubeChapters(videoId);
    res.json(meta);
  } catch {
    res.json({ chapters: [] });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname);
    const publicDist = path.resolve(__dirname, 'dist');
    const staticDir = distDir.endsWith('dist') ? distDir : publicDist;
    app.use(express.static(staticDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TravelBeat server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
