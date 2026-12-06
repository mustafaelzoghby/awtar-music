import {
  CheckCircle2,
  Clock,
  Download,
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { t } from '../services/i18n';
import { formatDuration } from '../utils/format';
import { ArtworkImg } from './ArtworkImg';
import type { DownloadProgress, Lang, RepeatMode, Track } from '../types/music';

interface PlayerBarProps {
  lang: Lang;
  track: Track | null;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  volume: number;
  isMuted: boolean;
  playbackRate: number;
  sleepRemainingSec: number | null;
  isOffline: boolean;
  isFavorite: boolean;
  downloadProgress?: DownloadProgress;
  rightPanelOpen: boolean;
  onTogglePlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onCycleSpeed: () => void;
  onToggleSleepTimer: () => void;
  onToggleFavorite: () => void;
  onDownloadOffline: () => void;
  onToggleRightPanel: () => void;
  onOpenImmersive: () => void;
}

export function PlayerBar({
  lang,
  track,
  isPlaying,
  isBuffering,
  currentTime,
  duration,
  shuffle,
  repeatMode,
  volume,
  isMuted,
  playbackRate,
  sleepRemainingSec,
  isOffline,
  isFavorite,
  downloadProgress,
  rightPanelOpen,
  onTogglePlayPause,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onVolumeChange,
  onToggleMute,
  onCycleSpeed,
  onToggleSleepTimer,
  onToggleFavorite,
  onDownloadOffline,
  onToggleRightPanel,
  onOpenImmersive,
}: PlayerBarProps) {
  const copy = t(lang);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <footer className="relative z-30 border-t border-white/10 bg-[#0b0d16]/90 backdrop-blur-2xl px-3 sm:px-6 py-2.5">
      {/* Mobile thin top progress bar */}
      <div className="sm:hidden absolute top-0 left-0 right-0 h-[3px] bg-white/10" dir="ltr">
        <div
          className="h-full bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)]"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-3">
        {/* Left: Track Info */}
        <div className="flex items-center gap-3 min-w-0 flex-1 sm:flex-initial sm:w-[30%]">
          <button
            onClick={() => track && onOpenImmersive()}
            disabled={!track}
            className="relative w-12 h-12 rounded-xl overflow-hidden bg-white/5 border border-white/10 shrink-0 group cursor-pointer disabled:cursor-default"
          >
            <ArtworkImg
              src={track?.artworkUrl}
              alt={track?.title || 'Track'}
              iconClassName="w-5 h-5 text-white/40"
              className={`w-full h-full object-cover transition duration-500 ${
                isPlaying ? 'scale-105' : ''
              }`}
              loading="eager"
            />
            {track && (
              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                <Maximize2 className="w-4 h-4 text-white" />
              </div>
            )}
          </button>

          <div className="min-w-0 flex-1">
            {track ? (
              <>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={onOpenImmersive}
                    className="text-sm font-bold text-white truncate hover:text-[var(--accent-primary)] transition text-start cursor-pointer"
                  >
                    {track.title}
                  </button>
                  {isOffline && (
                    <span title={copy.offlineReadyBadge} className="inline-flex shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    </span>
                  )}
                </div>
                <p className="text-xs text-white/55 truncate">{track.artist}</p>
              </>
            ) : (
              <p className="text-xs text-white/45">{copy.noTrackSelected}</p>
            )}
          </div>

          {track && (
            <div className="hidden md:flex items-center gap-1">
              <button
                onClick={onToggleFavorite}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  isFavorite ? 'text-rose-400' : 'text-white/45 hover:text-white'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-400' : ''}`} />
              </button>
              {!isOffline && (
                <button
                  onClick={onDownloadOffline}
                  disabled={Boolean(downloadProgress)}
                  title={copy.saveOffline}
                  className="p-1.5 rounded-lg text-white/50 hover:text-[var(--accent-primary)] transition cursor-pointer"
                >
                  {downloadProgress ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Center: Transport & Seek */}
        <div className="flex flex-col items-center gap-1.5 sm:w-[40%] max-w-xl">
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              onClick={onToggleShuffle}
              className={`hidden sm:flex p-1.5 rounded-lg transition cursor-pointer ${
                shuffle ? 'text-[var(--accent-primary)]' : 'text-white/45 hover:text-white'
              }`}
              title="Shuffle"
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              onClick={onPrev}
              disabled={!track}
              className="p-1.5 rounded-lg text-white/80 hover:text-white disabled:opacity-35 transition cursor-pointer"
              aria-label="Previous"
            >
              <SkipBack className="w-5 h-5" />
            </button>

            <button
              onClick={onTogglePlayPause}
              disabled={!track}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-gradient-to-tr from-[var(--accent-primary)] to-[var(--accent-secondary)] text-slate-950 flex items-center justify-center shadow-lg shadow-[var(--accent-primary)]/25 hover:scale-105 active:scale-95 transition disabled:opacity-40 cursor-pointer"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isBuffering ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-5 h-5 fill-slate-950" />
              ) : (
                <Play className="w-5 h-5 fill-slate-950 ms-0.5" />
              )}
            </button>

            <button
              onClick={onNext}
              disabled={!track}
              className="p-1.5 rounded-lg text-white/80 hover:text-white disabled:opacity-35 transition cursor-pointer"
              aria-label="Next"
            >
              <SkipForward className="w-5 h-5" />
            </button>

            <button
              onClick={onCycleRepeat}
              className={`hidden sm:flex p-1.5 rounded-lg transition cursor-pointer ${
                repeatMode !== 'off'
                  ? 'text-[var(--accent-primary)]'
                  : 'text-white/45 hover:text-white'
              }`}
              title={`Repeat: ${repeatMode}`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Seek Bar (Desktop/Tablet) */}
          <div className="hidden sm:flex items-center gap-2.5 w-full" dir="ltr">
            <span className="text-[11px] font-mono text-white/50 w-10 text-right">
              {formatDuration(currentTime)}
            </span>
            <div className="relative flex-1 h-4 flex items-center group">
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.5}
                value={Math.min(currentTime, duration || 1)}
                disabled={!track}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="absolute inset-0 w-full opacity-0 cursor-pointer"
                aria-label="Seek"
              />
            </div>
            <span className="text-[11px] font-mono text-white/50 w-10">
              {formatDuration(duration)}
            </span>
          </div>
        </div>

        {/* Right: Speed, Sleep Timer, Volume, Queue, Fullscreen */}
        <div className="hidden sm:flex items-center justify-end gap-1.5 lg:gap-2.5 w-[30%]">
          <button
            onClick={onCycleSpeed}
            title={copy.speed}
            className={`px-2 py-1 rounded-lg text-[11px] font-mono border transition cursor-pointer ${
              playbackRate !== 1
                ? 'border-[var(--accent-primary)]/50 text-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                : 'border-white/10 text-white/60 hover:text-white'
            }`}
          >
            {playbackRate}x
          </button>

          <button
            onClick={onToggleSleepTimer}
            title={copy.sleepTimer}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] border transition cursor-pointer ${
              sleepRemainingSec !== null
                ? 'border-amber-400/50 text-amber-300 bg-amber-400/10'
                : 'border-white/10 text-white/60 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {sleepRemainingSec !== null && (
              <span className="font-mono">{Math.ceil(sleepRemainingSec / 60)}m</span>
            )}
          </button>

          {/* Volume */}
          <div className="hidden lg:flex items-center gap-1.5" dir="ltr">
            <button
              onClick={onToggleMute}
              className="p-1.5 rounded-lg text-white/60 hover:text-white cursor-pointer"
              aria-label="Mute"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={isMuted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="w-20 accent-[var(--accent-primary)] cursor-pointer"
              aria-label="Volume"
            />
          </div>

          <button
            onClick={onToggleRightPanel}
            title={copy.visualizerTab}
            className={`p-2 rounded-xl border transition cursor-pointer ${
              rightPanelOpen
                ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                : 'border-white/10 text-white/60 hover:text-white'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            onClick={onOpenImmersive}
            disabled={!track}
            title={copy.fullscreen}
            className="p-2 rounded-xl border border-white/10 text-white/60 hover:text-white disabled:opacity-35 transition cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}
