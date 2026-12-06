import type { Track } from '../types/music';

const BASE_URL = 'https://api.audius.co/v1';
const APP_NAME = 'AwtarMusic';
const TRENDING_CACHE_KEY = 'awtar_cached_trending_v1';

interface AudiusArtwork {
  '150x150'?: string;
  '480x480'?: string;
  '1000x1000'?: string;
  mirrors?: string[];
}

interface AudiusRawTrack {
  id: string;
  title: string;
  duration: number;
  genre?: string;
  mood?: string;
  bpm?: number;
  musical_key?: string;
  play_count?: number;
  favorite_count?: number;
  description?: string;
  release_date?: string;
  is_streamable?: boolean;
  is_stream_gated?: boolean;
  artwork?: AudiusArtwork | null;
  stream?: {
    url?: string;
    mirrors?: string[];
  } | null;
  user?: {
    name?: string;
    handle?: string;
    is_verified?: boolean;
    profile_picture?: AudiusArtwork | null;
  };
}

export interface AudiusRemotePlaylist {
  id: string;
  name: string;
  description?: string;
  artworkUrl?: string;
  creatorName: string;
  trackCount: number;
  tracks: Track[];
}

function mapRawTrack(raw: AudiusRawTrack): Track | null {
  if (!raw || !raw.id || raw.is_streamable === false || raw.is_stream_gated) {
    return null;
  }

  const streamMirrors: string[] = [];
  if (raw.stream?.url) streamMirrors.push(raw.stream.url);
  if (Array.isArray(raw.stream?.mirrors)) {
    for (const mirror of raw.stream.mirrors) {
      if (mirror && raw.stream?.url) {
        try {
          const parsed = new URL(raw.stream.url);
          streamMirrors.push(`${mirror.replace(/\/$/, '')}${parsed.pathname}${parsed.search}`);
        } catch {
          // ignore malformed mirror
        }
      }
    }
  }
  streamMirrors.push(`${BASE_URL}/tracks/${raw.id}/stream?app_name=${APP_NAME}`);

  const artworkUrl =
    raw.artwork?.['480x480'] || raw.artwork?.['150x150'] || raw.artwork?.['1000x1000'];
  const artworkLargeUrl =
    raw.artwork?.['1000x1000'] || raw.artwork?.['480x480'] || raw.artwork?.['150x150'];

  return {
    id: raw.id,
    title: raw.title || 'Untitled Track',
    artist: raw.user?.name || raw.user?.handle || 'Unknown Artist',
    artistHandle: raw.user?.handle,
    artistVerified: Boolean(raw.user?.is_verified),
    artistAvatar: raw.user?.profile_picture?.['150x150'],
    duration: Number(raw.duration) || 0,
    genre: raw.genre || 'Music',
    mood: raw.mood || undefined,
    bpm: raw.bpm || undefined,
    musicalKey: raw.musical_key || undefined,
    playCount: raw.play_count ?? 0,
    favoriteCount: raw.favorite_count ?? 0,
    artworkUrl,
    artworkLargeUrl,
    streamUrl: streamMirrors[0],
    streamMirrors,
    description: raw.description || undefined,
    releaseDate: raw.release_date || undefined,
    source: 'audius',
  };
}

async function fetchJson<T>(endpoint: string, signal?: AbortSignal): Promise<T> {
  const separator = endpoint.includes('?') ? '&' : '?';
  const url = `${BASE_URL}${endpoint}${separator}app_name=${APP_NAME}`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`Audius API error (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export async function getTrendingTracks(
  genre = '',
  time: 'week' | 'month' | 'year' | 'allTime' = 'week',
  limit = 24,
  signal?: AbortSignal
): Promise<Track[]> {
  const params = new URLSearchParams({ time, limit: String(limit) });
  if (genre && genre !== 'All') {
    params.set('genre', genre);
  }
  const res = await fetchJson<{ data: AudiusRawTrack[] }>(
    `/tracks/trending?${params.toString()}`,
    signal
  );
  const tracks = (res.data || []).map(mapRawTrack).filter((t): t is Track => Boolean(t));

  if (!genre || genre === 'All') {
    try {
      localStorage.setItem(TRENDING_CACHE_KEY, JSON.stringify(tracks.slice(0, 18)));
    } catch {
      // ignore storage quota errors
    }
  }
  return tracks;
}

export function getCachedTrendingTracks(): Track[] {
  try {
    const raw = localStorage.getItem(TRENDING_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function getUndergroundTrending(
  limit = 16,
  signal?: AbortSignal
): Promise<Track[]> {
  const res = await fetchJson<{ data: AudiusRawTrack[] }>(
    `/tracks/trending/underground?limit=${limit}`,
    signal
  );
  return (res.data || []).map(mapRawTrack).filter((t): t is Track => Boolean(t));
}

export interface AudiusArtist {
  id: string;
  name: string;
  handle: string;
  isVerified: boolean;
  avatarUrl?: string;
  followerCount: number;
  trackCount: number;
  bio?: string;
}

export async function searchTracks(
  query: string,
  limit = 30,
  signal?: AbortSignal
): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const params = new URLSearchParams({ query: trimmed, limit: String(limit) });
  const res = await fetchJson<{ data: AudiusRawTrack[] }>(
    `/tracks/search?${params.toString()}`,
    signal
  );
  return (res.data || []).map(mapRawTrack).filter((t): t is Track => Boolean(t));
}

interface AudiusRawUser {
  id: string;
  name?: string;
  handle?: string;
  is_verified?: boolean;
  follower_count?: number;
  track_count?: number;
  bio?: string;
  profile_picture?: AudiusArtwork | null;
}

export async function searchArtists(
  query: string,
  limit = 8,
  signal?: AbortSignal
): Promise<AudiusArtist[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const params = new URLSearchParams({ query: trimmed, limit: String(limit) });
  const res = await fetchJson<{ data: AudiusRawUser[] }>(
    `/users/search?${params.toString()}`,
    signal
  );
  return (res.data || [])
    .filter((u) => u && u.id && (u.track_count ?? 0) > 0)
    .map((u) => ({
      id: u.id,
      name: u.name || u.handle || 'Artist',
      handle: u.handle || '',
      isVerified: Boolean(u.is_verified),
      avatarUrl: u.profile_picture?.['480x480'] || u.profile_picture?.['150x150'],
      followerCount: u.follower_count ?? 0,
      trackCount: u.track_count ?? 0,
      bio: u.bio,
    }));
}

export async function getArtistTracks(
  userId: string,
  limit = 25,
  signal?: AbortSignal
): Promise<Track[]> {
  const res = await fetchJson<{ data: AudiusRawTrack[] }>(
    `/users/${encodeURIComponent(userId)}/tracks?limit=${limit}`,
    signal
  );
  return (res.data || []).map(mapRawTrack).filter((t): t is Track => Boolean(t));
}

interface AudiusRawPlaylist {
  id: string;
  playlist_name?: string;
  description?: string;
  artwork?: AudiusArtwork | null;
  user?: { name?: string; handle?: string };
  tracks?: AudiusRawTrack[];
  track_count?: number;
}

export async function getTrendingPlaylists(
  limit = 8,
  signal?: AbortSignal
): Promise<AudiusRemotePlaylist[]> {
  const res = await fetchJson<{ data: AudiusRawPlaylist[] }>(
    `/playlists/trending?time=month&limit=${limit}`,
    signal
  );
  return (res.data || [])
    .map((pl) => {
      const tracks = (pl.tracks || []).map(mapRawTrack).filter((t): t is Track => Boolean(t));
      return {
        id: pl.id,
        name: pl.playlist_name || 'Curated Mix',
        description: pl.description,
        artworkUrl: pl.artwork?.['480x480'] || pl.artwork?.['150x150'] || tracks[0]?.artworkUrl,
        creatorName: pl.user?.name || pl.user?.handle || 'Audius',
        trackCount: pl.track_count || tracks.length,
        tracks,
      };
    })
    .filter((pl) => pl.tracks.length > 0 || pl.trackCount > 0);
}

export async function getPlaylistTracks(
  playlistId: string,
  signal?: AbortSignal
): Promise<Track[]> {
  const res = await fetchJson<{ data: AudiusRawTrack[] }>(
    `/playlists/${encodeURIComponent(playlistId)}/tracks`,
    signal
  );
  return (res.data || []).map(mapRawTrack).filter((t): t is Track => Boolean(t));
}

export function getCandidateStreamUrls(track: Track): string[] {
  const list = [...(track.streamMirrors || [])];
  if (track.streamUrl && !list.includes(track.streamUrl)) {
    list.unshift(track.streamUrl);
  }
  if (track.source === 'audius') {
    const fallback = `${BASE_URL}/tracks/${track.id}/stream?app_name=${APP_NAME}`;
    if (!list.includes(fallback)) list.push(fallback);
  }
  return list;
}

export async function downloadTrackBlobs(
  track: Track,
  onProgress: (percent: number, loadedBytes: number, totalBytes: number) => void,
  signal?: AbortSignal
): Promise<{ audioBlob: Blob; artworkBlob?: Blob }> {
  const urls = getCandidateStreamUrls(track);
  let lastError: Error = new Error('No stream URL available');

  for (const url of urls) {
    try {
      const response = await fetch(url, { signal, mode: 'cors' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const contentLengthHeader = response.headers.get('content-length');
      const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;

      if (!response.body) {
        const blob = await response.blob();
        onProgress(100, blob.size, blob.size);
        const artworkBlob = await tryFetchArtworkBlob(track.artworkUrl, signal);
        return { audioBlob: blob, artworkBlob };
      }

      const reader = response.body.getReader();
      const chunks: Uint8Array<ArrayBuffer>[] = [];
      let loadedBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(new Uint8Array(value));
          loadedBytes += value.byteLength;
          const percent = totalBytes > 0 ? Math.min(99, Math.round((loadedBytes / totalBytes) * 100)) : 50;
          onProgress(percent, loadedBytes, totalBytes);
        }
      }

      const mimeType = response.headers.get('content-type') || 'audio/mpeg';
      const audioBlob = new Blob(chunks, { type: mimeType });
      onProgress(100, audioBlob.size, audioBlob.size);

      const artworkBlob = await tryFetchArtworkBlob(track.artworkUrl, signal);
      return { audioBlob, artworkBlob };
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  throw lastError;
}

async function tryFetchArtworkBlob(
  url?: string,
  signal?: AbortSignal
): Promise<Blob | undefined> {
  if (!url) return undefined;
  try {
    const res = await fetch(url, { signal, mode: 'cors' });
    if (!res.ok) return undefined;
    return await res.blob();
  } catch {
    return undefined;
  }
}
