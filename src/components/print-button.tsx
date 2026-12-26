"use client";

import { Printer } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  const { t } = useI18n();
  return (
    <Button type="button" variant="gold" onClick={() => window.print()} className="print:hidden">
      <Printer className="size-4" />
      {t("receipt.print")}
    </Button>
  );
}
