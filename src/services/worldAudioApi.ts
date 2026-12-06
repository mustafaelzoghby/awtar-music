import type { Track } from '../types/music';

const RADIO_API = 'https://de1.api.radio-browser.info/json';
const ARCHIVE_API = 'https://archive.org';

interface RadioRawStation {
  stationuuid: string;
  name: string;
  url_resolved?: string;
  url?: string;
  favicon?: string;
  country?: string;
  countrycode?: string;
  tags?: string;
  bitrate?: number;
  votes?: number;
}

export const FEATURED_ARABIC_RADIO: Track[] = [
  {
    id: 'radio-nogoum-fm',
    title: 'Nogoum FM 100.6 — نجوم إف إم',
    artist: 'Cairo Live • Egyptian & Arabic Hits',
    duration: 0,
    genre: 'Egyptian Pop & Hits',
    streamUrl: 'https://stream-159.zeno.fm/qb1zvsykm98uv',
    streamMirrors: ['https://stream-159.zeno.fm/qb1zvsykm98uv'],
    isLive: true,
    source: 'radio',
  },
  {
    id: 'radio-om-kalthom',
    title: 'Umm Kulthum Radio — إذاعة أم كلثوم',
    artist: 'Cairo Live • 24/7 Arabic Classics',
    duration: 0,
    genre: 'Arabic Classics',
    streamUrl: 'https://stream.zeno.fm/zsgrfxg71s8uv',
    streamMirrors: ['https://stream.zeno.fm/zsgrfxg71s8uv'],
    isLive: true,
    source: 'radio',
  },
];

export async function getEgyptianAndArabicRadio(signal?: AbortSignal): Promise<Track[]> {
  const [egRes, arRes] = await Promise.all([
    fetch(`${RADIO_API}/stations/bycountrycodeexact/EG?limit=20&order=clickcount&reverse=true&hidebroken=true`, {
      signal,
    })
      .then((r) => (r.ok ? (r.json() as Promise<RadioRawStation[]>) : []))
      .catch(() => [] as RadioRawStation[]),
    fetch(`${RADIO_API}/stations/bytag/arabic?limit=20&order=clickcount&reverse=true&hidebroken=true`, {
      signal,
    })
      .then((r) => (r.ok ? (r.json() as Promise<RadioRawStation[]>) : []))
      .catch(() => [] as RadioRawStation[]),
  ]);

  const map = new Map<string, Track>();
  for (const st of [...egRes, ...arRes]) {
    const stream = st.url_resolved || st.url;
    if (!st.stationuuid || !st.name || !stream) continue;
    // Prefer HTTPS streams for modern WebView/browser compatibility
    if (!stream.startsWith('https://')) continue;
    if (!map.has(st.stationuuid)) {
      map.set(st.stationuuid, {
        id: `radio-${st.stationuuid}`,
        title: st.name.trim(),
        artist: `${st.country || 'Live Radio'}${st.bitrate ? ` • ${st.bitrate}kbps` : ''}`,
        duration: 0,
        genre: st.tags ? st.tags.split(',').slice(0, 2).join(', ') : 'Live Radio',
        artworkUrl: st.favicon && st.favicon.startsWith('https://') ? st.favicon : undefined,
        artworkLargeUrl: st.favicon && st.favicon.startsWith('https://') ? st.favicon : undefined,
        streamUrl: stream,
        streamMirrors: [stream],
        playCount: st.votes,
        isLive: true,
        source: 'radio',
      });
    }
  }

  const list = Array.from(map.values());
  return list.length > 0 ? list : FEATURED_ARABIC_RADIO;
}

export async function searchRadioStations(
  query: string,
  limit = 16,
  signal?: AbortSignal
): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const res = await fetch(
    `${RADIO_API}/stations/search?name=${encodeURIComponent(trimmed)}&limit=${limit}&order=clickcount&reverse=true&hidebroken=true`,
    { signal }
  );
  if (!res.ok) return [];
  const data = (await res.json()) as RadioRawStation[];
  return data
    .filter((st) => st.stationuuid && st.name && (st.url_resolved || st.url)?.startsWith('https://'))
    .map((st) => {
      const stream = (st.url_resolved || st.url)!;
      return {
        id: `radio-${st.stationuuid}`,
        title: st.name.trim(),
        artist: `${st.country || 'Live Radio'}${st.bitrate ? ` • ${st.bitrate}kbps` : ''}`,
        duration: 0,
        genre: st.tags ? st.tags.split(',').slice(0, 2).join(', ') : 'Live Radio',
        artworkUrl: st.favicon && st.favicon.startsWith('https://') ? st.favicon : undefined,
        streamUrl: stream,
        streamMirrors: [stream],
        isLive: true,
        source: 'radio' as const,
      };
    });
}

interface ArchiveDoc {
  identifier?: string;
  title?: string;
  creator?: string | string[];
  avg_rating?: number;
  downloads?: number;
}

interface ArchiveFileItem {
  name?: string;
  format?: string;
  length?: string;
}

export async function searchArchiveFullTracks(
  query: string,
  limit = 8,
  signal?: AbortSignal
): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const q = `mediatype:audio AND (${trimmed})`;
  const url = `${ARCHIVE_API}/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier,title,creator,downloads&sort[]=downloads+desc&rows=${limit}&output=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const json = (await res.json()) as { response?: { docs?: ArchiveDoc[] } };
  const docs = (json.response?.docs || []).filter((doc) => doc.identifier && doc.title);

  const resolved = await Promise.all(
    docs.map(async (doc): Promise<Track | null> => {
      const id = doc.identifier!;
      try {
        const filesRes = await fetch(
          `${ARCHIVE_API}/metadata/${encodeURIComponent(id)}/files`,
          { signal }
        );
        if (!filesRes.ok) return null;
        const filesJson = (await filesRes.json()) as { result?: ArchiveFileItem[] };
        const mp3 = (filesJson.result || []).find(
          (f) => f.name && /\.mp3$/i.test(f.name) && !f.name.startsWith('__')
        );
        if (!mp3?.name) return null;

        const streamUrl = `https://archive.org/download/${encodeURIComponent(id)}/${mp3.name
          .split('/')
          .map(encodeURIComponent)
          .join('/')}`;
        const creator = Array.isArray(doc.creator) ? doc.creator.join(', ') : doc.creator;
        const dur = mp3.length ? Math.round(parseFloat(mp3.length)) : 0;

        return {
          id: `archive-${id}`,
          title: doc.title!,
          artist: creator || 'Internet Archive',
          duration: Number.isFinite(dur) ? dur : 0,
          genre: 'Archive Full Audio',
          artworkUrl: `https://archive.org/services/img/${encodeURIComponent(id)}`,
          artworkLargeUrl: `https://archive.org/services/img/${encodeURIComponent(id)}`,
          streamUrl,
          streamMirrors: [streamUrl],
          playCount: doc.downloads,
          source: 'archive',
        };
      } catch {
        return null;
      }
    })
  );

  return resolved.filter((t): t is Track => Boolean(t));
}
