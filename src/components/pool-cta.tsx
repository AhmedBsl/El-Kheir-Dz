"use client";

import { useEffect, useRef } from "react";
import { HeartHandshake, Sparkles } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { useCheckout } from "@/components/checkout/checkout-provider";
import { Button, type ButtonProps } from "@/components/ui/button";

export function PoolCta({
  label,
  amount,
  isZakat,
  icon = "heart",
  autoOpen = false,
  ...btn
}: {
  label?: string;
  amount?: number;
  isZakat?: boolean;
  icon?: "heart" | "sparkles";
  autoOpen?: boolean;
} & Omit<ButtonProps, "onClick" | "children" | "asChild">) {
  const { t } = useI18n();
  const checkout = useCheckout();
  const Icon = icon === "sparkles" ? Sparkles : HeartHandshake;
  const openedRef = useRef(false);
  useEffect(() => {
    if (!autoOpen || openedRef.current) return;
    openedRef.current = true;
    checkout.open({ mode: "POOL", ...(amount ? { amount } : {}), ...(isZakat ? { isZakat } : {}) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen]);
  return (
    <Button
      type="button"
      onClick={() =>
        checkout.open({
          mode: "POOL",
          ...(amount ? { amount } : {}),
          ...(isZakat ? { isZakat } : {}),
        })
      }
      {...btn}
    >
      <Icon />
      {label ?? t("home.poolBannerCta")}
    </Button>
  );
}
