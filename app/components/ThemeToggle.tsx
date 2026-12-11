"use client";
import { useSyncExternalStore } from "react";

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("crosspay-theme", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("crosspay-theme", callback);
  };
}

function getThemeSnapshot() {
  return document.documentElement.classList.contains("dark");
}

function getServerThemeSnapshot() {
  return false;
}

export default function ThemeToggle() {
  const dark = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      // The theme still applies for the current session.
    }
    window.dispatchEvent(new Event("crosspay-theme"));
  }

  return (
    <button
      onClick={toggle}
      aria-label="Toggle theme"
      className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-lg transition hover:bg-surface2"
    >
      {dark ? "☀️" : "🌙"}
    </button>
  );
}