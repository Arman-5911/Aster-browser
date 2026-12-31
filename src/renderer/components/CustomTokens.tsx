import { useLayoutEffect } from 'react';
import { convertHexColor, contrastText, hexSoftTint } from '../../shared/devTools';
import { useBrowserPrefs, type UiFontChoice, type UiRadiusChoice } from '../features/settings/browserPrefs';

function isValidHex6(value: string): boolean {
  try {
    convertHexColor(value);
    return true;
  } catch {
    return false;
  }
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
    if (prefs.customAccentHex && isValidHex6(prefs.customAccentHex)) {
      root.style.setProperty('--accent', prefs.customAccentHex);
      root.style.setProperty('--accent-soft', hexSoftTint(prefs.customAccentHex, 0.16));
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
    root.dataset.contrast = prefs.highContrast ? 'high' : 'normal';
    root.dataset.underlineLinks = String(prefs.underlineLinks);
    root.dataset.focusRings = prefs.strongFocusRings ? 'strong' : 'normal';
  }, [
    prefs.customAccentHex,
    prefs.uiFontFamily,
    prefs.uiRadius,
    prefs.uiScale,
    prefs.zenMode,
    prefs.highContrast,
    prefs.underlineLinks,
    prefs.strongFocusRings,
  ]);

  return null;
}
