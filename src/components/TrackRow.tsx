import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileDown,
  HardDrive,
  Heart,
  ListPlus,
  Loader2,
  Pause,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { t } from '../services/i18n';
import { formatBytes, formatCount, formatDuration } from '../utils/format';
import { ArtworkImg } from './ArtworkImg';
import type { DownloadProgress, Lang, Track } from '../types/music';

interface TrackRowProps {
  track: Track;
  index?: number;
  lang: Lang;
  isActive: boolean;
  isPlaying: boolean;
  isOffline: boolean;
  isFavorite: boolean;
  downloadProgress?: DownloadProgress;
  onPlay: () => void;
  onToggleFavorite: () => void;
  onDownloadOffline: () => void;
  onRemoveOffline?: () => void;
  onExportMp3: () => void;
  onAddToQueue: () => void;
  onAddToPlaylist: () => void;
  onRemoveFromPlaylist?: () => void;
}

export function TrackRow({
  track,
  index,
  lang,
  isActive,
  isPlaying,
  isOffline,
  isFavorite,
  downloadProgress,
  onPlay,
  onToggleFavorite,
  onDownloadOffline,
  onRemoveOffline,
  onExportMp3,
  onAddToQueue,
  onAddToPlaylist,
  onRemoveFromPlaylist,
}: TrackRowProps) {
  const copy = t(lang);
  const isDownloading = Boolean(downloadProgress);

  return (
    <div
      className={`group relative flex items-center gap-3 p-2.5 sm:p-3 rounded-2xl border transition-all duration-200 ${
        isActive
          ? 'bg-white/[0.09] border-[var(--accent-primary)]/50 shadow-lg shadow-black/25'
          : 'bg-white/[0.025] border-white/[0.05] hover:bg-white/[0.06] hover:border-white/10'
      }`}
    >
      {/* Index or Play Button */}
      {typeof index === 'number' && (
        <div className="hidden sm:flex w-6 justify-center text-xs font-mono text-white/40">
          {isActive && isPlaying ? (
            <div className="flex items-end gap-[2px] h-3.5">
              <span className="w-[3px] bg-[var(--accent-primary)] rounded-full animate-eq-1" />
              <span className="w-[3px] bg-[var(--accent-primary)] rounded-full animate-eq-2" />
              <span className="w-[3px] bg-[var(--accent-primary)] rounded-full animate-eq-3" />
            </div>
          ) : (
            <span>{index + 1}</span>
          )}
        </div>
      )}

      {/* Artwork with hover play overlay */}
      <button
        onClick={onPlay}
        className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden shrink-0 bg-white/5 border border-white/10 cursor-pointer"
        aria-label={track.title}
      >
        <ArtworkImg
          src={track.artworkUrl}
          alt={track.title}
          iconClassName="w-5 h-5 text-white/45"
          className="w-full h-full object-cover transition duration-300 group-hover:scale-105"
        />

        <div
          className={`absolute inset-0 flex items-center justify-center bg-black/50 transition ${
            isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {isActive && isPlaying ? (
            <Pause className="w-5 h-5 text-white fill-white" />
          ) : (
            <Play className="w-5 h-5 text-white fill-white ms-0.5" />
          )}
        </div>
      </button>

      {/* Track Metadata */}
      <div className="min-w-0 flex-1 cursor-pointer" onClick={onPlay}>
        <div className="flex items-center gap-2">
          <h4
            className={`text-sm sm:text-[15px] font-semibold truncate ${
              isActive ? 'text-[var(--accent-primary)]' : 'text-white'
            }`}
          >
            {track.title}
          </h4>
          {track.source === 'local' && (
            <span className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 text-[10px] font-medium shrink-0">
              <HardDrive className="w-2.5 h-2.5" />
              {copy.localBadge}
            </span>
          )}
          {track.isPreview && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-300 text-[10px] font-semibold shrink-0">
              {copy.previewBadge}
            </span>
          )}
          {track.isLive && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-500/20 text-rose-300 text-[10px] font-bold shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
              {copy.liveBadge}
            </span>
          )}
          {(track.source === 'audius' || track.source === 'archive') && (
            <span className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded-md bg-violet-500/15 text-violet-300 text-[10px] font-medium shrink-0">
              {copy.fullBadge}
            </span>
          )}
          {isOffline && track.source !== 'local' && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 text-[10px] font-medium shrink-0">
              <CheckCircle2 className="w-2.5 h-2.5" />
              <span className="hidden sm:inline">{copy.offlineReadyBadge}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 mt-0.5 text-xs text-white/55 truncate">
          <span className="truncate font-medium text-white/70">{track.artist}</span>
          {track.genre && track.genre !== 'Local' && (
            <>
              <span className="text-white/25">•</span>
              <span className="truncate hidden sm:inline">{track.genre}</span>
            </>
          )}
          {track.bpm ? (
            <>
              <span className="text-white/25 hidden md:inline">•</span>
              <span className="hidden md:inline font-mono text-[11px]">{track.bpm} BPM</span>
            </>
          ) : null}
          {track.playCount ? (
            <>
              <span className="text-white/25 hidden lg:inline">•</span>
              <span className="hidden lg:inline font-mono text-[11px]">
                {formatCount(track.playCount)} plays
              </span>
            </>
          ) : null}
          {track.sizeBytes ? (
            <>
              <span className="text-white/25">•</span>
              <span className="font-mono text-[11px]">{formatBytes(track.sizeBytes)}</span>
            </>
          ) : null}
        </div>

        {/* Download Progress Bar */}
        {downloadProgress && (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)] transition-all duration-150"
                style={{ width: `${downloadProgress.percent}%` }}
              />
            </div>
            <span className="text-[10px] font-mono text-[var(--accent-primary)]">
              {downloadProgress.percent}%
            </span>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <span className="hidden sm:inline text-xs font-mono text-white/45 me-1">
          {formatDuration(track.duration)}
        </span>

        <button
          onClick={onToggleFavorite}
          title={copy.favoritesTitle}
          className={`p-2 rounded-xl transition cursor-pointer ${
            isFavorite
              ? 'text-rose-400 bg-rose-500/10'
              : 'text-white/45 hover:text-white hover:bg-white/10'
          }`}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-400' : ''}`} />
        </button>

        {/* Save Offline / Remove Offline (skip for live radio streams) */}
        {!track.isLive &&
          (!isOffline ? (
            <button
              onClick={onDownloadOffline}
              disabled={isDownloading}
              title={copy.saveOffline}
              className="p-2 rounded-xl text-white/60 hover:text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/10 transition cursor-pointer disabled:opacity-60"
            >
              {isDownloading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" />
              ) : (
                <Download className="w-4 h-4" />
              )}
            </button>
          ) : (
            onRemoveOffline && (
              <button
                onClick={onRemoveOffline}
                title={copy.removeOffline}
                className="p-2 rounded-xl text-emerald-400 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 group-hover:hidden" />
                <Trash2 className="w-4 h-4 hidden group-hover:block" />
              </button>
            )
          ))}

        {/* Export MP3/M4A to device */}
        {!track.isLive && (
          <button
            onClick={onExportMp3}
            title={copy.exportMp3}
            className="hidden md:flex p-2 rounded-xl text-white/45 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
          </button>
        )}

        {track.isPreview && (
          <a
            href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
              `${track.artist} ${track.title}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            title={copy.openYoutubeFull}
            className="hidden sm:flex p-2 rounded-xl text-white/40 hover:text-rose-400 hover:bg-rose-500/10 transition"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        )}

        {/* Add to Playlist */}
        <button
          onClick={onAddToPlaylist}
          title={copy.addToPlaylist}
          className="p-2 rounded-xl text-white/45 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>

        {/* Add to Queue */}
        <button
          onClick={onAddToQueue}
          title={copy.upNext}
          className="hidden sm:flex p-2 rounded-xl text-white/45 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <ListPlus className="w-4 h-4" />
        </button>

        {onRemoveFromPlaylist && (
          <button
            onClick={onRemoveFromPlaylist}
            title={copy.removeOffline}
            className="p-2 rounded-xl text-white/45 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
