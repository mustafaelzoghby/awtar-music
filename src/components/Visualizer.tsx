import { useEffect, useRef } from 'react';
import { audioEngine } from '../services/audioEngine';
import type { ThemeConfig } from '../services/themes';
import type { VisualizerMode } from '../types/music';

interface VisualizerProps {
  isPlaying: boolean;
  mode: VisualizerMode;
  theme: ThemeConfig;
  height?: number;
}

export function Visualizer({ isPlaying, mode, theme, height = 168 }: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const freqData = new Uint8Array(new ArrayBuffer(128));
    const timeData = new Uint8Array(new ArrayBuffer(128));
    let animId = 0;
    let phase = 0;

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const targetW = Math.floor(rect.width * dpr);
        const targetH = Math.floor(rect.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const hasFreq = isPlaying && audioEngine.getFrequencyData(freqData);
      const hasTime = isPlaying && audioEngine.getTimeDomainData(timeData);
      phase += isPlaying ? 0.045 : 0.012;

      const grad = ctx.createLinearGradient(0, h, w, 0);
      grad.addColorStop(0, theme.primary);
      grad.addColorStop(1, theme.secondary);

      if (mode === 'bars') {
        const barCount = 44;
        const gap = Math.max(2, w * 0.008);
        const barW = (w - gap * (barCount - 1)) / barCount;

        for (let i = 0; i < barCount; i++) {
          let norm = 0.08;
          if (hasFreq) {
            const bin = Math.floor((i / barCount) * (freqData.length * 0.72));
            norm = Math.max(0.07, freqData[bin] / 255);
          } else if (isPlaying) {
            norm = 0.18 + Math.abs(Math.sin(phase * 1.4 + i * 0.35)) * 0.55;
          } else {
            norm = 0.08 + Math.abs(Math.sin(phase + i * 0.25)) * 0.06;
          }

          const barH = Math.max(4, norm * (h * 0.88));
          const x = i * (barW + gap);
          const y = h - barH;

          ctx.fillStyle = grad;
          ctx.beginPath();
          const radius = Math.min(barW / 2, 6);
          ctx.roundRect(x, y, barW, barH, [radius, radius, 2, 2]);
          ctx.fill();
        }
      } else if (mode === 'wave') {
        ctx.lineWidth = 3 * (window.devicePixelRatio || 1);
        ctx.strokeStyle = grad;
        ctx.beginPath();

        const slice = w / 96;
        for (let i = 0; i < 96; i++) {
          let amp = 0;
          if (hasTime) {
            const idx = Math.floor((i / 96) * timeData.length);
            amp = ((timeData[idx] - 128) / 128) * (h * 0.42);
          } else if (isPlaying) {
            amp = Math.sin(phase * 2 + i * 0.2) * (h * 0.22) * Math.cos(i * 0.08);
          } else {
            amp = Math.sin(phase + i * 0.14) * (h * 0.05);
          }
          const x = i * slice;
          const y = h / 2 + amp;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Subtle reflection line
        ctx.globalAlpha = 0.25;
        ctx.lineWidth = 1.5 * (window.devicePixelRatio || 1);
        ctx.beginPath();
        for (let i = 0; i < 96; i++) {
          const x = i * slice;
          const y = h / 2 - Math.sin(phase + i * 0.18) * (h * (isPlaying ? 0.16 : 0.04));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        // Orbit circle mode
        const cx = w / 2;
        const cy = h / 2;
        const baseR = Math.min(w, h) * 0.24;
        const spokes = 54;

        ctx.strokeStyle = grad;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.016);

        for (let i = 0; i < spokes; i++) {
          const angle = (i / spokes) * Math.PI * 2 + phase * 0.35;
          let norm = 0.1;
          if (hasFreq) {
            const bin = Math.floor((i / spokes) * (freqData.length * 0.65));
            norm = freqData[bin] / 255;
          } else if (isPlaying) {
            norm = 0.22 + Math.abs(Math.sin(phase * 1.8 + i * 0.4)) * 0.6;
          } else {
            norm = 0.08 + Math.abs(Math.sin(phase + i * 0.2)) * 0.06;
          }

          const len = baseR * 0.22 + norm * (Math.min(w, h) * 0.22);
          const x1 = cx + Math.cos(angle) * baseR;
          const y1 = cy + Math.sin(angle) * baseR;
          const x2 = cx + Math.cos(angle) * (baseR + len);
          const y2 = cy + Math.sin(angle) * (baseR + len);

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, mode, theme.primary, theme.secondary]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height }}
      className="w-full rounded-2xl bg-black/25 border border-white/5"
    />
  );
}
