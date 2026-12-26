"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HandHeart, MessageCircleHeart, Send } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Avatar, EmptyState } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/field";
import { formatDZD, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export type WallEntry = {
  id: string;
  kind: "donation" | "message";
  name: string;
  amount?: number;
  body?: string;
  createdAt: string;
  isAnonymous?: boolean;
};

export function DonorWall({
  caseId,
  entries,
  loggedIn,
  directCount,
}: {
  caseId: string;
  entries: WallEntry[];
  loggedIn: boolean;
  directCount: number;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const [body, setBody] = useState("");
  const [anon, setAnon] = useState(false);
  const [sending, setSending] = useState(false);

  async function send() {
    if (body.trim().length < 2) {
      toast.error(t("patient.messageEmpty"));
      return;
    }
    setSending(true);
    try {
      const res = await fetch(`/api/cases/${caseId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim(), isAnonymous: anon }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        toast.error(data?.error ?? t("common.error"));
        return;
      }
      setBody("");
      toast.success(t("patient.messageSent"));
      router.refresh();
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setSending(false);
    }
  }

  function rel(date: string): string {
    const r = relativeTime(date);
    return t(r.key, { count: r.count });
  }

  return (
    <section className="rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-2xl bg-rose-500/12 text-rose-500">
            <MessageCircleHeart className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-extrabold leading-tight">{t("patient.donorWallTitle")}</h2>
            <p className="text-xs text-muted-foreground">{t("patient.donorWallSubtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-bold text-primary">
          {t("patient.directDonationsCount", { count: directCount })}
        </span>
      </div>

      <div className="mt-4 rounded-2xl border border-border/70 bg-muted/40 p-3.5">
        {loggedIn ? (
          <>
            <Label htmlFor="wall-message" className="mb-1.5 text-xs">
              {t("patient.messagePlaceholder")}
            </Label>
            <Textarea
              id="wall-message"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t("patient.messagePlaceholder")}
              maxLength={600}
              className="min-h-20 bg-card"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-muted-foreground">
                <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} className="size-3.5 accent-emerald-600" />
                {t("patient.messageAnonymous")}
              </label>
              <Button type="button" size="sm" onClick={send} disabled={sending}>
                <Send className="size-3.5" />
                {sending ? t("common.saving") : t("patient.messageSend")}
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 py-2 text-center">
            <p className="text-sm text-muted-foreground">{t("patient.messageLogin")}</p>
            <Button asChild size="sm" variant="outline">
              <Link href="/login">{t("common.login")}</Link>
            </Button>
          </div>
        )}
      </div>

      {entries.length === 0 ? (
        <EmptyState
          className="mt-4 border-0 bg-transparent py-8"
          icon={<HandHeart className="size-6" />}
          title={t("patient.donorWallEmpty")}
        />
      ) : (
        <ul className="mt-4 max-h-[28rem] space-y-2.5 overflow-y-auto pe-1">
          {entries.map((e) => (
            <li
              key={e.id}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-3",
                e.kind === "donation" ? "border-emerald-500/25 bg-emerald-500/[0.06]" : "border-border/70 bg-card",
              )}
            >
              {e.kind === "donation" ? (
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 text-amber-950">
                  <HandHeart className="size-4.5" />
                </span>
              ) : (
                <Avatar name={e.isAnonymous ? "؟" : e.name} tone={e.isAnonymous ? "slate" : "emerald"} />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-sm font-bold">
                    {e.isAnonymous || !e.name ? t("patient.donatedAnonymous") : e.name}
                  </span>
                  {e.kind === "donation" && e.amount ? (
                    <span className="text-xs font-extrabold text-primary">
                      {t("patient.donatedAmount", { amount: formatDZD(e.amount, lang) })}
                    </span>
                  ) : null}
                  <span className="ms-auto shrink-0 text-[10px] text-muted-foreground">{rel(e.createdAt)}</span>
                </div>
                {e.kind === "message" && e.body ? (
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{e.body}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
