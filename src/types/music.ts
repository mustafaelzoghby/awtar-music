export type ThemeId = 'emerald' | 'amethyst' | 'amber' | 'crimson';
export type Lang = 'ar' | 'en';
export type RepeatMode = 'off' | 'all' | 'one';
export type VisualizerMode = 'bars' | 'wave' | 'circle';
export type NavTab = 'discover' | 'search' | 'offline' | 'favorites' | 'playlists';

export interface Track {
  id: string;
  title: string;
  artist: string;
  artistHandle?: string;
  artistVerified?: boolean;
  artistAvatar?: string;
  duration: number;
  genre: string;
  mood?: string;
  bpm?: number;
  musicalKey?: string;
  playCount?: number;
  favoriteCount?: number;
  artworkUrl?: string;
  artworkLargeUrl?: string;
  streamUrl?: string;
  streamMirrors?: string[];
  description?: string;
  releaseDate?: string;
  album?: string;
  artistId?: string;
  externalUrl?: string;
  isPreview?: boolean;
  isLive?: boolean;
  source: 'audius' | 'itunes' | 'archive' | 'radio' | 'local';
  sizeBytes?: number;
  downloadedAt?: number;
}

export interface OfflineTrackRecord extends Track {
  audioBlob: Blob;
  artworkBlob?: Blob;
  downloadedAt: number;
  sizeBytes: number;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  tracks: Track[];
  createdAt: number;
  updatedAt: number;
}

export interface EqPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  gains: number[];
}

export interface DownloadProgress {
  trackId: string;
  percent: number;
  loadedBytes: number;
  totalBytes: number;
  status: 'downloading' | 'saving' | 'error';
  error?: string;
}
