"use client";

import React, { createContext, useCallback, useContext } from "react";
import { Toaster, toast } from "sonner";
import { useTheme } from "next-themes";

type ToastType = "success" | "error" | "info";

interface ToastPayload {
  title: string;
  description?: string;
  type: ToastType;
}

interface ToastContextValue {
  notify: (payload: ToastPayload) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      notify: ({ title, description, type }: ToastPayload) => {
        if (type === "success") toast.success(title, { description });
        else if (type === "error") toast.error(title, { description });
        else toast.info(title, { description });
      },
    };
  }
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();

  const notify = useCallback(({ title, description, type }: ToastPayload) => {
    if (type === "success") toast.success(title, { description });
    else if (type === "error") toast.error(title, { description });
    else toast.info(title, { description });
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <Toaster
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        position="bottom-right"
        closeButton
        toastOptions={{
          classNames: {
            toast:
              "!rounded-[12px] !border !border-border !bg-elevated !text-foreground !shadow-none",
            description: "!text-muted !text-xs",
          },
        }}
      />
    </ToastContext.Provider>
  );
}
