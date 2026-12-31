import { useLayoutEffect } from 'react';
import { useBrowserPrefs, type UiFontChoice, type UiRadiusChoice } from '../features/settings/browserPrefs';

function hexToRgb(hex: string): [number, number, number] | null {
  const match = /^#([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function contrastText(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#ffffff';
  const [r, g, b] = rgb.map(v => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.42 ? '#0e1318' : '#ffffff';
}

function softTint(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return 'var(--accent-soft)';
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.16)`;
}

const FONT_STACKS: Record<UiFontChoice, string> = {
  sans: '"Segoe UI Variable Text", "Segoe UI", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  display: '"Plus Jakarta Sans", "Segoe UI Variable Display", "SF Pro Display", system-ui, sans-serif',
  humanist: 'Candara, "Optima", "Gill Sans", system-ui, sans-serif',
  mono: '"JetBrains Mono", "Cascadia Code", "SF Mono", Consolas, ui-monospace, monospace',
};

const RADIUS_SCALES: Record<UiRadiusChoice, [string, string, string]> = {
  sharp: ['2px', '4px', '6px'],
  crisp: ['4px', '7px', '10px'],
  soft: ['6px', '10px', '14px'],
  rounded: ['9px', '14px', '20px'],
};

export function CustomTokens() {
  const [prefs] = useBrowserPrefs();

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (prefs.customAccentHex && hexToRgb(prefs.customAccentHex)) {
      root.style.setProperty('--accent', prefs.customAccentHex);
      root.style.setProperty('--accent-soft', softTint(prefs.customAccentHex));
      root.style.setProperty('--on-accent', contrastText(prefs.customAccentHex));
    } else {
      root.style.removeProperty('--accent');
      root.style.removeProperty('--accent-soft');
      root.style.removeProperty('--on-accent');
    }

    root.style.setProperty('--font-body', FONT_STACKS[prefs.uiFontFamily]);
    const [sm, md, lg] = RADIUS_SCALES[prefs.uiRadius];
    root.style.setProperty('--radius-sm', sm);
    root.style.setProperty('--radius-md', md);
    root.style.setProperty('--radius-lg', lg);
    root.style.setProperty('--ui-scale', `${prefs.uiScale}%`);
    root.style.setProperty('--ui-scale-factor', String(prefs.uiScale / 100));
    root.dataset.zen = String(prefs.zenMode);
  }, [prefs.customAccentHex, prefs.uiFontFamily, prefs.uiRadius, prefs.uiScale, prefs.zenMode]);

  return null;
}
