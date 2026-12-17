import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { SEASON_ORDER, SEASONAL_THEMES, resolveSeasonalTheme } from '../utils/seasonalTheme';

const ThemeContext = createContext();
const SEASON_STORAGE_KEY = 'fy_season_override';

export function ThemeProvider({ children }) {
  const darkMode = false;
  const setDarkMode = () => {};
  const toggleDarkMode = () => {};

  const [seasonOverride, setSeasonOverrideState] = useState(() => {
    try {
      return localStorage.getItem(SEASON_STORAGE_KEY) || 'auto';
    } catch {
      return 'auto';
    }
  });

  const setSeasonOverride = (nextId) => {
    const normalized =
      nextId && (nextId === 'auto' || SEASONAL_THEMES[nextId]) ? nextId : 'auto';
    setSeasonOverrideState(normalized);
    try {
      localStorage.setItem(SEASON_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  };

  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('fy_theme', 'light');
  }, []);

  const { detectedId, theme: seasonalTheme } = useMemo(
    () => resolveSeasonalTheme(seasonOverride, new Date()),
    [seasonOverride]
  );

  useEffect(() => {
    document.documentElement.dataset.season = seasonalTheme.id;
  }, [seasonalTheme.id]);

  return (
    <ThemeContext.Provider
      value={{
        darkMode,
        setDarkMode,
        toggleDarkMode,
        seasonOverride,
        setSeasonOverride,
        detectedSeasonId: detectedId,
        detectedSeason: SEASONAL_THEMES[detectedId],
        seasonalTheme,
        seasonOptions: SEASON_ORDER.map((id) => SEASONAL_THEMES[id])
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
