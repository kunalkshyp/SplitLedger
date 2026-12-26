import { create } from 'zustand';
import { getDatabase } from '@/database/client';
import { ThemePreference } from '@/theme/ThemeProvider';

export interface StatusBanner {
  id: number;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

interface UIState {
  themePreference: ThemePreference;
  hasSeenOnboarding: boolean | null;
  banner: StatusBanner | null;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
  loadPreferences: () => Promise<void>;
  markOnboardingSeen: () => Promise<void>;
  showBanner: (type: StatusBanner['type'], message: string) => void;
  clearBanner: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  themePreference: 'dark',
  hasSeenOnboarding: null,
  banner: null,

  loadPreferences: async () => {
    try {
      const db = await getDatabase();
      const themeRow = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM app_meta WHERE key = 'theme_preference'",
      );
      const onboardRow = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM app_meta WHERE key = 'has_seen_onboarding'",
      );

      const pref = themeRow?.value;
      const validPref: ThemePreference =
        pref === 'light' || pref === 'dark' || pref === 'system' ? pref : 'dark';

      set({
        themePreference: validPref,
        hasSeenOnboarding: onboardRow?.value === '1',
      });
    } catch {
      set({ hasSeenOnboarding: true });
    }
  },

  setThemePreference: async (pref) => {
    set({ themePreference: pref });
    try {
      const db = await getDatabase();
      await db.runAsync(
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('theme_preference', ?)",
        [pref],
      );
    } catch {
      // Ignore persistence error for non-critical UI preference
    }
  },

  markOnboardingSeen: async () => {
    set({ hasSeenOnboarding: true });
    try {
      const db = await getDatabase();
      await db.runAsync(
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('has_seen_onboarding', '1')",
      );
    } catch {
      // Ignore
    }
  },

  showBanner: (type, message) =>
    set({
      banner: { id: Date.now(), type, message },
    }),

  clearBanner: () => set({ banner: null }),
}));
