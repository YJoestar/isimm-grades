'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  getDictionary,
  type Dictionary,
  type Locale,
  type Theme,
} from '@/lib/i18n/dictionaries';

interface SettingsValue {
  locale: Locale;
  theme: Theme;
  dictionary: Dictionary;
  setLocale: (locale: Locale) => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const SettingsContext = createContext<SettingsValue | null>(null);

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

const themeListeners = new Set<() => void>();

function subscribeTheme(onChange: () => void) {
  themeListeners.add(onChange);
  return () => {
    themeListeners.delete(onChange);
  };
}

function getThemeSnapshot(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function applyTheme(next: Theme) {
  document.documentElement.dataset.theme = next;
  writeCookie('mark_theme', next);
  themeListeners.forEach((listener) => listener());
}

export function SettingsProvider({
  initialLocale,
  initialTheme,
  children,
}: {
  initialLocale: Locale;
  initialTheme: Theme;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    () => initialTheme,
  );

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    writeCookie('mark_locale', next);
    document.documentElement.lang = next;
  }, []);

  const setTheme = useCallback((next: Theme) => {
    applyTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    applyTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme]);

  const value = useMemo<SettingsValue>(
    () => ({
      locale,
      theme,
      dictionary: getDictionary(locale),
      setLocale,
      setTheme,
      toggleTheme,
    }),
    [locale, theme, setLocale, setTheme, toggleTheme],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return context;
}