import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { SEASON_ORDER, SEASONAL_THEMES, resolveSeasonalTheme } from '../utils/seasonalTheme';
import { useAuth } from './AuthContext';
import { useSettings } from './SettingsContext';

const ThemeContext = createContext();
const SEASON_STORAGE_KEY = 'fy_season_override';

const normalizeSeason = (value) =>
  value && (value === 'auto' || SEASONAL_THEMES[value]) ? value : 'auto';

export function ThemeProvider({ children }) {
  const { user } = useAuth();
  const { settings, updateSettings } = useSettings();
  const isAdmin = user?.role === 'Admin';

  const darkMode = false;
  const setDarkMode = () => {};
  const toggleDarkMode = () => {};

  const [seasonOverride, setSeasonOverrideState] = useState(() => {
    const fromSettings = settings?.seasonTheme;
    if (fromSettings) return normalizeSeason(fromSettings);
    try {
      return normalizeSeason(localStorage.getItem(SEASON_STORAGE_KEY));
    } catch {
      return 'auto';
    }
  });

  useEffect(() => {
    if (settings?.seasonTheme) {
      const normalized = normalizeSeason(settings.seasonTheme);
      setSeasonOverrideState(normalized);
      try {
        localStorage.setItem(SEASON_STORAGE_KEY, normalized);
      } catch {}
    }
  }, [settings?.seasonTheme]);

  const setSeasonOverride = async (nextId) => {
    if (!isAdmin) {
      toast.error('Only Admin can change the season theme.');
      return;
    }

    const previous = seasonOverride;
    const normalized = normalizeSeason(nextId);
    setSeasonOverrideState(normalized);
    try {
      localStorage.setItem(SEASON_STORAGE_KEY, normalized);
    } catch {}

    try {
      await updateSettings({ seasonTheme: normalized });
      const label =
        normalized === 'auto'
          ? 'Auto (by month)'
          : SEASONAL_THEMES[normalized]?.label || normalized;
      toast.success(`Season theme set to ${label}`);
    } catch (err) {
      setSeasonOverrideState(previous);
      try {
        localStorage.setItem(SEASON_STORAGE_KEY, previous);
      } catch {}
      toast.error(err.response?.data?.message || 'Failed to save season theme.');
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
        canControlSeason: isAdmin,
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
