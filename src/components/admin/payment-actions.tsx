"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label, Textarea } from "@/components/ui/field";

export function PaymentActions({ paymentId, method }: { paymentId: string; method: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [note, setNote] = useState("");

  const isOfflineProof = method === "BARIDIMOB" || method === "CCP";
  const approveLabel = isOfflineProof ? t("ad.paymentApprove") : t("ad.paymentMarkPaid");

  async function approve() {
    setBusy("approve");
    try {
      const res = await fetch(`/api/admin/payments/${paymentId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: isOfflineProof ? "APPROVE" : "MARK_PAID" }),
      });
      if (!res.ok) {
        toast.error(t("common.error"));
        return;
      }
      toast.success(t("ad.paymentApprovedToast"));
      router.refresh();
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setBusy(null);
    }
  }

  async function reject() {
    setBusy("reject");
    try {
      const res = await fetch(`/api/admin/payments/${paymentId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REJECT", note: note.trim() || undefined }),
      });
      if (!res.ok) {
        toast.error(t("common.error"));
        return;
      }
      toast.success(t("ad.paymentRejectedToast"));
      setRejectOpen(false);
      setNote("");
      router.refresh();
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <Button type="button" size="sm" onClick={() => void approve()} disabled={busy !== null}>
        {busy === "approve" ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
        {approveLabel}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="border-red-500/30 text-red-600 hover:bg-red-500/10 hover:text-red-600 dark:text-red-400"
        onClick={() => setRejectOpen(true)}
        disabled={busy !== null}
      >
        <X className="size-3.5" />
        {t("ad.paymentReject")}
      </Button>

      <Dialog
        open={rejectOpen}
        onOpenChange={(o) => {
          if (busy === "reject") return;
          setRejectOpen(o);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("ad.paymentReject")}</DialogTitle>
            <DialogDescription>{t("ad.paymentRejectNote")}</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-1.5 py-1">
            <Label htmlFor={`reject-note-${paymentId}`}>{t("ad.paymentRejectNote")}</Label>
            <Textarea
              id={`reject-note-${paymentId}`}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("ad.notePh")}
              maxLength={600}
              disabled={busy === "reject"}
            />
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setRejectOpen(false)} disabled={busy === "reject"}>
              {t("common.cancel")}
            </Button>
            <Button type="button" variant="destructive" onClick={() => void reject()} disabled={busy === "reject"}>
              {busy === "reject" ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
              {t("ad.paymentReject")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function PaymentSyncButton() {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function sync() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/payments/sync", { method: "POST" });
      const data = (await res.json().catch(() => null)) as { configured?: boolean; checked?: number; paid?: number } | null;
      if (!res.ok) {
        toast.error(t("common.error"));
        return;
      }
      if (!data?.configured || (data.checked ?? 0) === 0) {
        toast.info(t("ad.syncNone"));
        return;
      }
      toast.success(t("ad.syncDone", { count: data.paid ?? 0 }));
      router.refresh();
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card p-3.5 shadow-soft">
      <p className="max-w-2xl text-xs text-muted-foreground">{t("ad.syncDesc")}</p>
      <Button type="button" variant="outline" size="sm" onClick={() => void sync()} disabled={busy}>
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
        {t("ad.syncBtn")}
      </Button>
    </div>
  );
}
