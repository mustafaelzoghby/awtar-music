import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Disc3,
  Download,
  FolderPlus,
  HardDrive,
  Heart,
  Languages,
  ListMusic,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Shuffle,
  Sliders,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ArtworkImg } from './components/ArtworkImg';
import { EqualizerPanel } from './components/EqualizerPanel';
import { ImmersivePlayerModal } from './components/ImmersivePlayerModal';
import { MobileStudioSheet } from './components/MobileStudioSheet';
import { PlayerBar } from './components/PlayerBar';
import { PlaylistModal } from './components/PlaylistModal';
import { TrackRow } from './components/TrackRow';
import { Visualizer } from './components/Visualizer';
import { useMusicApp } from './hooks/useMusicApp';
import {
  getArtistTracks,
  getCachedTrendingTracks,
  getPlaylistTracks,
  getTrendingPlaylists,
  getTrendingTracks,
  getUndergroundTrending,
  searchArtists,
  searchTracks,
  type AudiusArtist,
  type AudiusRemotePlaylist,
} from './services/audiusApi';
import {
  EGYPTIAN_SPOTLIGHT_ARTISTS,
  getCachedEgyptianMix,
  getEgyptianTrendingMix,
  getItunesArtistTracks,
  searchItunesArtists,
  searchItunesTracks,
} from './services/itunesApi';
import { t } from './services/i18n';
import { initNativeMobile } from './services/nativeBridge';
import { GENRES, THEMES } from './services/themes';
import {
  FEATURED_ARABIC_RADIO,
  getEgyptianAndArabicRadio,
  searchArchiveFullTracks,
  searchRadioStations,
} from './services/worldAudioApi';
import { formatBytes, formatCount, formatDuration } from './utils/format';
import type { NavTab, Playlist, ThemeId, Track, VisualizerMode } from './types/music';

const SEARCH_CHIPS = [
  'ويجز',
  'عمرو دياب',
  'مروان بابلو',
  'كايروكي',
  'شيرين',
  'أبيوسف',
  'عفروتو',
  'توليت',
  'عصام صاصا',
  'The Weeknd',
];

export function App() {
  const app = useMusicApp();
  const copy = t(app.lang);
  const theme = THEMES[app.themeId];

  // Online catalog state
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [egyptianHits, setEgyptianHits] = useState<Track[]>(() => getCachedEgyptianMix());
  const [liveRadio, setLiveRadio] = useState<Track[]>(FEATURED_ARABIC_RADIO);
  const [trending, setTrending] = useState<Track[]>(() => getCachedTrendingTracks());
  const [underground, setUnderground] = useState<Track[]>([]);
  const [remotePlaylists, setRemotePlaylists] = useState<AudiusRemotePlaylist[]>([]);
  const [activeRemotePlaylist, setActiveRemotePlaylist] = useState<AudiusRemotePlaylist | null>(null);
  const [remotePlaylistTracks, setRemotePlaylistTracks] = useState<Track[]>([]);
  const [loadingDiscover, setLoadingDiscover] = useState(false);
  const [discoverError, setDiscoverError] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSourceFilter, setSearchSourceFilter] = useState<
    'all' | 'itunes' | 'audius' | 'archive' | 'radio'
  >('all');
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [artistResults, setArtistResults] = useState<AudiusArtist[]>([]);
  const [selectedArtist, setSelectedArtist] = useState<AudiusArtist | null>(null);
  const [artistTracks, setArtistTracks] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);

  // UI panels & modals
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [rightPanelTab, setRightPanelTab] = useState<'vis' | 'queue'>('vis');
  const [mobileStudioOpen, setMobileStudioOpen] = useState(false);
  const [immersiveOpen, setImmersiveOpen] = useState(false);
  const [playlistModalTrack, setPlaylistModalTrack] = useState<Track | null>(null);
  const [selectedUserPlaylistId, setSelectedUserPlaylistId] = useState<string | null>(null);
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [editingPlaylistName, setEditingPlaylistName] = useState('');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [batchDownloading, setBatchDownloading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Fetch trending + Egyptian hits + underground + playlists
  const loadDiscover = useCallback(async (genre: string) => {
    if (!navigator.onLine) {
      setDiscoverError(true);
      return;
    }
    setLoadingDiscover(true);
    setDiscoverError(false);
    try {
      const [trendList, egList, radioList, underList, plList] = await Promise.all([
        getTrendingTracks(genre, 'week', 24).catch(() => []),
        genre === 'All' ? getEgyptianTrendingMix().catch(() => []) : Promise.resolve([]),
        genre === 'All' ? getEgyptianAndArabicRadio().catch(() => []) : Promise.resolve([]),
        genre === 'All' ? getUndergroundTrending(12).catch(() => []) : Promise.resolve([]),
        genre === 'All' ? getTrendingPlaylists(6).catch(() => []) : Promise.resolve([]),
      ]);
      if (trendList.length === 0 && egList.length === 0) {
        setDiscoverError(true);
      }
      setTrending(trendList);
      if (genre === 'All') {
        if (egList.length > 0) setEgyptianHits(egList);
        if (radioList.length > 0) setLiveRadio(radioList);
        setUnderground(underList);
        setRemotePlaylists(plList);
      }
    } catch {
      setDiscoverError(true);
    } finally {
      setLoadingDiscover(false);
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadDiscover(selectedGenre);
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadDiscover, selectedGenre]);

  // Debounced live dual-engine search (iTunes Egypt/Arabic/Global + Audius Full Tracks)
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSelectedArtist(null);
      try {
        const [itunesTracks, audiusTracks, archiveTracks, radioTracks, itunesArtists, audiusArtists] =
          await Promise.all([
            searchItunesTracks(trimmed, 25, 'EG', controller.signal).catch(() => []),
            searchTracks(trimmed, 18, controller.signal).catch(() => []),
            searchArchiveFullTracks(trimmed, 6, controller.signal).catch(() => []),
            searchRadioStations(trimmed, 8, controller.signal).catch(() => []),
            searchItunesArtists(trimmed, 6, 'EG', controller.signal).catch(() => []),
            searchArtists(trimmed, 4, controller.signal).catch(() => []),
          ]);

        // Interleave iTunes (Egyptian/Arabic/mainstream), Audius (full tracks), Archive (full classics), and Live Radio
        const combined: Track[] = [];
        const maxLen = Math.max(
          itunesTracks.length,
          audiusTracks.length,
          archiveTracks.length,
          radioTracks.length
        );
        for (let i = 0; i < maxLen; i++) {
          if (itunesTracks[i]) combined.push(itunesTracks[i]);
          if (audiusTracks[i]) combined.push(audiusTracks[i]);
          if (archiveTracks[i]) combined.push(archiveTracks[i]);
          if (radioTracks[i]) combined.push(radioTracks[i]);
        }

        const mergedArtists: AudiusArtist[] = [];
        const seenNames = new Set<string>();
        for (const art of [...itunesArtists, ...audiusArtists]) {
          const norm = art.name.trim().toLowerCase();
          if (!seenNames.has(norm)) {
            seenNames.add(norm);
            mergedArtists.push(art);
          }
        }

        setSearchResults(combined);
        setArtistResults(mergedArtists.slice(0, 8));
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setSearchResults([]);
          setArtistResults([]);
        }
      } finally {
        setSearching(false);
      }
    }, 340);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Native Android back button & status bar bridge
  useEffect(() => {
    let cleanup = () => {};
    void initNativeMobile(() => {
      if (immersiveOpen) {
        setImmersiveOpen(false);
        return true;
      }
      if (mobileStudioOpen) {
        setMobileStudioOpen(false);
        return true;
      }
      if (playlistModalTrack) {
        setPlaylistModalTrack(null);
        return true;
      }
      if (selectedArtist) {
        setSelectedArtist(null);
        return true;
      }
      if (activeRemotePlaylist) {
        setActiveRemotePlaylist(null);
        return true;
      }
      if (selectedUserPlaylistId) {
        setSelectedUserPlaylistId(null);
        return true;
      }
      if (app.activeTab !== 'discover') {
        app.setActiveTab('discover');
        return true;
      }
      return false;
    }).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup();
  }, [
    activeRemotePlaylist,
    app,
    immersiveOpen,
    mobileStudioOpen,
    playlistModalTrack,
    selectedArtist,
    selectedUserPlaylistId,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        app.togglePlayPause();
      } else if (e.code === 'ArrowRight') {
        app.seek(app.currentTime + 5);
      } else if (e.code === 'ArrowLeft') {
        app.seek(Math.max(0, app.currentTime - 5));
      } else if (e.key.toLowerCase() === 'm') {
        app.toggleMute();
      } else if (e.key.toLowerCase() === 'f' && app.currentTrack) {
        setImmersiveOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [app]);

  const featuredTrack = useMemo(() => {
    if (egyptianHits.length > 0) return egyptianHits[0];
    if (trending.length > 0) return trending[0];
    if (app.offlineTracks.length > 0) return app.offlineTracks[0];
    return null;
  }, [app.offlineTracks, egyptianHits, trending]);

  const filteredSearchResults = useMemo(() => {
    if (searchSourceFilter === 'all') return searchResults;
    return searchResults.filter((t) => t.source === searchSourceFilter);
  }, [searchResults, searchSourceFilter]);

  const selectedUserPlaylist: Playlist | null = useMemo(
    () => app.playlists.find((p) => p.id === selectedUserPlaylistId) || null,
    [app.playlists, selectedUserPlaylistId]
  );

  const openRemotePlaylist = async (pl: AudiusRemotePlaylist) => {
    setActiveRemotePlaylist(pl);
    if (pl.tracks.length > 0) {
      setRemotePlaylistTracks(pl.tracks);
      return;
    }
    try {
      const tracks = await getPlaylistTracks(pl.id);
      setRemotePlaylistTracks(tracks);
    } catch {
      setRemotePlaylistTracks([]);
    }
  };

  const openArtist = async (artist: AudiusArtist) => {
    setSelectedArtist(artist);
    setSearching(true);
    try {
      const tracks = artist.id.startsWith('itunes-artist-')
        ? await getItunesArtistTracks(artist.id)
        : await getArtistTracks(artist.id);
      setArtistTracks(tracks);
    } catch {
      setArtistTracks([]);
    } finally {
      setSearching(false);
    }
  };

  const handleBatchDownload = async (tracks: Track[]) => {
    if (batchDownloading || !tracks.length) return;
    setBatchDownloading(true);
    const toDownload = tracks.filter((tr) => !app.offlineIds.has(tr.id)).slice(0, 8);
    for (const tr of toDownload) {
      await app.downloadOffline(tr);
    }
    setBatchDownloading(false);
  };

  const cycleRepeat = () => {
    const order: Array<'off' | 'all' | 'one'> = ['off', 'all', 'one'];
    const idx = order.indexOf(app.repeatMode);
    app.setRepeatMode(order[(idx + 1) % order.length]);
  };

  const cycleSpeed = () => {
    const speeds = [1, 1.25, 1.5, 0.75];
    const idx = speeds.indexOf(app.playbackRate);
    app.setPlaybackRate(speeds[(idx + 1) % speeds.length]);
  };

  const toggleSleepTimer = () => {
    const options: Array<number | null> = [null, 15, 30, 60];
    const idx = options.indexOf(app.sleepMinutes);
    app.startSleepTimer(options[(idx + 1) % options.length]);
  };

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Compass; badge?: number }> = [
    { id: 'discover', label: copy.navDiscover, icon: Compass },
    { id: 'search', label: copy.navSearch, icon: Search },
    {
      id: 'offline',
      label: copy.navOffline,
      icon: Download,
      badge: app.offlineTracks.length,
    },
    {
      id: 'favorites',
      label: copy.navFavorites,
      icon: Heart,
      badge: app.favorites.length,
    },
    {
      id: 'playlists',
      label: copy.navPlaylists,
      icon: ListMusic,
      badge: app.playlists.length,
    },
  ];

  const renderTrackList = (list: Track[], opts?: { isOfflineView?: boolean; playlistId?: string }) => (
    <div className="space-y-2">
      {list.map((track, idx) => (
        <TrackRow
          key={track.id}
          track={track}
          index={idx}
          lang={app.lang}
          isActive={app.currentTrack?.id === track.id}
          isPlaying={app.currentTrack?.id === track.id && app.isPlaying}
          isOffline={app.offlineIds.has(track.id)}
          isFavorite={app.favoriteIds.has(track.id)}
          downloadProgress={app.downloads[track.id]}
          onPlay={() => {
            if (app.currentTrack?.id === track.id) {
              app.togglePlayPause();
            } else {
              app.playTrack(track, list);
            }
          }}
          onToggleFavorite={() => app.toggleFavorite(track)}
          onDownloadOffline={() => app.downloadOffline(track)}
          onRemoveOffline={
            opts?.isOfflineView || app.offlineIds.has(track.id)
              ? () => app.removeOffline(track.id)
              : undefined
          }
          onExportMp3={() => app.exportMp3ToDevice(track)}
          onAddToQueue={() => app.addToQueue(track)}
          onAddToPlaylist={() => setPlaylistModalTrack(track)}
          onRemoveFromPlaylist={
            opts?.playlistId
              ? () => app.removeTrackFromPlaylist(opts.playlistId!, track.id)
              : undefined
          }
        />
      ))}
    </div>
  );

  return (
    <div
      style={
        {
          '--accent-primary': theme.primary,
          '--accent-secondary': theme.secondary,
        } as React.CSSProperties
      }
      className="h-[100dvh] w-screen overflow-hidden bg-[#07090f] text-white flex flex-col relative select-none pt-[env(safe-area-inset-top)]"
    >
      {/* Dynamic Ambient Aurora Backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="absolute -top-40 -start-32 w-[540px] h-[540px] rounded-full blur-[130px] transition-colors duration-700"
          style={{ background: theme.glow1 }}
        />
        <div
          className="absolute top-1/3 -end-40 w-[500px] h-[500px] rounded-full blur-[140px] transition-colors duration-700"
          style={{ background: theme.glow2 }}
        />
      </div>

      {/* Hidden local audio picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            app.importLocalFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Main Workspace */}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex w-64 lg:w-72 shrink-0 flex-col border-e border-white/10 bg-[#0b0d17]/75 backdrop-blur-2xl p-4 gap-5">
          {/* Brand */}
          <div className="flex items-center justify-between px-2 pt-1">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-lg"
                style={{ background: theme.swatch }}
              >
                <Disc3 className={`w-5 h-5 text-slate-950 ${app.isPlaying ? 'animate-spin-slow' : ''}`} />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight leading-none">{copy.brand}</h1>
                <p className="text-[11px] text-white/50 mt-1">{copy.brandSub}</p>
              </div>
            </div>

            <button
              onClick={() => app.setLang(app.lang === 'ar' ? 'en' : 'ar')}
              className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-white/80 flex items-center gap-1 cursor-pointer"
              title="AR / EN"
            >
              <Languages className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>{app.lang === 'ar' ? 'EN' : 'ع'}</span>
            </button>
          </div>

          {/* Navigation */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = app.activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    app.setActiveTab(item.id);
                    setActiveRemotePlaylist(null);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[var(--accent-primary)]/20 to-transparent text-white border border-[var(--accent-primary)]/35'
                      : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 ${active ? 'text-[var(--accent-primary)]' : ''}`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
                        active
                          ? 'bg-[var(--accent-primary)] text-slate-950 font-bold'
                          : 'bg-white/10 text-white/70'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Theme Switcher */}
          <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-white/75">
              <span>{copy.theme}</span>
              <span className="text-[11px] text-white/45">
                {app.lang === 'ar' ? theme.nameAr : theme.nameEn}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(Object.keys(THEMES) as ThemeId[]).map((id) => {
                const item = THEMES[id];
                const selected = app.themeId === id;
                return (
                  <button
                    key={id}
                    onClick={() => app.setThemeId(id)}
                    title={app.lang === 'ar' ? item.nameAr : item.nameEn}
                    className={`h-7 rounded-xl transition cursor-pointer ${
                      selected ? 'ring-2 ring-white scale-105' : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{ background: item.swatch }}
                  />
                );
              })}
            </div>
          </div>

          {/* Offline & Storage Widget */}
          <div className="mt-auto space-y-2.5">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-semibold text-white transition cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>{copy.importLocal}</span>
            </button>

            {app.canInstallApp && (
              <button
                onClick={app.triggerInstallApp}
                className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl bg-[var(--accent-primary)] text-slate-950 text-xs font-bold hover:opacity-90 transition cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                <span>{copy.installApp}</span>
              </button>
            )}

            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium">
                  {app.isOnline ? (
                    <>
                      <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300">{copy.onlineStatus}</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-amber-300">{copy.offlineStatus}</span>
                    </>
                  )}
                </span>
                <span className="font-mono text-[11px] text-white/55">
                  {formatBytes(app.totalOfflineBytes)}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-white/45">
                <HardDrive className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {app.offlineTracks.length} {copy.tracksCount} ({copy.storageUsed})
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* Center Main Scroll Area */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Top Mobile & Quick Search Header */}
          <header className="shrink-0 px-4 sm:px-7 py-3.5 border-b border-white/[0.06] bg-[#090b13]/60 backdrop-blur-xl flex items-center justify-between gap-3">
            <div className="flex md:hidden items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center"
                style={{ background: theme.swatch }}
              >
                <Disc3 className="w-4 h-4 text-slate-950" />
              </div>
              <span className="font-extrabold text-base">{copy.brand}</span>
            </div>

            {/* Quick Search Bar */}
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-white/40 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => app.setActiveTab('search')}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (app.activeTab !== 'search') app.setActiveTab('search');
                }}
                placeholder={copy.searchPlaceholder}
                className="w-full ps-10 pe-9 py-2.5 rounded-2xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[var(--accent-primary)] transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute top-1/2 -translate-y-1/2 end-3 text-white/45 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Mobile quick toggles */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setMobileStudioOpen(true)}
                className="xl:hidden p-2 rounded-xl bg-white/5 border border-white/10 text-[var(--accent-primary)] cursor-pointer"
                title={copy.audioStudioBtn}
              >
                <Sliders className="w-4 h-4" />
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="md:hidden p-2 rounded-xl bg-white/5 border border-white/10 text-white/80 cursor-pointer"
                title={copy.importLocal}
              >
                <Upload className="w-4 h-4" />
              </button>
              <button
                onClick={() => app.setLang(app.lang === 'ar' ? 'en' : 'ar')}
                className="md:hidden px-2.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold cursor-pointer"
              >
                {app.lang === 'ar' ? 'EN' : 'ع'}
              </button>
              <div
                className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium ${
                  app.isOnline
                    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                }`}
              >
                {app.isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                <span>{app.isOnline ? copy.onlineStatus : copy.offlineStatus}</span>
              </div>
            </div>
          </header>

          {/* Offline Notice Banner */}
          {!app.isOnline && (
            <div className="bg-amber-500/15 border-b border-amber-400/25 px-5 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-200">
              <div className="flex items-center gap-2">
                <WifiOff className="w-4 h-4 shrink-0 text-amber-300" />
                <span>{copy.offlineBanner}</span>
              </div>
              {app.activeTab !== 'offline' && (
                <button
                  onClick={() => app.setActiveTab('offline')}
                  className="px-3 py-1 rounded-lg bg-amber-400 text-slate-950 font-bold shrink-0 cursor-pointer"
                >
                  {copy.openOffline}
                </button>
              )}
            </div>
          )}

          {/* Scrollable View Body */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-7 py-6 space-y-8">
            {/* DISCOVER VIEW */}
            {app.activeTab === 'discover' && (
              <>
                {/* Remote Playlist Drilldown */}
                {activeRemotePlaylist ? (
                  <section className="space-y-4">
                    <button
                      onClick={() => setActiveRemotePlaylist(null)}
                      className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      ← {copy.navDiscover}
                    </button>
                    <div className="flex flex-col sm:flex-row items-start sm:items-end gap-5 p-5 rounded-3xl bg-white/[0.04] border border-white/10">
                      <img
                        src={activeRemotePlaylist.artworkUrl || remotePlaylistTracks[0]?.artworkUrl}
                        alt={activeRemotePlaylist.name}
                        className="w-32 h-32 rounded-2xl object-cover shadow-xl"
                      />
                      <div className="space-y-2 flex-1">
                        <span className="text-xs font-semibold text-[var(--accent-primary)] uppercase">
                          {copy.curatedPlaylists}
                        </span>
                        <h2 className="text-2xl font-extrabold">{activeRemotePlaylist.name}</h2>
                        <p className="text-xs text-white/60">
                          {activeRemotePlaylist.creatorName} • {remotePlaylistTracks.length}{' '}
                          {copy.tracksCount}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            onClick={() =>
                              remotePlaylistTracks[0] &&
                              app.playTrack(remotePlaylistTracks[0], remotePlaylistTracks)
                            }
                            className="px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-slate-950" />
                            <span>{copy.playAll}</span>
                          </button>
                          <button
                            onClick={() => handleBatchDownload(remotePlaylistTracks)}
                            disabled={batchDownloading}
                            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{copy.downloadAllTrending}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                    {renderTrackList(remotePlaylistTracks)}
                  </section>
                ) : (
                  <>
                    {/* Hero Featured Banner */}
                    {featuredTrack && (
                      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.08] via-white/[0.03] to-transparent p-5 sm:p-7">
                        <div className="flex flex-col sm:flex-row items-center gap-6 relative z-10">
                          <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-2xl overflow-hidden shadow-2xl border border-white/15 shrink-0 relative group">
                            <ArtworkImg
                              src={featuredTrack.artworkLargeUrl || featuredTrack.artworkUrl}
                              alt={featuredTrack.title}
                              iconClassName="w-12 h-12 text-white/35"
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                              loading="eager"
                            />
                          </div>

                          <div className="flex-1 text-center sm:text-start space-y-3 min-w-0">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/30 text-[var(--accent-primary)] text-xs font-bold">
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>{copy.featuredBadge}</span>
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-extrabold text-white truncate">
                              {featuredTrack.title}
                            </h2>
                            <p className="text-sm text-white/65">
                              {featuredTrack.artist} • {featuredTrack.genre} •{' '}
                              {formatDuration(featuredTrack.duration)}
                            </p>

                            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
                              <button
                                onClick={() =>
                                  app.currentTrack?.id === featuredTrack.id
                                    ? app.togglePlayPause()
                                    : app.playTrack(
                                        featuredTrack,
                                        egyptianHits.some((t) => t.id === featuredTrack.id)
                                          ? egyptianHits
                                          : trending.length
                                          ? trending
                                          : app.offlineTracks
                                      )
                                }
                                className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)] text-slate-950 text-sm font-bold flex items-center gap-2 shadow-lg shadow-[var(--accent-primary)]/20 hover:scale-[1.02] transition cursor-pointer"
                              >
                                {app.currentTrack?.id === featuredTrack.id && app.isPlaying ? (
                                  <Pause className="w-4 h-4 fill-slate-950" />
                                ) : (
                                  <Play className="w-4 h-4 fill-slate-950" />
                                )}
                                <span>{copy.playNow}</span>
                              </button>

                              <button
                                onClick={() => app.downloadOffline(featuredTrack)}
                                disabled={app.offlineIds.has(featuredTrack.id)}
                                className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-sm font-semibold flex items-center gap-2 transition cursor-pointer disabled:opacity-70"
                              >
                                {app.offlineIds.has(featuredTrack.id) ? (
                                  <>
                                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                                    <span>{copy.savedOffline}</span>
                                  </>
                                ) : (
                                  <>
                                    <Download className="w-4 h-4" />
                                    <span>{copy.saveOffline}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </section>
                    )}

                    {/* Egyptian Stars & Rap Spotlight */}
                    <section className="space-y-3">
                      <h3 className="text-lg font-bold text-white">{copy.egyptianStars}</h3>
                      <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                        {EGYPTIAN_SPOTLIGHT_ARTISTS.map((star) => (
                          <button
                            key={star.id}
                            onClick={() => {
                              setSearchQuery(star.query);
                              app.setActiveTab('search');
                            }}
                            className="px-4 py-2.5 rounded-2xl bg-white/[0.04] hover:bg-[var(--accent-primary)]/15 border border-white/10 hover:border-[var(--accent-primary)]/40 transition flex items-center gap-2 whitespace-nowrap cursor-pointer shrink-0"
                          >
                            <span className="text-xs font-bold text-white">
                              {app.lang === 'ar' ? star.nameAr : star.nameEn}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/10 text-white/65">
                              {star.tag}
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>

                    {/* Egypt & Arabic Hits */}
                    {selectedGenre === 'All' && egyptianHits.length > 0 && (
                      <section className="space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-lg font-bold text-white">{copy.egyptianHits}</h3>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => app.playTrack(egyptianHits[0], egyptianHits)}
                              className="px-3 py-1.5 rounded-xl bg-[var(--accent-primary)] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-slate-950" />
                              <span>{copy.playAll}</span>
                            </button>
                            <button
                              onClick={() => handleBatchDownload(egyptianHits)}
                              disabled={batchDownloading || !app.isOnline}
                              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{copy.downloadAllTrending}</span>
                            </button>
                          </div>
                        </div>
                        {renderTrackList(egyptianHits.slice(0, 12))}
                      </section>
                    )}

                    {/* Live Egyptian & Arabic 24/7 Radio */}
                    {selectedGenre === 'All' && liveRadio.length > 0 && (
                      <section className="space-y-3.5">
                        <h3 className="text-lg font-bold text-white">{copy.liveRadioSection}</h3>
                        {renderTrackList(liveRadio.slice(0, 8))}
                      </section>
                    )}

                    {/* Genre Filter Pills */}
                    <section className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                      {GENRES.map((g) => {
                        const active = selectedGenre === g.id;
                        return (
                          <button
                            key={g.id}
                            onClick={() => setSelectedGenre(g.id)}
                            className={`px-4 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap border transition cursor-pointer ${
                              active
                                ? 'bg-[var(--accent-primary)] text-slate-950 border-transparent font-bold'
                                : 'bg-white/[0.04] border-white/10 text-white/70 hover:text-white hover:bg-white/[0.09]'
                            }`}
                          >
                            {app.lang === 'ar' ? g.ar : g.en}
                          </button>
                        );
                      })}
                    </section>

                    {/* Curated Playlists */}
                    {remotePlaylists.length > 0 && (
                      <section className="space-y-3">
                        <h3 className="text-lg font-bold text-white">{copy.curatedPlaylists}</h3>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                          {remotePlaylists.map((pl) => (
                            <button
                              key={pl.id}
                              onClick={() => openRemotePlaylist(pl)}
                              className="group text-start rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] p-2.5 transition cursor-pointer"
                            >
                              <div className="aspect-square rounded-xl overflow-hidden bg-white/5 mb-2.5 relative">
                                <ArtworkImg
                                  src={pl.artworkUrl}
                                  alt={pl.name}
                                  iconClassName="w-8 h-8 text-white/35"
                                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                />
                              </div>
                              <div className="text-xs font-bold text-white truncate">{pl.name}</div>
                              <div className="text-[11px] text-white/50 truncate mt-0.5">
                                {pl.creatorName}
                              </div>
                            </button>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Trending Tracks */}
                    <section className="space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-lg font-bold text-white">{copy.trendingNow}</h3>
                        <div className="flex items-center gap-2">
                          {trending.length > 0 && (
                            <>
                              <button
                                onClick={() => {
                                  app.setShuffle(true);
                                  const rand =
                                    trending[Math.floor(Math.random() * trending.length)];
                                  app.playTrack(rand, trending);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                              >
                                <Shuffle className="w-3.5 h-3.5" />
                                <span>{copy.shufflePlay}</span>
                              </button>
                              <button
                                onClick={() => handleBatchDownload(trending)}
                                disabled={batchDownloading || !app.isOnline}
                                className="px-3 py-1.5 rounded-xl bg-[var(--accent-primary)]/15 hover:bg-[var(--accent-primary)]/25 border border-[var(--accent-primary)]/30 text-[var(--accent-primary)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                {batchDownloading ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Download className="w-3.5 h-3.5" />
                                )}
                                <span>{copy.downloadAllTrending}</span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {loadingDiscover && trending.length === 0 ? (
                        <div className="py-12 flex flex-col items-center justify-center gap-3 text-white/60">
                          <Loader2 className="w-7 h-7 animate-spin text-[var(--accent-primary)]" />
                          <span className="text-sm">{copy.loadingTracks}</span>
                        </div>
                      ) : discoverError && trending.length === 0 ? (
                        <div className="rounded-3xl bg-white/[0.03] border border-white/10 p-8 text-center space-y-3">
                          <p className="text-sm text-white/70">{copy.errorLoadOnline}</p>
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => loadDiscover(selectedGenre)}
                              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>{copy.retry}</span>
                            </button>
                            <button
                              onClick={() => app.setActiveTab('offline')}
                              className="px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-slate-950 text-xs font-bold cursor-pointer"
                            >
                              {copy.openOffline}
                            </button>
                          </div>
                        </div>
                      ) : (
                        renderTrackList(trending)
                      )}
                    </section>

                    {/* Underground Gems */}
                    {underground.length > 0 && (
                      <section className="space-y-3">
                        <h3 className="text-lg font-bold text-white">{copy.undergroundGems}</h3>
                        {renderTrackList(underground)}
                      </section>
                    )}

                    {/* Recently Played */}
                    {app.history.length > 0 && (
                      <section className="space-y-3">
                        <h3 className="text-lg font-bold text-white">{copy.recentlyPlayed}</h3>
                        {renderTrackList(app.history.slice(0, 6))}
                      </section>
                    )}
                  </>
                )}
              </>
            )}

            {/* SEARCH VIEW */}
            {app.activeTab === 'search' && (
              <section className="space-y-5">
                {selectedArtist ? (
                  <div className="space-y-4">
                    <button
                      onClick={() => setSelectedArtist(null)}
                      className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      ← {copy.navSearch}
                    </button>
                    <div className="flex items-center gap-4 p-5 rounded-3xl bg-white/[0.04] border border-white/10">
                      <div className="w-20 h-20 rounded-full overflow-hidden border border-white/15 shrink-0">
                        <ArtworkImg src={selectedArtist.avatarUrl} alt={selectedArtist.name} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-xl font-extrabold flex items-center gap-2 truncate">
                          <span>{selectedArtist.name}</span>
                          {selectedArtist.isVerified && (
                            <UserCheck className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                          )}
                        </h2>
                        <p className="text-xs text-white/55 mt-1">
                          @{selectedArtist.handle} • {formatCount(selectedArtist.followerCount)}{' '}
                          {copy.followers}
                        </p>
                      </div>
                      {artistTracks.length > 0 && (
                        <button
                          onClick={() => app.playTrack(artistTracks[0], artistTracks)}
                          className="px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Play className="w-3.5 h-3.5 fill-slate-950" />
                          <span>{copy.playAll}</span>
                        </button>
                      )}
                    </div>
                    {searching ? (
                      <div className="py-12 flex items-center justify-center gap-3 text-white/60">
                        <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
                        <span className="text-sm">{copy.loadingTracks}</span>
                      </div>
                    ) : (
                      renderTrackList(artistTracks)
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {SEARCH_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          onClick={() => setSearchQuery(chip)}
                          className="px-3.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/80 transition cursor-pointer"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>

                    {!searchQuery.trim() ? (
                      <div className="rounded-3xl bg-white/[0.03] border border-white/10 p-10 text-center space-y-2">
                        <Search className="w-10 h-10 text-[var(--accent-primary)] mx-auto opacity-80" />
                        <h3 className="text-lg font-bold">{copy.searchPromptTitle}</h3>
                        <p className="text-sm text-white/55 max-w-md mx-auto">
                          {copy.searchPromptDesc}
                        </p>
                      </div>
                    ) : searching ? (
                      <div className="py-14 flex items-center justify-center gap-3 text-white/60">
                        <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
                        <span className="text-sm">{copy.loadingTracks}</span>
                      </div>
                    ) : searchResults.length === 0 && artistResults.length === 0 ? (
                      <div className="rounded-3xl bg-white/[0.03] border border-white/10 p-10 text-center text-sm text-white/60">
                        {copy.noResults}
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {artistResults.length > 0 && (
                          <div className="space-y-2.5">
                            <h3 className="text-sm font-bold text-white/80">{copy.artistsLabel}</h3>
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                              {artistResults.map((artist) => (
                                <button
                                  key={artist.id}
                                  onClick={() => openArtist(artist)}
                                  className="p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 flex flex-col items-center text-center gap-2 transition cursor-pointer"
                                >
                                  <div className="w-16 h-16 rounded-full overflow-hidden border border-white/10">
                                    <ArtworkImg src={artist.avatarUrl} alt={artist.name} />
                                  </div>
                                  <div className="w-full">
                                    <div className="text-xs font-bold text-white truncate">
                                      {artist.name}
                                    </div>
                                    <div className="text-[10px] text-white/50 truncate">
                                      {artist.trackCount} {copy.tracksCount}
                                    </div>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {searchResults.length > 0 && (
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-sm font-bold text-white/80">{copy.tracksLabel}</h3>
                              <div className="flex flex-wrap gap-1.5">
                                {(
                                  [
                                    { id: 'all', label: copy.filterAll },
                                    { id: 'itunes', label: copy.filterArabicMainstream },
                                    { id: 'audius', label: copy.filterFullTracks },
                                    { id: 'archive', label: copy.filterArchive },
                                    { id: 'radio', label: copy.filterRadio },
                                  ] as const
                                ).map((tab) => (
                                  <button
                                    key={tab.id}
                                    onClick={() => setSearchSourceFilter(tab.id)}
                                    className={`px-3 py-1 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                                      searchSourceFilter === tab.id
                                        ? 'bg-[var(--accent-primary)] text-slate-950 font-bold'
                                        : 'bg-white/5 text-white/65 hover:text-white'
                                    }`}
                                  >
                                    {tab.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                            {filteredSearchResults.length === 0 ? (
                              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-6 text-center text-xs text-white/55">
                                {copy.noResults}
                              </div>
                            ) : (
                              renderTrackList(filteredSearchResults)
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </section>
            )}

            {/* OFFLINE DOWNLOADS VIEW */}
            {app.activeTab === 'offline' && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 p-5 rounded-3xl bg-gradient-to-r from-emerald-500/15 via-white/[0.04] to-transparent border border-emerald-400/20">
                  <div>
                    <h2 className="text-xl font-extrabold flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      <span>{copy.offlineTitle}</span>
                    </h2>
                    <p className="text-xs text-white/60 mt-1">
                      {app.offlineTracks.length} {copy.tracksCount} •{' '}
                      {formatBytes(app.totalOfflineBytes)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span>{copy.importLocal}</span>
                    </button>

                    {app.offlineTracks.length > 0 && (
                      <>
                        <button
                          onClick={() =>
                            app.playTrack(app.offlineTracks[0], app.offlineTracks)
                          }
                          className="px-3.5 py-2 rounded-xl bg-[var(--accent-primary)] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-slate-950" />
                          <span>{copy.playAll}</span>
                        </button>
                        <button
                          onClick={app.clearOffline}
                          className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{copy.clearOffline}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {app.offlineTracks.length === 0 ? (
                  <div className="rounded-3xl bg-white/[0.03] border border-white/10 p-10 text-center text-sm text-white/60">
                    {copy.offlineEmpty}
                  </div>
                ) : (
                  renderTrackList(app.offlineTracks, { isOfflineView: true })
                )}
              </section>
            )}

            {/* FAVORITES VIEW */}
            {app.activeTab === 'favorites' && (
              <section className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-extrabold">{copy.favoritesTitle}</h2>
                    <p className="text-xs text-white/55 mt-0.5">
                      {app.favorites.length} {copy.tracksCount}
                    </p>
                  </div>
                  {app.favorites.length > 0 && (
                    <button
                      onClick={() => app.playTrack(app.favorites[0], app.favorites)}
                      className="px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-slate-950" />
                      <span>{copy.playAll}</span>
                    </button>
                  )}
                </div>
                {app.favorites.length === 0 ? (
                  <div className="rounded-3xl bg-white/[0.03] border border-white/10 p-10 text-center text-sm text-white/60">
                    {copy.favoritesEmpty}
                  </div>
                ) : (
                  renderTrackList(app.favorites)
                )}
              </section>
            )}

            {/* PLAYLISTS VIEW */}
            {app.activeTab === 'playlists' && (
              <section className="space-y-5">
                {selectedUserPlaylist ? (
                  <div className="space-y-4">
                    <button
                      onClick={() => setSelectedUserPlaylistId(null)}
                      className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      ← {copy.playlistsTitle}
                    </button>
                    <div className="flex flex-wrap items-center justify-between gap-3 p-5 rounded-3xl bg-white/[0.04] border border-white/10">
                      <div>
                        {editingPlaylistId === selectedUserPlaylist.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              app.renamePlaylist(selectedUserPlaylist.id, editingPlaylistName);
                              setEditingPlaylistId(null);
                            }}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={editingPlaylistName}
                              onChange={(e) => setEditingPlaylistName(e.target.value)}
                              autoFocus
                              className="px-3 py-1.5 rounded-xl bg-white/10 border border-[var(--accent-primary)] text-base font-bold text-white focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="px-3 py-1.5 rounded-xl bg-[var(--accent-primary)] text-slate-950 text-xs font-bold cursor-pointer"
                            >
                              ✓
                            </button>
                          </form>
                        ) : (
                          <div className="flex items-center gap-2">
                            <h2 className="text-2xl font-extrabold">{selectedUserPlaylist.name}</h2>
                            <button
                              onClick={() => {
                                setEditingPlaylistId(selectedUserPlaylist.id);
                                setEditingPlaylistName(selectedUserPlaylist.name);
                              }}
                              title={copy.renamePlaylist}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                        <p className="text-xs text-white/55 mt-1">
                          {selectedUserPlaylist.tracks.length} {copy.tracksCount}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {selectedUserPlaylist.tracks.length > 0 && (
                          <>
                            <button
                              onClick={() =>
                                app.playTrack(
                                  selectedUserPlaylist.tracks[0],
                                  selectedUserPlaylist.tracks
                                )
                              }
                              className="px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-slate-950" />
                              <span>{copy.playAll}</span>
                            </button>
                            <button
                              onClick={() => handleBatchDownload(selectedUserPlaylist.tracks)}
                              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{copy.saveOffline}</span>
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => {
                            app.removePlaylist(selectedUserPlaylist.id);
                            setSelectedUserPlaylistId(null);
                          }}
                          className="p-2 rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {selectedUserPlaylist.tracks.length === 0 ? (
                      <div className="rounded-3xl bg-white/[0.03] border border-white/10 p-8 text-center text-sm text-white/55">
                        {copy.queueEmpty}
                      </div>
                    ) : (
                      renderTrackList(selectedUserPlaylist.tracks, {
                        playlistId: selectedUserPlaylist.id,
                      })
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-xl font-extrabold">{copy.playlistsTitle}</h2>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!newPlaylistName.trim()) return;
                          app.createPlaylist(newPlaylistName);
                          setNewPlaylistName('');
                        }}
                        className="flex gap-2"
                      >
                        <input
                          type="text"
                          value={newPlaylistName}
                          onChange={(e) => setNewPlaylistName(e.target.value)}
                          placeholder={copy.playlistNamePlaceholder}
                          className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[var(--accent-primary)]"
                        />
                        <button
                          type="submit"
                          className="px-3.5 py-2 rounded-xl bg-[var(--accent-primary)] text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{copy.create}</span>
                        </button>
                      </form>
                    </div>

                    {app.playlists.length === 0 ? (
                      <div className="rounded-3xl bg-white/[0.03] border border-white/10 p-10 text-center space-y-2">
                        <FolderPlus className="w-9 h-9 text-white/30 mx-auto" />
                        <p className="text-sm text-white/60">{copy.playlistsEmpty}</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {app.playlists.map((pl) => (
                          <button
                            key={pl.id}
                            onClick={() => setSelectedUserPlaylistId(pl.id)}
                            className="flex items-center gap-4 p-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition text-start cursor-pointer"
                          >
                            <div className="w-16 h-16 rounded-xl overflow-hidden bg-gradient-to-br from-[var(--accent-primary)]/30 to-[var(--accent-secondary)]/30 flex items-center justify-center shrink-0">
                              {pl.tracks[0]?.artworkUrl ? (
                                <img
                                  src={pl.tracks[0].artworkUrl}
                                  alt={pl.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ListMusic className="w-7 h-7 text-[var(--accent-primary)]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold text-white truncate">{pl.name}</h4>
                              <p className="text-xs text-white/55 mt-1">
                                {pl.tracks.length} {copy.tracksCount}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
          </div>
        </main>

        {/* Right Side Panel: Live Visualizer + Equalizer + Queue */}
        {rightPanelOpen && (
          <aside className="hidden xl:flex w-80 2xl:w-96 shrink-0 flex-col border-s border-white/10 bg-[#0b0d17]/75 backdrop-blur-2xl p-4 gap-4 overflow-y-auto">
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white/[0.04] border border-white/10">
              <button
                onClick={() => setRightPanelTab('vis')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  rightPanelTab === 'vis'
                    ? 'bg-[var(--accent-primary)] text-slate-950'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                {copy.visualizerTab}
              </button>
              <button
                onClick={() => setRightPanelTab('queue')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  rightPanelTab === 'queue'
                    ? 'bg-[var(--accent-primary)] text-slate-950'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                {copy.queueTab} ({app.queue.length})
              </button>
            </div>

            {rightPanelTab === 'vis' ? (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-white/75">
                    <span>{copy.visualizerMode}</span>
                    <div className="flex gap-1">
                      {(['bars', 'wave', 'circle'] as VisualizerMode[]).map((mode) => (
                        <button
                          key={mode}
                          onClick={() => app.setVisualizerMode(mode)}
                          className={`px-2 py-0.5 rounded-lg text-[11px] cursor-pointer ${
                            app.visualizerMode === mode
                              ? 'bg-[var(--accent-primary)] text-slate-950 font-bold'
                              : 'bg-white/5 text-white/60 hover:text-white'
                          }`}
                        >
                          {mode === 'bars'
                            ? copy.visBars
                            : mode === 'wave'
                            ? copy.visWave
                            : copy.visCircle}
                        </button>
                      ))}
                    </div>
                  </div>

                  <Visualizer
                    isPlaying={app.isPlaying}
                    mode={app.visualizerMode}
                    theme={theme}
                    height={155}
                  />
                </div>

                <EqualizerPanel
                  lang={app.lang}
                  presetId={app.eqPresetId}
                  gains={app.eqGains}
                  onSelectPreset={app.applyEqPreset}
                  onChangeBand={app.updateEqBand}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h4 className="text-xs font-bold text-white/60">{copy.upNext}</h4>
                  {app.queue.length > 1 && (
                    <button
                      onClick={app.clearQueue}
                      className="text-[11px] font-semibold text-rose-300 hover:underline cursor-pointer"
                    >
                      {copy.clearQueue}
                    </button>
                  )}
                </div>
                {app.queue.length === 0 ? (
                  <p className="text-xs text-white/45 text-center py-8">{copy.queueEmpty}</p>
                ) : (
                  app.queue.map((item, i) => {
                    const active = i === app.queueIndex;
                    return (
                      <div
                        key={`${item.id}-${i}`}
                        className={`flex items-center gap-2 p-2 rounded-xl transition ${
                          active
                            ? 'bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/40'
                            : 'hover:bg-white/5 border border-transparent'
                        }`}
                      >
                        <button
                          onClick={() => app.playIndex(i)}
                          className="flex items-center gap-2.5 flex-1 min-w-0 text-start cursor-pointer"
                        >
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-white/5 shrink-0">
                            <ArtworkImg
                              src={item.artworkUrl}
                              alt={item.title}
                              iconClassName="w-4 h-4 text-white/40"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-xs font-semibold truncate ${
                                active ? 'text-[var(--accent-primary)]' : 'text-white'
                              }`}
                            >
                              {item.title}
                            </div>
                            <div className="text-[11px] text-white/50 truncate">{item.artist}</div>
                          </div>
                          <span className="text-[10px] font-mono text-white/40">
                            {formatDuration(item.duration)}
                          </span>
                        </button>
                        {!active && (
                          <button
                            onClick={() => app.removeFromQueue(i)}
                            className="p-1.5 rounded-lg text-white/35 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Persistent Player Bar */}
      <PlayerBar
        lang={app.lang}
        track={app.currentTrack}
        isPlaying={app.isPlaying}
        isBuffering={app.isBuffering}
        currentTime={app.currentTime}
        duration={app.duration}
        shuffle={app.shuffle}
        repeatMode={app.repeatMode}
        volume={app.volume}
        isMuted={app.isMuted}
        playbackRate={app.playbackRate}
        sleepRemainingSec={app.sleepRemainingSec}
        isOffline={app.currentTrack ? app.offlineIds.has(app.currentTrack.id) : false}
        isFavorite={app.currentTrack ? app.favoriteIds.has(app.currentTrack.id) : false}
        downloadProgress={app.currentTrack ? app.downloads[app.currentTrack.id] : undefined}
        rightPanelOpen={rightPanelOpen}
        onTogglePlayPause={app.togglePlayPause}
        onNext={app.playNext}
        onPrev={app.playPrev}
        onSeek={app.seek}
        onToggleShuffle={() => app.setShuffle(!app.shuffle)}
        onCycleRepeat={cycleRepeat}
        onVolumeChange={app.setVolume}
        onToggleMute={app.toggleMute}
        onCycleSpeed={cycleSpeed}
        onToggleSleepTimer={toggleSleepTimer}
        onToggleFavorite={() => app.currentTrack && app.toggleFavorite(app.currentTrack)}
        onDownloadOffline={() => app.currentTrack && app.downloadOffline(app.currentTrack)}
        onToggleRightPanel={() => setRightPanelOpen((v) => !v)}
        onOpenImmersive={() => setImmersiveOpen(true)}
      />

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden shrink-0 border-t border-white/10 bg-[#090b13]/95 backdrop-blur-xl px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = app.activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                app.setActiveTab(item.id);
                setActiveRemotePlaylist(null);
              }}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-semibold cursor-pointer ${
                active ? 'text-[var(--accent-primary)]' : 'text-white/55'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Immersive Fullscreen Player */}
      <ImmersivePlayerModal
        open={immersiveOpen}
        lang={app.lang}
        theme={theme}
        track={app.currentTrack}
        isPlaying={app.isPlaying}
        isBuffering={app.isBuffering}
        currentTime={app.currentTime}
        duration={app.duration}
        shuffle={app.shuffle}
        repeatMode={app.repeatMode}
        visualizerMode={app.visualizerMode}
        isOffline={app.currentTrack ? app.offlineIds.has(app.currentTrack.id) : false}
        isFavorite={app.currentTrack ? app.favoriteIds.has(app.currentTrack.id) : false}
        downloadProgress={app.currentTrack ? app.downloads[app.currentTrack.id] : undefined}
        onClose={() => setImmersiveOpen(false)}
        onTogglePlayPause={app.togglePlayPause}
        onNext={app.playNext}
        onPrev={app.playPrev}
        onSeek={app.seek}
        onToggleShuffle={() => app.setShuffle(!app.shuffle)}
        onCycleRepeat={cycleRepeat}
        onChangeVisualizerMode={app.setVisualizerMode}
        onToggleFavorite={() => app.currentTrack && app.toggleFavorite(app.currentTrack)}
        onDownloadOffline={() => app.currentTrack && app.downloadOffline(app.currentTrack)}
        onExportMp3={() => app.currentTrack && app.exportMp3ToDevice(app.currentTrack)}
      />

      {/* Add to Playlist Modal */}
      <PlaylistModal
        lang={app.lang}
        track={playlistModalTrack}
        playlists={app.playlists}
        onClose={() => setPlaylistModalTrack(null)}
        onAddTrack={app.addTrackToPlaylist}
        onCreatePlaylist={app.createPlaylist}
      />

      {/* Mobile Audio Studio & Queue Sheet */}
      <MobileStudioSheet
        open={mobileStudioOpen}
        lang={app.lang}
        theme={theme}
        isPlaying={app.isPlaying}
        visualizerMode={app.visualizerMode}
        eqPresetId={app.eqPresetId}
        eqGains={app.eqGains}
        playbackRate={app.playbackRate}
        sleepMinutes={app.sleepMinutes}
        sleepRemainingSec={app.sleepRemainingSec}
        queue={app.queue}
        queueIndex={app.queueIndex}
        onClose={() => setMobileStudioOpen(false)}
        onChangeVisualizerMode={app.setVisualizerMode}
        onSelectEqPreset={app.applyEqPreset}
        onChangeEqBand={app.updateEqBand}
        onSetPlaybackRate={app.setPlaybackRate}
        onSetSleepTimer={app.startSleepTimer}
        onPlayIndex={app.playIndex}
        onRemoveFromQueue={app.removeFromQueue}
        onClearQueue={app.clearQueue}
      />

      {/* Toast Notification */}
      {app.toast && (
        <div className="fixed top-5 start-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-2xl bg-[#15192a]/95 border border-white/15 shadow-2xl backdrop-blur-xl text-xs font-semibold text-white flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              app.toast.type === 'success'
                ? 'bg-emerald-400'
                : app.toast.type === 'error'
                ? 'bg-rose-400'
                : 'bg-[var(--accent-primary)]'
            }`}
          />
          <span>{app.toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
