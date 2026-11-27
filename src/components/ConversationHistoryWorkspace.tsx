"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  MessageSquare,
  Trash2,
  ArrowRight,
  Download,
  AlertTriangle,
  MessageSquarePlus,
  Clock,
} from "lucide-react";
import { AppShell } from "./AppShell";
import { useLumaSession } from "@/context/SessionContext";
import { createClient } from "@/lib/supabase/client";
import { formatDateTimeParts } from "@/lib/dateFormat";
import { renderFormattedMessage } from "@/lib/formatMessage";

interface ConversationMessageRow {
  id: string;
  sender: "user" | "assistant";
  content: string;
  secondaryPrompt?: string;
  vitalsSummary?: string;
  attachedNote?: string;
  timestamp: string;
}

interface ConversationSummary {
  id: string;
  title: string;
  clinicianName: string;
  indicators: string[];
  triggersText: string;
  onsetText: string;
  urgentFlagged: boolean;
  updatedAt: string;
  updatedLabel: string;
  messages: ConversationMessageRow[];
}

export function ConversationHistoryWorkspace() {
  const { userId, preferredName, isSupabaseReady } = useLumaSession();

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase || !userId) {
      setIsLoading(false);
      return;
    }

    let active = true;

    async function loadConversations() {
      if (!supabase) return;
      setIsLoading(true);

      const { data: convRows } = await supabase
        .from("conversations")
        .select(
          "id, title, clinician_name, indicators, triggers_text, onset_text, urgent_flagged, updated_at"
        )
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });

      if (!active) return;

      if (!convRows || convRows.length === 0) {
        setConversations([]);
        setSelectedId(null);
        setIsLoading(false);
        return;
      }

      const convIds = convRows.map((c) => c.id);
      const { data: msgRows } = await supabase
        .from("conversation_messages")
        .select(
          "id, conversation_id, sender, content, secondary_prompt, vitals_summary, attached_note, created_at"
        )
        .in("conversation_id", convIds)
        .order("created_at", { ascending: true });

      if (!active) return;

      const byConv: Record<string, ConversationMessageRow[]> = {};
      for (const m of msgRows ?? []) {
        if (!byConv[m.conversation_id]) byConv[m.conversation_id] = [];
        byConv[m.conversation_id].push({
          id: m.id,
          sender: m.sender as "user" | "assistant",
          content: m.content,
          secondaryPrompt: m.secondary_prompt ?? undefined,
          vitalsSummary: m.vitals_summary ?? undefined,
          attachedNote: m.attached_note ?? undefined,
          timestamp: formatDateTimeParts(m.created_at).shortTime,
        });
      }

      const mapped: ConversationSummary[] = convRows.map((c) => ({
        id: c.id,
        title: c.title,
        clinicianName: c.clinician_name ?? "",
        indicators: c.indicators ?? [],
        triggersText: c.triggers_text ?? "",
        onsetText: c.onset_text ?? "",
        urgentFlagged: Boolean(c.urgent_flagged),
        updatedAt: c.updated_at,
        updatedLabel: formatDateTimeParts(c.updated_at).historyStamp,
        messages: byConv[c.id] ?? [],
      }));

      setConversations(mapped);
      setSelectedId((prev) =>
        prev && mapped.some((m) => m.id === prev) ? prev : mapped[0]?.id ?? null
      );
      setIsLoading(false);
    }

    void loadConversations();

    return () => {
      active = false;
    };
  }, [userId]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.indicators.some((i) => i.toLowerCase().includes(q)) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const activeConversation = useMemo(() => {
    return (
      filteredConversations.find((c) => c.id === selectedId) ??
      filteredConversations[0] ??
      null
    );
  }, [filteredConversations, selectedId]);

  const handleDeleteConversation = async (id: string) => {
    setIsDeleting(true);
    const supabase = createClient();
    if (supabase && userId) {
      const shortTag = `#${id.slice(0, 8)}`;
      await Promise.all([
        supabase
          .from("clinician_questions")
          .delete()
          .eq("user_id", userId)
          .ilike("source", `%${shortTag}%`),
        supabase
          .from("health_history_entries")
          .delete()
          .eq("source_conversation_id", id)
          .eq("user_id", userId),
      ]);
      await supabase
        .from("conversations")
        .delete()
        .eq("id", id)
        .eq("user_id", userId);
    }

    const remaining = conversations.filter((c) => c.id !== id);
    setConversations(remaining);
    if (selectedId === id) {
      setSelectedId(remaining[0]?.id ?? null);
    }
    setConfirmDeleteId(null);
    setIsDeleting(false);
  };

  const handleExportTranscript = (conv: ConversationSummary) => {
    const lines = [
      "LUMA CONVERSATION TRANSCRIPT",
      `Title: ${conv.title}`,
      `Updated: ${conv.updatedLabel}`,
      conv.clinicianName ? `Clinician: ${conv.clinicianName}` : "",
      conv.indicators.length > 0 ? `Indicators: ${conv.indicators.join(", ")}` : "",
      conv.onsetText ? `Onset: ${conv.onsetText}` : "",
      conv.triggersText ? `Triggers: ${conv.triggersText}` : "",
      "",
      "MESSAGES:",
      ...conv.messages.map(
        (m) =>
          `[${m.timestamp}] ${
            m.sender === "user" ? preferredName.trim() || "Patient" : "Luma Companion"
          }: ${m.content}`
      ),
    ].filter(Boolean);

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `luma-conversation-${conv.id.slice(0, 6)}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell activeRoute="conversations">
      <div className="max-w-[1360px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Page Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-slate-quiet mb-1">
              <span className="font-mono text-xs tracking-wider uppercase">
                Dialogue Archive
              </span>
              <span className="text-hairline-sage" aria-hidden="true">•</span>
              <span className="font-mono text-xs text-thyme-deep">
                {isSupabaseReady && userId ? "SYNCED THREADS" : "SESSION THREADS"}
              </span>
            </div>
            <h1 className="text-[clamp(1.625rem,2.4vw,2rem)] leading-tight font-semibold text-ink-graphite tracking-tight">
              Conversation History
            </h1>
            <p className="text-sm sm:text-base text-slate-quiet mt-1 leading-relaxed">
              Review past companion sessions, inspect full transcripts, resume a thread, or remove conversations you no longer want to keep.
            </p>
          </div>

          <Link
            href="/conversation?new=true"
            className="min-h-[44px] px-4 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium transition-colors flex items-center gap-2 self-start md:self-auto"
          >
            <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
            <span>Start New Conversation</span>
          </Link>
        </section>

        {/* Search Strip */}
        <section
          aria-label="Search conversations"
          className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
        >
          <div className="relative flex-1">
            <label htmlFor="conv-search" className="sr-only">
              Search conversation history
            </label>
            <Search
              className="w-[18px] h-[18px] text-slate-quiet absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="conv-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations by topic, symptom, or message text..."
              className="w-full min-h-[42px] bg-surface-low border border-hairline-sage/70 rounded-lg pl-10 pr-4 py-2 text-ink-graphite placeholder:text-slate-quiet text-sm focus:bg-surface-paper focus:border-thyme-deep transition-colors"
            />
          </div>
          <span className="font-mono text-xs text-slate-quiet px-2">
            {filteredConversations.length}{" "}
            {filteredConversations.length === 1 ? "CONVERSATION" : "CONVERSATIONS"}
          </span>
        </section>

        {/* Main Asymmetric Split: List (4 cols) + Transcript Reader (8 cols) */}
        {isLoading ? (
          <div className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-6 flex flex-col gap-3">
            <div className="h-5 w-48 rounded bg-surface-container" />
            <div className="h-4 w-full rounded bg-surface-container" />
            <div className="h-4 w-3/4 rounded bg-surface-container" />
          </div>
        ) : filteredConversations.length === 0 ? (
          <section className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-6 sm:p-8 flex flex-col items-start gap-3">
            <span className="font-mono text-xs text-thyme-deep uppercase tracking-wide">
              {conversations.length === 0 ? "No Saved Conversations" : "No Matches"}
            </span>
            <h2 className="text-lg font-semibold text-ink-graphite">
              {conversations.length === 0
                ? "Your conversation archive is empty"
                : "No conversations match your search"}
            </h2>
            <p className="text-sm text-slate-quiet leading-relaxed max-w-xl">
              {conversations.length === 0
                ? "Start a conversation with Luma to organize symptoms, ask questions, and save transcripts here."
                : "Try a different keyword or clear the search input."}
            </p>
            {conversations.length === 0 ? (
              <Link
                href="/conversation?new=true"
                className="mt-1 min-h-[44px] px-4 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium flex items-center gap-1.5"
              >
                <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                <span>Start First Conversation</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="mt-1 min-h-[44px] px-4 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-ink-graphite text-sm font-medium"
              >
                Clear Search
              </button>
            )}
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Thread List (4 cols) */}
            <aside
              aria-label="Past conversations"
              className="lg:col-span-4 bg-surface-paper border border-hairline-sage/80 rounded-xl divide-y divide-hairline-sage overflow-hidden"
            >
              {filteredConversations.map((conv) => {
                const isSelected = activeConversation?.id === conv.id;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(conv.id);
                      setConfirmDeleteId(null);
                    }}
                    className={`w-full p-4 text-left transition-colors flex flex-col gap-2 ${
                      isSelected
                        ? "bg-thyme-tint/35 border-l-4 border-l-thyme-deep"
                        : "hover:bg-canvas-porcelain"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-slate-quiet flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>{conv.updatedLabel}</span>
                      </span>
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-surface-container text-slate-quiet">
                        {conv.messages.length} msgs
                      </span>
                    </div>

                    <span className="text-sm font-semibold text-ink-graphite line-clamp-2">
                      {conv.title}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {conv.urgentFlagged && (
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-alert-soft/15 text-alert-soft font-medium">
                          Urgent Flag
                        </span>
                      )}
                      {conv.indicators.slice(0, 3).map((ind) => (
                        <span
                          key={ind}
                          className="text-[11px] px-2 py-0.5 rounded bg-surface-low text-slate-quiet"
                        >
                          {ind}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </aside>

            {/* Right Full Transcript & Actions (8 cols) */}
            {activeConversation && (
              <section
                aria-label="Conversation transcript"
                className="lg:col-span-8 bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-5 min-w-0"
              >
                {/* Transcript Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-hairline-sage">
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-thyme-deep">
                        {activeConversation.updatedLabel}
                      </span>
                      {activeConversation.urgentFlagged && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] px-2 py-0.5 rounded bg-alert-soft/15 text-alert-soft font-medium">
                          <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                          <span>Urgent Notice Logged</span>
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl font-semibold text-ink-graphite">
                      {activeConversation.title}
                    </h2>
                    {(activeConversation.onsetText || activeConversation.triggersText) && (
                      <p className="text-xs text-slate-quiet">
                        {[
                          activeConversation.onsetText
                            ? `Onset: ${activeConversation.onsetText}`
                            : "",
                          activeConversation.triggersText
                            ? `Triggers: ${activeConversation.triggersText}`
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    <Link
                      href={`/conversation?id=${activeConversation.id}`}
                      className="min-h-[40px] px-3.5 py-2 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-xs font-medium flex items-center gap-1.5"
                    >
                      <span>Resume</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleExportTranscript(activeConversation)}
                      className="min-h-[40px] px-3.5 py-2 rounded-[10px] bg-surface-low border border-hairline-sage hover:bg-surface-container text-ink-graphite text-xs font-medium flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-quiet" aria-hidden="true" />
                      <span>Export</span>
                    </button>

                    {confirmDeleteId === activeConversation.id ? (
                      <div className="flex items-center gap-1.5 bg-alert-soft/10 border border-alert-soft/30 px-2.5 py-1 rounded-lg">
                        <span className="text-xs text-alert-soft font-medium">Delete?</span>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleDeleteConversation(activeConversation.id)}
                          className="px-2.5 py-1 rounded bg-alert-soft text-white text-xs font-medium"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs text-slate-quiet hover:text-ink-graphite"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(activeConversation.id)}
                        className="min-h-[40px] px-3 py-2 rounded-[10px] text-alert-soft hover:bg-alert-soft/10 text-xs font-medium flex items-center gap-1.5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Full Transcript Messages */}
                {activeConversation.messages.length === 0 ? (
                  <div className="p-4 rounded-lg bg-canvas-porcelain text-sm text-slate-quiet">
                    No messages recorded in this session yet.
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {activeConversation.messages.map((msg) =>
                      msg.sender === "user" ? (
                        <article key={msg.id} className="flex flex-col gap-1">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-ink-graphite">
                                {preferredName.trim() || "You"}
                              </span>
                              <span className="font-mono text-slate-quiet">PATIENT LOG</span>
                            </div>
                            <time className="font-mono text-slate-quiet">{msg.timestamp}</time>
                          </div>
                          <div className="p-3.5 rounded-xl bg-surface-low text-sm sm:text-base text-ink-graphite leading-relaxed">
                            <p>{msg.content}</p>
                            {(msg.vitalsSummary || msg.attachedNote) && (
                              <div className="flex flex-wrap gap-2 mt-2">
                                {msg.vitalsSummary && (
                                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface-paper border border-hairline-sage">
                                    Vitals: {msg.vitalsSummary}
                                  </span>
                                )}
                                {msg.attachedNote && (
                                  <span className="text-xs px-2 py-0.5 rounded bg-surface-paper border border-hairline-sage text-slate-quiet">
                                    Note: {msg.attachedNote}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </article>
                      ) : (
                        <article key={msg.id} className="flex flex-col gap-1">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-thyme-deep flex items-center gap-1">
                                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Luma Companion</span>
                              </span>
                              <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-thyme-tint/60 text-thyme-deep">
                                AI-GENERATED
                              </span>
                            </div>
                            <time className="font-mono text-slate-quiet">{msg.timestamp}</time>
                          </div>
                          <div className="p-4 rounded-xl bg-canvas-porcelain border border-hairline-sage/80 text-sm sm:text-base text-ink-graphite leading-relaxed space-y-1">
                            {renderFormattedMessage(msg.content)}
                            {msg.secondaryPrompt && (
                              <p className="text-xs text-slate-quiet pt-2">{msg.secondaryPrompt}</p>
                            )}
                          </div>
                        </article>
                      )
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
