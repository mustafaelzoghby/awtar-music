import { Sliders } from 'lucide-react';
import { EQ_FREQUENCIES, EQ_PRESETS } from '../services/themes';
import { t } from '../services/i18n';
import type { Lang } from '../types/music';

interface EqualizerPanelProps {
  lang: Lang;
  presetId: string;
  gains: number[];
  onSelectPreset: (id: string) => void;
  onChangeBand: (idx: number, gain: number) => void;
}

const BAND_LABELS = ['32', '64', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'];

export function EqualizerPanel({
  lang,
  presetId,
  gains,
  onSelectPreset,
  onChangeBand,
}: EqualizerPanelProps) {
  const copy = t(lang);

  return (
    <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Sliders className="w-4 h-4 text-[var(--accent-primary)]" />
          <span>{copy.equalizer}</span>
        </div>
        <span className="text-[11px] text-white/50">10-Band DSP</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {EQ_PRESETS.map((preset) => {
          const active = preset.id === presetId;
          return (
            <button
              key={preset.id}
              onClick={() => onSelectPreset(preset.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                active
                  ? 'bg-[var(--accent-primary)] text-slate-950 font-semibold shadow-sm'
                  : 'bg-white/5 text-white/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              {lang === 'ar' ? preset.nameAr : preset.nameEn}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-10 gap-1 pt-2" dir="ltr">
        {EQ_FREQUENCIES.map((freq, idx) => {
          const val = gains[idx] ?? 0;
          return (
            <div key={freq} className="flex flex-col items-center gap-1.5">
              <span className="text-[10px] font-mono text-white/60">
                {val > 0 ? `+${val}` : val}
              </span>
              <div className="h-24 flex items-center justify-center">
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={1}
                  value={val}
                  aria-label={`${freq} Hz`}
                  onChange={(e) => onChangeBand(idx, Number(e.target.value))}
                  className="eq-vertical-slider cursor-pointer"
                />
              </div>
              <span className="text-[10px] font-medium text-white/50">{BAND_LABELS[idx]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
