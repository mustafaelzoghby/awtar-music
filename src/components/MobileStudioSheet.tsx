import { Clock, Gauge, Trash2, X } from 'lucide-react';
import { t } from '../services/i18n';
import type { ThemeConfig } from '../services/themes';
import { formatDuration } from '../utils/format';
import { ArtworkImg } from './ArtworkImg';
import { EqualizerPanel } from './EqualizerPanel';
import { Visualizer } from './Visualizer';
import type { Lang, Track, VisualizerMode } from '../types/music';

interface MobileStudioSheetProps {
  open: boolean;
  lang: Lang;
  theme: ThemeConfig;
  isPlaying: boolean;
  visualizerMode: VisualizerMode;
  eqPresetId: string;
  eqGains: number[];
  playbackRate: number;
  sleepMinutes: number | null;
  sleepRemainingSec: number | null;
  queue: Track[];
  queueIndex: number;
  onClose: () => void;
  onChangeVisualizerMode: (mode: VisualizerMode) => void;
  onSelectEqPreset: (id: string) => void;
  onChangeEqBand: (idx: number, gain: number) => void;
  onSetPlaybackRate: (rate: number) => void;
  onSetSleepTimer: (mins: number | null) => void;
  onPlayIndex: (index: number) => void;
  onRemoveFromQueue: (index: number) => void;
  onClearQueue: () => void;
}

export function MobileStudioSheet({
  open,
  lang,
  theme,
  isPlaying,
  visualizerMode,
  eqPresetId,
  eqGains,
  playbackRate,
  sleepMinutes,
  sleepRemainingSec,
  queue,
  queueIndex,
  onClose,
  onChangeVisualizerMode,
  onSelectEqPreset,
  onChangeEqBand,
  onSetPlaybackRate,
  onSetSleepTimer,
  onPlayIndex,
  onRemoveFromQueue,
  onClearQueue,
}: MobileStudioSheetProps) {
  if (!open) return null;
  const copy = t(lang);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end md:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88dvh] rounded-t-3xl md:rounded-3xl bg-[#0e101c] border border-white/10 flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h3 className="text-base font-extrabold text-white">{copy.audioStudioBtn}</h3>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 text-white/70 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Speed & Sleep Timer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white/80">
                <Gauge className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>{copy.speed}</span>
              </div>
              <div className="flex gap-1.5">
                {[0.75, 1, 1.25, 1.5].map((spd) => (
                  <button
                    key={spd}
                    onClick={() => onSetPlaybackRate(spd)}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-mono font-semibold cursor-pointer ${
                      playbackRate === spd
                        ? 'bg-[var(--accent-primary)] text-slate-950'
                        : 'bg-white/5 text-white/70'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-white/80">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-300" />
                  <span>{copy.sleepTimer}</span>
                </span>
                {sleepRemainingSec !== null && (
                  <span className="font-mono text-amber-300">
                    {Math.ceil(sleepRemainingSec / 60)}m
                  </span>
                )}
              </div>
              <div className="flex gap-1.5">
                {[null, 15, 30, 60].map((mins) => (
                  <button
                    key={String(mins)}
                    onClick={() => onSetSleepTimer(mins)}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                      sleepMinutes === mins
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-white/5 text-white/70'
                    }`}
                  >
                    {mins === null ? copy.off : `${mins}m`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Visualizer */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-white/75">
              <span>{copy.visualizerMode}</span>
              <div className="flex gap-1">
                {(['bars', 'wave', 'circle'] as VisualizerMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => onChangeVisualizerMode(mode)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] cursor-pointer ${
                      visualizerMode === mode
                        ? 'bg-[var(--accent-primary)] text-slate-950 font-bold'
                        : 'bg-white/5 text-white/60'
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
            <Visualizer isPlaying={isPlaying} mode={visualizerMode} theme={theme} height={120} />
          </div>

          {/* Equalizer */}
          <EqualizerPanel
            lang={lang}
            presetId={eqPresetId}
            gains={eqGains}
            onSelectPreset={onSelectEqPreset}
            onChangeBand={onChangeEqBand}
          />

          {/* Queue */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white/75">
                {copy.upNext} ({queue.length})
              </h4>
              {queue.length > 1 && (
                <button
                  onClick={onClearQueue}
                  className="text-[11px] font-semibold text-rose-300 hover:underline cursor-pointer"
                >
                  {copy.clearQueue}
                </button>
              )}
            </div>

            {queue.length === 0 ? (
              <p className="text-xs text-white/45 py-4 text-center">{copy.queueEmpty}</p>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {queue.map((item, i) => {
                  const active = i === queueIndex;
                  return (
                    <div
                      key={`${item.id}-${i}`}
                      className={`flex items-center gap-2.5 p-2 rounded-xl border ${
                        active
                          ? 'bg-[var(--accent-primary)]/15 border-[var(--accent-primary)]/40'
                          : 'bg-white/[0.03] border-white/5'
                      }`}
                    >
                      <button
                        onClick={() => onPlayIndex(i)}
                        className="flex items-center gap-2.5 flex-1 min-w-0 text-start cursor-pointer"
                      >
                        <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0">
                          <ArtworkImg src={item.artworkUrl} alt={item.title} />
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
                          onClick={() => onRemoveFromQueue(i)}
                          className="p-1.5 rounded-lg text-white/40 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
