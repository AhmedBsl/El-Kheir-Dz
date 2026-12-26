"use client";

import * as React from "react";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CheckoutModal, type CheckoutOptions } from "@/components/checkout/checkout-modal";

type CheckoutContextValue = {
  open: (opts?: CheckoutOptions) => void;
  close: () => void;
};

const CheckoutContext = createContext<CheckoutContextValue | null>(null);

export function useCheckout(): CheckoutContextValue {
  const ctx = useContext(CheckoutContext);
  if (!ctx) throw new Error("useCheckout must be used inside CheckoutProvider");
  return ctx;
}

export function CheckoutProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ open: boolean; opts: CheckoutOptions; session: number }>({
    open: false,
    opts: { mode: "POOL" },
    session: 0,
  });

  const open = useCallback((opts: CheckoutOptions = { mode: "POOL" }) => {
    setState((s) => ({ open: true, opts, session: s.session + 1 }));
  }, []);

  const close = useCallback(() => {
    setState((s) => ({ ...s, open: false }));
  }, []);

  const value = useMemo(() => ({ open, close }), [open, close]);

  return (
    <CheckoutContext.Provider value={value}>
      {children}
      <CheckoutModal
        key={state.session}
        open={state.open}
        opts={state.opts}
        onClose={close}
        onOpenChange={(o) => {
          if (!o) close();
        }}
      />
    </CheckoutContext.Provider>
  );
}
