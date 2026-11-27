"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LayoutGrid,
  MessageSquare,
  MessagesSquare,
  Activity,
  Settings,
  LogOut,
  Info,
  Bell,
  HelpCircle,
  Check,
  CalendarClock,
  ClipboardList,
} from "lucide-react";
import { useLumaSession } from "@/context/SessionContext";
import { useToast } from "@/context/ToastContext";
import { createClient } from "@/lib/supabase/client";
import { LumaLogo } from "./LumaLogo";

interface AppShellProps {
  children: React.ReactNode;
  userName?: string;
  activeRoute?:
    | "overview"
    | "conversation"
    | "conversations"
    | "health-history"
    | "settings-and-profile";
}

const NAV_ITEMS = [
  { id: "overview", label: "Overview", mobileLabel: "Overview", href: "/overview", icon: LayoutGrid, enabled: true },
  { id: "conversation", label: "Conversation", mobileLabel: "Chat", href: "/conversation", icon: MessageSquare, enabled: true },
  { id: "conversations", label: "Past Chats", mobileLabel: "Chats", href: "/conversations", icon: MessagesSquare, enabled: true },
  { id: "health-history", label: "Health History", mobileLabel: "History", href: "/health-history", icon: Activity, enabled: true },
  { id: "settings-and-profile", label: "Settings & Profile", mobileLabel: "Settings", href: "/settings-and-profile", icon: Settings, enabled: true },
] as const;

function LumaMark() {
  return <LumaLogo size={28} />;
}

function getInitials(name?: string): string {
  if (!name || !name.trim()) return "LU";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface ScheduledReminder {
  id: string;
  title: string;
  scheduledLabel: string;
  notes: string;
}

interface NotificationState {
  microChecks: ScheduledReminder[];
  queuedQuestionsCount: number;
  notifyPreVisit: boolean;
  notifyMicroCheck: boolean;
  notifyWeeklyDigest: boolean;
}

export function AppShell({ children, userName, activeRoute = "overview" }: AppShellProps) {
  const router = useRouter();
  const [activePopover, setActivePopover] = useState<"notifications" | "help" | null>(null);
  const { preferredName, userId, isSupabaseReady, signOut } = useLumaSession();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<NotificationState>({
    microChecks: [],
    queuedQuestionsCount: 0,
    notifyPreVisit: false,
    notifyMicroCheck: false,
    notifyWeeklyDigest: false,
  });
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | "unsupported">(
    "unsupported"
  );

  const resolvedName = userName !== undefined ? userName : preferredName;
  const displayName = resolvedName.trim() || "Personal Journal";
  const initials = getInitials(resolvedName);

  const loadNotifications = useCallback(async () => {
    const supabase = createClient();
    if (!supabase || !userId) return;

    const [microRes, profileRes, questionsRes] = await Promise.all([
      supabase
        .from("scheduled_micro_checks")
        .select("id, title, scheduled_label, notes")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("notify_pre_visit, notify_micro_check, notify_weekly_digest")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("clinician_questions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("checked", true),
    ]);

    const nextMicroChecks: ScheduledReminder[] = (microRes.data ?? []).map((m) => ({
      id: m.id,
      title: m.title,
      scheduledLabel: m.scheduled_label,
      notes: m.notes ?? "",
    }));

    const nextState: NotificationState = {
      microChecks: nextMicroChecks,
      queuedQuestionsCount: questionsRes.count ?? 0,
      notifyPreVisit: Boolean(profileRes.data?.notify_pre_visit),
      notifyMicroCheck: Boolean(profileRes.data?.notify_micro_check),
      notifyWeeklyDigest: Boolean(profileRes.data?.notify_weekly_digest),
    };

    setNotifications(nextState);

    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted" &&
      nextState.notifyMicroCheck &&
      nextMicroChecks.length > 0
    ) {
      const latest = nextMicroChecks[0];
      const shownKey = `luma-notified-${latest.id}`;
      if (!window.sessionStorage.getItem(shownKey)) {
        window.sessionStorage.setItem(shownKey, "1");
        try {
          new Notification(`Luma Reminder: ${latest.title}`, {
            body: `${latest.scheduledLabel}${latest.notes ? ` — ${latest.notes}` : ""}`,
            icon: "/icon.png",
          });
        } catch {
          // Ignore browser notification restrictions
        }
      }
    }
  }, [userId]);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setBrowserPerm(Notification.permission);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
    const handler = () => {
      void loadNotifications();
    };
    window.addEventListener("luma:reminders-updated", handler);
    return () => window.removeEventListener("luma:reminders-updated", handler);
  }, [loadNotifications]);

  useEffect(() => {
    if (!activePopover) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActivePopover(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePopover]);

  const handleDismissMicroCheck = async (id: string) => {
    setNotifications((prev) => ({
      ...prev,
      microChecks: prev.microChecks.filter((m) => m.id !== id),
    }));
    const supabase = createClient();
    if (supabase && userId) {
      await supabase
        .from("scheduled_micro_checks")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
    }
    window.dispatchEvent(new CustomEvent("luma:reminders-updated"));
    toast({ title: "Reminder marked complete", tone: "success" });
  };

  const handleEnableBrowserNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setBrowserPerm(perm);
    if (perm === "granted") {
      try {
        new Notification("Luma Reminders Enabled", {
          body: "You will see browser alerts when micro-check reminders are active.",
          icon: "/icon.png",
        });
      } catch {
        // Ignore browser notification restrictions
      }
    }
  };

  const reminderCount =
    notifications.microChecks.length +
    (notifications.notifyPreVisit && notifications.queuedQuestionsCount > 0 ? 1 : 0);

  const handleSignOut = async () => {
    await signOut();
    router.push("/sign-in");
  };

  const togglePopover = (type: "notifications" | "help") => {
    setActivePopover((prev) => {
      const next = prev === type ? null : type;
      if (next === "notifications") {
        void loadNotifications();
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-canvas-porcelain text-ink-graphite">
      {/* Desktop Left Navigation Rail */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex fixed left-0 top-0 h-full w-60 bg-surface-paper border-r border-hairline-sage/80 z-50 flex-col justify-between py-6 px-4"
      >
        <div className="flex flex-col gap-6">
          <Link href="/" className="flex items-center gap-2.5 px-1 group">
            <LumaMark />
            <span className="text-lg font-semibold tracking-tight text-ink-graphite group-hover:text-thyme-deep transition-colors">
              Luma
            </span>
          </Link>

          <div className="h-px w-full bg-hairline-sage" />

          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.id === activeRoute;
              if (item.enabled) {
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex items-center gap-2.5 px-4 py-2.5 min-h-[44px] rounded-[10px] font-medium text-sm transition-colors ${
                      isActive
                        ? "bg-thyme-deep text-white shadow-sm"
                        : "text-slate-quiet hover:bg-surface-container hover:text-ink-graphite"
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] flex-shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              }
              return (
                <a
                  key={item.id}
                  href={item.href}
                  aria-disabled="true"
                  className="flex items-center gap-2.5 px-4 py-2.5 min-h-[44px] rounded-[10px] text-slate-quiet font-medium text-sm hover:bg-surface-container hover:text-ink-graphite transition-colors text-left"
                >
                  <Icon className="w-[18px] h-[18px] flex-shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </a>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-4">
          <div className="px-2.5 py-2 rounded-lg bg-surface-low flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-thyme-deep" aria-hidden="true" />
              <span className="text-xs text-slate-quiet">Field Journal</span>
            </div>
            <span className="font-mono text-xs text-slate-quiet">
              {isSupabaseReady && userId ? "Synced" : "Session"}
            </span>
          </div>

          <div className="h-px w-full bg-hairline-sage" />

          <div className="flex items-center justify-between p-1.5 rounded-lg">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-full bg-thyme-tint text-thyme-deep font-semibold text-xs flex items-center justify-center flex-shrink-0"
              >
                {initials}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-[13px] font-medium text-ink-graphite truncate">
                  {displayName}
                </span>
                <span className="font-mono text-[11px] text-slate-quiet truncate">
                  {isSupabaseReady && userId ? "Cloud Vault" : "Private Session"}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 rounded-lg text-slate-quiet hover:text-alert-soft hover:bg-surface-low transition-colors flex-shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="md:pl-60 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="fixed top-0 left-0 md:left-60 right-0 h-16 bg-surface-paper border-b border-hairline-sage/80 z-40 px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex md:hidden items-center gap-2 mr-1">
              <LumaMark />
              <span className="text-base font-semibold tracking-tight text-ink-graphite">
                Luma
              </span>
            </div>
            <span className="font-mono text-[11px] sm:text-xs px-2 py-0.5 rounded bg-surface-container text-slate-quiet tracking-wide">
              CLINICAL OBSERVATION UNIT
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden lg:flex items-center gap-1.5 text-slate-quiet">
              <Info className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span className="text-xs">General information, not a diagnostic verdict</span>
            </div>
            <div className="hidden lg:block h-4 w-px bg-hairline-sage" />
            <button
              type="button"
              onClick={() => togglePopover("notifications")}
              aria-expanded={activePopover === "notifications"}
              aria-label={
                reminderCount > 0
                  ? `Notifications (${reminderCount} active)`
                  : "Notifications"
              }
              className="relative flex items-center justify-center w-10 h-10 rounded-lg text-slate-quiet hover:text-ink-graphite hover:bg-surface-low transition-colors"
            >
              <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
              {reminderCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-thyme-deep text-white font-mono text-[10px] font-semibold flex items-center justify-center leading-none">
                  {reminderCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => togglePopover("help")}
              aria-expanded={activePopover === "help"}
              aria-label="About Luma health companion"
              className="flex items-center justify-center w-10 h-10 rounded-lg text-slate-quiet hover:text-ink-graphite hover:bg-surface-low transition-colors"
            >
              <HelpCircle className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
            <div
              title={displayName}
              className="w-8 h-8 rounded-full bg-thyme-tint text-thyme-deep font-semibold text-xs flex items-center justify-center flex-shrink-0 ml-0.5"
            >
              {initials}
            </div>
          </div>
        </header>

        {/* Header Popover with Dismissible Click-Outside Scrim */}
        {activePopover && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setActivePopover(null)}
              className="fixed inset-0 z-30 bg-ink-graphite/10"
            />
            <div
              role="dialog"
              aria-label={activePopover === "notifications" ? "Journal Notifications" : "About Luma"}
              className="fixed top-[68px] right-4 sm:right-6 z-40 w-80 max-w-[calc(100vw-2rem)] bg-surface-paper border border-hairline-sage rounded-xl p-4 shadow-md flex flex-col gap-2.5"
            >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide font-mono text-slate-quiet">
                {activePopover === "notifications" ? "Journal Reminders" : "About Luma"}
              </span>
              <button
                type="button"
                onClick={() => setActivePopover(null)}
                className="text-xs font-medium text-thyme-deep hover:underline"
              >
                Close
              </button>
            </div>
            {activePopover === "notifications" ? (
              <div className="flex flex-col gap-3">
                {notifications.microChecks.length > 0 ||
                (notifications.notifyPreVisit && notifications.queuedQuestionsCount > 0) ||
                notifications.notifyWeeklyDigest ? (
                  <div className="flex flex-col gap-2">
                    {notifications.microChecks.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-lg bg-canvas-porcelain border border-hairline-sage/80 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-thyme-deep">
                            <CalendarClock className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                            <span className="text-xs font-semibold text-ink-graphite truncate">
                              {item.title}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-thyme-deep block mt-0.5">
                            {item.scheduledLabel}
                          </span>
                          {item.notes && (
                            <p className="text-[11px] text-slate-quiet mt-1 leading-snug">
                              {item.notes}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDismissMicroCheck(item.id)}
                          title="Mark complete"
                          aria-label={`Mark ${item.title} complete`}
                          className="p-1.5 rounded-md bg-surface-paper border border-hairline-sage text-thyme-deep hover:bg-thyme-tint/50 flex-shrink-0"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}

                    {notifications.notifyPreVisit && notifications.queuedQuestionsCount > 0 && (
                      <Link
                        href="/conversation"
                        onClick={() => setActivePopover(null)}
                        className="p-2.5 rounded-lg bg-canvas-porcelain border border-hairline-sage/80 hover:bg-surface-low flex items-start gap-2 transition-colors"
                      >
                        <ClipboardList
                          className="w-3.5 h-3.5 text-thyme-deep mt-0.5 flex-shrink-0"
                          aria-hidden="true"
                        />
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-ink-graphite">
                            Pre-visit Consultation Agenda
                          </span>
                          <span className="text-[11px] text-slate-quiet">
                            {notifications.queuedQuestionsCount} question
                            {notifications.queuedQuestionsCount === 1 ? "" : "s"} queued for your next clinician visit.
                          </span>
                        </div>
                      </Link>
                    )}

                    {notifications.notifyWeeklyDigest && (
                      <Link
                        href="/health-history"
                        onClick={() => setActivePopover(null)}
                        className="p-2 rounded-lg bg-surface-low text-[11px] text-slate-quiet hover:text-ink-graphite transition-colors"
                      >
                        Weekly history digest opted-in · View Health History →
                      </Link>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-quiet leading-relaxed">
                    No active reminders. Schedule a follow-up micro-check from the Overview panel to see upcoming prompts here.
                  </p>
                )}

                <div className="pt-2 border-t border-hairline-sage/70 flex flex-wrap items-center justify-between gap-2">
                  {browserPerm === "default" ? (
                    <button
                      type="button"
                      onClick={() => void handleEnableBrowserNotifications()}
                      className="text-[11px] font-medium text-thyme-deep hover:underline"
                    >
                      Enable desktop alerts
                    </button>
                  ) : (
                    <span className="font-mono text-[10px] text-slate-quiet uppercase">
                      {browserPerm === "granted"
                        ? "Desktop alerts on"
                        : browserPerm === "denied"
                        ? "Desktop alerts blocked"
                        : "In-app reminders"}
                    </span>
                  )}
                  <Link
                    href="/settings-and-profile"
                    onClick={() => setActivePopover(null)}
                    className="text-[11px] font-medium text-slate-quiet hover:text-ink-graphite"
                  >
                    Preferences →
                  </Link>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-quiet leading-relaxed">
                Luma is an AI health companion designed to help you organize symptoms, track patterns, and prepare questions for licensed clinicians. It provides general information, not a diagnostic verdict.
              </p>
            )}
            </div>
          </>
        )}

        <main id="overview" className="w-full pt-16 pb-20 md:pb-6 flex-1">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 bg-surface-paper border-t border-hairline-sage z-40 flex items-center justify-around px-2 py-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeRoute;
          if (item.enabled) {
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex flex-col items-center justify-center min-h-[44px] min-w-[54px] px-2 py-1 rounded-lg font-medium text-[11px] gap-0.5 ${
                  isActive
                    ? "bg-thyme-tint/70 text-thyme-deep"
                    : "text-slate-quiet hover:text-ink-graphite"
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{item.mobileLabel}</span>
              </Link>
            );
          }
          return (
            <a
              key={item.id}
              href={item.href}
              aria-disabled="true"
              className="flex flex-col items-center justify-center min-h-[44px] min-w-[64px] px-2 py-1 rounded-lg text-slate-quiet hover:text-ink-graphite font-medium text-[11px] gap-0.5"
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="truncate max-w-[72px]">{item.label.split(" ")[0]}</span>
            </a>
          );
        })}
      </nav>
    </div>
  );
}
