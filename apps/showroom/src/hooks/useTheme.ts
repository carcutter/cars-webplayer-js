import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

/** The reader's own choice, kept in their browser: a shared link doesn't carry it */
export const THEME_STORAGE_KEY = "showroom-theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";

const readStoredTheme = (): Theme | null => {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : null;
  } catch {
    // Storage blocked (private mode, a sandboxed frame): the system's then
    return null;
  }
};

const storeTheme = (theme: Theme | null) => {
  try {
    if (theme) {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } else {
      localStorage.removeItem(THEME_STORAGE_KEY);
    }
  } catch {
    // Not kept past this page: fine
  }
};

/**
 * The page's theme: the system's (or browser's), followed live, unless the
 * reader picked the other one with `toggleTheme`. Picking the system's again
 * goes back to following it. Applied as the `dark` class on <html>, which
 * index.html also sets before the first paint.
 */
export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const [systemTheme, setSystemTheme] = useState<Theme>(() =>
    window.matchMedia(DARK_QUERY).matches ? "dark" : "light"
  );
  const [chosenTheme, setChosenTheme] = useState(readStoredTheme);

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    const onChange = () => setSystemTheme(query.matches ? "dark" : "light");

    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const theme = chosenTheme ?? systemTheme;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    const chosen = next === systemTheme ? null : next;

    storeTheme(chosen);
    setChosenTheme(chosen);
  }, [systemTheme, theme]);

  return { theme, toggleTheme };
}
