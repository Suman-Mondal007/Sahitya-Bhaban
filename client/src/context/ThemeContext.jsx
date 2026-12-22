import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const THEME_KEY = 'sb_theme';
const FONT_SIZE_KEY = 'sb_font_size';
const VALID_THEMES = ['light', 'dark', 'system'];
const VALID_SIZES = [14, 16, 18];

const ThemeContext = createContext(null);

function getSystemDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function readStoredTheme() {
  try {
    const val = localStorage.getItem(THEME_KEY);
    return VALID_THEMES.includes(val) ? val : 'light';
  } catch {
    return 'light';
  }
}

function readStoredFontSize() {
  try {
    const val = Number(localStorage.getItem(FONT_SIZE_KEY));
    return VALID_SIZES.includes(val) ? val : 16;
  } catch {
    return 16;
  }
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readStoredTheme);
  const [fontSize, setFontSizeState] = useState(readStoredFontSize);
  const [systemDark, setSystemDark] = useState(getSystemDark);
  const location = useLocation();

  const inPortal =
    location.pathname.startsWith('/student') || location.pathname.startsWith('/teacher');

  const resolvedTheme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  const isDark = inPortal && resolvedTheme === 'dark';

  // Watch OS color scheme when in 'system' mode
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e) => setSystemDark(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  // Apply/remove .dark ONLY inside student & teacher portals
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Apply root font size for rem scaling
  useEffect(() => {
    document.documentElement.style.fontSize = `${fontSize}px`;
  }, [fontSize]);

  const setTheme = useCallback((next) => {
    if (!VALID_THEMES.includes(next)) return;
    setThemeState(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    setTheme(next);
  }, [resolvedTheme, setTheme]);

  const setFontSize = useCallback((next) => {
    const num = Number(next);
    if (!VALID_SIZES.includes(num)) return;
    setFontSizeState(num);
    try {
      localStorage.setItem(FONT_SIZE_KEY, String(num));
    } catch {
      // ignore storage errors
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        isDark,
        inPortal,
        setTheme,
        toggleTheme,
        fontSize,
        setFontSize,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
