import type { Playlist, Track, OfflineTrackRecord } from '../types/music';

const DB_NAME = 'awtar_music_offline_db';
const DB_VERSION = 1;

const STORES = {
  OFFLINE_TRACKS: 'offline_tracks',
  FAVORITES: 'favorites',
  PLAYLISTS: 'playlists',
  HISTORY: 'history',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.OFFLINE_TRACKS)) {
        const store = db.createObjectStore(STORES.OFFLINE_TRACKS, { keyPath: 'id' });
        store.createIndex('downloadedAt', 'downloadedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.FAVORITES)) {
        db.createObjectStore(STORES.FAVORITES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.PLAYLISTS)) {
        db.createObjectStore(STORES.PLAYLISTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.HISTORY)) {
        const hist = db.createObjectStore(STORES.HISTORY, { keyPath: 'id' });
        hist.createIndex('playedAt', 'playedAt', { unique: false });
      }
    };
  });
  return dbPromise;
}

function txRequest<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = executor(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })
  );
}

// --- Offline Tracks (Audio + Artwork Blobs) ---

export async function saveOfflineTrack(record: OfflineTrackRecord): Promise<void> {
  await txRequest(STORES.OFFLINE_TRACKS, 'readwrite', (store) => store.put(record));
}

export async function getOfflineTrack(id: string): Promise<OfflineTrackRecord | undefined> {
  return txRequest(STORES.OFFLINE_TRACKS, 'readonly', (store) => store.get(id));
}

export async function getAllOfflineTracks(): Promise<OfflineTrackRecord[]> {
  const list = await txRequest<OfflineTrackRecord[]>(STORES.OFFLINE_TRACKS, 'readonly', (store) =>
    store.getAll()
  );
  return list.sort((a, b) => (b.downloadedAt ?? 0) - (a.downloadedAt ?? 0));
}

export async function deleteOfflineTrack(id: string): Promise<void> {
  await txRequest(STORES.OFFLINE_TRACKS, 'readwrite', (store) => store.delete(id));
}

export async function clearAllOfflineTracks(): Promise<void> {
  await txRequest(STORES.OFFLINE_TRACKS, 'readwrite', (store) => store.clear());
}

// --- Favorites ---

interface FavoriteEntry extends Track {
  likedAt: number;
}

export async function getAllFavorites(): Promise<Track[]> {
  const rows = await txRequest<FavoriteEntry[]>(STORES.FAVORITES, 'readonly', (store) =>
    store.getAll()
  );
  return rows.sort((a, b) => (b.likedAt ?? 0) - (a.likedAt ?? 0));
}

export async function saveFavorite(track: Track): Promise<void> {
  const entry: FavoriteEntry = { ...track, likedAt: Date.now() };
  await txRequest(STORES.FAVORITES, 'readwrite', (store) => store.put(entry));
}

export async function removeFavorite(id: string): Promise<void> {
  await txRequest(STORES.FAVORITES, 'readwrite', (store) => store.delete(id));
}

// --- Playlists ---

export async function getAllPlaylists(): Promise<Playlist[]> {
  const rows = await txRequest<Playlist[]>(STORES.PLAYLISTS, 'readonly', (store) => store.getAll());
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function savePlaylist(playlist: Playlist): Promise<void> {
  await txRequest(STORES.PLAYLISTS, 'readwrite', (store) => store.put(playlist));
}

export async function deletePlaylist(id: string): Promise<void> {
  await txRequest(STORES.PLAYLISTS, 'readwrite', (store) => store.delete(id));
}

// --- Listening History ---

interface HistoryEntry extends Track {
  playedAt: number;
}

export async function addHistoryTrack(track: Track): Promise<void> {
  const entry: HistoryEntry = { ...track, playedAt: Date.now() };
  await txRequest(STORES.HISTORY, 'readwrite', (store) => store.put(entry));
}

export async function getRecentHistory(limit = 20): Promise<Track[]> {
  const rows = await txRequest<HistoryEntry[]>(STORES.HISTORY, 'readonly', (store) =>
    store.getAll()
  );
  return rows.sort((a, b) => b.playedAt - a.playedAt).slice(0, limit);
}

export async function clearHistory(): Promise<void> {
  await txRequest(STORES.HISTORY, 'readwrite', (store) => store.clear());
}
