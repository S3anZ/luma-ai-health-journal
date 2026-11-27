"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, Info, AlertTriangle, X, RotateCcw } from "lucide-react";

export type ToastTone = "success" | "info" | "warning";

export interface ToastOptions {
  title: string;
  description?: string;
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
  durationMs?: number;
}

interface ToastItem extends ToastOptions {
  id: string;
}

interface ToastContextValue {
  toast: (options: ToastOptions) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (options: ToastOptions) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const duration = options.durationMs ?? (options.onAction ? 6000 : 4000);

      setToasts((prev) => [...prev.slice(-3), { ...options, id }]);

      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, duration);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ toast, dismissToast }}>
      {children}

      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-label="Notifications"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
        >
          {toasts.map((item) => {
            const tone = item.tone ?? "info";
            return (
              <div
                key={item.id}
                role="status"
                className="pointer-events-auto bg-surface-paper border border-hairline-sage rounded-xl p-3.5 shadow-lg flex items-start gap-3 transition-all"
              >
                {tone === "success" ? (
                  <CheckCircle2
                    className="w-4 h-4 text-thyme-deep mt-0.5 flex-shrink-0"
                    aria-hidden="true"
                  />
                ) : tone === "warning" ? (
                  <AlertTriangle
                    className="w-4 h-4 text-alert-soft mt-0.5 flex-shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Info
                    className="w-4 h-4 text-thyme-deep mt-0.5 flex-shrink-0"
                    aria-hidden="true"
                  />
                )}

                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-[13px] font-semibold text-ink-graphite leading-snug">
                    {item.title}
                  </p>
                  {item.description && (
                    <p className="text-xs text-slate-quiet mt-0.5 leading-snug">
                      {item.description}
                    </p>
                  )}
                </div>

                {item.actionLabel && item.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      const fn = item.onAction;
                      dismissToast(item.id);
                      if (fn) void fn();
                    }}
                    className="px-2 py-1 rounded-md bg-thyme-tint/80 hover:bg-thyme-tint text-thyme-deep text-xs font-medium inline-flex items-center gap-1 flex-shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>{item.actionLabel}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => dismissToast(item.id)}
                  aria-label="Dismiss notification"
                  className="text-slate-quiet hover:text-ink-graphite p-0.5 rounded flex-shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return ctx;
}
