"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Calendar,
  ChevronDown,
  ChevronUp,
  Plus,
  Download,
  Share2,
  Trash2,
  Printer,
  TrendingUp,
  HelpCircle,
  ShieldCheck,
  X,
  Check,
  ClipboardCheck,
  MessageSquare,
} from "lucide-react";
import { AppShell } from "./AppShell";
import { ScrollableTranscript } from "./ScrollableTranscript";
import { useLumaSession } from "@/context/SessionContext";
import { useToast } from "@/context/ToastContext";
import { createClient } from "@/lib/supabase/client";
import { formatDateTimeParts } from "@/lib/dateFormat";
import { buildConversationBriefSummary } from "@/lib/conversationBrief";

type RecordCategory = "symptom" | "brief" | "medication";

interface TranscriptTurn {
  id: string;
  sender: "user" | "assistant";
  content: string;
  timestamp: string;
}

interface HealthRecord {
  id: string;
  code: string;
  monthGroup: string;
  timestampLabel: string;
  createdAt: number;
  category: RecordCategory;
  title: string;
  tags: string[];
  severity?: string;
  summary: string;
  duration?: string;
  triggers?: string;
  interventions?: string;
  clinicianQuestion?: string;
  clinicianSaved: boolean;
  sourceConversationId?: string;
  transcript?: TranscriptTurn[];
}

interface SavedQuestion {
  id: string;
  text: string;
  source: string;
  checked: boolean;
}

const CATEGORY_LABELS: Record<RecordCategory, string> = {
  symptom: "Symptom log",
  brief: "Clinician brief",
  medication: "Medication & labs",
};

export function HealthHistoryWorkspace() {
  const { userId, isSupabaseReady } = useLumaSession();
  const { toast } = useToast();
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<"all" | "30d" | "90d">("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | RecordCategory>("all");

  // Expanded & delete confirmation states
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add Entry form state
  const [isAddingEntry, setIsAddingEntry] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [categoryDraft, setCategoryDraft] = useState<RecordCategory>("symptom");
  const [tagsDraft, setTagsDraft] = useState("");
  const [severityDraft, setSeverityDraft] = useState("");
  const [summaryDraft, setSummaryDraft] = useState("");
  const [durationDraft, setDurationDraft] = useState("");
  const [triggersDraft, setTriggersDraft] = useState("");
  const [interventionsDraft, setInterventionsDraft] = useState("");
  const [questionDraft, setQuestionDraft] = useState("");
  const [clinicianSavedDraft, setClinicianSavedDraft] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Saved clinician questions
  const [questions, setQuestions] = useState<SavedQuestion[]>([]);
  const [isAddingQuestion, setIsAddingQuestion] = useState(false);
  const [newQuestionText, setNewQuestionText] = useState("");

  // Export Modal state
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportJson, setExportJson] = useState(true);
  const [exportTxt, setExportTxt] = useState(true);
  const [exportQuestions, setExportQuestions] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  // Load health history entries (including auto-synced conversations) and clinician questions
  useEffect(() => {
    const supabase = createClient();
    if (!supabase || !userId) return;

    let active = true;

    async function loadHistory() {
      if (!supabase) return;

      const [entriesRes, questionsRes, conversationsRes] = await Promise.all([
        supabase
          .from("health_history_entries")
          .select(
            "id, code, category, title, tags, severity, summary, duration, triggers, interventions, clinician_question, clinician_saved, source_conversation_id, created_at"
          )
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("clinician_questions")
          .select("id, text, source, checked")
          .eq("user_id", userId)
          .order("created_at", { ascending: true }),
        supabase
          .from("conversations")
          .select(
            "id, title, clinician_name, indicators, triggers_text, onset_text, created_at, updated_at"
          )
          .eq("user_id", userId)
          .order("updated_at", { ascending: false }),
      ]);

      if (!active) return;

      const loadedQuestions = (questionsRes.data ?? []).map((q) => ({
        id: q.id,
        text: q.text,
        source: q.source,
        checked: q.checked,
      }));
      if (questionsRes.data) {
        setQuestions(loadedQuestions);
      }

      const existingEntries = entriesRes.data ?? [];
      const convRows = conversationsRes.data ?? [];

      const allConvIds = Array.from(
        new Set([
          ...existingEntries
            .map((e) => e.source_conversation_id)
            .filter((id): id is string => Boolean(id)),
          ...convRows.map((c) => c.id),
        ])
      );

      const messagesByConv: Record<string, TranscriptTurn[]> = {};

      if (allConvIds.length > 0) {
        const { data: msgRows } = await supabase
          .from("conversation_messages")
          .select("id, conversation_id, sender, content, created_at")
          .in("conversation_id", allConvIds)
          .order("created_at", { ascending: true });

        if (msgRows) {
          for (const msg of msgRows) {
            if (!messagesByConv[msg.conversation_id]) {
              messagesByConv[msg.conversation_id] = [];
            }
            messagesByConv[msg.conversation_id].push({
              id: msg.id,
              sender: msg.sender as "user" | "assistant",
              content: msg.content,
              timestamp: formatDateTimeParts(msg.created_at).shortTime,
            });
          }
        }
      }

      if (!active) return;

      const syncedConvIds = new Set(
        existingEntries
          .map((e) => e.source_conversation_id)
          .filter((id): id is string => Boolean(id))
      );

      // Automatically backfill any past conversations that aren't in health_history_entries yet
      const missingConvs = convRows.filter(
        (c) => !syncedConvIds.has(c.id) && (messagesByConv[c.id]?.length ?? 0) > 0
      );

      const backfilledRecords: HealthRecord[] = [];
      for (const conv of missingConvs) {
        const convMsgs = messagesByConv[conv.id] ?? [];
        const shortTag = `#${conv.id.slice(0, 8)}`;
        const linkedQuestions = loadedQuestions.filter((q) => q.source.includes(shortTag));
        const { summary, severity } = buildConversationBriefSummary({
          title: conv.title,
          messages: convMsgs.map((m) => ({ sender: m.sender, content: m.content })),
          indicators: conv.indicators ?? [],
          onsetText: conv.onset_text ?? "",
          triggersText: conv.triggers_text ?? "",
        });

        const payload = {
          user_id: userId,
          code: `CHAT-${conv.id.slice(0, 4).toUpperCase()}`,
          category: "brief" as const,
          title: conv.title,
          tags:
            conv.indicators && conv.indicators.length > 0
              ? conv.indicators
              : ["Conversation"],
          severity: severity ?? null,
          summary: summary || conv.title,
          duration: conv.onset_text || null,
          triggers: conv.triggers_text || null,
          interventions: null,
          clinician_question: linkedQuestions[0]?.text ?? null,
          clinician_saved: Boolean(conv.clinician_name) || linkedQuestions.length > 0,
          source_conversation_id: conv.id,
        };

        const { data: inserted } = await supabase
          .from("health_history_entries")
          .insert(payload)
          .select("id, created_at")
          .maybeSingle();

        const createdIso = inserted?.created_at ?? conv.updated_at ?? conv.created_at;
        const stamp = formatDateTimeParts(createdIso);
        backfilledRecords.push({
          id: inserted?.id ?? `conv-sync-${conv.id}`,
          code: payload.code,
          monthGroup: stamp.monthGroup,
          timestampLabel: stamp.historyStamp,
          createdAt: new Date(createdIso).getTime(),
          category: "brief",
          title: payload.title,
          tags: payload.tags,
          severity: payload.severity ?? undefined,
          summary: payload.summary,
          duration: payload.duration ?? undefined,
          triggers: payload.triggers ?? undefined,
          clinicianQuestion: payload.clinician_question ?? undefined,
          clinicianSaved: payload.clinician_saved,
          sourceConversationId: conv.id,
          transcript: convMsgs,
        });
      }

      if (!active) return;

      const mappedExisting: HealthRecord[] = existingEntries.map((row) => {
        const stamp = formatDateTimeParts(row.created_at);
        const convMsgs = row.source_conversation_id
          ? messagesByConv[row.source_conversation_id] ?? []
          : undefined;
        const enriched =
          convMsgs && convMsgs.length > 0
            ? buildConversationBriefSummary({
                title: row.title,
                messages: convMsgs.map((m) => ({ sender: m.sender, content: m.content })),
                indicators: row.tags ?? [],
                onsetText: row.duration ?? "",
                triggersText: row.triggers ?? "",
              })
            : null;

        return {
          id: row.id,
          code: row.code,
          monthGroup: stamp.monthGroup,
          timestampLabel: stamp.historyStamp,
          createdAt: new Date(row.created_at).getTime(),
          category: row.category as RecordCategory,
          title: row.title,
          tags: row.tags ?? [],
          severity: row.severity ?? enriched?.severity,
          summary:
            enriched && row.summary.length < 40 ? enriched.summary : row.summary,
          duration: row.duration ?? undefined,
          triggers: row.triggers ?? undefined,
          interventions: row.interventions ?? undefined,
          clinicianQuestion: row.clinician_question ?? undefined,
          clinicianSaved: Boolean(row.clinician_saved),
          sourceConversationId: row.source_conversation_id ?? undefined,
          transcript: convMsgs,
        };
      });

      const merged = [...mappedExisting, ...backfilledRecords].sort(
        (a, b) => b.createdAt - a.createdAt
      );
      setRecords(merged);
      setHasLoadedOnce(true);
    }

    void loadHistory();

    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (!isExportOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsExportOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isExportOpen]);

  const showSkeleton = Boolean(isSupabaseReady && userId && !hasLoadedOnce);

  const counts = useMemo(() => {
    return {
      all: records.length,
      symptom: records.filter((r) => r.category === "symptom").length,
      brief: records.filter((r) => r.category === "brief").length,
      medication: records.filter((r) => r.category === "medication").length,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const now = Date.now();
    const q = searchQuery.trim().toLowerCase();

    return records.filter((rec) => {
      if (categoryFilter !== "all" && rec.category !== categoryFilter) {
        return false;
      }
      if (dateRange === "30d" && now - rec.createdAt > 30 * 86400 * 1000) {
        return false;
      }
      if (dateRange === "90d" && now - rec.createdAt > 90 * 86400 * 1000) {
        return false;
      }
      if (!q) return true;

      return (
        rec.title.toLowerCase().includes(q) ||
        rec.summary.toLowerCase().includes(q) ||
        rec.tags.some((t) => t.toLowerCase().includes(q)) ||
        rec.timestampLabel.toLowerCase().includes(q) ||
        (rec.transcript?.some((t) => t.content.toLowerCase().includes(q)) ?? false)
      );
    });
  }, [records, categoryFilter, dateRange, searchQuery]);

  const groupedRecords = useMemo(() => {
    const groups: { monthGroup: string; items: HealthRecord[] }[] = [];
    for (const item of filteredRecords) {
      const existing = groups.find((g) => g.monthGroup === item.monthGroup);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.push({ monthGroup: item.monthGroup, items: [item] });
      }
    }
    return groups;
  }, [filteredRecords]);

  const topTagSummary = useMemo(() => {
    const freq: Record<string, number> = {};
    for (const rec of records) {
      for (const tag of rec.tags) {
        freq[tag] = (freq[tag] || 0) + 1;
      }
    }
    const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]);
    return sorted[0] ?? null;
  }, [records]);

  const handleToggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleDraft.trim() || !summaryDraft.trim()) {
      setFormError("Please enter both a title and a summary note.");
      return;
    }

    const parsedTags = tagsDraft
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const finalTags = parsedTags.length > 0 ? parsedTags : [CATEGORY_LABELS[categoryDraft]];
    const code = `LOG-${String(records.length + 1).padStart(4, "0")}`;

    let id = `rec-${Date.now()}`;
    let createdAtIso = new Date().toISOString();

    const supabase = createClient();
    if (supabase && userId) {
      const { data } = await supabase
        .from("health_history_entries")
        .insert({
          user_id: userId,
          code,
          category: categoryDraft,
          title: titleDraft.trim(),
          tags: finalTags,
          severity: severityDraft.trim() || null,
          summary: summaryDraft.trim(),
          duration: durationDraft.trim() || null,
          triggers: triggersDraft.trim() || null,
          interventions: interventionsDraft.trim() || null,
          clinician_question: questionDraft.trim() || null,
          clinician_saved: clinicianSavedDraft,
        })
        .select("id, created_at")
        .single();

      if (data) {
        id = data.id;
        createdAtIso = data.created_at;
      }
    }

    const stamp = formatDateTimeParts(createdAtIso);

    const newRec: HealthRecord = {
      id,
      code,
      monthGroup: stamp.monthGroup,
      timestampLabel: stamp.historyStamp,
      createdAt: new Date(createdAtIso).getTime(),
      category: categoryDraft,
      title: titleDraft.trim(),
      tags: finalTags,
      severity: severityDraft.trim() || undefined,
      summary: summaryDraft.trim(),
      duration: durationDraft.trim() || undefined,
      triggers: triggersDraft.trim() || undefined,
      interventions: interventionsDraft.trim() || undefined,
      clinicianQuestion: questionDraft.trim() || undefined,
      clinicianSaved: clinicianSavedDraft,
    };

    setRecords((prev) => [newRec, ...prev]);

    if (questionDraft.trim()) {
      let qId = `q-${Date.now()}`;
      const qSource = `From ${newRec.code}`;
      if (supabase && userId) {
        const { data: qData } = await supabase
          .from("clinician_questions")
          .insert({
            user_id: userId,
            text: questionDraft.trim(),
            source: qSource,
            checked: true,
          })
          .select("id")
          .single();
        if (qData) qId = qData.id;
      }
      setQuestions((prev) => [
        ...prev,
        {
          id: qId,
          text: questionDraft.trim(),
          source: qSource,
          checked: true,
        },
      ]);
    }

    setTitleDraft("");
    setTagsDraft("");
    setSeverityDraft("");
    setSummaryDraft("");
    setDurationDraft("");
    setTriggersDraft("");
    setInterventionsDraft("");
    setQuestionDraft("");
    setClinicianSavedDraft(false);
    setFormError(null);
    setIsAddingEntry(false);
    toast({
      title: "Saved to Health History",
      description: newRec.title,
      tone: "success",
    });
  };

  const handleDeleteRecord = async (rec: HealthRecord) => {
    setRecords((prev) => prev.filter((r) => r.id !== rec.id));
    setConfirmDeleteId(null);

    const supabase = createClient();
    if (supabase && userId) {
      await supabase
        .from("health_history_entries")
        .delete()
        .eq("id", rec.id)
        .eq("user_id", userId);

      if (rec.sourceConversationId) {
        const shortTag = `#${rec.sourceConversationId.slice(0, 8)}`;
        setQuestions((prev) => prev.filter((q) => !q.source.includes(shortTag)));
        await Promise.all([
          supabase
            .from("clinician_questions")
            .delete()
            .eq("user_id", userId)
            .ilike("source", `%${shortTag}%`),
          supabase
            .from("conversations")
            .delete()
            .eq("id", rec.sourceConversationId)
            .eq("user_id", userId),
        ]);
        toast({
          title: "Conversation record deleted",
          description: "Transcript and consultation notes removed.",
          tone: "info",
        });
        return;
      }
    }

    if (!rec.sourceConversationId) {
      toast({
        title: "Entry removed",
        tone: "info",
        actionLabel: "Undo",
        onAction: async () => {
          let restoredId = rec.id;
          if (supabase && userId) {
            const { data } = await supabase
              .from("health_history_entries")
              .insert({
                user_id: userId,
                code: rec.code,
                category: rec.category,
                title: rec.title,
                tags: rec.tags,
                severity: rec.severity ?? null,
                summary: rec.summary,
                duration: rec.duration ?? null,
                triggers: rec.triggers ?? null,
                interventions: rec.interventions ?? null,
                clinician_question: rec.clinicianQuestion ?? null,
                clinician_saved: rec.clinicianSaved,
              })
              .select("id")
              .single();
            if (data) restoredId = data.id;
          }
          setRecords((prev) =>
            [{ ...rec, id: restoredId }, ...prev].sort((a, b) => b.createdAt - a.createdAt)
          );
        },
      });
    }
  };

  const handleAddQuestion = async () => {
    const trimmed = newQuestionText.trim();
    if (!trimmed) return;

    let id = `q-${Date.now()}`;
    const source = "Added manually";

    const supabase = createClient();
    if (supabase && userId) {
      const { data } = await supabase
        .from("clinician_questions")
        .insert({
          user_id: userId,
          text: trimmed,
          source,
          checked: false,
        })
        .select("id")
        .single();
      if (data) id = data.id;
    }

    setQuestions((prev) => [
      ...prev,
      {
        id,
        text: trimmed,
        source,
        checked: false,
      },
    ]);
    setNewQuestionText("");
    setIsAddingQuestion(false);
  };

  const handleToggleQuestion = async (id: string) => {
    const target = questions.find((q) => q.id === id);
    if (!target) return;
    const nextChecked = !target.checked;

    setQuestions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: nextChecked } : item))
    );

    const supabase = createClient();
    if (supabase && userId) {
      await supabase
        .from("clinician_questions")
        .update({ checked: nextChecked })
        .eq("id", id)
        .eq("user_id", userId);
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    setQuestions((prev) => prev.filter((item) => item.id !== id));
    const supabase = createClient();
    if (supabase && userId) {
      await supabase.from("clinician_questions").delete().eq("id", id).eq("user_id", userId);
    }
  };

  const downloadFile = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintRecord = (rec: HealthRecord) => {
    const text = [
      `LUMA HEALTH RECORD — ${rec.code}`,
      `Date: ${rec.timestampLabel}`,
      `Category: ${CATEGORY_LABELS[rec.category]}`,
      `Title: ${rec.title}`,
      `Tags: ${rec.tags.join(", ")}`,
      rec.severity ? `Scale/Severity: ${rec.severity}` : "",
      "",
      `Summary: ${rec.summary}`,
      rec.duration ? `Duration: ${rec.duration}` : "",
      rec.triggers ? `Triggers: ${rec.triggers}` : "",
      rec.interventions ? `Interventions: ${rec.interventions}` : "",
      rec.clinicianQuestion ? `Clinician Question: ${rec.clinicianQuestion}` : "",
      ...(rec.transcript && rec.transcript.length > 0
        ? [
            "",
            "CONVERSATION TRANSCRIPT:",
            ...rec.transcript.map(
              (t) => `[${t.timestamp}] ${t.sender === "user" ? "Patient" : "Luma"}: ${t.content}`
            ),
          ]
        : []),
    ]
      .filter(Boolean)
      .join("\n");

    downloadFile(`luma-record-${rec.code.toLowerCase()}.txt`, text, "text/plain;charset=utf-8");
  };

  const handleGenerateExport = () => {
    if (!exportJson && !exportTxt && !exportQuestions) return;

    if (exportJson) {
      const payload = {
        exportedAt: new Date().toISOString(),
        disclaimer: "General personal health journal export, not a diagnostic record.",
        records,
        ...(exportQuestions ? { clinicianQuestions: questions } : {}),
      };
      downloadFile(
        "luma-health-history.json",
        JSON.stringify(payload, null, 2),
        "application/json;charset=utf-8"
      );
    }

    if (exportTxt) {
      const lines = [
        "LUMA HEALTH HISTORY — CHRONOLOGICAL SUMMARY",
        `Exported: ${new Date().toLocaleString()}`,
        "Disclaimer: General personal health information, not a diagnostic verdict.",
        "",
        ...(records.length > 0
          ? records.map(
              (r) =>
                `[${r.timestampLabel}] (${r.code}) ${r.title}\nTags: ${r.tags.join(
                  ", "
                )}\nSummary: ${r.summary}\n`
            )
          : ["No health history entries logged."]),
        ...(exportQuestions
          ? [
              "",
              "SAVED CLINICIAN QUESTIONS:",
              ...(questions.length > 0
                ? questions.map((q) => `- [${q.checked ? "x" : " "}] ${q.text}`)
                : ["- None"]),
            ]
          : []),
      ];
      downloadFile("luma-health-history.txt", lines.join("\n"), "text/plain;charset=utf-8");
    }

    setExportFeedback("Archive exported");
    toast({ title: "Health archive exported", tone: "success" });
    setTimeout(() => {
      setExportFeedback(null);
      setIsExportOpen(false);
    }, 900);
  };

  return (
    <AppShell activeRoute="health-history">
      <div className="max-w-[1360px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Header with Clinical Context & Export Action */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-slate-quiet mb-1">
              <span className="font-mono text-xs tracking-wider uppercase">
                Archival Registry
              </span>
              <span className="text-hairline-sage" aria-hidden="true">•</span>
              <span className="font-mono text-xs text-thyme-deep">
                {isSupabaseReady && userId ? "SYNCED HISTORY" : "PERSONAL SESSION LOG"}
              </span>
            </div>
            <h1 className="text-[clamp(1.625rem,2.4vw,2rem)] leading-tight font-semibold text-ink-graphite tracking-tight">
              Health History
            </h1>
            <p className="text-sm sm:text-base text-slate-quiet mt-1 leading-relaxed">
              Chronological record of check-ins, conversation logs, and consultation briefs organized for clinician review.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => setIsAddingEntry((prev) => !prev)}
              className="min-h-[44px] px-4 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{isAddingEntry ? "Close Form" : "Add Entry"}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsExportOpen(true)}
              className="min-h-[44px] px-4 bg-surface-paper border border-hairline-sage/80 rounded-[10px] text-ink-graphite text-sm font-medium hover:bg-surface-low transition-colors flex items-center gap-2"
            >
              <Share2 className="w-4 h-4 text-slate-quiet" aria-hidden="true" />
              <span>Export History</span>
            </button>
          </div>
        </section>

        {/* Inline Add Entry Form */}
        {isAddingEntry && (
          <section
            aria-labelledby="add-entry-heading"
            className="bg-surface-paper border border-hairline-sage rounded-xl p-4 sm:p-6"
          >
            <form onSubmit={(e) => void handleCreateRecord(e)} className="flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 id="add-entry-heading" className="text-lg font-semibold text-ink-graphite">
                  New Health History Entry
                </h2>
                <button
                  type="button"
                  onClick={() => setIsAddingEntry(false)}
                  aria-label="Close new entry form"
                  className="text-slate-quiet hover:text-ink-graphite p-1 rounded"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 flex flex-col gap-1">
                  <label htmlFor="entry-title" className="text-xs font-medium text-ink-graphite">
                    Entry Title *
                  </label>
                  <input
                    id="entry-title"
                    type="text"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    placeholder="e.g. Afternoon tension headache, Follow-up notes, Lab review..."
                    className="min-h-[42px] px-3 py-2 rounded-lg bg-surface-low border border-hairline-sage text-sm text-ink-graphite focus:bg-surface-paper focus:border-thyme-deep"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="entry-category" className="text-xs font-medium text-ink-graphite">
                    Category
                  </label>
                  <select
                    id="entry-category"
                    value={categoryDraft}
                    onChange={(e) => setCategoryDraft(e.target.value as RecordCategory)}
                    className="min-h-[42px] px-3 py-2 rounded-lg bg-surface-low border border-hairline-sage text-sm text-ink-graphite focus:bg-surface-paper focus:border-thyme-deep"
                  >
                    <option value="symptom">Symptom log</option>
                    <option value="brief">Clinician brief</option>
                    <option value="medication">Medication &amp; labs</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="entry-summary" className="text-xs font-medium text-ink-graphite">
                  Summary &amp; Observations *
                </label>
                <textarea
                  id="entry-summary"
                  rows={3}
                  value={summaryDraft}
                  onChange={(e) => setSummaryDraft(e.target.value)}
                  placeholder="Describe symptoms, context, measurements, or notes..."
                  className="px-3 py-2 rounded-lg bg-surface-low border border-hairline-sage text-sm text-ink-graphite focus:bg-surface-paper focus:border-thyme-deep resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="entry-tags" className="text-xs font-medium text-slate-quiet">
                    Tags (comma-separated)
                  </label>
                  <input
                    id="entry-tags"
                    type="text"
                    value={tagsDraft}
                    onChange={(e) => setTagsDraft(e.target.value)}
                    placeholder="e.g. Headache, Fatigue"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface-low border border-hairline-sage text-xs text-ink-graphite"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="entry-severity" className="text-xs font-medium text-slate-quiet">
                    Severity / Scale
                  </label>
                  <input
                    id="entry-severity"
                    type="text"
                    value={severityDraft}
                    onChange={(e) => setSeverityDraft(e.target.value)}
                    placeholder="e.g. 3/5 or Mild"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface-low border border-hairline-sage text-xs font-mono text-ink-graphite"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="entry-duration" className="text-xs font-medium text-slate-quiet">
                    Duration
                  </label>
                  <input
                    id="entry-duration"
                    type="text"
                    value={durationDraft}
                    onChange={(e) => setDurationDraft(e.target.value)}
                    placeholder="e.g. ~2 hours"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface-low border border-hairline-sage text-xs font-mono text-ink-graphite"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="entry-triggers" className="text-xs font-medium text-slate-quiet">
                    Triggers / Context
                  </label>
                  <input
                    id="entry-triggers"
                    type="text"
                    value={triggersDraft}
                    onChange={(e) => setTriggersDraft(e.target.value)}
                    placeholder="e.g. Screen work, low sleep"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface-low border border-hairline-sage text-xs text-ink-graphite"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="entry-interventions" className="text-xs font-medium text-slate-quiet">
                    Interventions / Relief Tried
                  </label>
                  <input
                    id="entry-interventions"
                    type="text"
                    value={interventionsDraft}
                    onChange={(e) => setInterventionsDraft(e.target.value)}
                    placeholder="e.g. Rest, water, medication"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface-low border border-hairline-sage text-xs text-ink-graphite"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="entry-question" className="text-xs font-medium text-slate-quiet">
                    Clinician Follow-up Question (optional)
                  </label>
                  <input
                    id="entry-question"
                    type="text"
                    value={questionDraft}
                    onChange={(e) => setQuestionDraft(e.target.value)}
                    placeholder="e.g. Ask about dosage or next steps"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface-low border border-hairline-sage text-xs text-ink-graphite"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2 text-xs text-ink-graphite cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clinicianSavedDraft}
                    onChange={(e) => setClinicianSavedDraft(e.target.checked)}
                    className="h-4 w-4 rounded accent-thyme-deep"
                  />
                  <span>Mark as flagged for clinician follow-up</span>
                </label>

                <div className="flex items-center gap-2">
                  {formError && (
                    <span className="text-xs text-alert-soft font-medium">{formError}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingEntry(false);
                      setFormError(null);
                    }}
                    className="min-h-[40px] px-4 rounded-lg text-sm text-slate-quiet hover:text-ink-graphite"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] px-5 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium"
                  >
                    Save to History
                  </button>
                </div>
              </div>
            </form>
          </section>
        )}

        {/* Filter & Query Control Deck */}
        <section
          aria-label="Search and filter health history"
          className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4"
        >
          <div className="relative flex-1 min-w-[240px]">
            <label htmlFor="history-search" className="sr-only">
              Search health history entries
            </label>
            <Search
              className="w-[18px] h-[18px] text-slate-quiet absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="history-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search entries, conversations, symptoms, or timestamps..."
              className="w-full min-h-[42px] bg-surface-low border border-hairline-sage/70 rounded-lg pl-10 pr-4 py-2 text-ink-graphite placeholder:text-slate-quiet text-sm focus:bg-surface-paper focus:border-thyme-deep transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 bg-surface-low border border-hairline-sage/70 rounded-lg px-3 py-1.5 min-h-[42px]">
              <Calendar className="w-4 h-4 text-slate-quiet flex-shrink-0" aria-hidden="true" />
              <label htmlFor="date-range-select" className="sr-only">
                Date range
              </label>
              <select
                id="date-range-select"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as "all" | "30d" | "90d")}
                className="bg-transparent text-ink-graphite text-[13px] font-medium focus:outline-none cursor-pointer"
              >
                <option value="all">All time</option>
                <option value="30d">Past 30 days</option>
                <option value="90d">Past 90 days</option>
              </select>
            </div>

            <div className="h-6 w-px bg-hairline-sage hidden sm:block" />

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0" role="group" aria-label="Category filters">
              {(
                [
                  { id: "all", label: `All entries (${counts.all})` },
                  { id: "symptom", label: `Symptom logs (${counts.symptom})` },
                  { id: "brief", label: `Clinician briefs (${counts.brief})` },
                  { id: "medication", label: `Medication & labs (${counts.medication})` },
                ] as const
              ).map((chip) => {
                const active = categoryFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategoryFilter(chip.id)}
                    className={`px-3.5 py-2 min-h-[38px] rounded-full text-[13px] font-medium flex-shrink-0 transition-colors ${
                      active
                        ? "bg-thyme-deep text-white"
                        : "bg-surface-low text-slate-quiet hover:text-ink-graphite hover:bg-surface-container"
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Main Asymmetric Grid Layout (8:4) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Column: Chronological Clinical Timeline (8 Cols) */}
          <div className="lg:col-span-8 flex flex-col gap-6 min-w-0">
            {showSkeleton ? (
              <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading health history">
                {[1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-6 flex flex-col gap-3"
                  >
                    <div className="flex justify-between">
                      <div className="h-5 w-32 rounded bg-surface-container animate-pulse" />
                      <div className="h-5 w-24 rounded-full bg-surface-container animate-pulse" />
                    </div>
                    <div className="h-6 w-2/3 rounded bg-surface-container animate-pulse" />
                    <div className="h-4 w-full rounded bg-surface-container animate-pulse" />
                  </div>
                ))}
              </div>
            ) : groupedRecords.length > 0 ? (
              groupedRecords.map((group) => (
                <section key={group.monthGroup} className="flex flex-col gap-3">
                  <div className="flex items-center justify-between pb-1">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-thyme-deep" aria-hidden="true" />
                      <h2 className="text-lg font-semibold text-ink-graphite tracking-tight">
                        {group.monthGroup}
                      </h2>
                      <span className="font-mono text-xs text-slate-quiet bg-surface-container px-2 py-0.5 rounded">
                        {group.items.length} {group.items.length === 1 ? "LOG" : "LOGS"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-4">
                    {group.items.map((rec) => {
                      const isExpanded = !!expandedIds[rec.id];
                      const isConfirmingDelete = confirmDeleteId === rec.id;

                      return (
                        <article
                          key={rec.id}
                          className="bg-surface-paper border border-hairline-sage/80 rounded-xl overflow-hidden transition-colors"
                        >
                          <div className="p-4 sm:p-6">
                            {/* Card Meta Line */}
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs text-thyme-deep bg-thyme-tint/60 px-2 py-0.5 rounded font-medium">
                                  {rec.timestampLabel}
                                </span>
                                <span className="text-hairline-sage" aria-hidden="true">•</span>
                                <span className="font-mono text-xs text-slate-quiet">
                                  {rec.code}
                                </span>
                              </div>

                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  rec.sourceConversationId
                                    ? "bg-thyme-tint/70 text-thyme-deep"
                                    : rec.clinicianSaved
                                    ? "bg-thyme-tint/70 text-thyme-deep"
                                    : "bg-surface-low text-slate-quiet"
                                }`}
                              >
                                {rec.sourceConversationId && (
                                  <MessageSquare className="w-3 h-3" aria-hidden="true" />
                                )}
                                <span>
                                  {rec.sourceConversationId
                                    ? "Conversation Log"
                                    : rec.clinicianSaved
                                    ? "Clinician Follow-Up Saved"
                                    : CATEGORY_LABELS[rec.category]}
                                </span>
                              </span>
                            </div>

                            {/* Title & Toggle */}
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() => handleToggleExpand(rec.id)}
                                  aria-expanded={isExpanded}
                                  className="text-left group"
                                >
                                  <h3 className="text-lg font-semibold text-ink-graphite group-hover:text-thyme-deep transition-colors mb-2">
                                    {rec.title}
                                  </h3>
                                </button>

                                <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                                  {rec.tags.map((tag) => (
                                    <span
                                      key={tag}
                                      className="px-2.5 py-1 rounded-lg bg-surface-low text-slate-quiet text-xs font-medium"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                  {rec.severity && (
                                    <span className="font-mono text-xs text-slate-quiet ml-1">
                                      Scale: {rec.severity}
                                    </span>
                                  )}
                                </div>

                                {!isExpanded && (
                                  <p className="text-sm text-slate-quiet line-clamp-2 leading-relaxed">
                                    {rec.summary}
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => handleToggleExpand(rec.id)}
                                aria-expanded={isExpanded}
                                aria-label={isExpanded ? "Collapse entry details" : "Expand entry details"}
                                className="p-2 min-w-[40px] min-h-[40px] text-slate-quiet hover:text-ink-graphite transition-colors rounded-lg bg-surface-low flex items-center justify-center flex-shrink-0"
                              >
                                {isExpanded ? (
                                  <ChevronUp className="w-5 h-5" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="w-5 h-5" aria-hidden="true" />
                                )}
                              </button>
                            </div>

                            {/* Expanded Details Drawer */}
                            {isExpanded && (
                              <div className="mt-4 bg-canvas-porcelain border border-hairline-sage/70 rounded-xl p-4 flex flex-col gap-4">
                                <p className="text-sm text-ink-graphite leading-relaxed">
                                  {rec.summary}
                                </p>

                                {rec.transcript && rec.transcript.length > 0 && (
                                  <ScrollableTranscript transcript={rec.transcript} />
                                )}

                                {(rec.duration || rec.triggers || rec.interventions) && (
                                  <div className="bg-surface-paper border border-hairline-sage/70 p-3 rounded-lg flex flex-col gap-1.5 text-sm">
                                    {rec.duration && (
                                      <div className="flex justify-between gap-4">
                                        <span className="text-slate-quiet">Reported Duration:</span>
                                        <span className="font-mono text-ink-graphite font-medium">
                                          {rec.duration}
                                        </span>
                                      </div>
                                    )}
                                    {rec.triggers && (
                                      <div className="flex justify-between gap-4">
                                        <span className="text-slate-quiet">Associated Triggers:</span>
                                        <span className="text-ink-graphite font-medium text-right">
                                          {rec.triggers}
                                        </span>
                                      </div>
                                    )}
                                    {rec.interventions && (
                                      <div className="flex justify-between gap-4">
                                        <span className="text-slate-quiet">Interventions Logged:</span>
                                        <span className="text-ink-graphite font-medium text-right">
                                          {rec.interventions}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {rec.clinicianQuestion && (
                                  <div className="flex items-start gap-2.5 p-3 bg-surface-paper border border-hairline-sage/70 rounded-lg">
                                    <ClipboardCheck
                                      className="w-4 h-4 text-thyme-deep flex-shrink-0 mt-0.5"
                                      aria-hidden="true"
                                    />
                                    <div className="flex flex-col gap-0.5">
                                      <span className="text-xs font-medium text-ink-graphite">
                                        Flagged discussion for visit:
                                      </span>
                                      <p className="text-sm text-slate-quiet">
                                        “{rec.clinicianQuestion}”
                                      </p>
                                    </div>
                                  </div>
                                )}

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => handlePrintRecord(rec)}
                                      className="px-3.5 py-2 min-h-[40px] rounded-lg bg-surface-paper border border-hairline-sage text-ink-graphite hover:bg-surface-low text-xs font-medium flex items-center gap-1.5"
                                    >
                                      <Printer className="w-4 h-4 text-slate-quiet" aria-hidden="true" />
                                      <span>Download Entry Brief</span>
                                    </button>
                                    {rec.sourceConversationId && (
                                      <Link
                                        href={`/conversation?id=${rec.sourceConversationId}`}
                                        className="px-3.5 py-2 min-h-[40px] rounded-lg bg-surface-paper border border-hairline-sage text-thyme-deep hover:bg-thyme-tint/40 text-xs font-medium flex items-center gap-1.5"
                                      >
                                        <MessageSquare className="w-4 h-4" aria-hidden="true" />
                                        <span>Open Conversation</span>
                                      </Link>
                                    )}
                                  </div>

                                  {isConfirmingDelete ? (
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs text-alert-soft font-medium">
                                        Delete this record?
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteRecord(rec)}
                                        className="px-3 py-1.5 rounded-lg bg-alert-soft text-white text-xs font-medium"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="px-2.5 py-1.5 text-xs text-slate-quiet hover:text-ink-graphite"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(rec.id)}
                                      className="px-3 py-2 min-h-[40px] text-alert-soft hover:bg-alert-soft/10 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5"
                                    >
                                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                                      <span>Delete Record</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))
            ) : (
              <section className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-6 sm:p-8 flex flex-col items-start gap-3">
                <span className="font-mono text-xs text-thyme-deep uppercase tracking-wide">
                  {records.length === 0 ? "Empty Archive" : "No Matching Entries"}
                </span>
                <h2 className="text-lg font-semibold text-ink-graphite">
                  {records.length === 0
                    ? "Start your chronological health history"
                    : "No records match your current search or filter"}
                </h2>
                <p className="text-sm text-slate-quiet leading-relaxed max-w-xl">
                  {records.length === 0
                    ? "Your logged check-ins, companion conversations, and clinician visit briefs will appear here automatically. Add your first entry or start a conversation."
                    : "Try clearing your search query or switching back to All entries."}
                </p>
                {records.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setIsAddingEntry(true)}
                    className="mt-1 min-h-[44px] px-4 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add First Entry</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setCategoryFilter("all");
                      setDateRange("all");
                    }}
                    className="mt-1 min-h-[44px] px-4 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-ink-graphite text-sm font-medium"
                  >
                    Reset Filters
                  </button>
                )}
              </section>
            )}
          </div>

          {/* Secondary Column: Summary & Clinical Utilities (4 Cols) */}
          <aside className="lg:col-span-4 flex flex-col gap-6 min-w-0">
            <section
              aria-labelledby="trends-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-thyme-deep" aria-hidden="true" />
                  <h2 id="trends-heading" className="text-lg font-semibold text-ink-graphite">
                    Archive Summary
                  </h2>
                </div>
                <span className="font-mono text-xs text-thyme-deep bg-thyme-tint/60 px-2 py-0.5 rounded">
                  LIVE
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-surface-low rounded-lg">
                  <span className="text-xs text-slate-quiet block">Total Entries</span>
                  <span className="text-2xl font-semibold text-ink-graphite font-mono">
                    {records.length}
                  </span>
                </div>
                <div className="p-3 bg-surface-low rounded-lg">
                  <span className="text-xs text-slate-quiet block">Follow-Ups Saved</span>
                  <span className="text-2xl font-semibold text-ink-graphite font-mono">
                    {records.filter((r) => r.clinicianSaved).length}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="font-mono text-xs text-slate-quiet uppercase tracking-wider">
                  Most Frequent Tag
                </span>
                <div className="p-3 bg-canvas-porcelain border border-hairline-sage/70 rounded-lg">
                  {topTagSummary ? (
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium text-ink-graphite">
                        {topTagSummary[0]}
                      </span>
                      <span className="font-mono text-xs text-slate-quiet">
                        {topTagSummary[1]} {topTagSummary[1] === 1 ? "entry" : "entries"}
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-quiet">
                      Tag frequency will appear as you add entries.
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* Panel 2: Saved Clinician Questions */}
            <section
              aria-labelledby="saved-questions-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-thyme-deep" aria-hidden="true" />
                  <h2 id="saved-questions-heading" className="text-lg font-semibold text-ink-graphite">
                    Saved Clinician Questions
                  </h2>
                </div>
                <span className="w-6 h-6 rounded-full bg-thyme-tint/70 text-thyme-deep font-mono text-xs flex items-center justify-center font-semibold">
                  {questions.length}
                </span>
              </div>

              <p className="text-xs text-slate-quiet leading-relaxed">
                Questions queued from your health history entries and conversations for your next consultation.
              </p>

              {questions.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {questions.map((q) => (
                    <div
                      key={q.id}
                      className="p-3 rounded-lg bg-surface-low flex items-start justify-between gap-2"
                    >
                      <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={q.checked}
                          onChange={() => void handleToggleQuestion(q.id)}
                          className="mt-1 accent-thyme-deep w-4 h-4 rounded cursor-pointer"
                        />
                        <div className="flex-1 min-w-0">
                          <span
                            className={`text-sm text-ink-graphite block leading-snug ${
                              q.checked ? "font-medium" : "line-through opacity-70"
                            }`}
                          >
                            {q.text}
                          </span>
                          <span className="font-mono text-xs text-slate-quiet block mt-0.5">
                            {q.source}
                          </span>
                        </div>
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleDeleteQuestion(q.id)}
                        aria-label={`Remove ${q.text}`}
                        className="text-slate-quiet hover:text-alert-soft p-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-canvas-porcelain border border-hairline-sage/70 text-xs text-slate-quiet">
                  No clinician questions queued yet.
                </div>
              )}

              {isAddingQuestion ? (
                <div className="flex flex-col gap-2">
                  <input
                    type="text"
                    aria-label="New clinician question"
                    value={newQuestionText}
                    onChange={(e) => setNewQuestionText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleAddQuestion();
                      }
                    }}
                    placeholder="Type a question..."
                    autoFocus
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-surface-low border border-hairline-sage text-sm text-ink-graphite"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingQuestion(false);
                        setNewQuestionText("");
                      }}
                      className="px-3 py-1.5 text-xs text-slate-quiet hover:text-ink-graphite"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAddQuestion()}
                      className="px-3.5 py-1.5 rounded-lg bg-thyme-deep text-white text-xs font-medium"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAddingQuestion(true)}
                  className="w-full min-h-[44px] py-2 px-3 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-ink-graphite text-[13px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Queue a new clinician question</span>
                </button>
              )}
            </section>

            {/* Panel 3: Data & Privacy Control */}
            <section
              aria-labelledby="privacy-control-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-thyme-deep" aria-hidden="true" />
                <h2 id="privacy-control-heading" className="text-lg font-semibold text-ink-graphite">
                  Data &amp; Privacy Control
                </h2>
              </div>

              <p className="text-sm text-slate-quiet leading-relaxed">
                {isSupabaseReady && userId
                  ? "Entries are stored in your private Supabase Postgres vault protected by Row Level Security. Export a copy anytime."
                  : "Entries stay in your current session memory only. Export a copy whenever you want to keep or share your notes."}
              </p>

              <div className="p-3 bg-surface-low rounded-lg flex flex-col gap-1.5 text-xs">
                <div className="flex items-center justify-between text-slate-quiet">
                  <span>Storage Scope:</span>
                  <span className="font-mono text-ink-graphite font-medium">
                    {isSupabaseReady && userId ? "Supabase RLS Vault" : "Session Only"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-quiet">
                  <span>Export Formats:</span>
                  <span className="text-ink-graphite font-medium">JSON + Printable Text</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsExportOpen(true)}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-[10px] bg-thyme-deep text-white text-sm font-medium hover:bg-thyme-hover transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download Health Archive</span>
              </button>
            </section>
          </aside>
        </div>
      </div>

      {/* Export Dialog Modal */}
      {isExportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsExportOpen(false);
          }}
          className="fixed inset-0 bg-ink-graphite/40 z-50 flex items-center justify-center p-4"
        >
          <div className="bg-surface-paper border border-hairline-sage rounded-2xl max-w-lg w-full p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 id="export-modal-title" className="text-lg font-semibold text-ink-graphite">
                Export Health Registry
              </h3>
              <button
                type="button"
                onClick={() => setIsExportOpen(false)}
                aria-label="Close export modal"
                className="text-slate-quiet hover:text-ink-graphite p-1 rounded-lg"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm text-slate-quiet leading-relaxed">
              Select format components to prepare a personal clinical brief package. All files are compiled directly in your browser.
            </p>

            <div className="flex flex-col gap-2.5">
              <label className="flex items-start gap-3 p-3 rounded-xl bg-surface-low cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportJson}
                  onChange={(e) => setExportJson(e.target.checked)}
                  className="mt-1 accent-thyme-deep w-4 h-4 rounded"
                />
                <div>
                  <span className="text-sm font-medium text-ink-graphite block">
                    Structured JSON Bundle
                  </span>
                  <span className="text-xs text-slate-quiet">
                    Machine-readable archive of your logged entries.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-surface-low cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportTxt}
                  onChange={(e) => setExportTxt(e.target.checked)}
                  className="mt-1 accent-thyme-deep w-4 h-4 rounded"
                />
                <div>
                  <span className="text-sm font-medium text-ink-graphite block">
                    Chronological Summary (.txt)
                  </span>
                  <span className="text-xs text-slate-quiet">
                    Human-readable brief formatted for in-person consultations.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-surface-low cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportQuestions}
                  onChange={(e) => setExportQuestions(e.target.checked)}
                  className="mt-1 accent-thyme-deep w-4 h-4 rounded"
                />
                <div>
                  <span className="text-sm font-medium text-ink-graphite block">
                    Include Saved Clinician Questions
                  </span>
                  <span className="text-xs text-slate-quiet">
                    Appends your queued consultation checklist to the export.
                  </span>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsExportOpen(false)}
                className="min-h-[44px] px-4 rounded-xl text-slate-quiet hover:text-ink-graphite text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleGenerateExport}
                disabled={!exportJson && !exportTxt}
                className="min-h-[44px] px-5 rounded-xl bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
              >
                {exportFeedback ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>{exportFeedback}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Generate Package</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
