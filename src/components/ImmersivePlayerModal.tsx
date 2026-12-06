import {
  CheckCircle2,
  ChevronDown,
  Download,
  FileDown,
  Heart,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { t } from '../services/i18n';
import type { ThemeConfig } from '../services/themes';
import { formatDuration } from '../utils/format';
import { ArtworkImg } from './ArtworkImg';
import { Visualizer } from './Visualizer';
import type {
  DownloadProgress,
  Lang,
  RepeatMode,
  Track,
  VisualizerMode,
} from '../types/music';

interface ImmersivePlayerModalProps {
  open: boolean;
  lang: Lang;
  theme: ThemeConfig;
  track: Track | null;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  visualizerMode: VisualizerMode;
  isOffline: boolean;
  isFavorite: boolean;
  downloadProgress?: DownloadProgress;
  onClose: () => void;
  onTogglePlayPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (sec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onChangeVisualizerMode: (mode: VisualizerMode) => void;
  onToggleFavorite: () => void;
  onDownloadOffline: () => void;
  onExportMp3: () => void;
}

export function ImmersivePlayerModal({
  open,
  lang,
  theme,
  track,
  isPlaying,
  isBuffering,
  currentTime,
  duration,
  shuffle,
  repeatMode,
  visualizerMode,
  isOffline,
  isFavorite,
  downloadProgress,
  onClose,
  onTogglePlayPause,
  onNext,
  onPrev,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onChangeVisualizerMode,
  onToggleFavorite,
  onDownloadOffline,
  onExportMp3,
}: ImmersivePlayerModalProps) {
  if (!open || !track) return null;
  const copy = t(lang);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#07080e] flex flex-col overflow-y-auto">
      {/* Ambient artwork backdrop */}
      {track.artworkLargeUrl || track.artworkUrl ? (
        <div
          className="fixed inset-0 opacity-30 blur-3xl scale-110 pointer-events-none"
          style={{
            backgroundImage: `url(${track.artworkLargeUrl || track.artworkUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      ) : null}
      <div className="fixed inset-0 bg-gradient-to-b from-black/50 via-[#080a12]/80 to-[#06070d] pointer-events-none" />

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-5 sm:px-8 py-4">
        <button
          onClick={onClose}
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold backdrop-blur-md cursor-pointer"
        >
          <ChevronDown className="w-4 h-4" />
          <span>{copy.close}</span>
        </button>

        <div className="flex items-center gap-2">
          {(['bars', 'wave', 'circle'] as VisualizerMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => onChangeVisualizerMode(mode)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                visualizerMode === mode
                  ? 'bg-[var(--accent-primary)] text-slate-950 font-bold'
                  : 'bg-white/10 text-white/70 hover:text-white'
              }`}
            >
              {mode === 'bars' ? copy.visBars : mode === 'wave' ? copy.visWave : copy.visCircle}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-5 sm:px-8 py-4 flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-12">
        {/* Artwork Card */}
        <div className="w-64 h-64 sm:w-80 sm:h-80 lg:w-96 lg:h-96 rounded-3xl overflow-hidden border border-white/15 shadow-2xl shadow-black/70 shrink-0 relative">
          <ArtworkImg
            src={track.artworkLargeUrl || track.artworkUrl}
            alt={track.title}
            iconClassName="w-20 h-20 text-white/30"
            className={`w-full h-full object-cover transition duration-700 ${
              isPlaying ? 'scale-105' : 'scale-100'
            }`}
            loading="eager"
          />
          {isOffline && (
            <div className="absolute top-4 start-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/65 backdrop-blur-md border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{copy.offlineReadyBadge}</span>
            </div>
          )}
        </div>

        {/* Right Controls & Visualizer */}
        <div className="w-full max-w-lg space-y-5">
          <div className="space-y-1.5 text-center lg:text-start">
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/80 text-[11px] font-medium">
                {track.genre}
              </span>
              {track.isPreview && (
                <a
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                    `${track.artist} ${track.title}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[11px] font-semibold hover:bg-sky-500/30"
                >
                  {copy.previewBadge} • YouTube ↗
                </a>
              )}
              {track.bpm ? (
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/70 text-[11px] font-mono">
                  {track.bpm} BPM
                </span>
              ) : null}
              {track.musicalKey ? (
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/70 text-[11px]">
                  {track.musicalKey}
                </span>
              ) : null}
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
              {track.title}
            </h2>
            <p className="text-base text-white/65 font-medium">{track.artist}</p>
          </div>

          <Visualizer isPlaying={isPlaying} mode={visualizerMode} theme={theme} height={130} />

          {/* Seek */}
          <div className="space-y-1.5" dir="ltr">
            <div className="relative h-5 flex items-center">
              <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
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
                onChange={(e) => onSeek(Number(e.target.value))}
                className="absolute inset-0 w-full opacity-0 cursor-pointer"
              />
            </div>
            <div className="flex justify-between text-xs font-mono text-white/55">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Transport Buttons */}
          <div className="flex items-center justify-center gap-5">
            <button
              onClick={onToggleShuffle}
              className={`p-2.5 rounded-xl transition cursor-pointer ${
                shuffle ? 'text-[var(--accent-primary)] bg-white/10' : 'text-white/55 hover:text-white'
              }`}
            >
              <Shuffle className="w-5 h-5" />
            </button>

            <button
              onClick={onPrev}
              className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 text-white transition cursor-pointer"
            >
              <SkipBack className="w-6 h-6" />
            </button>

            <button
              onClick={onTogglePlayPause}
              className="w-16 h-16 rounded-full bg-gradient-to-tr from-[var(--accent-primary)] to-[var(--accent-secondary)] text-slate-950 flex items-center justify-center shadow-2xl shadow-[var(--accent-primary)]/30 hover:scale-105 active:scale-95 transition cursor-pointer"
            >
              {isBuffering ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-7 h-7 fill-slate-950" />
              ) : (
                <Play className="w-7 h-7 fill-slate-950 ms-1" />
              )}
            </button>

            <button
              onClick={onNext}
              className="p-3 rounded-2xl bg-white/5 hover:bg-white/10 text-white transition cursor-pointer"
            >
              <SkipForward className="w-6 h-6" />
            </button>

            <button
              onClick={onCycleRepeat}
              className={`p-2.5 rounded-xl transition cursor-pointer ${
                repeatMode !== 'off'
                  ? 'text-[var(--accent-primary)] bg-white/10'
                  : 'text-white/55 hover:text-white'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-5 h-5" />
              ) : (
                <Repeat className="w-5 h-5" />
              )}
            </button>
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-1">
            <button
              onClick={onToggleFavorite}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border text-xs font-semibold transition cursor-pointer ${
                isFavorite
                  ? 'border-rose-400/50 bg-rose-500/15 text-rose-300'
                  : 'border-white/10 bg-white/5 text-white/80 hover:bg-white/10'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-400' : ''}`} />
              <span>{copy.favoritesTitle}</span>
            </button>

            <button
              onClick={onDownloadOffline}
              disabled={isOffline || Boolean(downloadProgress)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl border text-xs font-semibold transition cursor-pointer ${
                isOffline
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-white/10 bg-white/5 text-white/80 hover:bg-white/10'
              }`}
            >
              {downloadProgress ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{downloadProgress.percent}%</span>
                </>
              ) : isOffline ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{copy.savedOffline}</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>{copy.saveOffline}</span>
                </>
              )}
            </button>

            <button
              onClick={onExportMp3}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 text-xs font-semibold transition cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>{copy.exportMp3}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
