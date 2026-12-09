import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Exium Design System tokens & presets adapted from
 * https://github.com/sulenq/exium-design-system
 * (chakra-system.ts, constants/colors.ts, constants/rounded-presets.ts, stores/theme-store.ts)
 */

export type ExiumPaletteId = 'red' | 'blue' | 'pastelOrange' | 'indigo' | 'neutral';

export interface ExiumColorPalette {
  id: ExiumPaletteId;
  label: string;
  solid: string;
  solidHover: string;
  contrastLight: string;
  contrastDark: string;
  solidDark: string;
  solidDarkHover: string;
  subtleLight: string;
  subtleDark: string;
  fgLight: string;
  fgDark: string;
  ring: string;
}

export const EXIUM_COLOR_PALETTES: ExiumColorPalette[] = [
  {
    id: 'red',
    label: 'Merah K3',
    solid: '#d92828',
    solidHover: '#c31313',
    contrastLight: '#ffffff',
    contrastDark: '#ffffff',
    solidDark: '#d92828',
    solidDarkHover: '#ee5858',
    subtleLight: '#fdf2f2',
    subtleDark: '#381515',
    fgLight: '#c31313',
    fgDark: '#f18383',
    ring: 'rgba(217, 40, 40, 0.35)',
  },
  {
    id: 'blue',
    label: 'Exium Blue',
    solid: '#1471eb',
    solidHover: '#105cc0',
    contrastLight: '#ffffff',
    contrastDark: '#ffffff',
    solidDark: '#1471eb',
    solidDarkHover: '#3b8df5',
    subtleLight: '#eff6ff',
    subtleDark: '#14253d',
    fgLight: '#1471eb',
    fgDark: '#7ab3ff',
    ring: 'rgba(20, 113, 235, 0.35)',
  },
  {
    id: 'pastelOrange',
    label: 'Oranye K3',
    solid: '#f2520d',
    solidHover: '#c9450d',
    contrastLight: '#ffffff',
    contrastDark: '#ffffff',
    solidDark: '#f2520d',
    solidDarkHover: '#f48352',
    subtleLight: '#fdf5f2',
    subtleDark: '#391f13',
    fgLight: '#c9450d',
    fgDark: '#f5a37f',
    ring: 'rgba(242, 82, 13, 0.35)',
  },
  {
    id: 'indigo',
    label: 'Indigo',
    solid: '#3947c6',
    solidHover: '#2e3aa6',
    contrastLight: '#ffffff',
    contrastDark: '#ffffff',
    solidDark: '#4f5de0',
    solidDarkHover: '#6a77ec',
    subtleLight: '#eef2ff',
    subtleDark: '#1e244d',
    fgLight: '#3947c6',
    fgDark: '#9fa8f8',
    ring: 'rgba(57, 71, 198, 0.35)',
  },
  {
    id: 'neutral',
    label: 'Monokrom',
    solid: '#232323',
    solidHover: '#181818',
    contrastLight: '#ffffff',
    contrastDark: '#181818',
    solidDark: '#ededed',
    solidDarkHover: '#ffffff',
    subtleLight: '#ededed',
    subtleDark: '#2e2e2e',
    fgLight: '#232323',
    fgDark: '#f1f1f1',
    ring: 'rgba(128, 128, 128, 0.35)',
  },
];

export type ExiumRadiusLabel = 'Md' | 'Lg' | 'XL' | '2XL';

export interface ExiumRadiusPreset {
  label: ExiumRadiusLabel;
  component: string;
  container: string;
}

export const EXIUM_ROUNDED_PRESETS: ExiumRadiusPreset[] = [
  { label: 'Md', component: '6px', container: '8px' },
  { label: 'Lg', component: '8px', container: '12px' },
  { label: 'XL', component: '12px', container: '16px' },
  { label: '2XL', component: '18px', container: '24px' },
];

interface ExiumThemeState {
  paletteId: ExiumPaletteId;
  radiusLabel: ExiumRadiusLabel;
  setPaletteId: (id: ExiumPaletteId) => void;
  setRadiusLabel: (label: ExiumRadiusLabel) => void;
}

export const useExiumThemeStore = create<ExiumThemeState>()(
  persist(
    (set) => ({
      paletteId: 'red',
      radiusLabel: 'XL',
      setPaletteId: (paletteId) => set({ paletteId }),
      setRadiusLabel: (radiusLabel) => set({ radiusLabel }),
    }),
    {
      name: 'fireguard-exium-theme',
    }
  )
);

/**
 * Applies Exium Design System CSS variables to :root for live palette & radius switching.
 */
export function applyExiumThemeToDocument(
  paletteId: ExiumPaletteId,
  radiusLabel: ExiumRadiusLabel,
  darkMode: boolean
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const palette =
    EXIUM_COLOR_PALETTES.find((p) => p.id === paletteId) || EXIUM_COLOR_PALETTES[0];
  const radius =
    EXIUM_ROUNDED_PRESETS.find((r) => r.label === radiusLabel) || EXIUM_ROUNDED_PRESETS[2];

  root.style.setProperty('--exium-accent-solid', darkMode ? palette.solidDark : palette.solid);
  root.style.setProperty(
    '--exium-accent-hover',
    darkMode ? palette.solidDarkHover : palette.solidHover
  );
  root.style.setProperty(
    '--exium-accent-contrast',
    darkMode ? palette.contrastDark : palette.contrastLight
  );
  root.style.setProperty(
    '--exium-accent-subtle',
    darkMode ? palette.subtleDark : palette.subtleLight
  );
  root.style.setProperty('--exium-accent-fg', darkMode ? palette.fgDark : palette.fgLight);
  root.style.setProperty('--exium-accent-ring', palette.ring);
  root.style.setProperty('--exium-radius-component', radius.component);
  root.style.setProperty('--exium-radius-container', radius.container);
}
