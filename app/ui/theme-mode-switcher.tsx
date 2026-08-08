"use client";

import { useEffect, useState } from "react";

type Theme = "light" | "dark";
const SESSION_THEME_KEY = "theme";

function getSystemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolveTheme(): Theme {
  if (typeof window === "undefined") {
    return "light";
  }

  const saved = window.sessionStorage.getItem(SESSION_THEME_KEY);
  if (saved === "light" || saved === "dark") {
    return saved;
  }

  return getSystemTheme();
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(theme);
}

export default function ThemeModeSwitcher() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const initial = resolveTheme();
    setTheme(initial);
    applyTheme(initial);

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemThemeChange = () => {
      const override = window.sessionStorage.getItem(SESSION_THEME_KEY);
      if (override === "light" || override === "dark") {
        return;
      }

      const systemTheme = mediaQuery.matches ? "dark" : "light";
      setTheme(systemTheme);
      applyTheme(systemTheme);
    };

    mediaQuery.addEventListener("change", handleSystemThemeChange);
    return () => mediaQuery.removeEventListener("change", handleSystemThemeChange);
  }, []);

  const onToggle = () => {
    const nextTheme: Theme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    applyTheme(nextTheme);
    window.sessionStorage.setItem(SESSION_THEME_KEY, nextTheme);
  };

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
      title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
      className="fixed right-4 top-2 z-60 inline-flex h-10 w-10 items-center justify-center rounded-md text-xl text-foreground hover:opacity-80"
    >
      <span aria-hidden>{theme === "light" ? "🌙" : "☀️"}</span>
    </button>
  );
}
