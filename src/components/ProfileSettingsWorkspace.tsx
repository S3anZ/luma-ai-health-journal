"use client";

import React, { useEffect, useState } from "react";
import {
  Save,
  Mail,
  Stethoscope,
  CheckCircle2,
  Phone,
  Edit3,
  Lock,
  Download,
  Unlink,
  AlertTriangle,
  Trash2,
  ShieldCheck,
  Bell,
} from "lucide-react";
import { AppShell } from "./AppShell";
import { useLumaSession } from "@/context/SessionContext";
import { createClient } from "@/lib/supabase/client";

type UnitsSystem = "metric" | "imperial";
type VocabStyle = "standard" | "clinical";
type IntakeSensitivity = "detailed" | "concise" | "minimal";
type RetentionPolicy = "indefinite" | "12m" | "90d";

interface ProfileState {
  fullName: string;
  preferredName: string;
  email: string;
  phone: string;
  clinicianName: string;
  clinicianSpecialty: string;
  emergencyName: string;
  emergencyRelation: string;
  emergencyPhone: string;
  units: UnitsSystem;
  vocab: VocabStyle;
  sensitivity: IntakeSensitivity;
  highContrast: boolean;
  textScale: "100%" | "110%" | "125%";
  reducedMotion: boolean;
  retention: RetentionPolicy;
  notifyPreVisit: boolean;
  notifyMicroCheck: boolean;
  notifyWeeklyDigest: boolean;
}

const DEFAULT_STATE: ProfileState = {
  fullName: "",
  preferredName: "",
  email: "",
  phone: "",
  clinicianName: "",
  clinicianSpecialty: "",
  emergencyName: "",
  emergencyRelation: "",
  emergencyPhone: "",
  units: "metric",
  vocab: "standard",
  sensitivity: "detailed",
  highContrast: false,
  textScale: "100%",
  reducedMotion: true,
  retention: "indefinite",
  notifyPreVisit: false,
  notifyMicroCheck: false,
  notifyWeeklyDigest: false,
};

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "LU";
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileSettingsWorkspace() {
  const {
    userId,
    userEmail,
    isSupabaseReady,
    preferredName: sessionName,
    units: sessionUnits,
    clinicianName: sessionClinician,
    updateProfile,
    refreshProfile,
  } = useLumaSession();

  const [savedState, setSavedState] = useState<ProfileState>({
    ...DEFAULT_STATE,
    preferredName: sessionName,
    email: userEmail,
    clinicianName: sessionClinician,
    units: sessionUnits ?? "metric",
  });
  const [form, setForm] = useState<ProfileState>(savedState);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [isEditingEmergency, setIsEditingEmergency] = useState(false);
  const [isConfirmingPurge, setIsConfirmingPurge] = useState(false);

  // Hydrate full profile from Supabase when signed in
  useEffect(() => {
    const supabase = createClient();
    if (!supabase || !userId) return;

    let active = true;

    async function loadFullProfile() {
      if (!supabase) return;
      const { data } = await supabase
        .from("profiles")
        .select(
          "full_name, preferred_name, email, phone, clinician_name, clinician_specialty, emergency_name, emergency_relation, emergency_phone, units, vocab, sensitivity, high_contrast, text_scale, reduced_motion, retention, notify_pre_visit, notify_micro_check, notify_weekly_digest"
        )
        .eq("id", userId)
        .maybeSingle();

      if (!active || !data) return;

      const loaded: ProfileState = {
        fullName: data.full_name ?? "",
        preferredName: data.preferred_name ?? "",
        email: data.email || userEmail || "",
        phone: data.phone ?? "",
        clinicianName: data.clinician_name ?? "",
        clinicianSpecialty: data.clinician_specialty ?? "",
        emergencyName: data.emergency_name ?? "",
        emergencyRelation: data.emergency_relation ?? "",
        emergencyPhone: data.emergency_phone ?? "",
        units: (data.units as UnitsSystem) ?? "metric",
        vocab: (data.vocab as VocabStyle) ?? "standard",
        sensitivity: (data.sensitivity as IntakeSensitivity) ?? "detailed",
        highContrast: Boolean(data.high_contrast),
        textScale: (data.text_scale as ProfileState["textScale"]) ?? "100%",
        reducedMotion: data.reduced_motion ?? true,
        retention: (data.retention as RetentionPolicy) ?? "indefinite",
        notifyPreVisit: Boolean(data.notify_pre_visit),
        notifyMicroCheck: Boolean(data.notify_micro_check),
        notifyWeeklyDigest: Boolean(data.notify_weekly_digest),
      };

      setSavedState(loaded);
      setForm(loaded);
    }

    void loadFullProfile();

    return () => {
      active = false;
    };
  }, [userId, userEmail]);

  const updateField = <K extends keyof ProfileState>(key: K, value: ProfileState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key === "email") setEmailError(null);
  };

  const handleSave = async () => {
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setEmailError("Enter a valid email address (for example, name@example.com).");
      return;
    }

    setEmailError(null);
    setIsSaving(true);

    await updateProfile({
      fullName: form.fullName.trim(),
      preferredName: form.preferredName.trim() || form.fullName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      clinicianName: form.clinicianName.trim(),
      clinicianSpecialty: form.clinicianSpecialty.trim(),
      emergencyName: form.emergencyName.trim(),
      emergencyRelation: form.emergencyRelation.trim(),
      emergencyPhone: form.emergencyPhone.trim(),
      units: form.units,
      vocab: form.vocab,
      sensitivity: form.sensitivity,
      highContrast: form.highContrast,
      textScale: form.textScale,
      reducedMotion: form.reducedMotion,
      retention: form.retention,
      notifyPreVisit: form.notifyPreVisit,
      notifyMicroCheck: form.notifyMicroCheck,
      notifyWeeklyDigest: form.notifyWeeklyDigest,
    });

    setSavedState(form);
    setIsSaving(false);
    setSaveToast(
      isSupabaseReady && userId
        ? "Preferences saved to your Supabase vault."
        : "Preferences saved for this session."
    );
    setTimeout(() => setSaveToast(null), 3500);
  };

  const handleDiscard = () => {
    setForm(savedState);
    setEmailError(null);
    setSaveToast("Unsaved changes discarded.");
    setTimeout(() => setSaveToast(null), 2500);
  };

  const handleExport = (format: "json" | "txt") => {
    const filename = format === "json" ? "luma-profile-settings.json" : "luma-profile-summary.txt";
    const content =
      format === "json"
        ? JSON.stringify(
            {
              exportedAt: new Date().toISOString(),
              profile: form,
            },
            null,
            2
          )
        : [
            "LUMA PROFILE & PREFERENCES SUMMARY",
            `Name: ${form.fullName.trim() || "Not specified"}`,
            `Preferred Name: ${form.preferredName.trim() || "Not specified"}`,
            `Email: ${form.email.trim() || "Not specified"}`,
            `Primary Clinician: ${form.clinicianName.trim() || "Not specified"}`,
            `Measurement Units: ${
              form.units === "metric" ? "Metric (kg, cm, °C)" : "Imperial (lbs, in, °F)"
            }`,
            `Clinical Vocabulary: ${
              form.vocab === "standard"
                ? "Standard Clinical & Plain Terms"
                : "Detailed Medical Terminology"
            }`,
            `Intake Sensitivity: ${form.sensitivity}`,
          ].join("\n");

    const blob = new Blob([content], {
      type: format === "json" ? "application/json;charset=utf-8" : "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePurge = async () => {
    const supabase = createClient();
    if (supabase && userId) {
      await Promise.all([
        supabase.from("check_ins").delete().eq("user_id", userId),
        supabase.from("conversation_messages").delete().eq("user_id", userId),
        supabase.from("conversations").delete().eq("user_id", userId),
        supabase.from("health_history_entries").delete().eq("user_id", userId),
        supabase.from("clinician_questions").delete().eq("user_id", userId),
        supabase.from("scheduled_micro_checks").delete().eq("user_id", userId),
      ]);

      await updateProfile({
        fullName: "",
        preferredName: "",
        phone: "",
        clinicianName: "",
        clinicianSpecialty: "",
        emergencyName: "",
        emergencyRelation: "",
        emergencyPhone: "",
        units: "metric",
        vocab: "standard",
        sensitivity: "detailed",
        highContrast: false,
        textScale: "100%",
        reducedMotion: true,
        retention: "indefinite",
        notifyPreVisit: false,
        notifyMicroCheck: false,
        notifyWeeklyDigest: false,
      });

      await refreshProfile();
    }

    const cleared = { ...DEFAULT_STATE, email: userEmail };
    setSavedState(cleared);
    setForm(cleared);
    setIsConfirmingPurge(false);
    setIsEditingEmergency(false);
    setEmailError(null);
    setSaveToast("All health journal records and profile details cleared.");
    setTimeout(() => setSaveToast(null), 3500);
  };

  const cycleTextScale = () => {
    const order: ProfileState["textScale"][] = ["100%", "110%", "125%"];
    const next = order[(order.indexOf(form.textScale) + 1) % order.length];
    updateField("textScale", next);
  };

  const displayName = form.fullName.trim() || form.preferredName.trim() || "Personal Profile";
  const initials = getInitials(displayName === "Personal Profile" ? "" : displayName);

  return (
    <AppShell
      activeRoute="settings-and-profile"
      userName={savedState.preferredName || savedState.fullName}
    >
      <div className="w-full max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6">
        {/* Top Meta Strip & Page Header */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface-container text-slate-quiet tracking-wider">
                ACCOUNT ARCHIVE // PREFERENCES &amp; SECURITY
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-thyme-deep" aria-hidden="true" />
              <span className="font-mono text-xs text-slate-quiet">
                {isSupabaseReady && userId ? "SUPABASE VAULT" : "PRIVATE SESSION"}
              </span>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-1">
            <div>
              <h1 className="text-[clamp(1.625rem,2.4vw,2rem)] leading-tight font-semibold text-ink-graphite tracking-tight">
                Profile &amp; Settings
              </h1>
              <p className="text-sm sm:text-base text-slate-quiet max-w-3xl mt-1 leading-relaxed">
                Manage your personal details, health intake preferences, privacy controls, and notification choices.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-shrink-0">
              <button
                type="button"
                onClick={handleDiscard}
                className="min-h-[44px] px-4 py-2 rounded-[10px] bg-surface-paper border border-hairline-sage text-ink-graphite text-sm font-medium hover:bg-surface-low transition-all active:translate-y-px"
              >
                Discard
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleSave()}
                className="min-h-[44px] px-5 py-2 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium transition-all active:translate-y-px flex items-center gap-1.5 disabled:opacity-75"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{isSaving ? "Saving..." : "Save Changes"}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Identity & Primary Care Overview Card */}
        <section className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start md:items-center gap-4 min-w-0">
            <div className="relative flex-shrink-0">
              <div className="w-16 h-16 rounded-full bg-surface-container-high flex items-center justify-center text-lg font-semibold text-thyme-deep">
                {initials}
              </div>
              <span
                className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-thyme-deep ring-2 ring-surface-paper"
                aria-hidden="true"
              />
            </div>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg font-semibold text-ink-graphite">{displayName}</span>
                {form.preferredName.trim() && (
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface-container text-thyme-deep">
                    {form.preferredName.trim()}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 flex-wrap mt-1">
                <span className="text-sm text-slate-quiet flex items-center gap-1.5">
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  <span>{form.email.trim() || "No email set"}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="bg-surface-low p-4 rounded-lg flex flex-col gap-1 min-w-[260px]">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-slate-quiet uppercase">Primary Attending</span>
              <Stethoscope className="w-4 h-4 text-thyme-deep" aria-hidden="true" />
            </div>
            <span className="text-sm font-semibold text-ink-graphite">
              {form.clinicianName.trim() || "Not specified"}
            </span>
            <span className="text-xs text-slate-quiet">
              {form.clinicianSpecialty.trim() || "Add clinician details in Personal Details below"}
            </span>
          </div>
        </section>

        {/* Save Feedback Banner */}
        {saveToast && (
          <div
            role="status"
            className="p-4 rounded-xl bg-thyme-tint/60 border border-thyme-deep/20 flex items-center justify-between text-thyme-deep"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
              <span className="text-sm font-semibold">{saveToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setSaveToast(null)}
              className="text-xs font-medium hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Asymmetric Field Journal Grid Split (8:4) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Column (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-6 min-w-0">
            {/* SECTION 1: Personal Details */}
            <section
              aria-labelledby="sec-personal-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface-container text-thyme-deep">
                    SECTION 01
                  </span>
                  <h2 id="sec-personal-heading" className="text-lg font-semibold text-ink-graphite">
                    Personal Details
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="full-name" className="text-[13px] font-medium text-ink-graphite">
                    Full Name
                  </label>
                  <input
                    id="full-name"
                    type="text"
                    value={form.fullName}
                    onChange={(e) => updateField("fullName", e.target.value)}
                    placeholder="Enter your full name"
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-surface-low border border-hairline-sage text-ink-graphite text-sm focus:bg-surface-paper focus:border-thyme-deep"
                  />
                  <span className="text-xs text-slate-quiet">
                    Used on exported consultation summaries
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="preferred-name" className="text-[13px] font-medium text-ink-graphite">
                    Preferred Name &amp; Pronouns
                  </label>
                  <input
                    id="preferred-name"
                    type="text"
                    value={form.preferredName}
                    onChange={(e) => updateField("preferredName", e.target.value)}
                    placeholder="e.g. Alex (they/them)"
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-surface-low border border-hairline-sage text-ink-graphite text-sm focus:bg-surface-paper focus:border-thyme-deep"
                  />
                  <span className="text-xs text-slate-quiet">
                    Used in companion conversational summaries
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="email-address" className="text-[13px] font-medium text-ink-graphite">
                    Email Address
                  </label>
                  <input
                    id="email-address"
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    placeholder="name@example.com"
                    aria-invalid={!!emailError}
                    className={`min-h-[44px] px-3.5 py-2 rounded-lg bg-surface-low border text-ink-graphite text-sm focus:bg-surface-paper ${
                      emailError ? "border-alert-soft" : "border-hairline-sage focus:border-thyme-deep"
                    }`}
                  />
                  {emailError ? (
                    <span className="text-xs text-alert-soft font-medium">{emailError}</span>
                  ) : (
                    <span className="text-xs text-slate-quiet">
                      Optional contact for your personal profile
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="primary-phone" className="text-[13px] font-medium text-ink-graphite">
                    Primary Phone
                  </label>
                  <input
                    id="primary-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-surface-low border border-hairline-sage text-ink-graphite font-mono text-sm focus:bg-surface-paper focus:border-thyme-deep"
                  />
                  <span className="text-xs text-slate-quiet">
                    Optional phone number for visit briefs
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="clinician-name" className="text-[13px] font-medium text-ink-graphite">
                    Primary Clinician Name
                  </label>
                  <input
                    id="clinician-name"
                    type="text"
                    value={form.clinicianName}
                    onChange={(e) => updateField("clinicianName", e.target.value)}
                    placeholder="e.g. Dr. Jordan Lee, MD"
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-surface-low border border-hairline-sage text-ink-graphite text-sm focus:bg-surface-paper focus:border-thyme-deep"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="clinician-specialty" className="text-[13px] font-medium text-ink-graphite">
                    Practice / Specialty
                  </label>
                  <input
                    id="clinician-specialty"
                    type="text"
                    value={form.clinicianSpecialty}
                    onChange={(e) => updateField("clinicianSpecialty", e.target.value)}
                    placeholder="e.g. Primary Care"
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-surface-low border border-hairline-sage text-ink-graphite text-sm focus:bg-surface-paper focus:border-thyme-deep"
                  />
                </div>
              </div>

              {/* Emergency Contact */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-ink-graphite">Emergency Contact</span>
                {isEditingEmergency ? (
                  <div className="p-4 rounded-lg bg-surface-low border border-hairline-sage grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      aria-label="Emergency contact name"
                      value={form.emergencyName}
                      onChange={(e) => updateField("emergencyName", e.target.value)}
                      placeholder="Contact name"
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-surface-paper border border-hairline-sage text-sm"
                    />
                    <input
                      type="text"
                      aria-label="Relationship"
                      value={form.emergencyRelation}
                      onChange={(e) => updateField("emergencyRelation", e.target.value)}
                      placeholder="Relationship"
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-surface-paper border border-hairline-sage text-sm"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="tel"
                        aria-label="Emergency contact phone"
                        value={form.emergencyPhone}
                        onChange={(e) => updateField("emergencyPhone", e.target.value)}
                        placeholder="Phone number"
                        className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg bg-surface-paper border border-hairline-sage text-sm font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setIsEditingEmergency(false)}
                        className="px-3 min-h-[40px] rounded-lg bg-thyme-deep text-white text-xs font-medium"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-lg bg-surface-low flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                      <Phone className="w-5 h-5 text-thyme-deep flex-shrink-0" aria-hidden="true" />
                      <div>
                        <span className="text-sm font-semibold text-ink-graphite block">
                          {form.emergencyName.trim() || "No emergency contact added"}
                        </span>
                        <span className="text-xs text-slate-quiet">
                          {form.emergencyRelation.trim() || "Add a trusted person for your summary"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {form.emergencyPhone.trim() && (
                        <span className="font-mono text-sm text-ink-graphite">
                          {form.emergencyPhone.trim()}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsEditingEmergency(true)}
                        aria-label="Edit emergency contact"
                        className="p-2 rounded-lg hover:bg-surface-container text-slate-quiet hover:text-ink-graphite flex items-center gap-1 text-xs font-medium"
                      >
                        <Edit3 className="w-4 h-4" aria-hidden="true" />
                        <span>{form.emergencyName.trim() ? "Edit" : "Add"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* SECTION 2: Health & Intake Preferences */}
            <section
              aria-labelledby="sec-prefs-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface-container text-thyme-deep">
                    SECTION 02
                  </span>
                  <h2 id="sec-prefs-heading" className="text-lg font-semibold text-ink-graphite">
                    Health &amp; Intake Preferences
                  </h2>
                </div>
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-lg bg-surface-low">
                <div>
                  <span className="text-sm font-semibold text-ink-graphite block">
                    Measurement Units
                  </span>
                  <span className="text-xs text-slate-quiet">
                    Applies to vitals, temperature logs, and weight
                  </span>
                </div>
                <div className="inline-flex p-1 rounded-lg bg-surface-paper border border-hairline-sage/80">
                  <button
                    type="button"
                    aria-pressed={form.units === "metric"}
                    onClick={() => updateField("units", "metric")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      form.units === "metric"
                        ? "bg-thyme-deep text-white"
                        : "text-slate-quiet hover:text-ink-graphite"
                    }`}
                  >
                    Metric (kg, cm, °C)
                  </button>
                  <button
                    type="button"
                    aria-pressed={form.units === "imperial"}
                    onClick={() => updateField("units", "imperial")}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      form.units === "imperial"
                        ? "bg-thyme-deep text-white"
                        : "text-slate-quiet hover:text-ink-graphite"
                    }`}
                  >
                    Imperial (lbs, in, °F)
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-medium text-ink-graphite">
                  Clinical Language &amp; Vocabulary
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label
                    className={`p-4 rounded-lg border flex items-start gap-3 cursor-pointer transition-colors ${
                      form.vocab === "standard"
                        ? "bg-surface-low border-thyme-deep/40"
                        : "bg-surface-paper border-hairline-sage hover:bg-surface-low"
                    }`}
                  >
                    <input
                      type="radio"
                      name="clinical_vocab"
                      checked={form.vocab === "standard"}
                      onChange={() => updateField("vocab", "standard")}
                      className="mt-1 accent-thyme-deep"
                    />
                    <div>
                      <span className="text-sm font-semibold text-ink-graphite block">
                        Standard Clinical &amp; Plain Terms
                      </span>
                      <span className="text-xs text-slate-quiet">
                        Balanced, plain-language phrasing suitable for personal review and clinician visits.
                      </span>
                    </div>
                  </label>

                  <label
                    className={`p-4 rounded-lg border flex items-start gap-3 cursor-pointer transition-colors ${
                      form.vocab === "clinical"
                        ? "bg-surface-low border-thyme-deep/40"
                        : "bg-surface-paper border-hairline-sage hover:bg-surface-low"
                    }`}
                  >
                    <input
                      type="radio"
                      name="clinical_vocab"
                      checked={form.vocab === "clinical"}
                      onChange={() => updateField("vocab", "clinical")}
                      className="mt-1 accent-thyme-deep"
                    />
                    <div>
                      <span className="text-sm font-semibold text-ink-graphite block">
                        Detailed Medical Terminology
                      </span>
                      <span className="text-xs text-slate-quiet">
                        Structured clinical terminology alongside plain-language explanations.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-medium text-ink-graphite">
                    Symptom Intake Sensitivity
                  </span>
                  <span className="font-mono text-xs text-thyme-deep uppercase">
                    ACTIVE: {form.sensitivity}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {(
                    [
                      {
                        id: "detailed",
                        title: "Detailed Prompts",
                        desc: "Follow-up questions for longitudinal symptom tracking.",
                      },
                      {
                        id: "concise",
                        title: "Concise Prompts",
                        desc: "Essential severity indexing and timeline intervals only.",
                      },
                      {
                        id: "minimal",
                        title: "Minimalist Log",
                        desc: "Direct entry without exploratory companion prompting.",
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = form.sensitivity === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => updateField("sensitivity", opt.id)}
                        className={`p-4 rounded-lg border text-left flex flex-col gap-1 transition-colors ${
                          selected
                            ? "bg-thyme-tint/70 border-thyme-deep/40 text-thyme-selected-text"
                            : "bg-surface-low border-hairline-sage/80 text-ink-graphite hover:bg-surface-container"
                        }`}
                      >
                        <span className="text-sm font-semibold flex items-center justify-between">
                          {opt.title}
                          {selected && <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
                        </span>
                        <span className="text-xs text-slate-quiet">{opt.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <span className="font-mono text-xs text-slate-quiet uppercase">
                  Sensory &amp; Visual Accommodations
                </span>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <label className="p-3 rounded-lg bg-surface-low flex items-center justify-between cursor-pointer">
                    <div>
                      <span className="text-[13px] font-semibold text-ink-graphite block">
                        High Contrast Mode
                      </span>
                      <span className="text-xs text-slate-quiet">Stronger borders</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.highContrast}
                      onChange={(e) => updateField("highContrast", e.target.checked)}
                      className="w-4 h-4 rounded accent-thyme-deep"
                    />
                  </label>

                  <div className="p-3 rounded-lg bg-surface-low flex items-center justify-between">
                    <div>
                      <span className="text-[13px] font-semibold text-ink-graphite block">
                        Text Scaling
                      </span>
                      <span className="text-xs text-slate-quiet">{form.textScale}</span>
                    </div>
                    <button
                      type="button"
                      onClick={cycleTextScale}
                      className="px-2.5 py-1 rounded bg-surface-paper border border-hairline-sage text-ink-graphite font-mono text-xs"
                    >
                      {form.textScale}
                    </button>
                  </div>

                  <label className="p-3 rounded-lg bg-surface-low flex items-center justify-between cursor-pointer">
                    <div>
                      <span className="text-[13px] font-semibold text-ink-graphite block">
                        Reduced Motion
                      </span>
                      <span className="text-xs text-slate-quiet">Respect OS flag</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.reducedMotion}
                      onChange={(e) => updateField("reducedMotion", e.target.checked)}
                      className="w-4 h-4 rounded accent-thyme-deep"
                    />
                  </label>
                </div>
              </div>
            </section>

            {/* SECTION 3: Privacy & Health Data Governance */}
            <section
              aria-labelledby="sec-privacy-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-5"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface-container text-thyme-deep">
                    SECTION 03
                  </span>
                  <h2 id="sec-privacy-heading" className="text-lg font-semibold text-ink-graphite">
                    Privacy &amp; Data Governance
                  </h2>
                </div>
                <span className="font-mono text-xs text-thyme-deep flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isSupabaseReady && userId ? "RLS PROTECTED VAULT" : "SESSION-ONLY MEMORY"}</span>
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-medium text-ink-graphite">
                  Data Retention Preference
                </span>
                <div className="flex flex-col gap-2">
                  {(
                    [
                      {
                        id: "indefinite",
                        title: "Retain longitudinal records indefinitely",
                        desc: "Keeps your symptom timeline, conversations, and visit briefs across sessions.",
                      },
                      {
                        id: "12m",
                        title: "Auto-archive reminder after 12 months",
                        desc: "Prompts periodic export of older notes before clearing.",
                      },
                      {
                        id: "90d",
                        title: "Keep current cycle only (90 days)",
                        desc: "Short-window observation preference.",
                      },
                    ] as const
                  ).map((opt) => (
                    <label
                      key={opt.id}
                      className={`p-3.5 rounded-lg border flex items-start gap-3 cursor-pointer transition-colors ${
                        form.retention === opt.id
                          ? "bg-surface-paper border-thyme-deep/40"
                          : "bg-surface-low border-hairline-sage/70 hover:bg-surface-container"
                      }`}
                    >
                      <input
                        type="radio"
                        name="retention"
                        checked={form.retention === opt.id}
                        onChange={() => updateField("retention", opt.id)}
                        className="mt-1 accent-thyme-deep"
                      />
                      <div>
                        <span className="text-sm font-semibold text-ink-graphite block">
                          {opt.title}
                        </span>
                        <span className="text-xs text-slate-quiet">{opt.desc}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-surface-low flex flex-col justify-between gap-3">
                  <div>
                    <span className="text-sm font-semibold text-ink-graphite block">
                      Download Profile JSON
                    </span>
                    <span className="text-xs text-slate-quiet mt-1 block">
                      Structured copy of your profile &amp; preferences.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleExport("json")}
                    className="self-start min-h-[38px] px-3.5 py-1.5 rounded-lg bg-surface-paper border border-hairline-sage hover:bg-surface-container text-ink-graphite text-xs font-medium flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export JSON</span>
                  </button>
                </div>

                <div className="p-4 rounded-lg bg-surface-low flex flex-col justify-between gap-3">
                  <div>
                    <span className="text-sm font-semibold text-ink-graphite block">
                      Consultation Summary (.txt)
                    </span>
                    <span className="text-xs text-slate-quiet mt-1 block">
                      Plain-text summary formatted for printing or sharing.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleExport("txt")}
                    className="self-start min-h-[38px] px-3.5 py-1.5 rounded-lg bg-surface-paper border border-hairline-sage hover:bg-surface-container text-ink-graphite text-xs font-medium flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export Text</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-surface-low flex items-start gap-3">
                <Unlink className="w-5 h-5 text-slate-quiet mt-0.5 flex-shrink-0" aria-hidden="true" />
                <p className="text-sm text-slate-quiet leading-relaxed">
                  <strong className="text-ink-graphite font-semibold">Decoupled Medical Boundary:</strong>{" "}
                  No Electronic Health Record (EHR) systems are connected to Luma. Notes recorded here are for personal organization and must be shared explicitly by you during clinical visits.
                </p>
              </div>

              {/* Clear Data */}
              <div className="p-4 rounded-lg bg-surface-paper border border-alert-soft/30 flex flex-col gap-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-alert-soft">
                    <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                    <span className="text-sm font-semibold">Clear Journal &amp; Profile Data</span>
                  </div>
                  <span className="font-mono text-xs text-alert-soft">DESTRUCTIVE ACTION</span>
                </div>
                <p className="text-xs text-slate-quiet leading-relaxed">
                  Permanently deletes your check-ins, conversations, health history entries, clinician questions, and personal profile fields.
                </p>

                {isConfirmingPurge ? (
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs text-alert-soft font-medium">
                      Confirm clearing all records?
                    </span>
                    <button
                      type="button"
                      onClick={() => void handlePurge()}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-alert-soft text-white text-xs font-medium"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsConfirmingPurge(false)}
                      className="min-h-[38px] px-3 py-1.5 text-xs text-slate-quiet hover:text-ink-graphite"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div>
                    <button
                      type="button"
                      onClick={() => setIsConfirmingPurge(true)}
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-alert-soft/10 text-alert-soft hover:bg-alert-soft/20 text-xs font-medium transition-colors flex items-center gap-1.5"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Clear All Profile &amp; Journal Data</span>
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Contextual Column (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-6 min-w-0">
            {/* SECTION 4: Sign-in & Security */}
            <section
              aria-labelledby="sec-security-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface-container text-thyme-deep">
                  SECTION 04
                </span>
                <h2 id="sec-security-heading" className="text-lg font-semibold text-ink-graphite">
                  Sign-in &amp; Security
                </h2>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-low flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-thyme-deep mt-0.5 flex-shrink-0" aria-hidden="true" />
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-semibold text-ink-graphite">
                    {isSupabaseReady && userId
                      ? "Authenticated Supabase Session"
                      : "Local Session Active"}
                  </span>
                  <p className="text-xs text-slate-quiet leading-relaxed">
                    {isSupabaseReady && userId
                      ? "Row Level Security ensures your health records are accessible only to your signed-in account."
                      : "Supabase credentials are not configured yet. Data stays in memory for this browser tab."}
                  </p>
                </div>
              </div>
            </section>

            {/* SECTION 5: Notification Preferences */}
            <section
              aria-labelledby="sec-notify-heading"
              className="bg-surface-paper border border-hairline-sage/80 rounded-xl p-4 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface-container text-thyme-deep">
                    SECTION 05
                  </span>
                  <h2 id="sec-notify-heading" className="text-lg font-semibold text-ink-graphite">
                    Notifications
                  </h2>
                </div>
                <Bell className="w-4 h-4 text-slate-quiet" aria-hidden="true" />
              </div>

              <p className="text-xs text-slate-quiet leading-relaxed">
                Choose which reminders you would like to opt into. None are enabled by default.
              </p>

              <div className="flex flex-col gap-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.notifyPreVisit}
                    onChange={(e) => updateField("notifyPreVisit", e.target.checked)}
                    className="mt-1 w-4 h-4 rounded accent-thyme-deep flex-shrink-0"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-[13px] font-semibold text-ink-graphite">
                      Pre-consultation check-in reminders
                    </span>
                    <span className="text-xs text-slate-quiet">
                      Prompt to review your symptom agenda ahead of scheduled clinician visits.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.notifyMicroCheck}
                    onChange={(e) => updateField("notifyMicroCheck", e.target.checked)}
                    className="mt-1 w-4 h-4 rounded accent-thyme-deep flex-shrink-0"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-[13px] font-semibold text-ink-graphite">
                      Micro-check follow-ups
                    </span>
                    <span className="text-xs text-slate-quiet">
                      Gentle follow-up prompts when you schedule a symptom check-in.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.notifyWeeklyDigest}
                    onChange={(e) => updateField("notifyWeeklyDigest", e.target.checked)}
                    className="mt-1 w-4 h-4 rounded accent-thyme-deep flex-shrink-0"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-[13px] font-semibold text-ink-graphite">
                      Weekly symptom pattern summary
                    </span>
                    <span className="text-xs text-slate-quiet">
                      Periodic digest of logged sleep and symptom trends.
                    </span>
                  </div>
                </label>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
