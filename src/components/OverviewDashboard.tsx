"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  Download,
  ShieldCheck,
  Plus,
  Check,
  CheckCircle2,
  FileEdit,
  ArrowRight,
  Stethoscope,
  Lock,
  TrendingUp,
  History,
  ChevronRight,
  ChevronDown,
  ClipboardList,
  Clock,
  CalendarClock,
  Cloud,
  Trash2,
  User,
} from "lucide-react";
import { AppShell } from "./AppShell";
import { PatternsChart, type ChartEntry } from "./PatternsChart";
import { useLumaSession } from "@/context/SessionContext";
import { useToast } from "@/context/ToastContext";
import { createClient } from "@/lib/supabase/client";
import { formatDateTimeParts } from "@/lib/dateFormat";

interface SymptomTag {
  id: string;
  label: string;
  value: string;
  isClear?: boolean;
}

const SYMPTOM_TAGS: SymptomTag[] = [
  { id: "headache", label: "Mild headache", value: "Mild headache" },
  { id: "fatigue", label: "Fatigue", value: "Fatigue" },
  { id: "sleep", label: "Sleep disruption", value: "Sleep disruption" },
  { id: "sinus", label: "Sinus pressure", value: "Sinus pressure" },
  { id: "neck", label: "Neck stiffness", value: "Neck stiffness" },
  { id: "clear", label: "All clear & energetic", value: "Clear / Well", isClear: true },
];

interface CheckInRecord {
  id: string;
  timestampLabel: string;
  shortDate: string;
  shortTime: string;
  tags: string[];
  note: string;
  intensity: number;
  sleepHours: string;
}

interface ChecklistItem {
  id: string;
  text: string;
  meta: string;
  checked: boolean;
}

interface ScheduledCheck {
  id?: string;
  title: string;
  dateTime: string;
  notes: string;
}

export function OverviewDashboard() {
  const {
    userId,
    isSupabaseReady,
    preferredName: sessionName,
    setPreferredName: setSessionName,
    clinicianName: sessionClinician,
    setClinicianName: setSessionClinician,
  } = useLumaSession();

  const { toast } = useToast();
  const [userName, setUserNameLocal] = useState(sessionName);
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");

  const [clinicianName, setClinicianNameLocal] = useState(sessionClinician);
  const [isEditingClinician, setIsEditingClinician] = useState(false);
  const [clinicianDraft, setClinicianDraft] = useState("");

  useEffect(() => {
    setUserNameLocal(sessionName);
  }, [sessionName]);

  useEffect(() => {
    setClinicianNameLocal(sessionClinician);
  }, [sessionClinician]);

  const setUserName = (name: string) => {
    setUserNameLocal(name);
    setSessionName(name);
  };

  const setClinicianName = (name: string) => {
    setClinicianNameLocal(name);
    setSessionClinician(name);
  };

  // Quick check-in form state
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [symptomInput, setSymptomInput] = useState("");
  const [intensity, setIntensity] = useState<number>(2);
  const [sleepHours, setSleepHours] = useState("");
  const [justLogged, setJustLogged] = useState(false);
  const [checkInError, setCheckInError] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // User check-ins
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>([]);
  const [expandedArchiveId, setExpandedArchiveId] = useState<string | null>(null);
  const [showAllArchiveDetails, setShowAllArchiveDetails] = useState(false);

  // Clinician questions
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [newNoteText, setNewNoteText] = useState("");

  // Scheduled micro-check
  const [scheduledCheck, setScheduledCheck] = useState<ScheduledCheck | null>(null);
  const [isEditingSchedule, setIsEditingSchedule] = useState(false);
  const [scheduleTitleDraft, setScheduleTitleDraft] = useState("Follow-up Check-in");
  const [scheduleTimeDraft, setScheduleTimeDraft] = useState("Tomorrow at 9:00 AM");
  const [scheduleNotesDraft, setScheduleNotesDraft] = useState(
    "2-minute status follow-up on symptom progression."
  );

  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [nowFormatted, setNowFormatted] = useState<{
    full: string;
    shortDate: string;
    shortTime: string;
  } | null>(null);

  useEffect(() => {
    setNowFormatted(formatDateTimeParts(new Date()));
  }, []);

  // Load persisted data from Supabase when signed in
  useEffect(() => {
    const supabase = createClient();
    if (!supabase || !userId) return;

    let active = true;

    async function loadDashboardData() {
      if (!supabase) return;
      const [checkInsRes, questionsRes, microRes] = await Promise.all([
        supabase
          .from("check_ins")
          .select("id, tags, note, intensity, sleep_hours, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("clinician_questions")
          .select("id, text, source, checked")
          .eq("user_id", userId)
          .order("created_at", { ascending: true }),
        supabase
          .from("scheduled_micro_checks")
          .select("id, title, scheduled_label, notes")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      if (!active) return;

      if (checkInsRes.data) {
        setCheckIns(
          checkInsRes.data.map((row) => {
            const stamp = formatDateTimeParts(row.created_at);
            return {
              id: row.id,
              timestampLabel: stamp.full,
              shortDate: stamp.shortDate,
              shortTime: stamp.shortTime,
              tags: row.tags ?? [],
              note: row.note,
              intensity: row.intensity,
              sleepHours: row.sleep_hours ?? "",
            };
          })
        );
      }

      if (questionsRes.data) {
        setChecklist(
          questionsRes.data.map((q) => ({
            id: q.id,
            text: q.text,
            meta: q.source,
            checked: q.checked,
          }))
        );
      }

      if (microRes.data) {
        setScheduledCheck({
          id: microRes.data.id,
          title: microRes.data.title,
          dateTime: microRes.data.scheduled_label,
          notes: microRes.data.notes,
        });
      }
      if (active) {
        setHasLoadedOnce(true);
      }
    }

    void loadDashboardData();

    const syncMicroCheck = () => {
      void loadDashboardData();
    };
    window.addEventListener("luma:reminders-updated", syncMicroCheck);

    return () => {
      active = false;
      window.removeEventListener("luma:reminders-updated", syncMicroCheck);
    };
  }, [userId]);

  const latestCheckIn = checkIns[0] ?? null;

  const chartEntries: ChartEntry[] = useMemo(() => {
    return [...checkIns].reverse().map((entry) => ({
      id: entry.id,
      dateLabel: entry.shortDate,
      intensity: entry.intensity,
      sleepHours: entry.sleepHours,
      note: entry.note,
    }));
  }, [checkIns]);

  const metrics = useMemo(() => {
    if (checkIns.length === 0) {
      return {
        avgIntensity: "—",
        episodes: "0",
        avgSleep: "—",
        peakIntensity: "—",
      };
    }
    const sum = checkIns.reduce((acc, item) => acc + item.intensity, 0);
    const avg = (sum / checkIns.length).toFixed(1);
    const peak = Math.max(...checkIns.map((item) => item.intensity));
    const sleepNums = checkIns
      .map((item) => parseFloat(item.sleepHours))
      .filter((val) => !Number.isNaN(val) && val > 0);
    const avgSleep =
      sleepNums.length > 0
        ? `${(sleepNums.reduce((a, b) => a + b, 0) / sleepNums.length).toFixed(1)}h`
        : "—";
    return {
      avgIntensity: `${avg} / 5.0`,
      episodes: `${checkIns.length} ${checkIns.length === 1 ? "entry" : "entries"}`,
      avgSleep,
      peakIntensity: `${peak} / 5`,
    };
  }, [checkIns]);

  const showSkeleton = Boolean(isSupabaseReady && userId && !hasLoadedOnce);

  const handleToggleTag = (tag: SymptomTag) => {
    setCheckInError(null);
    const isAlreadySelected = selectedTags.includes(tag.value);
    if (isAlreadySelected) {
      setSelectedTags((prev) => prev.filter((item) => item !== tag.value));
    } else {
      setSelectedTags((prev) => [...prev, tag.value]);
      setSymptomInput((prev) => {
        if (prev.includes(tag.value)) return prev;
        return prev.trim() ? `${prev.trim()}, ${tag.value}` : tag.value;
      });
    }
  };

  const handleLogCheckIn = async () => {
    const trimmed = symptomInput.trim();
    if (!trimmed && selectedTags.length === 0) {
      setCheckInError("Add a brief symptom note or select at least one tag above.");
      inputRef.current?.focus();
      return;
    }

    const sleepVal = sleepHours.trim();
    if (sleepVal) {
      const parsedSleep = Number(sleepVal);
      if (Number.isNaN(parsedSleep) || parsedSleep < 0 || parsedSleep > 24) {
        setCheckInError("Sleep hours should be between 0 and 24.");
        return;
      }
    }

    setCheckInError(null);

    const noteText = trimmed || selectedTags.join(", ");
    const tagsToSave = selectedTags.length > 0 ? selectedTags : ["Self-reported note"];

    let createdId = `entry-${Date.now()}`;
    let stamp = formatDateTimeParts(new Date());

    const supabase = createClient();
    if (supabase && userId) {
      const { data } = await supabase
        .from("check_ins")
        .insert({
          user_id: userId,
          tags: tagsToSave,
          note: noteText,
          intensity,
          sleep_hours: sleepVal,
        })
        .select("id, created_at")
        .single();

      if (data) {
        createdId = data.id;
        stamp = formatDateTimeParts(data.created_at);
      }
    }

    const newRecord: CheckInRecord = {
      id: createdId,
      timestampLabel: stamp.full,
      shortDate: stamp.shortDate,
      shortTime: stamp.shortTime,
      tags: tagsToSave,
      note: noteText,
      intensity,
      sleepHours: sleepVal,
    };

    setCheckIns((prev) => [newRecord, ...prev]);
    setSymptomInput("");
    setSelectedTags([]);
    setSleepHours("");
    setJustLogged(true);
    setTimeout(() => setJustLogged(false), 2000);
    toast({
      title: "Check-in logged",
      description: `Intensity ${intensity}/5 recorded in your journal.`,
      tone: "success",
    });
  };

  const handleRemoveCheckIn = async (id: string) => {
    const removed = checkIns.find((item) => item.id === id);
    setCheckIns((prev) => prev.filter((item) => item.id !== id));
    const supabase = createClient();
    if (supabase && userId) {
      await supabase.from("check_ins").delete().eq("id", id).eq("user_id", userId);
    }
    if (removed) {
      toast({
        title: "Check-in deleted",
        tone: "info",
        actionLabel: "Undo",
        onAction: async () => {
          let restoredId = removed.id;
          if (supabase && userId) {
            const { data } = await supabase
              .from("check_ins")
              .insert({
                user_id: userId,
                tags: removed.tags,
                note: removed.note,
                intensity: removed.intensity,
                sleep_hours: removed.sleepHours,
              })
              .select("id")
              .single();
            if (data) restoredId = data.id;
          }
          setCheckIns((prev) => [{ ...removed, id: restoredId }, ...prev]);
        },
      });
    }
  };

  const handleToggleChecklist = async (id: string) => {
    const target = checklist.find((item) => item.id === id);
    if (!target) return;
    const nextChecked = !target.checked;

    setChecklist((prev) =>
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

  const handleDeleteChecklist = async (id: string) => {
    const removed = checklist.find((item) => item.id === id);
    setChecklist((prev) => prev.filter((item) => item.id !== id));
    const supabase = createClient();
    if (supabase && userId) {
      await supabase.from("clinician_questions").delete().eq("id", id).eq("user_id", userId);
    }
    if (removed) {
      toast({
        title: "Discussion note removed",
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
          setChecklist((prev) => [...prev, { ...removed, id: restoredId }]);
        },
      });
    }
  };

  const handleSaveNote = async () => {
    const trimmed = newNoteText.trim();
    if (!trimmed) return;

    let id = `q-${Date.now()}`;
    const meta = "Added from Overview";

    const supabase = createClient();
    if (supabase && userId) {
      const { data } = await supabase
        .from("clinician_questions")
        .insert({
          user_id: userId,
          text: trimmed,
          source: meta,
          checked: false,
        })
        .select("id")
        .single();

      if (data) id = data.id;
    }

    setChecklist((prev) => [
      ...prev,
      {
        id,
        text: trimmed,
        meta,
        checked: false,
      },
    ]);
    setNewNoteText("");
    setIsAddingNote(false);
  };

  const handleSaveSchedule = async () => {
    if (!scheduleTitleDraft.trim() || !scheduleTimeDraft.trim()) {
      setScheduleError("Please enter both a reminder title and date/time.");
      return;
    }
    setScheduleError(null);
    const title = scheduleTitleDraft.trim();
    const dateTime = scheduleTimeDraft.trim();
    const notes = scheduleNotesDraft.trim();

    let savedId = scheduledCheck?.id;

    const supabase = createClient();
    if (supabase && userId) {
      await supabase.from("scheduled_micro_checks").delete().eq("user_id", userId);
      const { data } = await supabase
        .from("scheduled_micro_checks")
        .insert({
          user_id: userId,
          title,
          scheduled_label: dateTime,
          notes,
        })
        .select("id")
        .single();

      if (data) savedId = data.id;
    }

    setScheduledCheck({ id: savedId, title, dateTime, notes });
    setIsEditingSchedule(false);
    window.dispatchEvent(new CustomEvent("luma:reminders-updated"));
    toast({
      title: "Follow-up reminder scheduled",
      description: `${title} · ${dateTime}`,
      tone: "success",
    });
  };

  const handleClearSchedule = async () => {
    setScheduledCheck(null);
    const supabase = createClient();
    if (supabase && userId) {
      await supabase.from("scheduled_micro_checks").delete().eq("user_id", userId);
    }
    window.dispatchEvent(new CustomEvent("luma:reminders-updated"));
    toast({ title: "Reminder cleared", tone: "info" });
  };

  const handleExportSummary = () => {
    const generatedStamp = nowFormatted?.full ?? formatDateTimeParts(new Date()).full;
    const lines = [
      "LUMA CLINICAL FIELD JOURNAL — PERSONAL SUMMARY",
      `Name: ${userName.trim() || "Not specified"}`,
      `Clinician: ${clinicianName.trim() || "Not specified"}`,
      `Generated: ${generatedStamp}`,
      "Disclaimer: General information for clinician discussion, not a diagnostic verdict.",
      "",
      "LOGGED CHECK-INS:",
      ...(checkIns.length > 0
        ? checkIns.map(
            (c) =>
              `- [${c.timestampLabel}] Intensity ${c.intensity}/5${
                c.sleepHours ? ` | Sleep ${c.sleepHours}h` : ""
              } | Tags: ${c.tags.join(", ")} | Note: ${c.note}`
          )
        : ["- No check-ins logged yet."]),
      "",
      "QUESTIONS FOR CLINICIAN:",
      ...(checklist.length > 0
        ? checklist.map((q) => `- [${q.checked ? "x" : " "}] ${q.text}`)
        : ["- No discussion questions added yet."]),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "luma-field-journal-summary.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportStatus("Summary downloaded");
    setTimeout(() => setExportStatus(null), 2500);
  };

  return (
    <AppShell userName={userName} activeRoute="overview">
      <div className="max-w-[1360px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Top Greeting & Clinical Journal Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-1">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-slate-quiet tracking-wider uppercase">
                Field Observation · {isSupabaseReady && userId ? "Synced Vault" : "Private Session"}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-thyme-deep inline-block" aria-hidden="true" />
              <span className="font-mono text-xs text-thyme-deep font-medium">
                Ready for Entry
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="text-[clamp(1.625rem,2.4vw,2rem)] leading-tight font-semibold text-ink-graphite tracking-tight">
                {userName.trim() ? `Good morning, ${userName.trim()}.` : "Personal Health Journal"}
              </h1>
              {!isEditingName && (
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(userName);
                    setIsEditingName(true);
                  }}
                  className="text-xs font-medium text-thyme-deep hover:underline flex items-center gap-1"
                >
                  <User className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{userName.trim() ? "Edit name" : "Add your name"}</span>
                </button>
              )}
            </div>

            {isEditingName && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <label htmlFor="user-name-input" className="sr-only">
                  Your name
                </label>
                <input
                  id="user-name-input"
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setUserName(nameDraft.trim());
                      setIsEditingName(false);
                    }
                  }}
                  placeholder="Enter your name..."
                  autoFocus
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface-paper border border-hairline-sage text-sm text-ink-graphite"
                />
                <button
                  type="button"
                  onClick={() => {
                    setUserName(nameDraft.trim());
                    setIsEditingName(false);
                  }}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-thyme-deep text-white text-xs font-medium"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingName(false)}
                  className="min-h-[38px] px-2.5 py-1.5 text-xs text-slate-quiet hover:text-ink-graphite"
                >
                  Cancel
                </button>
              </div>
            )}

            <p className="text-sm text-slate-quiet">
              Organize your symptoms, track patterns over time, and prepare notes for your clinician.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-surface-paper border border-hairline-sage/80 px-3.5 py-2 rounded-lg flex items-center gap-2 min-h-[44px]">
              <Calendar className="w-4 h-4 text-slate-quiet" aria-hidden="true" />
              <span className="font-mono text-xs text-ink-graphite font-medium">
                {nowFormatted ? nowFormatted.full : "Today"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleExportSummary}
              className="bg-surface-paper border border-hairline-sage/80 text-slate-quiet hover:text-ink-graphite hover:bg-surface-low px-3.5 py-2 min-h-[44px] rounded-[10px] transition-all active:translate-y-px flex items-center gap-1.5 text-[13px] font-medium"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{exportStatus ?? "Export Summary"}</span>
            </button>
          </div>
        </section>

        {/* Clinical Baseline Notice Banner */}
        <section
          aria-label="Clinical baseline safety notice"
          className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 flex items-start gap-4"
        >
          <div className="w-1.5 self-stretch rounded-full bg-alert-soft flex-shrink-0" aria-hidden="true" />
          <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-alert-soft mt-0.5 flex-shrink-0" aria-hidden="true" />
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-ink-graphite">
                  Clinical Baseline Notice
                </span>
                <p className="text-sm text-slate-quiet leading-relaxed">
                  Luma synthesizes symptom notes for personal reference. If experiencing sudden vision loss, severe chest pain, or trauma, contact emergency services (911) immediately.
                </p>
              </div>
            </div>
            <span className="font-mono text-xs px-2.5 py-1 rounded bg-surface-container text-slate-quiet whitespace-nowrap self-start sm:self-center">
              Prot-9A Active
            </span>
          </div>
        </section>

        {/* Quick Check-in Interactive Strip */}
        <section
          aria-labelledby="checkin-heading"
          className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 lg:p-6"
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-thyme-deep flex-shrink-0" aria-hidden="true" />
                <h2 id="checkin-heading" className="text-lg font-semibold text-ink-graphite tracking-tight">
                  How are you feeling today?
                </h2>
              </div>
              <span className="font-mono text-xs text-slate-quiet">
                Subjective Entry Module · Self-Administered
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1" role="group" aria-label="Quick symptom tags">
              {SYMPTOM_TAGS.map((tag) => {
                const isSelected = selectedTags.includes(tag.value);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleToggleTag(tag)}
                    className={`px-3.5 py-2 min-h-[40px] rounded-lg text-[13px] font-medium transition-colors flex items-center gap-1.5 border ${
                      isSelected
                        ? "bg-thyme-selected/70 text-thyme-selected-text border-thyme-deep/30"
                        : "bg-canvas-porcelain text-slate-quiet border-hairline-sage/80 hover:bg-surface-container hover:text-ink-graphite"
                    }`}
                  >
                    {isSelected ? (
                      <CheckCircle2 className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                    ) : tag.isClear ? (
                      <Check className="w-4 h-4 opacity-75 flex-shrink-0" aria-hidden="true" />
                    ) : (
                      <Plus className="w-4 h-4 opacity-75 flex-shrink-0" aria-hidden="true" />
                    )}
                    <span>{tag.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-quiet">
              <div className="flex items-center gap-2">
                <span className="font-mono uppercase tracking-wide">Intensity (1–5):</span>
                <div className="flex items-center gap-1" role="group" aria-label="Symptom intensity scale 1 to 5">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setIntensity(level)}
                      aria-pressed={intensity === level}
                      className={`w-8 h-8 rounded-lg font-mono text-xs font-medium border transition-colors ${
                        intensity === level
                          ? level >= 4
                            ? "bg-alert-soft text-white border-alert-soft"
                            : "bg-thyme-deep text-white border-thyme-deep"
                          : "bg-canvas-porcelain text-slate-quiet border-hairline-sage hover:text-ink-graphite"
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="sleep-hours-input" className="font-mono uppercase tracking-wide">
                  Sleep (hrs):
                </label>
                <input
                  id="sleep-hours-input"
                  type="number"
                  min="0"
                  max="24"
                  step="0.5"
                  value={sleepHours}
                  onChange={(e) => {
                    setSleepHours(e.target.value);
                    setCheckInError(null);
                  }}
                  placeholder="e.g. 7.5"
                  className="w-24 min-h-[34px] px-2.5 py-1 rounded-lg bg-surface-low border border-hairline-sage text-ink-graphite font-mono text-xs focus:bg-surface-paper focus:border-thyme-deep"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <div className="relative flex-1">
                <label htmlFor="symptom-input" className="sr-only">
                  Describe symptoms, hydration, or medication changes in your own words
                </label>
                <FileEdit
                  className="w-[18px] h-[18px] text-slate-quiet absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={inputRef}
                  id="symptom-input"
                  type="text"
                  value={symptomInput}
                  onChange={(e) => {
                    setSymptomInput(e.target.value);
                    setCheckInError(null);
                  }}
                  aria-invalid={Boolean(checkInError)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleLogCheckIn();
                    }
                  }}
                  placeholder="Describe symptoms, hydration, or medication changes in your own words..."
                  className={`w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-[10px] bg-surface-low border text-ink-graphite text-sm placeholder:text-slate-quiet focus:bg-surface-paper transition-colors ${
                    checkInError
                      ? "border-alert-soft/60 focus:border-alert-soft"
                      : "border-hairline-sage/70 focus:border-thyme-deep"
                  }`}
                />
              </div>

              <button
                type="button"
                onClick={() => void handleLogCheckIn()}
                className="min-h-[44px] px-5 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium transition-all active:translate-y-px flex items-center justify-center gap-2 flex-shrink-0"
              >
                {justLogged ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Check-in Logged</span>
                  </>
                ) : (
                  <>
                    <span>Log check-in</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
            {checkInError && (
              <p role="alert" className="text-xs text-alert-soft font-medium">
                {checkInError}
              </p>
            )}
          </div>
        </section>

        {/* Editorial Asymmetric Grid (8 cols Main : 4 cols Side) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* MAIN COLUMN (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-6 min-w-0">
            {/* 1. Recent Check-in Summary Card */}
            <section
              aria-labelledby="recent-checkin-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-hairline-sage/60">
                <div className="flex items-center gap-3">
                  <span className="p-2 rounded-lg bg-surface-container text-thyme-deep flex items-center justify-center flex-shrink-0">
                    <Stethoscope className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <h2 id="recent-checkin-heading" className="text-lg font-semibold text-ink-graphite">
                      Recent Check-in
                    </h2>
                    <span className="font-mono text-xs text-slate-quiet">
                      {latestCheckIn ? latestCheckIn.timestampLabel : "No check-ins recorded yet"}
                    </span>
                  </div>
                </div>

                {latestCheckIn && (
                  <span className="px-3 py-1 rounded-full bg-thyme-tint/80 text-ink-graphite font-mono text-xs flex items-center gap-1.5 self-start sm:self-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-thyme-deep" aria-hidden="true" />
                    <span>Intensity {latestCheckIn.intensity}/5</span>
                  </span>
                )}
              </div>

              {showSkeleton ? (
                <div className="flex flex-col gap-3 py-1" aria-busy="true" aria-label="Loading recent check-in">
                  <div className="flex gap-2">
                    <div className="h-7 w-24 rounded-md bg-surface-container animate-pulse" />
                    <div className="h-7 w-28 rounded-md bg-surface-container animate-pulse" />
                  </div>
                  <div className="h-20 w-full rounded-lg bg-surface-container animate-pulse" />
                </div>
              ) : latestCheckIn ? (
                <>
                  <div className="flex flex-col gap-2">
                    <span className="font-mono text-xs text-slate-quiet uppercase tracking-wide">
                      Logged Symptoms &amp; Tags
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {latestCheckIn.tags.map((tag) => (
                        <span
                          key={tag}
                          className="px-3 py-1 rounded-md bg-surface-container text-ink-graphite text-sm"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-lg bg-canvas-porcelain border border-hairline-sage/70 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs text-slate-quiet uppercase tracking-wide">
                        Subjective Note
                      </span>
                      {latestCheckIn.sleepHours && (
                        <span className="font-mono text-xs text-slate-quiet">
                          Sleep logged: {latestCheckIn.sleepHours}h
                        </span>
                      )}
                    </div>
                    <blockquote className="text-base text-ink-graphite leading-relaxed">
                      “{latestCheckIn.note}”
                    </blockquote>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-1.5 text-slate-quiet font-mono text-xs">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isSupabaseReady && userId
                          ? "Saved to your private Supabase vault"
                          : "Stored in current session only"}
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-5 rounded-lg bg-canvas-porcelain border border-hairline-sage/70 flex flex-col gap-2">
                  <p className="text-sm text-ink-graphite font-medium">
                    Your recent check-in summary will appear here.
                  </p>
                  <p className="text-sm text-slate-quiet leading-relaxed">
                    Select any symptom tags above or describe how you are feeling in your own words, then choose <strong className="font-medium text-ink-graphite">Log check-in</strong> to record your first entry.
                  </p>
                </div>
              )}
            </section>

            {/* 2. Patterns Over Time Visualization */}
            <section
              aria-labelledby="patterns-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 id="patterns-heading" className="text-lg font-semibold text-ink-graphite">
                      Patterns Over Time
                    </h2>
                    <span className="font-mono text-xs px-2 py-0.5 bg-surface-container rounded text-slate-quiet">
                      Check-in Log
                    </span>
                  </div>
                  <p className="text-sm text-slate-quiet">
                    Symptom intensity &amp; sleep context from your logged entries
                  </p>
                </div>

                <div className="flex items-center gap-4 font-mono text-xs text-slate-quiet">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-thyme-deep" aria-hidden="true" />
                    <span>Intensity (1–5)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-alert-soft" aria-hidden="true" />
                    <span>Elevated (4–5)</span>
                  </div>
                </div>
              </div>

              <div className="w-full bg-canvas-porcelain border border-hairline-sage/70 p-4 rounded-xl flex flex-col gap-4">
                <PatternsChart entries={chartEntries} />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-hairline-sage">
                  <div className="flex flex-col">
                    <span className="font-mono text-[11px] text-slate-quiet">AVG INTENSITY</span>
                    <span className="font-mono text-[15px] font-medium text-ink-graphite">
                      {metrics.avgIntensity}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-mono text-[11px] text-slate-quiet">ENTRIES LOGGED</span>
                    <span className="font-mono text-[15px] font-medium text-ink-graphite">
                      {metrics.episodes}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-mono text-[11px] text-slate-quiet">AVG SLEEP</span>
                    <span className="font-mono text-[15px] font-medium text-ink-graphite">
                      {metrics.avgSleep}
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-mono text-[11px] text-slate-quiet">PEAK INTENSITY</span>
                    <span className="font-mono text-[15px] font-medium text-ink-graphite">
                      {metrics.peakIntensity}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 bg-surface-low p-3 rounded-lg">
                <TrendingUp className="w-[18px] h-[18px] text-thyme-deep mt-0.5 flex-shrink-0" aria-hidden="true" />
                <p className="text-sm text-ink-graphite leading-relaxed">
                  {checkIns.length > 0
                    ? `Tracking ${checkIns.length} logged ${
                        checkIns.length === 1 ? "entry" : "entries"
                      }. Continue logging to spot recurring triggers or sleep correlations.`
                    : "Pattern observations will summarize your logged symptom intensity and sleep hours once you add entries."}
                </p>
              </div>
            </section>

            {/* 3. Recent Archival Entries Timeline */}
            <section
              aria-labelledby="archive-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between pb-1">
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5 text-slate-quiet" aria-hidden="true" />
                  <h2 id="archive-heading" className="text-lg font-semibold text-ink-graphite">
                    Recent Archival Entries
                  </h2>
                </div>
                {checkIns.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllArchiveDetails((prev) => !prev)}
                    className="text-[13px] font-medium text-slate-quiet hover:text-ink-graphite transition-colors"
                  >
                    {showAllArchiveDetails ? "Collapse Details" : "Expand All"}
                  </button>
                )}
              </div>

              {checkIns.length > 0 ? (
                <div className="flex flex-col divide-y divide-hairline-sage">
                  {checkIns.map((entry) => {
                    const isExpanded = showAllArchiveDetails || expandedArchiveId === entry.id;
                    return (
                      <div key={entry.id} className="py-3.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedArchiveId((prev) => (prev === entry.id ? null : entry.id))
                          }
                          aria-expanded={isExpanded}
                          className="w-full flex items-start gap-4 hover:bg-canvas-porcelain/70 px-2 py-1.5 rounded-lg transition-colors text-left"
                        >
                          <div className="flex flex-col items-center flex-shrink-0 pt-0.5 w-14">
                            <span className="font-mono text-xs text-slate-quiet font-medium">
                              {entry.shortDate}
                            </span>
                            <span className="text-xs text-slate-quiet">{entry.shortTime}</span>
                          </div>
                          <div className="w-px self-stretch bg-hairline-sage my-0.5" aria-hidden="true" />
                          <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
                            <div className="flex flex-col min-w-0">
                              <span className="text-sm font-medium text-ink-graphite truncate">
                                {entry.note}
                              </span>
                              <span className="text-sm text-slate-quiet truncate">
                                {entry.tags.join(" · ")}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface-container text-slate-quiet">
                                {entry.intensity}/5
                              </span>
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4 text-slate-quiet" aria-hidden="true" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-slate-quiet" aria-hidden="true" />
                              )}
                            </div>
                          </div>
                        </button>
                        {isExpanded && (
                          <div className="mt-2 ml-[74px] mr-2 p-3 rounded-lg bg-canvas-porcelain border border-hairline-sage/70 text-sm text-slate-quiet flex items-center justify-between gap-3">
                            <span>
                              Recorded {entry.timestampLabel}
                              {entry.sleepHours ? ` · Sleep: ${entry.sleepHours}h` : ""}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleRemoveCheckIn(entry.id)}
                              className="text-xs text-alert-soft hover:underline flex items-center gap-1 flex-shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-4 rounded-lg bg-canvas-porcelain border border-hairline-sage/70 text-sm text-slate-quiet">
                  No entries logged yet. Each check-in you submit will be added chronologically here.
                </div>
              )}
            </section>
          </div>

          {/* SIDE COLUMN (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-6 min-w-0">
            {/* 1. Clinician Collaboration Card */}
            <section
              aria-labelledby="questions-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 rounded-lg bg-surface-container text-ink-graphite flex items-center justify-center">
                    <ClipboardList className="w-[18px] h-[18px]" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 id="questions-heading" className="text-lg font-semibold text-ink-graphite leading-snug">
                      {clinicianName.trim()
                        ? `Questions for ${clinicianName.trim()}`
                        : "Questions for Your Clinician"}
                    </h2>
                    <span className="font-mono text-xs text-slate-quiet">
                      Consultation prep list
                    </span>
                  </div>
                </div>
                <span className="w-2 h-2 rounded-full bg-thyme-deep mt-2" aria-hidden="true" />
              </div>

              <p className="text-sm text-slate-quiet leading-relaxed">
                Keep a running list of symptoms, medication questions, or topics to discuss at your next visit.
              </p>

              {checklist.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {checklist.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2 p-3 rounded-lg bg-canvas-porcelain hover:bg-surface-low transition-colors"
                    >
                      <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => void handleToggleChecklist(item.id)}
                          className="mt-1 h-4 w-4 rounded border-hairline-sage accent-thyme-deep cursor-pointer"
                        />
                        <div className="flex flex-col min-w-0">
                          <span
                            className={`text-sm text-ink-graphite ${
                              item.checked ? "line-through opacity-70" : "font-medium"
                            }`}
                          >
                            {item.text}
                          </span>
                          <span className="font-mono text-xs text-slate-quiet">{item.meta}</span>
                        </div>
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleDeleteChecklist(item.id)}
                        aria-label={`Remove ${item.text}`}
                        className="text-slate-quiet hover:text-alert-soft p-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-canvas-porcelain border border-hairline-sage/70 text-xs text-slate-quiet">
                  No discussion notes added yet.
                </div>
              )}

              <div className="pt-1 flex flex-col gap-2">
                {isAddingNote ? (
                  <div className="flex flex-col gap-2">
                    <label htmlFor="new-note-text" className="sr-only">
                      New discussion note or question for your clinician
                    </label>
                    <input
                      id="new-note-text"
                      type="text"
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleSaveNote();
                        }
                      }}
                      placeholder="Type note or question..."
                      autoFocus
                      className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-surface-low border border-hairline-sage text-ink-graphite text-sm focus:bg-surface-paper focus:border-thyme-deep"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNote(false);
                          setNewNoteText("");
                        }}
                        className="px-3 py-1.5 min-h-[38px] text-[13px] font-medium text-slate-quiet hover:text-ink-graphite"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveNote()}
                        className="px-4 py-1.5 min-h-[38px] rounded-lg bg-thyme-deep hover:bg-thyme-hover text-white text-[13px] font-medium"
                      >
                        Save Note
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsAddingNote(true)}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-ink-graphite text-[13px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add discussion note</span>
                  </button>
                )}
              </div>
            </section>

            {/* 2. Scheduled Micro-Check Card */}
            <section
              aria-labelledby="microcheck-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-thyme-deep flex-shrink-0" aria-hidden="true" />
                  <h2 id="microcheck-heading" className="text-sm font-semibold text-ink-graphite">
                    Scheduled Micro-Check
                  </h2>
                </div>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-thyme-tint/80 text-ink-graphite">
                  {scheduledCheck ? "Scheduled" : "Unset"}
                </span>
              </div>

              {scheduledCheck && !isEditingSchedule ? (
                <>
                  <div className="p-3.5 rounded-lg bg-canvas-porcelain flex flex-col gap-1.5 border-l-2 border-thyme-deep">
                    <span className="text-[13px] font-medium text-ink-graphite">
                      {scheduledCheck.title}
                    </span>
                    <div className="flex items-center gap-1.5 text-slate-quiet font-mono text-xs">
                      <CalendarClock className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                      <span>{scheduledCheck.dateTime}</span>
                    </div>
                    {scheduledCheck.notes && (
                      <p className="text-sm text-slate-quiet pt-1 leading-relaxed">
                        {scheduledCheck.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-1 text-slate-quiet text-xs">
                    <button
                      type="button"
                      onClick={() => void handleClearSchedule()}
                      className="hover:text-alert-soft font-medium"
                    >
                      Clear reminder
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScheduleTitleDraft(scheduledCheck.title);
                        setScheduleTimeDraft(scheduledCheck.dateTime);
                        setScheduleNotesDraft(scheduledCheck.notes);
                        setIsEditingSchedule(true);
                      }}
                      className="hover:text-ink-graphite underline decoration-hairline-sage font-medium"
                    >
                      Adjust timing
                    </button>
                  </div>
                </>
              ) : isEditingSchedule ? (
                <div className="flex flex-col gap-2.5 p-3 rounded-lg bg-surface-low border border-hairline-sage">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="schedule-title" className="text-xs font-medium text-ink-graphite">
                      Reminder title
                    </label>
                    <input
                      id="schedule-title"
                      type="text"
                      value={scheduleTitleDraft}
                      onChange={(e) => setScheduleTitleDraft(e.target.value)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-surface-paper border border-hairline-sage text-xs text-ink-graphite"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="schedule-time" className="text-xs font-medium text-ink-graphite">
                      Date &amp; time
                    </label>
                    <input
                      id="schedule-time"
                      type="text"
                      value={scheduleTimeDraft}
                      onChange={(e) => setScheduleTimeDraft(e.target.value)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-surface-paper border border-hairline-sage text-xs font-mono text-ink-graphite"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="schedule-notes" className="text-xs font-medium text-ink-graphite">
                      Focus note
                    </label>
                    <input
                      id="schedule-notes"
                      type="text"
                      value={scheduleNotesDraft}
                      onChange={(e) => setScheduleNotesDraft(e.target.value)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-surface-paper border border-hairline-sage text-xs text-ink-graphite"
                    />
                  </div>
                  {scheduleError && (
                    <p role="alert" className="text-xs text-alert-soft font-medium">
                      {scheduleError}
                    </p>
                  )}
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingSchedule(false);
                        setScheduleError(null);
                      }}
                      className="px-3 py-1.5 text-xs text-slate-quiet hover:text-ink-graphite"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveSchedule()}
                      className="px-3.5 py-1.5 rounded-lg bg-thyme-deep text-white text-xs font-medium"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-slate-quiet leading-relaxed">
                    No follow-up check-in scheduled yet. Set a reminder to revisit your symptoms later.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsEditingSchedule(true)}
                    className="w-full min-h-[44px] py-2 px-4 rounded-[10px] bg-surface-container hover:bg-surface-container-high text-ink-graphite text-[13px] font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Schedule check-in</span>
                  </button>
                </div>
              )}
            </section>

            {/* 3. Journal Status Card */}
            <section
              aria-labelledby="sync-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <h2 id="sync-heading" className="text-lg font-semibold text-ink-graphite">
                  Journal Status
                </h2>
                <Cloud className="w-[18px] h-[18px] text-slate-quiet" aria-hidden="true" />
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-quiet">Storage Mode</span>
                  <span className="font-mono text-xs text-ink-graphite font-medium">
                    {isSupabaseReady && userId ? "Supabase Postgres" : "In-Memory Session"}
                  </span>
                </div>
                <div className="h-px bg-hairline-sage" />
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-slate-quiet">Assigned Practitioner</span>
                  {isEditingClinician ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        aria-label="Assigned practitioner name"
                        value={clinicianDraft}
                        onChange={(e) => setClinicianDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            setClinicianName(clinicianDraft.trim());
                            setIsEditingClinician(false);
                          }
                        }}
                        placeholder="Dr. Name..."
                        autoFocus
                        className="w-32 px-2 py-1 rounded border border-hairline-sage text-xs text-ink-graphite"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setClinicianName(clinicianDraft.trim());
                          setIsEditingClinician(false);
                        }}
                        className="text-xs font-medium text-thyme-deep hover:underline"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setClinicianDraft(clinicianName);
                        setIsEditingClinician(true);
                      }}
                      className="text-ink-graphite font-medium hover:text-thyme-deep text-right"
                    >
                      {clinicianName.trim() || "Add clinician"}
                    </button>
                  )}
                </div>
                <div className="h-px bg-hairline-sage" />
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-quiet">Logged Check-ins</span>
                  <span className="font-mono text-xs text-slate-quiet">{checkIns.length}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-low flex flex-col gap-1.5 text-slate-quiet">
                <div className="flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-thyme-deep flex-shrink-0" aria-hidden="true" />
                  <span className="text-[13px] font-medium text-ink-graphite">
                    Privacy &amp; Medical Disclaimer
                  </span>
                </div>
                <p className="text-xs leading-relaxed">
                  Luma provides health organization and discussion preparation, not medical diagnosis or prescriptions. In an emergency, always call local emergency services immediately.
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
