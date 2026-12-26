"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookmarkX, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";

export function UnsaveButton({ caseId }: { caseId: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    try {
      const res = await fetch(`/api/cases/${caseId}/bookmark`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saved: false }),
      });
      if (!res.ok) {
        toast.error(t("common.error"));
        return;
      }
      router.refresh();
    } catch {
      toast.error(t("common.networkError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={busy} className="text-muted-foreground hover:text-destructive">
      {busy ? <Loader2 className="size-3.5 animate-spin" /> : <BookmarkX className="size-3.5" />}
      {t("dd.savedUnsaved")}
    </Button>
  );
}
