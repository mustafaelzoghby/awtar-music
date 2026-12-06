import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audioEngine } from '../services/audioEngine';
import {
  downloadTrackBlobs,
  getCandidateStreamUrls,
} from '../services/audiusApi';
import {
  addHistoryTrack,
  clearAllOfflineTracks,
  deleteOfflineTrack,
  deletePlaylist,
  getAllFavorites,
  getAllOfflineTracks,
  getAllPlaylists,
  getOfflineTrack,
  getRecentHistory,
  removeFavorite,
  saveFavorite,
  saveOfflineTrack,
  savePlaylist,
} from '../services/offlineDb';
import {
  stopNativePlayback,
  subscribeNativeMediaActions,
  updateNativePlaybackNotification,
} from '../services/nativeBridge';
import { EQ_PRESETS } from '../services/themes';
import { sanitizeFilename } from '../utils/format';
import type {
  DownloadProgress,
  Lang,
  NavTab,
  OfflineTrackRecord,
  Playlist,
  RepeatMode,
  ThemeId,
  Track,
  VisualizerMode,
} from '../types/music';

interface ToastState {
  id: number;
  message: string;
  type: 'info' | 'success' | 'error';
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const PREFS_KEY = 'awtar_prefs_v1';

interface SavedPrefs {
  lang: Lang;
  themeId: ThemeId;
  volume: number;
  eqPresetId: string;
  eqGains: number[];
  visualizerMode: VisualizerMode;
}

function loadPrefs(): SavedPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        lang: parsed.lang === 'en' ? 'en' : 'ar',
        themeId: ['emerald', 'amethyst', 'amber', 'crimson'].includes(parsed.themeId)
          ? parsed.themeId
          : 'emerald',
        volume: typeof parsed.volume === 'number' ? parsed.volume : 0.85,
        eqPresetId: parsed.eqPresetId || 'flat',
        eqGains: Array.isArray(parsed.eqGains) && parsed.eqGains.length === 10
          ? parsed.eqGains
          : EQ_PRESETS[0].gains,
        visualizerMode: ['bars', 'wave', 'circle'].includes(parsed.visualizerMode)
          ? parsed.visualizerMode
          : 'bars',
      };
    }
  } catch {
    // fallback defaults
  }
  return {
    lang: 'ar',
    themeId: 'emerald',
    volume: 0.85,
    eqPresetId: 'flat',
    eqGains: [...EQ_PRESETS[0].gains],
    visualizerMode: 'bars',
  };
}

export function useMusicApp() {
  const initialPrefs = useMemo(() => loadPrefs(), []);

  const [lang, setLang] = useState<Lang>(initialPrefs.lang);
  const [themeId, setThemeId] = useState<ThemeId>(initialPrefs.themeId);
  const [activeTab, setActiveTab] = useState<NavTab>('discover');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Playback state
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [volume, setVolumeState] = useState(initialPrefs.volume);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1);

  // Audio DSP & Visualizer
  const [eqPresetId, setEqPresetId] = useState(initialPrefs.eqPresetId);
  const [eqGains, setEqGains] = useState<number[]>(initialPrefs.eqGains);
  const [visualizerMode, setVisualizerMode] = useState<VisualizerMode>(
    initialPrefs.visualizerMode
  );

  // Sleep timer
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);

  // Persistence libraries
  const [offlineTracks, setOfflineTracks] = useState<Track[]>([]);
  const [favorites, setFavorites] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [history, setHistory] = useState<Track[]>([]);
  const [downloads, setDownloads] = useState<Record<string, DownloadProgress>>({});
  const [toast, setToast] = useState<ToastState | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const activeAudioBlobUrlRef = useRef<string | null>(null);
  const offlineArtworkUrlsRef = useRef<Map<string, string>>(new Map());
  const downloadControllersRef = useRef<Map<string, AbortController>>(new Map());

  const currentTrack = queueIndex >= 0 && queueIndex < queue.length ? queue[queueIndex] : null;

  const showToast = useCallback(
    (message: string, type: 'info' | 'success' | 'error' = 'info') => {
      const id = Date.now();
      setToast({ id, message, type });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3600);
    },
    []
  );

  // Persist user preferences & update document dir/lang
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ lang, themeId, volume, eqPresetId, eqGains, visualizerMode })
      );
    } catch {
      // ignore
    }
  }, [lang, themeId, volume, eqPresetId, eqGains, visualizerMode]);

  // Apply EQ gains to engine
  useEffect(() => {
    audioEngine.setEqGains(eqGains);
  }, [eqGains]);

  // Online/offline listeners & PWA install prompt
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      showToast(lang === 'ar' ? 'تم استعادة الاتصال بالإنترنت' : 'Back online', 'success');
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast(
        lang === 'ar'
          ? 'انقطع الإنترنت — الأوفلاين جاهز للتشغيل'
          : 'Offline mode active — downloaded tracks remain playable',
        'info'
      );
    };
    const onInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
    };
  }, [lang, showToast]);

  const refreshOfflineLibrary = useCallback(async () => {
    const records: OfflineTrackRecord[] = await getAllOfflineTracks();
    const oldMap = offlineArtworkUrlsRef.current;
    const nextMap = new Map<string, string>();

    const mapped: Track[] = records.map((rec) => {
      let localArt = oldMap.get(rec.id);
      if (!localArt && rec.artworkBlob) {
        localArt = URL.createObjectURL(rec.artworkBlob);
      }
      if (localArt) {
        nextMap.set(rec.id, localArt);
      }
      return {
        id: rec.id,
        title: rec.title,
        artist: rec.artist,
        artistHandle: rec.artistHandle,
        artistVerified: rec.artistVerified,
        duration: rec.duration,
        genre: rec.genre,
        mood: rec.mood,
        bpm: rec.bpm,
        musicalKey: rec.musicalKey,
        playCount: rec.playCount,
        favoriteCount: rec.favoriteCount,
        artworkUrl: localArt || rec.artworkUrl,
        artworkLargeUrl: localArt || rec.artworkLargeUrl,
        streamUrl: rec.streamUrl,
        streamMirrors: rec.streamMirrors,
        source: rec.source,
        sizeBytes: rec.sizeBytes,
        downloadedAt: rec.downloadedAt,
      };
    });

    // Revoke artwork URLs that were deleted
    oldMap.forEach((url, id) => {
      if (!nextMap.has(id)) URL.revokeObjectURL(url);
    });
    offlineArtworkUrlsRef.current = nextMap;
    setOfflineTracks(mapped);
  }, []);

  // Load IndexedDB state on startup
  useEffect(() => {
    refreshOfflineLibrary();
    getAllFavorites().then(setFavorites);
    getAllPlaylists().then(setPlaylists);
    getRecentHistory(20).then(setHistory);
  }, [refreshOfflineLibrary]);

  const offlineIds = useMemo(() => new Set(offlineTracks.map((t) => t.id)), [offlineTracks]);
  const favoriteIds = useMemo(() => new Set(favorites.map((t) => t.id)), [favorites]);
  const totalOfflineBytes = useMemo(
    () => offlineTracks.reduce((sum, t) => sum + (t.sizeBytes || 0), 0),
    [offlineTracks]
  );

  // Core play track function (checks IndexedDB first!)
  const startPlayingTrack = useCallback(
    async (track: Track) => {
      if (activeAudioBlobUrlRef.current) {
        URL.revokeObjectURL(activeAudioBlobUrlRef.current);
        activeAudioBlobUrlRef.current = null;
      }

      setCurrentTime(0);
      setDuration(track.duration || 0);

      try {
        const offlineRec = await getOfflineTrack(track.id);
        if (offlineRec?.audioBlob) {
          const blobUrl = URL.createObjectURL(offlineRec.audioBlob);
          activeAudioBlobUrlRef.current = blobUrl;
          await audioEngine.loadAndPlay([blobUrl], isMuted ? 0 : volume, playbackRate);
        } else {
          if (!navigator.onLine) {
            showToast(
              lang === 'ar'
                ? 'أنت بدون إنترنت وهذه الأغنية غير محفوظة أوفلاين'
                : 'You are offline and this track is not saved offline',
              'error'
            );
            return;
          }
          const candidates = getCandidateStreamUrls(track);
          await audioEngine.loadAndPlay(
            candidates,
            isMuted ? 0 : volume,
            playbackRate,
            Boolean(track.isLive)
          );
        }

        await addHistoryTrack(track);
        getRecentHistory(20).then(setHistory);

        // Update OS Media Session
        if ('mediaSession' in navigator) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: track.title,
            artist: track.artist,
            album: track.genre || 'Awtar Music',
            artwork: track.artworkUrl
              ? [
                  { src: track.artworkUrl, sizes: '480x480', type: 'image/jpeg' },
                ]
              : [],
          });
        }
      } catch {
        showToast(
          lang === 'ar' ? 'تعذر تشغيل هذا المقطع' : 'Could not play this track',
          'error'
        );
      }
    },
    [isMuted, lang, playbackRate, showToast, volume]
  );

  const playTrack = useCallback(
    (track: Track, newQueue?: Track[]) => {
      if (newQueue && newQueue.length > 0) {
        const idx = newQueue.findIndex((item) => item.id === track.id);
        setQueue(newQueue);
        setQueueIndex(idx >= 0 ? idx : 0);
      } else {
        const existingIdx = queue.findIndex((item) => item.id === track.id);
        if (existingIdx >= 0) {
          setQueueIndex(existingIdx);
        } else {
          setQueue((prev) => [track, ...prev]);
          setQueueIndex(0);
        }
      }
      startPlayingTrack(track);
    },
    [queue, startPlayingTrack]
  );

  const playIndex = useCallback(
    (index: number) => {
      if (index < 0 || index >= queue.length) return;
      setQueueIndex(index);
      startPlayingTrack(queue[index]);
    },
    [queue, startPlayingTrack]
  );

  const playNext = useCallback(() => {
    if (!queue.length) return;
    if (repeatMode === 'one' && currentTrack) {
      audioEngine.seek(0);
      audioEngine.play();
      return;
    }

    let nextIdx: number;
    if (shuffle && queue.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * queue.length);
      } while (nextIdx === queueIndex);
    } else {
      nextIdx = queueIndex + 1;
      if (nextIdx >= queue.length) {
        if (repeatMode === 'all') {
          nextIdx = 0;
        } else {
          setIsPlaying(false);
          return;
        }
      }
    }

    // In offline mode, skip un-cached online tracks gracefully
    if (!navigator.onLine) {
      let attempts = 0;
      while (attempts < queue.length && !offlineIds.has(queue[nextIdx].id)) {
        nextIdx = (nextIdx + 1) % queue.length;
        attempts += 1;
      }
      if (!offlineIds.has(queue[nextIdx].id)) {
        setIsPlaying(false);
        return;
      }
    }

    setQueueIndex(nextIdx);
    startPlayingTrack(queue[nextIdx]);
  }, [currentTrack, offlineIds, queue, queueIndex, repeatMode, shuffle, startPlayingTrack]);

  const playPrev = useCallback(() => {
    if (!queue.length) return;
    if (currentTime > 4) {
      audioEngine.seek(0);
      return;
    }
    const prevIdx = queueIndex - 1 < 0 ? queue.length - 1 : queueIndex - 1;
    setQueueIndex(prevIdx);
    startPlayingTrack(queue[prevIdx]);
  }, [currentTime, queue, queueIndex, startPlayingTrack]);

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    if (isPlaying) {
      audioEngine.pause();
    } else {
      audioEngine.play();
    }
  }, [currentTrack, isPlaying]);

  // Wire audio engine callbacks
  useEffect(() => {
    audioEngine.setCallbacks({
      onTimeUpdate: (time, dur) => {
        setCurrentTime(time);
        if (dur > 0) setDuration(dur);
      },
      onPlayStateChange: setIsPlaying,
      onBufferingChange: setIsBuffering,
      onEnded: () => playNext(),
      onError: (msg) => showToast(msg, 'error'),
    });
  }, [playNext, showToast]);

  // Wire OS Media Session action handlers
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.setActionHandler('play', () => audioEngine.play());
    navigator.mediaSession.setActionHandler('pause', () => audioEngine.pause());
    navigator.mediaSession.setActionHandler('previoustrack', () => playPrev());
    navigator.mediaSession.setActionHandler('nexttrack', () => playNext());
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        audioEngine.seek(details.seekTime);
      }
    });
  }, [playNext, playPrev]);

  // Sync Android Foreground Service notification + lock screen media controls
  useEffect(() => {
    if (!currentTrack) return;
    void updateNativePlaybackNotification({
      title: currentTrack.title,
      artist: currentTrack.artist,
      isPlaying,
    });
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    return subscribeNativeMediaActions((action) => {
      if (action === 'play') {
        void audioEngine.play();
      } else if (action === 'pause') {
        audioEngine.pause();
      } else if (action === 'next') {
        playNext();
      } else if (action === 'prev') {
        playPrev();
      } else if (action === 'stop') {
        audioEngine.pause();
        void stopNativePlayback();
      }
    });
  }, [playNext, playPrev]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepMinutes === null) return;
    const interval = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          audioEngine.pause();
          setSleepMinutes(null);
          showToast(
            lang === 'ar' ? 'تم إيقاف التشغيل حسب مؤقت النوم' : 'Sleep timer paused playback'
          );
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [lang, showToast, sleepMinutes]);

  const startSleepTimer = useCallback((mins: number | null) => {
    setSleepMinutes(mins);
    setSleepRemainingSec(mins ? mins * 60 : null);
  }, []);

  const setVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    audioEngine.setVolume(clamped);
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      audioEngine.setVolume(next ? 0 : volume);
      return next;
    });
  }, [volume]);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    audioEngine.setPlaybackRate(rate);
  }, []);

  const addToQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        if (prev.some((item) => item.id === track.id)) return prev;
        return [...prev, track];
      });
      showToast(
        lang === 'ar' ? `تمت إضافة "${track.title}" لقائمة الانتظار` : `Added "${track.title}" to queue`,
        'success'
      );
    },
    [lang, showToast]
  );

  // Download track into IndexedDB for offline playback
  const downloadOffline = useCallback(
    async (track: Track) => {
      if (offlineIds.has(track.id) || downloads[track.id]?.status === 'downloading') return;
      if (!navigator.onLine) {
        showToast(
          lang === 'ar' ? 'تحتاج للإنترنت لتحميل أغاني جديدة' : 'Internet required to download',
          'error'
        );
        return;
      }

      const controller = new AbortController();
      downloadControllersRef.current.set(track.id, controller);

      setDownloads((prev) => ({
        ...prev,
        [track.id]: {
          trackId: track.id,
          percent: 5,
          loadedBytes: 0,
          totalBytes: 0,
          status: 'downloading',
        },
      }));

      try {
        const { audioBlob, artworkBlob } = await downloadTrackBlobs(
          track,
          (percent, loadedBytes, totalBytes) => {
            setDownloads((prev) => ({
              ...prev,
              [track.id]: {
                trackId: track.id,
                percent,
                loadedBytes,
                totalBytes,
                status: 'downloading',
              },
            }));
          },
          controller.signal
        );

        setDownloads((prev) => ({
          ...prev,
          [track.id]: {
            trackId: track.id,
            percent: 100,
            loadedBytes: audioBlob.size,
            totalBytes: audioBlob.size,
            status: 'saving',
          },
        }));

        await saveOfflineTrack({
          ...track,
          audioBlob,
          artworkBlob,
          downloadedAt: Date.now(),
          sizeBytes: audioBlob.size,
        });

        await refreshOfflineLibrary();
        setDownloads((prev) => {
          const copy = { ...prev };
          delete copy[track.id];
          return copy;
        });
        showToast(
          lang === 'ar'
            ? `تم حفظ "${track.title}" للاستماع بدون إنترنت`
            : `Saved "${track.title}" for offline listening`,
          'success'
        );
      } catch (err) {
        setDownloads((prev) => {
          const copy = { ...prev };
          delete copy[track.id];
          return copy;
        });
        if ((err as Error).name !== 'AbortError') {
          showToast(
            lang === 'ar' ? 'فشل تحميل الأغنية، جرب مرة أخرى' : 'Download failed, try again',
            'error'
          );
        }
      } finally {
        downloadControllersRef.current.delete(track.id);
      }
    },
    [downloads, lang, offlineIds, refreshOfflineLibrary, showToast]
  );

  const removeOffline = useCallback(
    async (trackId: string) => {
      await deleteOfflineTrack(trackId);
      await refreshOfflineLibrary();
      showToast(lang === 'ar' ? 'تم الحذف من الأوفلاين' : 'Removed from offline library');
    },
    [lang, refreshOfflineLibrary, showToast]
  );

  const clearOffline = useCallback(async () => {
    await clearAllOfflineTracks();
    await refreshOfflineLibrary();
    showToast(lang === 'ar' ? 'تم مسح جميع التنزيلات الأوفلاين' : 'Cleared offline library');
  }, [lang, refreshOfflineLibrary, showToast]);

  // Export MP3 file directly to device Downloads folder
  const exportMp3ToDevice = useCallback(
    async (track: Track) => {
      try {
        let blob: Blob | undefined;
        const offline = await getOfflineTrack(track.id);
        if (offline?.audioBlob) {
          blob = offline.audioBlob;
        } else if (navigator.onLine) {
          showToast(lang === 'ar' ? 'جاري تجهيز ملف MP3 للتنزيل...' : 'Preparing MP3 file...');
          const res = await downloadTrackBlobs(track, () => {});
          blob = res.audioBlob;
        }
        if (!blob) {
          showToast(lang === 'ar' ? 'تعذر تنزيل الملف' : 'Could not download file', 'error');
          return;
        }
        const url = URL.createObjectURL(blob);
        const ext = blob.type.includes('mp4') || blob.type.includes('m4a') || track.source === 'itunes' ? 'm4a' : 'mp3';
        const a = document.createElement('a');
        a.href = url;
        a.download = `${sanitizeFilename(`${track.artist} - ${track.title}`)}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast(lang === 'ar' ? 'بدأ تنزيل ملف الصوت لجهازك' : 'MP3 download started', 'success');
      } catch {
        showToast(lang === 'ar' ? 'فشل تنزيل الملف' : 'Failed to export MP3', 'error');
      }
    },
    [lang, showToast]
  );

  // Import local audio files from device into IndexedDB
  const importLocalFiles = useCallback(
    async (files: FileList) => {
      const imported: Track[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(file.name)) {
          continue;
        }
        const dur = await new Promise<number>((resolve) => {
          const tempUrl = URL.createObjectURL(file);
          const tempAudio = new Audio(tempUrl);
          tempAudio.addEventListener('loadedmetadata', () => {
            const d = Number.isFinite(tempAudio.duration) ? Math.round(tempAudio.duration) : 0;
            URL.revokeObjectURL(tempUrl);
            resolve(d);
          });
          tempAudio.addEventListener('error', () => {
            URL.revokeObjectURL(tempUrl);
            resolve(0);
          });
        });

        const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
        const id = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const record: OfflineTrackRecord = {
          id,
          title: cleanTitle,
          artist: lang === 'ar' ? 'ملف من جهازك' : 'Local Audio',
          duration: dur,
          genre: 'Local',
          source: 'local',
          audioBlob: file,
          downloadedAt: Date.now(),
          sizeBytes: file.size,
        };
        await saveOfflineTrack(record);
        imported.push(record);
      }
      if (imported.length > 0) {
        await refreshOfflineLibrary();
        showToast(
          lang === 'ar'
            ? `تمت إضافة ${imported.length} ملف صوتي لمكتبة الأوفلاين`
            : `Imported ${imported.length} local audio file(s)`,
          'success'
        );
      }
    },
    [lang, refreshOfflineLibrary, showToast]
  );

  // Favorites
  const toggleFavorite = useCallback(
    async (track: Track) => {
      if (favoriteIds.has(track.id)) {
        await removeFavorite(track.id);
      } else {
        await saveFavorite(track);
      }
      const next = await getAllFavorites();
      setFavorites(next);
    },
    [favoriteIds]
  );

  // Playlists
  const createPlaylist = useCallback(
    async (name: string, initialTrack?: Track) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const now = Date.now();
      const playlist: Playlist = {
        id: `pl-${now}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        tracks: initialTrack ? [initialTrack] : [],
        createdAt: now,
        updatedAt: now,
      };
      await savePlaylist(playlist);
      setPlaylists(await getAllPlaylists());
      showToast(
        lang === 'ar' ? `تم إنشاء قائمة "${trimmed}"` : `Created playlist "${trimmed}"`,
        'success'
      );
    },
    [lang, showToast]
  );

  const addTrackToPlaylist = useCallback(
    async (playlistId: string, track: Track) => {
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      if (target.tracks.some((t) => t.id === track.id)) {
        showToast(lang === 'ar' ? 'الأغنية موجودة بالفعل في القائمة' : 'Already in playlist');
        return;
      }
      const updated: Playlist = {
        ...target,
        tracks: [...target.tracks, track],
        updatedAt: Date.now(),
      };
      await savePlaylist(updated);
      setPlaylists(await getAllPlaylists());
      showToast(
        lang === 'ar' ? `أُضيفت إلى "${target.name}"` : `Added to "${target.name}"`,
        'success'
      );
    },
    [lang, playlists, showToast]
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      const updated: Playlist = {
        ...target,
        tracks: target.tracks.filter((t) => t.id !== trackId),
        updatedAt: Date.now(),
      };
      await savePlaylist(updated);
      setPlaylists(await getAllPlaylists());
    },
    [playlists]
  );

  const removePlaylist = useCallback(async (playlistId: string) => {
    await deletePlaylist(playlistId);
    setPlaylists(await getAllPlaylists());
  }, []);

  const renamePlaylist = useCallback(
    async (playlistId: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return;
      await savePlaylist({ ...target, name: trimmed, updatedAt: Date.now() });
      setPlaylists(await getAllPlaylists());
      showToast(lang === 'ar' ? 'تم تعديل اسم القائمة' : 'Playlist renamed', 'success');
    },
    [lang, playlists, showToast]
  );

  const removeFromQueue = useCallback(
    (index: number) => {
      setQueue((prev) => {
        if (index < 0 || index >= prev.length) return prev;
        const next = prev.filter((_, i) => i !== index);
        if (index < queueIndex) {
          setQueueIndex((q) => Math.max(0, q - 1));
        } else if (index === queueIndex) {
          setQueueIndex((q) => Math.min(q, next.length - 1));
        }
        return next;
      });
    },
    [queueIndex]
  );

  const clearQueue = useCallback(() => {
    if (!currentTrack) {
      setQueue([]);
      setQueueIndex(-1);
    } else {
      setQueue([currentTrack]);
      setQueueIndex(0);
    }
  }, [currentTrack]);

  // EQ
  const applyEqPreset = useCallback((presetId: string) => {
    const found = EQ_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setEqPresetId(found.id);
    setEqGains([...found.gains]);
  }, []);

  const updateEqBand = useCallback((bandIdx: number, gainDb: number) => {
    setEqPresetId('custom');
    setEqGains((prev) => prev.map((g, i) => (i === bandIdx ? gainDb : g)));
  }, []);

  // Install PWA
  const triggerInstallApp = useCallback(async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  }, [installPrompt]);

  return {
    lang,
    setLang,
    themeId,
    setThemeId,
    activeTab,
    setActiveTab,
    isOnline,
    queue,
    queueIndex,
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    shuffle,
    setShuffle,
    repeatMode,
    setRepeatMode,
    volume,
    isMuted,
    setVolume,
    toggleMute,
    playbackRate,
    setPlaybackRate,
    eqPresetId,
    eqGains,
    applyEqPreset,
    updateEqBand,
    visualizerMode,
    setVisualizerMode,
    sleepMinutes,
    sleepRemainingSec,
    startSleepTimer,
    offlineTracks,
    offlineIds,
    totalOfflineBytes,
    favorites,
    favoriteIds,
    playlists,
    history,
    downloads,
    toast,
    canInstallApp: Boolean(installPrompt),
    triggerInstallApp,
    playTrack,
    playIndex,
    playNext,
    playPrev,
    togglePlayPause,
    seek: (sec: number) => audioEngine.seek(sec),
    addToQueue,
    downloadOffline,
    removeOffline,
    clearOffline,
    exportMp3ToDevice,
    importLocalFiles,
    toggleFavorite,
    createPlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    removePlaylist,
    renamePlaylist,
    removeFromQueue,
    clearQueue,
    showToast,
  };
}
