import type { Track } from '../types/music';
import type { AudiusArtist } from './audiusApi';

const ITUNES_BASE = 'https://itunes.apple.com';

interface ItunesRawItem {
  wrapperType?: string;
  kind?: string;
  trackId?: number;
  artistId?: number;
  collectionId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
  releaseDate?: string;
  trackViewUrl?: string;
  artistLinkUrl?: string;
}

function upgradeArtwork(url?: string, size = 600): string | undefined {
  if (!url) return undefined;
  return url.replace(/\/\d+x\d+bb\./, `/${size}x${size}bb.`);
}

function mapItunesTrack(item: ItunesRawItem): Track | null {
  if (!item.trackId || !item.trackName || !item.previewUrl) return null;
  const artSmall = upgradeArtwork(item.artworkUrl100, 480) || item.artworkUrl100;
  const artLarge = upgradeArtwork(item.artworkUrl100, 1000) || artSmall;

  return {
    id: `itunes-${item.trackId}`,
    title: item.trackName,
    artist: item.artistName || 'Unknown Artist',
    artistId: item.artistId ? `itunes-artist-${item.artistId}` : undefined,
    album: item.collectionName,
    duration: 30, // Official iTunes preview clip duration
    genre: item.primaryGenreName || 'Arabic Pop',
    artworkUrl: artSmall,
    artworkLargeUrl: artLarge,
    streamUrl: item.previewUrl,
    streamMirrors: [item.previewUrl],
    releaseDate: item.releaseDate,
    externalUrl: item.trackViewUrl,
    isPreview: true,
    source: 'itunes',
  };
}

export async function searchItunesTracks(
  query: string,
  limit = 30,
  country = 'EG',
  signal?: AbortSignal
): Promise<Track[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const params = new URLSearchParams({
    term: trimmed,
    entity: 'song',
    country,
    limit: String(limit),
  });
  const res = await fetch(`${ITUNES_BASE}/search?${params.toString()}`, { signal });
  if (!res.ok) throw new Error(`iTunes API error (${res.status})`);
  const json = (await res.json()) as { results?: ItunesRawItem[] };
  return (json.results || []).map(mapItunesTrack).filter((t): t is Track => Boolean(t));
}

export async function searchItunesArtists(
  query: string,
  limit = 8,
  country = 'EG',
  signal?: AbortSignal
): Promise<AudiusArtist[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const params = new URLSearchParams({
    term: trimmed,
    entity: 'song',
    country,
    limit: '25',
  });
  const res = await fetch(`${ITUNES_BASE}/search?${params.toString()}`, { signal });
  if (!res.ok) return [];
  const json = (await res.json()) as { results?: ItunesRawItem[] };
  const map = new Map<string, AudiusArtist>();

  for (const item of json.results || []) {
    if (!item.artistId || !item.artistName) continue;
    const key = String(item.artistId);
    const existing = map.get(key);
    if (existing) {
      existing.trackCount += 1;
    } else {
      map.set(key, {
        id: `itunes-artist-${item.artistId}`,
        name: item.artistName,
        handle: item.primaryGenreName || 'Artist',
        isVerified: true,
        avatarUrl: upgradeArtwork(item.artworkUrl100, 480),
        followerCount: 0,
        trackCount: 1,
      });
    }
    if (map.size >= limit) break;
  }

  return Array.from(map.values());
}

export async function getItunesArtistTracks(
  artistId: string,
  limit = 30,
  country = 'EG',
  signal?: AbortSignal
): Promise<Track[]> {
  const numericId = artistId.replace('itunes-artist-', '');
  const params = new URLSearchParams({
    id: numericId,
    entity: 'song',
    country,
    limit: String(limit),
  });
  const res = await fetch(`${ITUNES_BASE}/lookup?${params.toString()}`, { signal });
  if (!res.ok) throw new Error(`iTunes lookup error (${res.status})`);
  const json = (await res.json()) as { results?: ItunesRawItem[] };
  return (json.results || []).map(mapItunesTrack).filter((t): t is Track => Boolean(t));
}

export interface SpotlightArtist {
  id: string;
  nameAr: string;
  nameEn: string;
  query: string;
  tag: string;
}

export const EGYPTIAN_SPOTLIGHT_ARTISTS: SpotlightArtist[] = [
  { id: 'wegz', nameAr: 'ويجز', nameEn: 'Wegz', query: 'Wegz', tag: 'Rap' },
  { id: 'amr-diab', nameAr: 'عمرو دياب', nameEn: 'Amr Diab', query: 'Amr Diab', tag: 'Pop' },
  { id: 'marwan-pablo', nameAr: 'مروان بابلو', nameEn: 'Marwan Pablo', query: 'Marwan Pablo', tag: 'Trap' },
  { id: 'cairokee', nameAr: 'كايروكي', nameEn: 'Cairokee', query: 'Cairokee', tag: 'Rock' },
  { id: 'sherine', nameAr: 'شيرين', nameEn: 'Sherine', query: 'Sherine', tag: 'Pop' },
  { id: 'abyusif', nameAr: 'أبيوسف', nameEn: 'Abyusif', query: 'Abyusif', tag: 'Rap' },
  { id: 'afroto', nameAr: 'عفروتو', nameEn: 'Afroto', query: 'Afroto', tag: 'Trap' },
  { id: 'tul8te', nameAr: 'توليت', nameEn: 'TUL8TE', query: 'TUL8TE', tag: 'Indie' },
  { id: 'marwan-moussa', nameAr: 'مروان موسى', nameEn: 'Marwan Moussa', query: 'Marwan Moussa', tag: 'Rap' },
  { id: 'tamer-hosny', nameAr: 'تامر حسني', nameEn: 'Tamer Hosny', query: 'Tamer Hosny', tag: 'Pop' },
  { id: 'lege-cy', nameAr: 'ليجي سي', nameEn: 'Lege-Cy', query: 'Lege-Cy', tag: 'Rap' },
  { id: 'bahaa-sultan', nameAr: 'بهاء سلطان', nameEn: 'Bahaa Sultan', query: 'Bahaa Sultan', tag: 'Pop' },
  { id: 'essam-sasa', nameAr: 'عصام صاصا', nameEn: 'Essam Sasa', query: 'Essam Sasa', tag: 'Shaabi' },
  { id: 'elissa', nameAr: 'إليسا', nameEn: 'Elissa', query: 'Elissa', tag: 'Arabic' },
];

const EG_HITS_CACHE_KEY = 'awtar_cached_eg_hits_v1';

export async function getEgyptianTrendingMix(signal?: AbortSignal): Promise<Track[]> {
  const queries = ['Wegz', 'Amr Diab', 'Cairokee', 'Marwan Pablo', 'Sherine', 'TUL8TE'];
  const batches = await Promise.all(
    queries.map((q) => searchItunesTracks(q, 4, 'EG', signal).catch(() => []))
  );

  // Interleave tracks across top Egyptian artists for a rich varied chart
  const mixed: Track[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(...batches.map((b) => b.length), 0);
  for (let i = 0; i < maxLen; i++) {
    for (const batch of batches) {
      const tr = batch[i];
      if (tr && !seen.has(tr.id)) {
        seen.add(tr.id);
        mixed.push(tr);
      }
    }
  }

  if (mixed.length > 0) {
    try {
      localStorage.setItem(EG_HITS_CACHE_KEY, JSON.stringify(mixed.slice(0, 18)));
    } catch {
      // ignore quota
    }
  }
  return mixed;
}

export function getCachedEgyptianMix(): Track[] {
  try {
    const raw = localStorage.getItem(EG_HITS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
