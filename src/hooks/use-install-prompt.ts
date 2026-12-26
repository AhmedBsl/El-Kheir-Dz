"use client";

import { useCallback, useEffect, useState } from "react";

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type WindowWithPrompt = Window & { __ekInstallPrompt?: BeforeInstallPromptEvent | null };

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return window.matchMedia("(display-mode: standalone)").matches || iosStandalone;
}

export function useInstallPrompt() {
  const [available, setAvailable] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const w = window as WindowWithPrompt;

    const sync = () => {
      if (isStandalone()) {
        w.__ekInstallPrompt = null;
        setInstalled(true);
        setAvailable(false);
        return;
      }
      setAvailable(Boolean(w.__ekInstallPrompt));
    };

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      w.__ekInstallPrompt = e as BeforeInstallPromptEvent;
      setAvailable(true);
    };

    const onInstalled = () => {
      w.__ekInstallPrompt = null;
      setAvailable(false);
      setInstalled(true);
    };

    sync();
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("ek-install-available", sync);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("ek-install-done", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("ek-install-available", sync);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("ek-install-done", onInstalled);
    };
  }, []);

  const install = useCallback(async (): Promise<"accepted" | "dismissed" | "unavailable"> => {
    const w = window as WindowWithPrompt;
    const prompt = w.__ekInstallPrompt;
    if (!prompt) return "unavailable";
    w.__ekInstallPrompt = null;
    setAvailable(false);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
      return choice.outcome;
    } catch {
      return "unavailable";
    }
  }, []);

  return { available, installed, install };
}
