"use client";

import { useCallback, useEffect, useState } from "react";
import { BellRing, BellOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function PushToggle({ className }: { className?: string }) {
  const { t } = useI18n();
  const [supported, setSupported] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setReady(true);
      return;
    }
    setSupported(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setSubscribed(Boolean(sub));
    } catch {
      /* ignore */
    }
    try {
      const res = await fetch("/api/push/config", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { enabled: boolean };
        setConfigured(Boolean(data.enabled));
      }
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function toggle() {
    if (!supported) {
      toast.info(t("dl.pushUnsupported"));
      return;
    }
    if (!configured) {
      toast.info(t("dl.pushNotConfigured"));
      return;
    }
    setBusy(true);
    try {
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();

      if (existing) {
        await existing.unsubscribe();
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ unsubscribe: true, endpoint: existing.endpoint }),
        });
        setSubscribed(false);
        toast.success(t("dl.pushDisabledToast"));
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error(t("dl.pushDenied"));
        return;
      }
      const cfgRes = await fetch("/api/push/config", { cache: "no-store" });
      const cfg = (await cfgRes.json()) as { enabled: boolean; publicKey?: string };
      if (!cfg.enabled || !cfg.publicKey) {
        toast.info(t("dl.pushNotConfigured"));
        return;
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(cfg.publicKey) as BufferSource,
      });
      const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? t("common.error"));
        await sub.unsubscribe().catch(() => undefined);
        return;
      }
      setSubscribed(true);
      toast.success(t("dl.pushEnabledToast"));
    } catch {
      toast.error(t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return null;

  return (
    <div className={className}>
      <Button type="button" variant={subscribed ? "outline" : "default"} onClick={toggle} disabled={busy || !supported}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : subscribed ? <BellOff className="size-4" /> : <BellRing className="size-4" />}
        {subscribed ? t("dl.pushDisable") : t("dl.pushEnable")}
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">
        {!supported ? t("dl.pushUnsupported") : subscribed ? t("dl.pushActive") : t("dl.pushDesc")}
      </p>
    </div>
  );
}
