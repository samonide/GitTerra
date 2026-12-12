import type { AestheticMode, ArchetypeId } from '../types/gitterra';

export interface UiThemeTokens {
  isDark: boolean;
  glassClass: 'glass-dark' | 'glass-light';
  canvasBg: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  divider: string;
  borderHairline: string;
  hoverBg: string;
  activeBg: string;
  inputBg: string;
  keycapClass: string;
  accentHex: string;
  thumbBorder: string;
  trackBg: string;
  archetypeSwatches: Record<ArchetypeId, string>;
}

const DARK_GLASS_BASE = {
  isDark: true,
  glassClass: 'glass-dark' as const,
  ink: 'text-[#F5F7FA]',
  inkMuted: 'text-[#A6B0BF]',
  inkFaint: 'text-[#7C8696]',
  divider: 'border-white/[0.08]',
  borderHairline: 'border-white/[0.10]',
  hoverBg: 'hover:bg-white/[0.08]',
  activeBg: 'bg-white/[0.12]',
  inputBg: 'bg-white/[0.05]',
  keycapClass: 'bg-white/[0.08] border border-white/[0.12] text-[#D0D7E2]',
  accentHex: '#E85D3F',
  thumbBorder: '#0E0F13',
  trackBg: 'bg-white/[0.14]',
};

const LIGHT_GLASS_BASE = {
  isDark: false,
  glassClass: 'glass-light' as const,
  ink: 'text-[#0F1115]',
  inkMuted: 'text-[#4B5260]',
  inkFaint: 'text-[#626B7B]',
  divider: 'border-[#0F1115]/[0.10]',
  borderHairline: 'border-[#0F1115]/[0.12]',
  hoverBg: 'hover:bg-[#0F1115]/[0.06]',
  activeBg: 'bg-[#0F1115]/[0.09]',
  inputBg: 'bg-[#0F1115]/[0.045]',
  keycapClass: 'bg-[#0F1115]/[0.07] border border-[#0F1115]/[0.12] text-[#2B313C]',
  accentHex: '#E85D3F',
  thumbBorder: '#FFFFFF',
  trackBg: 'bg-[#0F1115]/[0.16]',
};

export const UI_THEMES: Record<AestheticMode, UiThemeTokens> = {
  obsidian: {
    ...DARK_GLASS_BASE,
    canvasBg: 'bg-[#0A0B0E]',
    archetypeSwatches: {
      ts_js: '#52A3BE',
      rust_cpp: '#D96443',
      css_scss: '#E85D3F',
      py_go_java: '#B8BFC9',
      config_md: '#5E8C83',
    },
  },
  gallery: {
    ...LIGHT_GLASS_BASE,
    canvasBg: 'bg-[#EEF0F3]',
    archetypeSwatches: {
      ts_js: '#376F82',
      rust_cpp: '#C85A3D',
      css_scss: '#E85D3F',
      py_go_java: '#6E7A8C',
      config_md: '#5B7F76',
    },
  },
  blueprint: {
    ...DARK_GLASS_BASE,
    canvasBg: 'bg-[#07182E]',
    archetypeSwatches: {
      ts_js: '#38BDF8',
      rust_cpp: '#F59E0B',
      css_scss: '#7DD3FC',
      py_go_java: '#60A5FA',
      config_md: '#3B82C4',
    },
  },
  risograph: {
    ...LIGHT_GLASS_BASE,
    canvasBg: 'bg-[#FBF8F1]',
    archetypeSwatches: {
      ts_js: '#2347A6',
      rust_cpp: '#D9462F',
      css_scss: '#E85D3F',
      py_go_java: '#456EC7',
      config_md: '#26262B',
    },
  },
};
