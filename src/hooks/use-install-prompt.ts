"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

type WindowWithPrompt = Window & { __ekInstallPrompt?: BeforeInstallPromptEvent | null };

export function useInstallPrompt() {
  const [available, setAvailable] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const w = window as WindowWithPrompt;
    const handler = (e: Event) => {
      e.preventDefault();
      w.__ekInstallPrompt = e as BeforeInstallPromptEvent;
      setAvailable(true);
    };
    const installedHandler = () => {
      setInstalled(true);
      setAvailable(false);
    };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", installedHandler);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    if (w.__ekInstallPrompt) setAvailable(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installedHandler);
    };
  }, []);

  async function install(): Promise<"accepted" | "dismissed" | "unavailable"> {
    const w = window as WindowWithPrompt;
    const prompt = w.__ekInstallPrompt;
    if (!prompt) return "unavailable";
    await prompt.prompt();
    const choice = await prompt.userChoice;
    w.__ekInstallPrompt = null;
    setAvailable(false);
    if (choice.outcome === "accepted") setInstalled(true);
    return choice.outcome;
  }

  return { available, installed, install };
}
