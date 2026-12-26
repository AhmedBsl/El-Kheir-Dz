"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, BookmarkCheck, HandHeart, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { useCheckout } from "@/components/checkout/checkout-provider";
import { Button } from "@/components/ui/button";

export function CaseActions({
  caseId,
  caseCode,
  patientName,
  wilayaCode,
  goal,
  raised,
  status,
  initialSaved,
  loggedIn,
  autoDonate = false,
}: {
  caseId: string;
  caseCode: string;
  patientName: string;
  wilayaCode: number;
  goal: number;
  raised: number;
  status: string;
  initialSaved: boolean;
  loggedIn: boolean;
  autoDonate?: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const checkout = useCheckout();
  const [saved, setSaved] = useState(initialSaved);
  const [saving, setSaving] = useState(false);

  const isActive = status === "ACTIVE";
  const funded = raised >= goal && goal > 0;

  const openedRef = useRef(false);
  useEffect(() => {
    if (!autoDonate || !isActive || funded || openedRef.current) return;
    openedRef.current = true;
    checkout.open({ mode: "DIRECT", caseId, caseCode, patientName, wilayaCode, goal, raised });
  }, [autoDonate, isActive, funded, checkout, caseId, caseCode, patientName, wilayaCode, goal, raised]);

  async function toggleSave() {
    if (!loggedIn) {
      toast.info(t("patient.saveLogin"));
      router.push(`/login?next=${encodeURIComponent(`/patients/${caseId}`)}`);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/cases/${caseId}/bookmark`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saved: !saved }),
      });
      const data = (await res.json().catch(() => null)) as { saved?: boolean; error?: string } | null;
      if (!res.ok) {
        toast.error(data?.error ?? t("common.error"));
        return;
      }
      const next = Boolean(data?.saved);
      setSaved(next);
      toast.success(next ? t("patient.savedToast") : t("patient.unsavedToast"));
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setSaving(false);
    }
  }

  async function share() {
    const url = `${window.location.origin}/patients/${caseId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${patientName} — El-Khair DZ`, text: `${caseCode} · ${patientName}`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success(t("patient.shareCopied"));
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        toast.success(t("patient.shareCopied"));
      } catch {
        /* ignore */
      }
    }
  }

  return (
    <div className="space-y-2.5">
      {isActive && !funded ? (
        <Button
          type="button"
          variant="gold"
          size="lg"
          className="w-full text-base"
          onClick={() =>
            checkout.open({
              mode: "DIRECT",
              caseId,
              caseCode,
              patientName,
              wilayaCode,
              goal,
              raised,
            })
          }
        >
          <HandHeart className="size-5" />
          {t("card.donate")}
        </Button>
      ) : (
        <Button type="button" size="lg" className="w-full" disabled>
          {isActive && funded ? t("patient.fundingComplete") : t("patient.donationBlocked")}
        </Button>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" onClick={toggleSave} disabled={saving}>
          {saved ? <BookmarkCheck className="size-4 text-primary" /> : <Bookmark className="size-4" />}
          {saved ? t("patient.saved") : t("patient.save")}
        </Button>
        <Button type="button" variant="outline" onClick={share}>
          <Share2 className="size-4" />
          {t("patient.share")}
        </Button>
      </div>
    </div>
  );
}
