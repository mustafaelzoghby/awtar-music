import type { EqPreset, ThemeId } from '../types/music';

export interface ThemeConfig {
  id: ThemeId;
  nameAr: string;
  nameEn: string;
  primary: string;
  secondary: string;
  glow1: string;
  glow2: string;
  swatch: string;
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  emerald: {
    id: 'emerald',
    nameAr: 'زمردي ليلي',
    nameEn: 'Midnight Emerald',
    primary: '#10b981',
    secondary: '#06b6d4',
    glow1: 'rgba(16, 185, 129, 0.22)',
    glow2: 'rgba(6, 182, 212, 0.16)',
    swatch: 'linear-gradient(135deg, #10b981, #06b6d4)',
  },
  amethyst: {
    id: 'amethyst',
    nameAr: 'أرجواني ملكي',
    nameEn: 'Royal Amethyst',
    primary: '#a855f7',
    secondary: '#ec4899',
    glow1: 'rgba(168, 85, 247, 0.24)',
    glow2: 'rgba(236, 72, 153, 0.16)',
    swatch: 'linear-gradient(135deg, #a855f7, #ec4899)',
  },
  amber: {
    id: 'amber',
    nameAr: 'غروب ذهبي',
    nameEn: 'Sunset Amber',
    primary: '#f59e0b',
    secondary: '#f97316',
    glow1: 'rgba(245, 158, 11, 0.22)',
    glow2: 'rgba(249, 115, 22, 0.16)',
    swatch: 'linear-gradient(135deg, #f59e0b, #f97316)',
  },
  crimson: {
    id: 'crimson',
    nameAr: 'ياقوتي عميق',
    nameEn: 'Velvet Crimson',
    primary: '#f43f5e',
    secondary: '#6366f1',
    glow1: 'rgba(244, 63, 94, 0.22)',
    glow2: 'rgba(99, 102, 241, 0.16)',
    swatch: 'linear-gradient(135deg, #f43f5e, #6366f1)',
  },
};

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', nameAr: 'طبيعي', nameEn: 'Flat', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'bass', nameAr: 'بيس قوي', nameEn: 'Bass Boost', gains: [6, 5, 4, 2, 0, 0, 0, 1, 2, 2] },
  { id: 'vocal', nameAr: 'صوت نقي', nameEn: 'Vocal Clarity', gains: [-2, -1, 0, 2, 4, 4, 3, 2, 1, 0] },
  { id: 'electronic', nameAr: 'إلكترونيك', nameEn: 'Electronic', gains: [5, 4, 1, 0, -1, 2, 1, 3, 4, 5] },
  { id: 'club', nameAr: 'حفلات', nameEn: 'Club', gains: [4, 4, 2, 0, 1, 2, 3, 3, 4, 3] },
  { id: 'lateNight', nameAr: 'استماع هادئ', nameEn: 'Late Night', gains: [2, 1, 0, 1, 2, 1, 0, -1, -2, -2] },
];

export const GENRES = [
  { id: 'All', ar: 'الكل', en: 'All' },
  { id: 'Electronic', ar: 'إلكترونيك', en: 'Electronic' },
  { id: 'Hip-Hop/Rap', ar: 'هيب هوب وراب', en: 'Hip-Hop/Rap' },
  { id: 'Pop', ar: 'بوب', en: 'Pop' },
  { id: 'R&B/Soul', ar: 'آر أند بي', en: 'R&B/Soul' },
  { id: 'Ambient', ar: 'هادئة / أمبينت', en: 'Ambient' },
  { id: 'Rock', ar: 'روك', en: 'Rock' },
  { id: 'Jazz', ar: 'جاز', en: 'Jazz' },
  { id: 'Classical', ar: 'كلاسيك', en: 'Classical' },
  { id: 'World', ar: 'عربي وعالمي', en: 'World' },
];
