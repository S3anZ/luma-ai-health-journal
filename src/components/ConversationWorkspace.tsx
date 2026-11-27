"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Download,
  Lock,
  Paperclip,
  Activity,
  ArrowUp,
  Stethoscope,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ListChecks,
  Plus,
  Trash2,
  Edit3,
  MessageSquarePlus,
  MessagesSquare,
  RotateCcw,
  Check,
  X,
} from "lucide-react";
import { AppShell } from "./AppShell";
import { useLumaSession } from "@/context/SessionContext";
import { useToast } from "@/context/ToastContext";
import { createClient } from "@/lib/supabase/client";
import { renderFormattedMessage } from "@/lib/formatMessage";
import { buildConversationBriefSummary } from "@/lib/conversationBrief";

interface ChatMessage {
  id: string;
  sender: "user" | "assistant";
  content: string;
  secondaryPrompt?: string;
  suggestedFollowUps?: string[];
  suggestedAgendaQuestion?: string;
  suggestedConsultationNotes?: string[];
  inputPromptType?: "severity" | null;
  providerLabel?: string;
  timestamp: string;
  vitalsSummary?: string;
  attachedNote?: string;
}

interface AgendaItem {
  id: string;
  text: string;
  meta: string;
  checked: boolean;
}

interface ChatApiResponse {
  provider?: "groq" | "ollama";
  model?: string;
  reply?: string;
  secondaryPrompt?: string;
  indicators?: string[];
  triggersText?: string;
  onsetText?: string;
  suggestedFollowUps?: string[];
  suggestedAgendaQuestion?: string;
  suggestedConsultationNotes?: string[];
  inputPromptType?: "severity" | null;
  urgentFlagged?: boolean;
  error?: string;
}

const SEVERITY_SCALE_OPTIONS = [
  { scale: 1, label: "Very mild" },
  { scale: 2, label: "Mild" },
  { scale: 3, label: "Moderate" },
  { scale: 4, label: "Strong" },
  { scale: 5, label: "Severe" },
] as const;

const SEVERITY_LABEL_PRESETS = [
  { label: "Mild", scale: 2 },
  { label: "Moderate", scale: 3 },
  { label: "Severe", scale: 5 },
] as const;

function isSeverityPromptMessage(msg: ChatMessage): boolean {
  if (msg.sender !== "assistant") return false;
  if (msg.inputPromptType !== undefined) {
    return msg.inputPromptType === "severity";
  }
  const lastQuestion = msg.content.match(/[^.!?\n]*\?(?![\s\S]*\?)/)?.[0] ?? "";
  return /\b(mild|moderate|severe|1\s*[–-]\s*5|1\s*to\s*5|scale|how intense|intensity)\b/i.test(
    lastQuestion
  );
}

const STARTER_PROMPTS = [
  "I want to log a new symptom or physical discomfort",
  "Help me organize questions for an upcoming doctor visit",
  "I'd like to track how sleep or stress is affecting me today",
];

const DEFAULT_CONTEXT_CHIPS = [
  "Started earlier today",
  "Severity is mild (2/5)",
  "Rest or hydration helped slightly",
];

const URGENT_KEYWORDS = [
  "chest pain",
  "trouble breathing",
  "shortness of breath",
  "difficulty breathing",
  "vision loss",
  "sudden vision",
  "slurred speech",
  "severe bleeding",
  "fainting",
  "unconscious",
  "suicidal",
  "heart attack",
  "stroke",
];

function getTimeString(dateInput?: string | Date): string {
  const date = dateInput ? new Date(dateInput) : new Date();
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function ConversationWorkspace() {
  const { userId, preferredName, clinicianName: sessionClinician } = useLumaSession();
  const { toast } = useToast();

  const [dateLabel, setDateLabel] = useState("TODAY");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [sessionTitle, setSessionTitle] = useState("New Health Check-in");
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");

  const [clinicianName, setClinicianName] = useState(sessionClinician);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [selectedSeverityScale, setSelectedSeverityScale] = useState<number | null>(null);
  const [selectedSeverityText, setSelectedSeverityText] = useState<string | null>(null);
  const [urgentFlagged, setUrgentFlagged] = useState(false);

  const [provider, setProvider] = useState<"groq" | "ollama">("ollama");
  const [groqConfigured, setGroqConfigured] = useState(false);
  const [groqModelName, setGroqModelName] = useState("llama-3.3-70b-versatile");
  const [ollamaModelName, setOllamaModelName] = useState("MedGemma 1.5 4B");

  const [isGenerating, setIsGenerating] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [lastFailedPayload, setLastFailedPayload] = useState<{
    history: ChatMessage[];
    convId: string | null;
    title: string;
    isUrgent: boolean;
  } | null>(null);

  // Composer optional tools
  const [showAttachNote, setShowAttachNote] = useState(false);
  const [attachedNote, setAttachedNote] = useState("");
  const [showVitals, setShowVitals] = useState(false);
  const [bpDraft, setBpDraft] = useState("");
  const [hrDraft, setHrDraft] = useState("");
  const [tempDraft, setTempDraft] = useState("");

  // Clinical Intake Synthesis
  const [indicators, setIndicators] = useState<string[]>([]);
  const [newIndicator, setNewIndicator] = useState("");
  const [triggersText, setTriggersText] = useState("");
  const [onsetText, setOnsetText] = useState("");
  const [isEditingSynthesis, setIsEditingSynthesis] = useState(false);

  // Shared Consultation Agenda (synced with clinician_questions)
  const [agenda, setAgenda] = useState<AgendaItem[]>([]);
  const [unlinkedSessionQuestionIds, setUnlinkedSessionQuestionIds] = useState<string[]>([]);
  const [isAddingAgenda, setIsAddingAgenda] = useState(false);
  const [agendaDraft, setAgendaDraft] = useState("");

  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [vitalsError, setVitalsError] = useState<string | null>(null);
  const [recentlyAddedAgendaIds, setRecentlyAddedAgendaIds] = useState<string[]>([]);
  const [usedQuickInsertIds, setUsedQuickInsertIds] = useState<string[]>([]);
  const [noteDecisions, setNoteDecisions] = useState<
    Record<string, Record<string, "added" | "rejected">>
  >({});
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length === 0 && !isGenerating && !chatError) return;
    const raf = window.requestAnimationFrame(() => {
      chatBottomRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [messages.length, isGenerating, chatError]);

  useEffect(() => {
    const now = new Date();
    setDateLabel(
      now
        .toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        })
        .toUpperCase()
    );

    fetch("/api/chat")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          info: {
            groqConfigured?: boolean;
            groqModel?: string;
            ollamaModel?: string;
            defaultProvider?: "groq" | "ollama";
          } | null
        ) => {
          if (!info) return;
          setGroqConfigured(Boolean(info.groqConfigured));
          if (info.groqModel) setGroqModelName(info.groqModel);
          if (info.ollamaModel) setOllamaModelName(info.ollamaModel);
          if (info.defaultProvider) setProvider(info.defaultProvider);
        }
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (sessionClinician && !clinicianName) {
      setClinicianName(sessionClinician);
    }
  }, [sessionClinician, clinicianName]);

  // Load most recent conversation & clinician questions from Supabase
  useEffect(() => {
    const supabase = createClient();
    if (!supabase || !userId) return;

    let active = true;

    async function loadLatestConversation() {
      if (!supabase) return;

      const params =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search)
          : null;
      const requestedId = params?.get("id");
      const forceNew = params?.get("new") === "true";

      const convQuery = supabase
        .from("conversations")
        .select(
          "id, title, clinician_name, indicators, triggers_text, onset_text, urgent_flagged"
        )
        .eq("user_id", userId);

      const [convRes, questionsRes] = await Promise.all([
        forceNew
          ? Promise.resolve({ data: null })
          : requestedId
          ? convQuery.eq("id", requestedId).maybeSingle()
          : convQuery.order("updated_at", { ascending: false }).limit(1).maybeSingle(),
        supabase
          .from("clinician_questions")
          .select("id, text, source, checked")
          .eq("user_id", userId)
          .order("created_at", { ascending: true }),
      ]);

      if (!active) return;

      if (questionsRes.data) {
        setAgenda(
          questionsRes.data.map((q) => ({
            id: q.id,
            text: q.text,
            meta: q.source,
            checked: q.checked,
          }))
        );
      }

      if (convRes.data) {
        const conv = convRes.data;
        setConversationId(conv.id);
        setSessionTitle(conv.title);
        if (conv.clinician_name) setClinicianName(conv.clinician_name);
        setIndicators(conv.indicators ?? []);
        setTriggersText(conv.triggers_text ?? "");
        setOnsetText(conv.onset_text ?? "");
        setUrgentFlagged(Boolean(conv.urgent_flagged));

        const { data: msgRows } = await supabase
          .from("conversation_messages")
          .select("id, sender, content, secondary_prompt, vitals_summary, attached_note, created_at")
          .eq("conversation_id", conv.id)
          .order("created_at", { ascending: true });

        if (active && msgRows) {
          setMessages(
            msgRows.map((m) => ({
              id: m.id,
              sender: m.sender as "user" | "assistant",
              content: m.content,
              secondaryPrompt: m.secondary_prompt ?? undefined,
              vitalsSummary: m.vitals_summary ?? undefined,
              attachedNote: m.attached_note ?? undefined,
              timestamp: getTimeString(m.created_at),
            }))
          );
        }
      }
    }

    void loadLatestConversation();

    return () => {
      active = false;
    };
  }, [userId]);

  const checkUrgentKeywords = (text: string) => {
    const lower = text.toLowerCase();
    return URGENT_KEYWORDS.some((kw) => lower.includes(kw));
  };

  // Automatically sync conversation thread into health_history_entries
  const syncConversationToHistory = async (params: {
    convId: string;
    title: string;
    threadMessages: { sender: "user" | "assistant"; content: string }[];
    tags: string[];
    triggers: string;
    onset: string;
  }) => {
    const supabase = createClient();
    if (!supabase || !userId) return;

    const shortCode = `CHAT-${params.convId.slice(0, 4).toUpperCase()}`;
    const { summary, severity } = buildConversationBriefSummary({
      title: params.title,
      messages: params.threadMessages,
      indicators: params.tags,
      onsetText: params.onset,
      triggersText: params.triggers,
    });

    const payload = {
      user_id: userId,
      code: shortCode,
      category: "brief" as const,
      title: params.title,
      tags: params.tags.length > 0 ? params.tags : ["Conversation"],
      severity: severity ?? null,
      summary: summary || params.title,
      duration: params.onset || null,
      triggers: params.triggers || null,
      clinician_saved: Boolean(clinicianName.trim()),
      source_conversation_id: params.convId,
    };

    const { data: existing } = await supabase
      .from("health_history_entries")
      .select("id")
      .eq("user_id", userId)
      .eq("source_conversation_id", params.convId)
      .maybeSingle();

    if (existing?.id) {
      await supabase
        .from("health_history_entries")
        .update(payload)
        .eq("id", existing.id)
        .eq("user_id", userId);
    } else {
      await supabase.from("health_history_entries").insert(payload);
    }
  };

  const handleStartNewSession = () => {
    setConversationId(null);
    setSessionTitle("New Health Check-in");
    setMessages([]);
    setIndicators([]);
    setTriggersText("");
    setOnsetText("");
    setUrgentFlagged(false);
    setChatError(null);
    setLastFailedPayload(null);
    setUsedQuickInsertIds([]);
    setNoteDecisions({});
    setInputText("");
    composerRef.current?.focus();
  };

  const requestModelReply = async (params: {
    history: ChatMessage[];
    convId: string | null;
    title: string;
    isUrgent: boolean;
  }) => {
    setIsGenerating(true);
    setChatError(null);
    setLastFailedPayload(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: params.convId,
          provider,
          messages: params.history.map((m) => ({
            sender: m.sender,
            content: m.content,
            vitalsSummary: m.vitalsSummary,
            attachedNote: m.attachedNote,
          })),
          currentSynthesis: {
            indicators,
            triggersText,
            onsetText,
          },
        }),
      });

      const data = (await res.json()) as ChatApiResponse;

      if (!res.ok || !data.reply) {
        if (data.urgentFlagged) setUrgentFlagged(true);
        setChatError(data.error || "Unable to generate a response right now.");
        setLastFailedPayload(params);
        setIsGenerating(false);
        return;
      }

      if (data.urgentFlagged) {
        setUrgentFlagged(true);
      }

      // Merge extracted synthesis details from MedGemma
      const mergedIndicators =
        data.indicators && data.indicators.length > 0
          ? Array.from(new Set([...indicators, ...data.indicators])).slice(0, 6)
          : indicators;
      const nextTriggers = data.triggersText?.trim() || triggersText;
      const nextOnset = data.onsetText?.trim() || onsetText;

      setIndicators(mergedIndicators);
      setTriggersText(nextTriggers);
      setOnsetText(nextOnset);

      let assistantMsgId = `msg-a-${Date.now()}`;
      const supabase = createClient();

      if (supabase && userId && params.convId) {
        const { data: insertedAssistant } = await supabase
          .from("conversation_messages")
          .insert({
            conversation_id: params.convId,
            user_id: userId,
            sender: "assistant",
            content: data.reply,
            secondary_prompt: data.secondaryPrompt || null,
          })
          .select("id")
          .single();

        if (insertedAssistant) {
          assistantMsgId = insertedAssistant.id;
        }

        await supabase
          .from("conversations")
          .update({
            indicators: mergedIndicators,
            triggers_text: nextTriggers,
            onset_text: nextOnset,
            urgent_flagged: params.isUrgent || Boolean(data.urgentFlagged),
            updated_at: new Date().toISOString(),
          })
          .eq("id", params.convId)
          .eq("user_id", userId);

        await syncConversationToHistory({
          convId: params.convId,
          title: params.title,
          threadMessages: [
            ...params.history.map((m) => ({ sender: m.sender, content: m.content })),
            { sender: "assistant", content: data.reply },
          ],
          tags: mergedIndicators,
          triggers: nextTriggers,
          onset: nextOnset,
        });
      }

      const assistantMsg: ChatMessage = {
        id: assistantMsgId,
        sender: "assistant",
        content: data.reply,
        secondaryPrompt: data.secondaryPrompt || undefined,
        suggestedFollowUps:
          data.suggestedFollowUps && data.suggestedFollowUps.length > 0
            ? data.suggestedFollowUps
            : undefined,
        suggestedAgendaQuestion: data.suggestedAgendaQuestion || undefined,
        suggestedConsultationNotes:
          data.suggestedConsultationNotes && data.suggestedConsultationNotes.length > 0
            ? data.suggestedConsultationNotes
            : undefined,
        inputPromptType: data.inputPromptType ?? null,
        providerLabel: data.provider === "groq" ? "GROQ CLOUD" : "MEDGEMMA",
        timestamp: getTimeString(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setChatError("Network error while contacting the local MedGemma endpoint.");
      setLastFailedPayload(params);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendMessage = async (overrideText?: string) => {
    if (isGenerating) return;
    const text = (overrideText ?? inputText).trim();
    if (!text) {
      setComposerError("Enter a health update or pick a quick context chip above.");
      composerRef.current?.focus();
      return;
    }

    const bp = bpDraft.trim();
    const hr = hrDraft.trim();
    const temp = tempDraft.trim();

    if (bp && !/^\d{2,3}\s*\/\s*\d{2,3}$/.test(bp)) {
      setVitalsError("Enter blood pressure as systolic/diastolic (e.g. 118/76).");
      return;
    }
    if (hr) {
      const hrNum = Number(hr);
      if (Number.isNaN(hrNum) || hrNum < 30 || hrNum > 240) {
        setVitalsError("Heart rate should be between 30 and 240 bpm.");
        return;
      }
    }
    if (temp) {
      const tempNum = Number(temp.replace(/[^\d.]/g, ""));
      if (Number.isNaN(tempNum) || tempNum < 30 || tempNum > 115) {
        setVitalsError("Enter a valid body temperature (e.g. 98.6°F or 37°C).");
        return;
      }
    }

    setComposerError(null);
    setVitalsError(null);

    const time = getTimeString();
    const vitalsParts = [
      bp ? `BP ${bp}` : "",
      hr ? `HR ${hr} bpm` : "",
      temp ? `Temp ${temp}` : "",
    ].filter(Boolean);
    const vitalsSummary = vitalsParts.length > 0 ? vitalsParts.join(" · ") : undefined;
    const noteAttachment = attachedNote.trim() || undefined;

    const isUrgent = urgentFlagged || checkUrgentKeywords(text);
    if (isUrgent) {
      setUrgentFlagged(true);
    }

    const nextTitle =
      messages.length === 0 && sessionTitle === "New Health Check-in"
        ? text.length > 54
          ? `${text.slice(0, 54)}...`
          : text
        : sessionTitle;

    if (nextTitle !== sessionTitle) {
      setSessionTitle(nextTitle);
    }

    let activeConvId = conversationId;
    let userMsgId = `msg-u-${Date.now()}`;

    const supabase = createClient();
    if (supabase && userId) {
      if (!activeConvId) {
        const { data: convData } = await supabase
          .from("conversations")
          .insert({
            user_id: userId,
            title: nextTitle,
            clinician_name: clinicianName.trim(),
            indicators,
            triggers_text: triggersText,
            onset_text: onsetText,
            urgent_flagged: isUrgent,
          })
          .select("id")
          .single();

        if (convData) {
          activeConvId = convData.id;
          setConversationId(convData.id);

          // Bind any consultation questions added earlier before the first message
          if (unlinkedSessionQuestionIds.length > 0) {
            const tag = `Chat #${convData.id.slice(0, 8)}`;
            await supabase
              .from("clinician_questions")
              .update({ source: tag })
              .in("id", unlinkedSessionQuestionIds)
              .eq("user_id", userId);
            setAgenda((prev) =>
              prev.map((item) =>
                unlinkedSessionQuestionIds.includes(item.id)
                  ? { ...item, meta: tag }
                  : item
              )
            );
            setUnlinkedSessionQuestionIds([]);
          }
        }
      } else {
        await supabase
          .from("conversations")
          .update({
            title: nextTitle,
            clinician_name: clinicianName.trim(),
            urgent_flagged: isUrgent,
            updated_at: new Date().toISOString(),
          })
          .eq("id", activeConvId)
          .eq("user_id", userId);
      }

      if (activeConvId) {
        const { data: insertedUser } = await supabase
          .from("conversation_messages")
          .insert({
            conversation_id: activeConvId,
            user_id: userId,
            sender: "user",
            content: text,
            vitals_summary: vitalsSummary ?? null,
            attached_note: noteAttachment ?? null,
          })
          .select("id")
          .single();

        if (insertedUser) {
          userMsgId = insertedUser.id;
        }

        await syncConversationToHistory({
          convId: activeConvId,
          title: nextTitle,
          threadMessages: [
            ...messages.map((m) => ({ sender: m.sender, content: m.content })),
            { sender: "user", content: text },
          ],
          tags: indicators,
          triggers: triggersText,
          onset: onsetText,
        });
      }
    }

    const userMsg: ChatMessage = {
      id: userMsgId,
      sender: "user",
      content: text,
      timestamp: time,
      vitalsSummary,
      attachedNote: noteAttachment,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);

    if (!overrideText) {
      setInputText("");
    }
    setSelectedSeverityScale(null);
    setSelectedSeverityText(null);
    setAttachedNote("");
    setShowAttachNote(false);
    setBpDraft("");
    setHrDraft("");
    setTempDraft("");
    setShowVitals(false);

    await requestModelReply({
      history: nextHistory,
      convId: activeConvId,
      title: nextTitle,
      isUrgent,
    });
  };

  const persistSynthesis = async (
    nextIndicators: string[],
    nextTriggers: string,
    nextOnset: string,
    nextTitle = sessionTitle
  ) => {
    const supabase = createClient();
    if (!supabase || !userId || !conversationId) return;

    await supabase
      .from("conversations")
      .update({
        title: nextTitle,
        clinician_name: clinicianName.trim(),
        indicators: nextIndicators,
        triggers_text: nextTriggers,
        onset_text: nextOnset,
        updated_at: new Date().toISOString(),
      })
      .eq("id", conversationId)
      .eq("user_id", userId);

    await syncConversationToHistory({
      convId: conversationId,
      title: nextTitle,
      threadMessages: messages.map((m) => ({ sender: m.sender, content: m.content })),
      tags: nextIndicators,
      triggers: nextTriggers,
      onset: nextOnset,
    });
  };

  const handleInsertChip = (messageId: string, chipText: string) => {
    setUsedQuickInsertIds((prev) =>
      prev.includes(messageId) ? prev : [...prev, messageId]
    );
    setInputText((prev) => (prev.trim() ? `${prev.trim()} ${chipText}` : chipText));
    composerRef.current?.focus();
  };

  const handleAcceptConsultationNote = async (messageId: string, noteText: string) => {
    await addAgendaQuestionText(noteText, "Suggested after assessment");
    setNoteDecisions((prev) => ({
      ...prev,
      [messageId]: {
        ...(prev[messageId] ?? {}),
        [noteText]: "added",
      },
    }));
  };

  const handleRejectConsultationNote = (messageId: string, noteText: string) => {
    setNoteDecisions((prev) => ({
      ...prev,
      [messageId]: {
        ...(prev[messageId] ?? {}),
        [noteText]: "rejected",
      },
    }));
  };

  const handleSelectSeverity = (scale: number, label: string) => {
    const phrase = `${label} (${scale}/5)`;
    const prevPhrase =
      selectedSeverityText && selectedSeverityScale
        ? `${selectedSeverityText} (${selectedSeverityScale}/5)`
        : null;

    setSelectedSeverityScale(scale);
    setSelectedSeverityText(label);

    setInputText((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return phrase;
      if (prevPhrase && trimmed.includes(prevPhrase)) {
        return trimmed.replace(prevPhrase, phrase);
      }
      return `${phrase}, ${trimmed}`;
    });
    composerRef.current?.focus();
  };

  const handleAddIndicator = () => {
    const trimmed = newIndicator.trim();
    if (!trimmed) return;
    if (!indicators.includes(trimmed)) {
      const next = [...indicators, trimmed];
      setIndicators(next);
      void persistSynthesis(next, triggersText, onsetText);
    }
    setNewIndicator("");
  };

  const addAgendaQuestionText = async (questionText: string, sourceLabel: string) => {
    const trimmed = questionText.trim();
    if (!trimmed) return;
    if (agenda.some((a) => a.text.toLowerCase() === trimmed.toLowerCase())) return;

    const taggedSource = conversationId
      ? `${sourceLabel} · #${conversationId.slice(0, 8)}`
      : sourceLabel;

    let id = `ag-${Date.now()}`;
    const supabase = createClient();
    if (supabase && userId) {
      const { data } = await supabase
        .from("clinician_questions")
        .insert({
          user_id: userId,
          text: trimmed,
          source: taggedSource,
          checked: true,
        })
        .select("id")
        .single();
      if (data) id = data.id;
    }

    if (!conversationId) {
      setUnlinkedSessionQuestionIds((prev) => [...prev, id]);
    }

    setAgenda((prev) => [
      ...prev,
      {
        id,
        text: trimmed,
        meta: taggedSource,
        checked: true,
      },
    ]);

    setRecentlyAddedAgendaIds((prev) => [...prev, id]);
    window.setTimeout(() => {
      setRecentlyAddedAgendaIds((prev) => prev.filter((itemId) => itemId !== id));
    }, 2400);

    toast({
      title: "Added to Consultation Agenda",
      description: trimmed,
      tone: "success",
    });
  };

  const handleAddAgendaItem = async () => {
    if (!agendaDraft.trim()) return;
    await addAgendaQuestionText(agendaDraft, "Added in conversation");
    setAgendaDraft("");
    setIsAddingAgenda(false);
  };

  const handleToggleAgenda = async (id: string) => {
    const target = agenda.find((a) => a.id === id);
    if (!target) return;
    const nextChecked = !target.checked;

    setAgenda((prev) =>
      prev.map((ag) => (ag.id === id ? { ...ag, checked: nextChecked } : ag))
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

  const handleDeleteAgenda = async (id: string) => {
    const removed = agenda.find((ag) => ag.id === id);
    setAgenda((prev) => prev.filter((ag) => ag.id !== id));
    const supabase = createClient();
    if (supabase && userId) {
      await supabase.from("clinician_questions").delete().eq("id", id).eq("user_id", userId);
    }
    if (removed) {
      toast({
        title: "Agenda item removed",
        tone: "info",
        actionLabel: "Undo",
        onAction: async () => {
          let restoredId = removed.id;
          if (supabase && userId) {
            const { data } = await supabase
              .from("clinician_questions")
              .insert({
                user_id: userId,
                text: removed.text,
                source: removed.meta,
                checked: removed.checked,
              })
              .select("id")
              .single();
            if (data) restoredId = data.id;
          }
          setAgenda((prev) => [...prev, { ...removed, id: restoredId }]);
        },
      });
    }
  };

  const handleExportBrief = () => {
    const lines = [
      "LUMA CLINICAL FIELD JOURNAL — CONVERSATION BRIEF",
      `Session: ${sessionTitle}`,
      `Date: ${dateLabel}`,
      `Clinician: ${clinicianName.trim() || "Not specified"}`,
      "Disclaimer: General information, not a diagnostic verdict.",
      "",
      "TRANSCRIPT:",
      ...(messages.length > 0
        ? messages.map(
            (m) =>
              `[${m.timestamp}] ${m.sender === "user" ? "Patient Log" : "Luma Companion"}: ${m.content}`
          )
        : ["- No messages recorded in this session."]),
      "",
      "CLINICAL INTAKE SYNTHESIS:",
      `- Indicators: ${indicators.length > 0 ? indicators.join(", ") : "None specified"}`,
      `- Correlates & Triggers: ${triggersText.trim() || "Not specified"}`,
      `- Onset & Trajectory: ${onsetText.trim() || "Not specified"}`,
      "",
      "CONSULTATION AGENDA:",
      ...(agenda.length > 0
        ? agenda.map((a) => `- [${a.checked ? "x" : " "}] ${a.text}`)
        : ["- No agenda items queued."]),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "luma-conversation-brief.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportStatus("Brief downloaded");
    toast({ title: "Conversation brief downloaded", tone: "success" });
    setTimeout(() => setExportStatus(null), 2500);
  };

  return (
    <AppShell activeRoute="conversation">
      <div className="max-w-[1360px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Session Heading Deck */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1">
          <div className="flex flex-col gap-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-slate-quiet">{dateLabel}</span>
              <span className="text-slate-quiet" aria-hidden="true">•</span>
              <span className="font-mono text-xs text-thyme-deep font-medium">
                {messages.length > 0 ? "ACTIVE SESSION" : "NEW SESSION"}
              </span>
              <span className="text-slate-quiet" aria-hidden="true">•</span>
              <div className="inline-flex items-center rounded-md bg-surface-container p-0.5 border border-hairline-sage/80">
                <button
                  type="button"
                  onClick={() => {
                    if (provider !== "ollama") {
                      setProvider("ollama");
                      toast({
                        title: "Switched to Local MedGemma",
                        description: ollamaModelName,
                        tone: "info",
                      });
                    }
                  }}
                  title={`Local Ollama (${ollamaModelName})`}
                  className={`px-2 py-0.5 rounded font-mono text-[11px] transition-colors ${
                    provider === "ollama"
                      ? "bg-surface-paper text-ink-graphite font-medium shadow-xs"
                      : "text-slate-quiet hover:text-ink-graphite"
                  }`}
                >
                  Local MedGemma
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (provider !== "groq") {
                      setProvider("groq");
                      toast({
                        title: groqConfigured
                          ? "Switched to Groq Cloud"
                          : "Groq Cloud selected (key required)",
                        description: groqConfigured
                          ? groqModelName
                          : "Add GROQ_API_KEY in .env.local to use Groq.",
                        tone: groqConfigured ? "info" : "warning",
                      });
                    }
                  }}
                  title={
                    groqConfigured
                      ? `Groq Cloud (${groqModelName})`
                      : "Add GROQ_API_KEY in .env.local to enable Groq Cloud"
                  }
                  className={`px-2 py-0.5 rounded font-mono text-[11px] transition-colors ${
                    provider === "groq"
                      ? "bg-thyme-deep text-white font-medium shadow-xs"
                      : "text-slate-quiet hover:text-ink-graphite"
                  }`}
                >
                  Groq Cloud{!groqConfigured ? " (Key needed)" : ""}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isEditingTitle ? (
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="session-title-input" className="sr-only">
                    Session title
                  </label>
                  <input
                    id="session-title-input"
                    type="text"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && titleDraft.trim()) {
                        const updated = titleDraft.trim();
                        setSessionTitle(updated);
                        setIsEditingTitle(false);
                        void persistSynthesis(indicators, triggersText, onsetText, updated);
                      }
                    }}
                    autoFocus
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-surface-paper border border-hairline-sage text-lg font-semibold text-ink-graphite"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (titleDraft.trim()) {
                        const updated = titleDraft.trim();
                        setSessionTitle(updated);
                        void persistSynthesis(indicators, triggersText, onsetText, updated);
                      }
                      setIsEditingTitle(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-thyme-deep text-white text-xs font-medium"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <>
                  <h1 className="text-[clamp(1.375rem,2vw,1.625rem)] leading-tight font-semibold text-ink-graphite tracking-tight">
                    {sessionTitle}
                  </h1>
                  <button
                    type="button"
                    onClick={() => {
                      setTitleDraft(sessionTitle);
                      setIsEditingTitle(true);
                    }}
                    aria-label="Edit session title"
                    className="text-slate-quiet hover:text-ink-graphite p-1 rounded"
                  >
                    <Edit3 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-quiet">
              <span>AI health companion · General information, not a diagnosis.</span>
              <span aria-hidden="true">•</span>
              <label htmlFor="clinician-inline" className="sr-only">
                Clinician name
              </label>
              <input
                id="clinician-inline"
                type="text"
                value={clinicianName}
                onChange={(e) => setClinicianName(e.target.value)}
                onBlur={() => void persistSynthesis(indicators, triggersText, onsetText)}
                placeholder="Add clinician name (optional)..."
                className="bg-transparent border-b border-hairline-sage focus:border-thyme-deep text-ink-graphite placeholder:text-slate-quiet text-sm px-1 py-0.5 focus:outline-none w-56"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <Link
              href="/conversations"
              className="min-h-[44px] px-4 bg-surface-paper border border-hairline-sage/80 rounded-[10px] text-ink-graphite text-[13px] font-medium hover:bg-surface-low transition-colors flex items-center gap-2"
            >
              <MessagesSquare className="w-4 h-4 text-slate-quiet" aria-hidden="true" />
              <span>Past Chats</span>
            </Link>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleStartNewSession}
                className="min-h-[44px] px-4 bg-surface-paper border border-hairline-sage/80 rounded-[10px] text-ink-graphite text-[13px] font-medium hover:bg-surface-low transition-colors flex items-center gap-2"
              >
                <MessageSquarePlus className="w-4 h-4 text-thyme-deep" aria-hidden="true" />
                <span>New session</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportBrief}
              className="min-h-[44px] px-4 bg-surface-paper border border-hairline-sage/80 rounded-[10px] text-ink-graphite text-[13px] font-medium hover:bg-surface-low transition-colors flex items-center gap-2"
            >
              <Download className="w-4 h-4 text-slate-quiet" aria-hidden="true" />
              <span>{exportStatus ?? "Export Brief"}</span>
            </button>
          </div>
        </section>

        {/* Inline Urgent-Care Safety Notice */}
        {urgentFlagged && (
          <section
            role="alert"
            className="bg-surface-paper border border-alert-soft/50 rounded-xl p-4 flex items-start gap-3"
          >
            <AlertTriangle className="w-5 h-5 text-alert-soft mt-0.5 flex-shrink-0" aria-hidden="true" />
            <div className="flex-1 flex flex-col gap-1">
              <span className="text-sm font-semibold text-alert-soft">
                Urgent Symptom Notice
              </span>
              <p className="text-sm text-ink-graphite leading-relaxed">
                Some symptoms you mentioned may require immediate medical evaluation. Luma cannot assess emergencies—please contact local emergency services (911) or seek urgent in-person care right away.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUrgentFlagged(false)}
              className="text-xs font-medium text-slate-quiet hover:text-ink-graphite"
            >
              Dismiss
            </button>
          </section>
        )}

        {/* Asymmetric 12-Column Main Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Dialogue Thread & Tactile Composer (8 cols) */}
          <section className="lg:col-span-8 flex flex-col gap-6 min-w-0">
            <div className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-6">
              <div className="flex items-center justify-center gap-4 py-1">
                <div className="h-px flex-1 bg-surface-container-high" />
                <span className="font-mono text-xs text-slate-quiet uppercase px-2.5 bg-surface-low py-0.5 rounded">
                  Today • {dateLabel}
                </span>
                <div className="h-px flex-1 bg-surface-container-high" />
              </div>

              {messages.length === 0 ? (
                <div className="flex flex-col gap-5 py-2">
                  <div className="flex flex-col gap-2 max-w-xl">
                    <span className="font-mono text-xs text-thyme-deep uppercase tracking-wide">
                      Ready for Check-in
                    </span>
                    <h2 className="text-lg font-semibold text-ink-graphite">
                      Start organizing your health notes
                    </h2>
                    <p className="text-sm text-slate-quiet leading-relaxed">
                      Share what you are experiencing in plain language. Luma uses your onboarding context and asks one clarifying question at a time, automatically saving the conversation to Health History.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="font-mono text-[11px] uppercase text-slate-quiet">
                      Starter Prompts
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {STARTER_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          disabled={isGenerating}
                          onClick={() => void handleSendMessage(prompt)}
                          className="px-3.5 py-2.5 min-h-[44px] rounded-lg bg-canvas-porcelain border border-hairline-sage/80 hover:bg-surface-container text-ink-graphite text-sm text-left transition-colors disabled:opacity-60"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  {messages.map((msg, msgIndex) =>
                    msg.sender === "user" ? (
                      <article key={msg.id} className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] text-ink-graphite font-semibold">
                              {preferredName.trim() || "You"}
                            </span>
                            <span className="font-mono text-xs text-slate-quiet">
                              PATIENT LOG
                            </span>
                          </div>
                          <time className="font-mono text-xs text-slate-quiet">
                            {msg.timestamp}
                          </time>
                        </div>
                        <div className="bg-surface-low rounded-xl p-4 flex flex-col gap-2 text-ink-graphite text-base leading-relaxed">
                          <p>{msg.content}</p>
                          {(msg.vitalsSummary || msg.attachedNote) && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {msg.vitalsSummary && (
                                <span className="font-mono text-xs px-2.5 py-1 rounded bg-surface-paper border border-hairline-sage text-ink-graphite">
                                  Vitals: {msg.vitalsSummary}
                                </span>
                              )}
                              {msg.attachedNote && (
                                <span className="text-xs px-2.5 py-1 rounded bg-surface-paper border border-hairline-sage text-slate-quiet">
                                  Note: {msg.attachedNote}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </article>
                    ) : (
                      <article key={msg.id} className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] text-thyme-deep font-semibold">
                              Luma Companion
                            </span>
                            <span className="font-mono text-[11px] bg-thyme-tint/80 text-thyme-deep px-2 py-0.5 rounded">
                              AI-GENERATED · {msg.providerLabel ?? "LUMA"}
                            </span>
                          </div>
                          <time className="font-mono text-xs text-slate-quiet">
                            {msg.timestamp}
                          </time>
                        </div>
                        <div className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 flex flex-col gap-2.5 text-ink-graphite text-base leading-relaxed">
                          <div className="space-y-1">{renderFormattedMessage(msg.content)}</div>
                          {msg.secondaryPrompt && (
                            <p className="text-slate-quiet text-sm leading-relaxed">
                              {msg.secondaryPrompt}
                            </p>
                          )}

                          {msg.suggestedConsultationNotes &&
                          msg.suggestedConsultationNotes.length > 0 ? (
                            (() => {
                              const visibleNotes = msg.suggestedConsultationNotes.filter(
                                (note) => noteDecisions[msg.id]?.[note] !== "rejected"
                              );
                              if (visibleNotes.length === 0) return null;
                              return (
                                <div className="pt-2 p-3.5 rounded-lg bg-canvas-porcelain border border-hairline-sage/80 flex flex-col gap-2.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[11px] text-thyme-deep uppercase font-medium">
                                      Suggested Consultation Notes
                                    </span>
                                    <span className="text-[11px] text-slate-quiet">
                                      Add to Agenda or reject
                                    </span>
                                  </div>
                                  <div className="flex flex-col gap-2">
                                    {visibleNotes.map((note) => {
                                      const isAdded =
                                        noteDecisions[msg.id]?.[note] === "added" ||
                                        agenda.some(
                                          (a) =>
                                            a.text.toLowerCase() === note.trim().toLowerCase()
                                        );
                                      return (
                                        <div
                                          key={note}
                                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-surface-paper border border-hairline-sage/70"
                                        >
                                          <p className="text-xs sm:text-sm text-ink-graphite leading-snug flex-1">
                                            {note}
                                          </p>
                                          <div className="flex items-center gap-1.5 flex-shrink-0">
                                            {isAdded ? (
                                              <span className="px-2.5 py-1 rounded-md bg-thyme-tint/80 text-thyme-deep text-xs font-medium inline-flex items-center gap-1">
                                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                                Added
                                              </span>
                                            ) : (
                                              <>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    void handleAcceptConsultationNote(
                                                      msg.id,
                                                      note
                                                    )
                                                  }
                                                  className="min-h-[32px] px-2.5 py-1 rounded-md bg-thyme-deep hover:bg-thyme-hover text-white text-xs font-medium inline-flex items-center gap-1 transition-colors"
                                                >
                                                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                                  <span>Add</span>
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handleRejectConsultationNote(msg.id, note)
                                                  }
                                                  aria-label={`Reject suggested note: ${note}`}
                                                  className="min-h-[32px] px-2.5 py-1 rounded-md bg-surface-low border border-hairline-sage text-slate-quiet hover:text-alert-soft hover:border-alert-soft/40 text-xs font-medium inline-flex items-center gap-1 transition-colors"
                                                >
                                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                                  <span>Reject</span>
                                                </button>
                                              </>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })()
                          ) : (
                            msg.suggestedAgendaQuestion && (
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void addAgendaQuestionText(
                                      msg.suggestedAgendaQuestion!,
                                      "Suggested by Luma"
                                    )
                                  }
                                  className="text-xs font-medium text-thyme-deep hover:underline flex items-center gap-1"
                                >
                                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    Add to Consultation Agenda: “{msg.suggestedAgendaQuestion}”
                                  </span>
                                </button>
                              </div>
                            )
                          )}

                          {isSeverityPromptMessage(msg) &&
                            msg.id === messages[messages.length - 1]?.id && (
                              <div className="pt-2 p-3.5 rounded-lg bg-canvas-porcelain border border-hairline-sage/80 flex flex-col gap-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-mono text-[11px] text-thyme-deep uppercase font-medium">
                                    Select Severity &amp; Intensity (1–5)
                                  </span>
                                  {selectedSeverityScale && selectedSeverityText && (
                                    <span className="font-mono text-[11px] text-ink-graphite">
                                      Added to reply: {selectedSeverityText} ({selectedSeverityScale}/5)
                                    </span>
                                  )}
                                </div>

                                {/* Severity Label Buttons */}
                                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Severity level">
                                  {SEVERITY_LABEL_PRESETS.map((preset) => {
                                    const active =
                                      selectedSeverityText?.toLowerCase() ===
                                      preset.label.toLowerCase();
                                    const isSevere = preset.scale >= 4;
                                    return (
                                      <button
                                        key={preset.label}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() =>
                                          handleSelectSeverity(preset.scale, preset.label)
                                        }
                                        className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                          active
                                            ? isSevere
                                              ? "bg-alert-soft text-white border-alert-soft"
                                              : "bg-thyme-deep text-white border-thyme-deep"
                                            : "bg-surface-paper text-ink-graphite border-hairline-sage hover:bg-surface-container"
                                        }`}
                                      >
                                        {preset.label}
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* 1–5 Interactive Scale */}
                                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Intensity scale 1 to 5">
                                  {SEVERITY_SCALE_OPTIONS.map((opt) => {
                                    const active = selectedSeverityScale === opt.scale;
                                    const isHigh = opt.scale >= 4;
                                    return (
                                      <button
                                        key={opt.scale}
                                        type="button"
                                        aria-pressed={active}
                                        onClick={() =>
                                          handleSelectSeverity(opt.scale, opt.label)
                                        }
                                        className={`min-h-[38px] px-3 py-1.5 rounded-lg font-mono text-xs font-medium border transition-colors flex items-center gap-1.5 ${
                                          active
                                            ? isHigh
                                              ? "bg-alert-soft text-white border-alert-soft"
                                              : "bg-thyme-deep text-white border-thyme-deep"
                                            : "bg-surface-paper text-slate-quiet border-hairline-sage hover:text-ink-graphite hover:bg-surface-container"
                                        }`}
                                      >
                                        <span>{opt.scale}</span>
                                        <span className="font-sans text-[11px] opacity-85">
                                          {opt.label}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                          {msgIndex === messages.length - 1 &&
                            !isGenerating &&
                            !usedQuickInsertIds.includes(msg.id) && (
                              <div className="pt-2 flex flex-col gap-1.5">
                                <span className="font-mono text-[11px] text-slate-quiet uppercase">
                                  Quick Context Insertion:
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                  {(msg.suggestedFollowUps ?? DEFAULT_CONTEXT_CHIPS).map((chip) => (
                                    <button
                                      key={chip}
                                      type="button"
                                      onClick={() => handleInsertChip(msg.id, chip)}
                                      className="px-2.5 py-1.5 rounded-lg bg-surface-low text-ink-graphite text-xs hover:bg-surface-container transition-colors text-left"
                                    >
                                      {chip}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                        </div>
                      </article>
                    )
                  )}

                  {/* Shape-matched Skeleton Loader while MedGemma responds */}
                  {isGenerating && (
                    <div
                      aria-live="polite"
                      className="flex flex-col gap-1.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] text-thyme-deep font-semibold">
                          Luma Companion
                        </span>
                        <span className="font-mono text-[11px] bg-surface-container text-slate-quiet px-2 py-0.5 rounded">
                          ORGANIZING NOTES...
                        </span>
                      </div>
                      <div className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 flex flex-col gap-2.5">
                        <div className="h-4 w-5/6 rounded bg-surface-container" />
                        <div className="h-4 w-2/3 rounded bg-surface-container" />
                      </div>
                    </div>
                  )}

                  {/* Inline Error + Retry */}
                  {chatError && (
                    <div
                      role="alert"
                      className="p-4 rounded-xl bg-alert-soft/10 border border-alert-soft/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <p className="text-xs text-alert-soft font-medium leading-relaxed">
                        {chatError}
                      </p>
                      {lastFailedPayload && (
                        <button
                          type="button"
                          onClick={() => void requestModelReply(lastFailedPayload)}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-surface-paper border border-alert-soft/40 text-alert-soft text-xs font-medium flex items-center gap-1.5 self-start sm:self-center flex-shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Retry</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Tactile Archival Composer */}
            <div className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <label
                  htmlFor="conversation-composer"
                  className="text-[13px] text-ink-graphite font-medium"
                >
                  Document Observation or Clarification
                </label>
                <div className="flex items-center gap-1.5 text-slate-quiet text-xs">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Auto-saved to History</span>
                </div>
              </div>

              {showAttachNote && (
                <div className="p-2.5 rounded-lg bg-canvas-porcelain border border-hairline-sage flex items-center gap-2">
                  <label htmlFor="attach-note-input" className="sr-only">
                    Attach symptom note or context
                  </label>
                  <input
                    id="attach-note-input"
                    type="text"
                    value={attachedNote}
                    onChange={(e) => setAttachedNote(e.target.value)}
                    placeholder="Add a brief symptom tag or medication note..."
                    className="flex-1 bg-transparent text-xs text-ink-graphite placeholder:text-slate-quiet focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAttachedNote("");
                      setShowAttachNote(false);
                    }}
                    className="text-xs text-slate-quiet hover:text-ink-graphite"
                  >
                    Remove
                  </button>
                </div>
              )}

              {showVitals && (
                <div className="p-3 rounded-lg bg-canvas-porcelain border border-hairline-sage flex flex-col gap-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="vital-bp" className="font-mono text-[11px] text-slate-quiet">
                        BLOOD PRESSURE
                      </label>
                      <input
                        id="vital-bp"
                        type="text"
                        value={bpDraft}
                        onChange={(e) => {
                          setBpDraft(e.target.value);
                          setVitalsError(null);
                        }}
                        placeholder="e.g. 118/76"
                        className="px-2.5 py-1.5 rounded bg-surface-paper border border-hairline-sage text-xs font-mono text-ink-graphite"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="vital-hr" className="font-mono text-[11px] text-slate-quiet">
                        HEART RATE (BPM)
                      </label>
                      <input
                        id="vital-hr"
                        type="text"
                        value={hrDraft}
                        onChange={(e) => {
                          setHrDraft(e.target.value);
                          setVitalsError(null);
                        }}
                        placeholder="e.g. 72"
                        className="px-2.5 py-1.5 rounded bg-surface-paper border border-hairline-sage text-xs font-mono text-ink-graphite"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="vital-temp" className="font-mono text-[11px] text-slate-quiet">
                        TEMPERATURE
                      </label>
                      <input
                        id="vital-temp"
                        type="text"
                        value={tempDraft}
                        onChange={(e) => {
                          setTempDraft(e.target.value);
                          setVitalsError(null);
                        }}
                        placeholder="e.g. 98.6°F"
                        className="px-2.5 py-1.5 rounded bg-surface-paper border border-hairline-sage text-xs font-mono text-ink-graphite"
                      />
                    </div>
                  </div>
                  {vitalsError && (
                    <p role="alert" className="text-xs text-alert-soft font-medium">
                      {vitalsError}
                    </p>
                  )}
                </div>
              )}

              <div
                className={`bg-surface-low rounded-lg p-3 focus-within:bg-surface-paper focus-within:ring-1 transition-all flex flex-col gap-2.5 border ${
                  composerError
                    ? "border-alert-soft/60 focus-within:ring-alert-soft"
                    : "border-hairline-sage/70 focus-within:ring-thyme-deep"
                }`}
              >
                <textarea
                  ref={composerRef}
                  id="conversation-composer"
                  rows={3}
                  value={inputText}
                  onChange={(e) => {
                    setInputText(e.target.value);
                    setComposerError(null);
                  }}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  placeholder="Describe timing, severity (1–5), sensory shifts, or interventions tried..."
                  className="w-full bg-transparent text-ink-graphite text-base placeholder:text-slate-quiet focus:outline-none resize-none px-1"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAttachNote((prev) => !prev)}
                      aria-pressed={showAttachNote}
                      className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 ${
                        showAttachNote
                          ? "bg-thyme-tint/70 border-thyme-deep/30 text-thyme-deep"
                          : "bg-surface-paper border-hairline-sage text-slate-quiet hover:text-ink-graphite"
                      }`}
                    >
                      <Paperclip className="w-4 h-4" aria-hidden="true" />
                      <span className="hidden sm:inline">Attach note</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowVitals((prev) => !prev)}
                      aria-pressed={showVitals}
                      className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 ${
                        showVitals
                          ? "bg-thyme-tint/70 border-thyme-deep/30 text-thyme-deep"
                          : "bg-surface-paper border-hairline-sage text-slate-quiet hover:text-ink-graphite"
                      }`}
                    >
                      <Activity className="w-4 h-4" aria-hidden="true" />
                      <span className="hidden sm:inline">Quick Vitals</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-slate-quiet hidden md:inline">
                      Ctrl + Enter to send
                    </span>
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => void handleSendMessage()}
                      className="min-h-[44px] px-4 bg-thyme-deep hover:bg-thyme-hover text-white rounded-[10px] text-sm font-medium transition-all active:translate-y-px flex items-center gap-1.5 disabled:opacity-70"
                    >
                      <span>{isGenerating ? "Thinking..." : "Send Update"}</span>
                      <ArrowUp className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {composerError && (
                <p role="alert" className="text-xs text-alert-soft font-medium px-1">
                  {composerError}
                </p>
              )}

              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-xs text-slate-quiet">
                  {clinicianName.trim()
                    ? `Prepared for ${clinicianName.trim()}`
                    : "Prepared for your personal clinical summary"}
                </span>
              </div>
            </div>
            <div ref={chatBottomRef} aria-hidden="true" />
          </section>

          {/* Companion Side Panel (4 cols) */}
          <aside className="lg:col-span-4 flex flex-col gap-6 min-w-0">
            {/* 1. Clinical Intake Synthesis */}
            <section
              aria-labelledby="synthesis-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Stethoscope className="w-5 h-5 text-thyme-deep flex-shrink-0" aria-hidden="true" />
                  <h2 id="synthesis-heading" className="text-lg font-semibold text-ink-graphite">
                    Clinical Intake Synthesis
                  </h2>
                </div>
                <span className="font-mono text-[11px] bg-surface-container text-slate-quiet px-2 py-0.5 rounded">
                  AUTO-SYNCED
                </span>
              </div>

              <p className="text-sm text-slate-quiet leading-relaxed">
                Structured notes extracted from your conversation that you can refine for your clinician.
              </p>

              <div className="h-px w-full bg-hairline-sage" />

              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <span className="font-mono text-xs text-slate-quiet uppercase">
                    Captured Indicators
                  </span>
                  {indicators.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {indicators.map((ind) => (
                        <span
                          key={ind}
                          className="text-xs bg-surface-low border border-hairline-sage/70 text-ink-graphite px-2.5 py-1 rounded flex items-center gap-1.5"
                        >
                          <span>{ind}</span>
                          {isEditingSynthesis && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = indicators.filter((item) => item !== ind);
                                setIndicators(next);
                                void persistSynthesis(next, triggersText, onsetText);
                              }}
                              aria-label={`Remove ${ind}`}
                              className="text-slate-quiet hover:text-alert-soft"
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-sm text-slate-quiet">No indicators added yet.</span>
                  )}
                  {isEditingSynthesis && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        aria-label="Add indicator"
                        value={newIndicator}
                        onChange={(e) => setNewIndicator(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddIndicator();
                          }
                        }}
                        placeholder="Add indicator..."
                        className="flex-1 min-h-[36px] px-2.5 py-1 rounded bg-surface-low border border-hairline-sage text-xs text-ink-graphite"
                      />
                      <button
                        type="button"
                        onClick={handleAddIndicator}
                        className="min-h-[36px] px-3 rounded bg-thyme-deep text-white text-xs font-medium"
                      >
                        Add
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <span className="font-mono text-xs text-slate-quiet uppercase">
                    Identified Correlates &amp; Triggers
                  </span>
                  {isEditingSynthesis ? (
                    <input
                      type="text"
                      aria-label="Identified correlates and triggers"
                      value={triggersText}
                      onChange={(e) => setTriggersText(e.target.value)}
                      onBlur={() => void persistSynthesis(indicators, triggersText, onsetText)}
                      placeholder="e.g. Screen hours, poor sleep, stress..."
                      className="min-h-[38px] px-2.5 py-1.5 rounded bg-surface-low border border-hairline-sage text-sm text-ink-graphite"
                    />
                  ) : (
                    <p className="text-sm text-ink-graphite">
                      {triggersText.trim() || (
                        <span className="text-slate-quiet">Not yet specified</span>
                      )}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <span className="font-mono text-xs text-slate-quiet uppercase">
                    Onset &amp; Trajectory
                  </span>
                  {isEditingSynthesis ? (
                    <input
                      type="text"
                      aria-label="Onset and trajectory"
                      value={onsetText}
                      onChange={(e) => setOnsetText(e.target.value)}
                      onBlur={() => void persistSynthesis(indicators, triggersText, onsetText)}
                      placeholder="e.g. Started 2 days ago, milder in morning"
                      className="min-h-[38px] px-2.5 py-1.5 rounded bg-surface-low border border-hairline-sage text-sm font-mono text-ink-graphite"
                    />
                  ) : (
                    <p className="font-mono text-sm text-ink-graphite">
                      {onsetText.trim() || (
                        <span className="font-sans text-slate-quiet">Not yet specified</span>
                      )}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <span className="font-mono text-xs text-slate-quiet uppercase">
                    Red Flag Screen
                  </span>
                  <div
                    className={`flex items-center gap-1.5 pt-0.5 text-sm font-medium ${
                      urgentFlagged ? "text-alert-soft" : "text-thyme-deep"
                    }`}
                  >
                    {urgentFlagged ? (
                      <>
                        <AlertTriangle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                        <span>Urgent symptoms mentioned — seek immediate care</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                        <span>No urgent red-flag terms logged in session</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 bg-surface-low rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-slate-quiet" aria-hidden="true" />
                  <span className="text-xs text-ink-graphite">Synced draft</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingSynthesis) {
                      void persistSynthesis(indicators, triggersText, onsetText);
                    }
                    setIsEditingSynthesis((prev) => !prev);
                  }}
                  className="text-xs font-medium text-thyme-deep hover:underline"
                >
                  {isEditingSynthesis ? "Done editing" : "Edit draft"}
                </button>
              </div>
            </section>

            {/* 2. Consultation Agenda */}
            <section
              aria-labelledby="agenda-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="w-5 h-5 text-thyme-deep flex-shrink-0" aria-hidden="true" />
                  <h2 id="agenda-heading" className="text-lg font-semibold text-ink-graphite">
                    {clinicianName.trim() ? `Agenda for ${clinicianName.trim()}` : "Consultation Agenda"}
                  </h2>
                </div>
                <span className="font-mono text-xs text-slate-quiet">
                  {agenda.length} QUEUED
                </span>
              </div>

              <p className="text-sm text-slate-quiet leading-relaxed">
                Questions or topics you want to bring to your upcoming consultation.
              </p>

              {agenda.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {agenda.map((item) => {
                    const isHighlighted = recentlyAddedAgendaIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`flex items-start justify-between gap-2 p-3 rounded-lg transition-colors border ${
                          isHighlighted
                            ? "bg-thyme-tint/45 border-thyme-deep/40"
                            : "bg-surface-low border-transparent hover:bg-surface-container/70"
                        }`}
                      >
                        <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={() => void handleToggleAgenda(item.id)}
                            className="mt-1 h-4 w-4 rounded accent-thyme-deep cursor-pointer"
                          />
                          <div className="flex flex-col min-w-0">
                            <span
                              className={`text-sm text-ink-graphite ${
                                item.checked ? "font-medium" : "line-through opacity-70"
                              }`}
                            >
                              {item.text}
                            </span>
                            <span className="font-mono text-xs text-slate-quiet">{item.meta}</span>
                          </div>
                        </label>
                        <button
                          type="button"
                          onClick={() => void handleDeleteAgenda(item.id)}
                          aria-label={`Remove ${item.text}`}
                          className="text-slate-quiet hover:text-alert-soft p-1 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-canvas-porcelain border border-hairline-sage/70 text-xs text-slate-quiet">
                  No agenda items queued yet.
                </div>
              )}

              {isAddingAgenda ? (
                <div className="flex flex-col gap-2">
                  <label htmlFor="agenda-input" className="sr-only">
                    Add custom question for consultation
                  </label>
                  <input
                    id="agenda-input"
                    type="text"
                    value={agendaDraft}
                    onChange={(e) => setAgendaDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void handleAddAgendaItem();
                      }
                    }}
                    placeholder="Enter question for your clinician..."
                    autoFocus
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface-low border border-hairline-sage text-sm text-ink-graphite"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingAgenda(false);
                        setAgendaDraft("");
                      }}
                      className="px-3 py-1.5 text-xs text-slate-quiet hover:text-ink-graphite"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAddAgendaItem()}
                      className="px-4 py-1.5 rounded-lg bg-thyme-deep text-white text-xs font-medium"
                    >
                      Save Question
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAddingAgenda(true)}
                  className="min-h-[44px] w-full bg-surface-low hover:bg-surface-container text-ink-graphite rounded-[10px] text-[13px] font-medium transition-colors flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add Custom Question</span>
                </button>
              )}
            </section>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
