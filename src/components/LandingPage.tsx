"use client";

import React from "react";
import Link from "next/link";
import { LumaLogo } from "./LumaLogo";
import { useLumaSession } from "@/context/SessionContext";
import {
  ArrowRight,
  Lock,
  ShieldCheck,
  Edit3,
  AlertCircle,
  Stethoscope,
  KeyRound,
  BookOpen,
  Info,
} from "lucide-react";

export function LandingPage() {
  const { userId, preferredName, isAuthReady } = useLumaSession();
  const isSignedIn = isAuthReady && Boolean(userId);
  const displayName = preferredName.trim();

  return (
    <div className="bg-canvas-porcelain text-ink-graphite min-h-screen flex flex-col justify-between">
      {/* Sticky Top Header */}
      <header className="fixed top-0 w-full z-50 bg-canvas-porcelain/95 border-b border-hairline-sage/80">
        <div className="h-16 max-w-[1360px] mx-auto px-5 sm:px-8 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <LumaLogo
              size={30}
              className="transition-transform duration-200 group-hover:scale-105"
            />
            <span className="text-lg font-semibold text-ink-graphite tracking-tight">
              Luma
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-8">
            <a
              href="#how-it-works"
              className="text-sm font-medium text-slate-quiet hover:text-ink-graphite transition-colors"
            >
              How it works
            </a>
            <a
              href="#journal-preview"
              className="text-sm font-medium text-slate-quiet hover:text-ink-graphite transition-colors"
            >
              Field journal
            </a>
            <a
              href="#clinical-boundaries"
              className="text-sm font-medium text-slate-quiet hover:text-ink-graphite transition-colors"
            >
              Care &amp; privacy
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {isSignedIn ? (
              <>
                <Link
                  href="/conversation"
                  className="text-sm font-medium text-slate-quiet hover:text-thyme-deep transition-colors px-3 py-2 min-h-[44px] flex items-center"
                >
                  {displayName ? `${displayName} · Chat` : "Conversation"}
                </Link>
                <Link
                  href="/overview"
                  className="min-h-[44px] px-5 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium flex items-center justify-center gap-1.5 active:translate-y-px transition-all shadow-sm"
                >
                  <span>Open Journal</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="text-sm font-medium text-slate-quiet hover:text-thyme-deep transition-colors px-3 py-2 min-h-[44px] flex items-center"
                >
                  Sign in
                </Link>
                <Link
                  href="/sign-in?mode=first-time"
                  className="min-h-[44px] px-5 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium flex items-center justify-center active:translate-y-px transition-all shadow-sm"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="w-full pt-16 flex-1">
        {/* SECTION 1: HERO (Asymmetric Field Journal Architecture) */}
        <section className="w-full max-w-[1360px] mx-auto px-5 sm:px-8 py-14 md:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-y-12 lg:gap-x-12 items-start">
            {/* Left Column: Editorial Introduction */}
            <div className="lg:col-span-6 flex flex-col items-start lg:pr-6">
              <span className="font-mono text-xs text-thyme-deep tracking-wide uppercase mb-4">
                Personal Health Field Journal
              </span>

              <h1 className="text-[clamp(2rem,3.8vw,2.75rem)] leading-[1.15] font-semibold text-ink-graphite tracking-tight mb-6">
                Make sense of your health questions.
              </h1>

              <p className="text-[17px] leading-relaxed text-slate-quiet mb-8 max-w-xl">
                Organize what you’re noticing, explore general health information, and prepare for a thoughtful conversation with a clinician.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 w-full sm:w-auto">
                <Link
                  href={isSignedIn ? "/overview" : "/sign-in?mode=first-time"}
                  className="min-h-[48px] px-6 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium flex items-center justify-center gap-2 shadow-sm active:translate-y-px transition-all"
                >
                  <span>{isSignedIn ? "Open Overview" : "Get started"}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <a
                  href="#sample-entry"
                  className="min-h-[48px] px-5 rounded-[10px] bg-surface-paper border border-hairline-sage text-ink-graphite text-sm font-medium flex items-center justify-center gap-2 hover:bg-surface-low transition-colors"
                >
                  <span>Explore example note</span>
                  <span className="font-mono text-slate-quiet text-sm" aria-hidden="true">
                    ↓
                  </span>
                </a>
              </div>

              <div className="mt-12 pt-5 border-t border-hairline-sage w-full flex flex-wrap items-center justify-between gap-2 text-xs text-slate-quiet">
                <span>General health information, not a diagnosis</span>
                <span className="font-mono">Private by default</span>
              </div>
            </div>

            {/* Right Column: Archival Field Journal Specimen Card */}
            <div className="lg:col-span-6 w-full" id="sample-entry">
              <div className="bg-surface-paper rounded-xl border border-hairline-sage p-6 sm:p-8 shadow-[0_8px_30px_rgba(32,37,34,0.04)]">
                {/* Card Meta Header */}
                <div className="flex items-start justify-between gap-4 pb-5 border-b border-hairline-sage">
                  <div>
                    <span className="font-mono text-xs text-thyme-deep uppercase tracking-wider block mb-1">
                      Example Observation
                    </span>
                    <h2 className="text-lg font-semibold text-ink-graphite">
                      Headache with screen fatigue
                    </h2>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className="inline-block px-2.5 py-1 bg-surface-low border border-hairline-sage rounded text-ink-graphite font-mono text-sm font-medium">
                      2 / 5 Mild
                    </span>
                    <span className="block font-mono text-[11px] text-slate-quiet mt-1">
                      Intensity scale
                    </span>
                  </div>
                </div>

                {/* Structured Details Grid */}
                <div className="grid grid-cols-2 gap-4 py-4 border-b border-hairline-sage">
                  <div>
                    <span className="font-mono text-xs uppercase text-slate-quiet block">
                      Onset Duration
                    </span>
                    <span className="text-base text-ink-graphite font-medium">Past 2 days</span>
                  </div>
                  <div>
                    <span className="font-mono text-xs uppercase text-slate-quiet block">
                      Noticed Trigger
                    </span>
                    <span className="text-base text-ink-graphite font-medium">
                      Late-afternoon desk work
                    </span>
                  </div>
                </div>

                {/* Patient Field Notes */}
                <div className="py-4 border-b border-hairline-sage space-y-2">
                  <span className="font-mono text-xs uppercase text-slate-quiet block">
                    Your Note
                  </span>
                  <p className="text-base text-ink-graphite italic leading-relaxed">
                    “Pressure begins around 3:30pm behind both eyes. Resting in dim lighting with eyes closed for 15 minutes provides partial relief.”
                  </p>
                </div>

                {/* Clinician Agenda Points */}
                <div className="pt-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs uppercase tracking-wider text-thyme-deep font-semibold">
                      Questions to ask your clinician
                    </span>
                    <span className="font-mono text-[11px] text-slate-quiet">VISIT PREP</span>
                  </div>
                  <ul className="space-y-2.5 text-sm text-ink-graphite">
                    <li className="flex items-start gap-2.5">
                      <span className="font-mono text-thyme-deep mt-0.5 text-xs font-semibold">
                        01
                      </span>
                      <span>
                        Could this pattern relate to digital eye strain or an updated lens prescription?
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="font-mono text-thyme-deep mt-0.5 text-xs font-semibold">
                        02
                      </span>
                      <span>
                        What changes in frequency or symptoms would warrant a follow-up evaluation?
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="font-mono text-thyme-deep mt-0.5 text-xs font-semibold">
                        03
                      </span>
                      <span>
                        Are there visual break or ergonomic habits you recommend during screen work?
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6 pt-4 border-t border-hairline-sage flex items-center justify-between text-slate-quiet text-xs">
                  <span className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-thyme-deep" aria-hidden="true" />
                    <span>Illustrative entry for preview</span>
                  </span>
                  <span className="font-mono text-[11px]">Exportable brief</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: THREE STAGGERED STEPS */}
        <section
          id="how-it-works"
          className="w-full bg-surface-low border-y border-hairline-sage py-16 md:py-24"
        >
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8">
            <div className="max-w-xl mb-14">
              <span className="font-mono text-xs text-thyme-deep tracking-wider uppercase block mb-2">
                How it works
              </span>
              <h2 className="text-2xl md:text-3xl font-semibold text-ink-graphite tracking-tight">
                A thoughtful approach to health clarity
              </h2>
              <p className="text-base text-slate-quiet mt-3 leading-relaxed">
                Designed to slow down reactive searching, ease health anxiety, and turn scattered observations into clear notes.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Step 01 */}
              <div className="lg:col-span-4 bg-surface-paper border border-hairline-sage rounded-xl p-7 sm:p-8 flex flex-col justify-between hover:border-thyme-deep/40 transition-colors">
                <div>
                  <div className="flex items-center justify-between pb-5 border-b border-hairline-sage mb-5">
                    <span className="font-mono text-2xl text-thyme-deep font-semibold">01</span>
                    <span className="text-xs text-slate-quiet">Your words</span>
                  </div>
                  <h3 className="text-xl font-semibold text-ink-graphite mb-3">
                    Describe what you&apos;re noticing
                  </h3>
                  <p className="text-base text-slate-quiet leading-relaxed">
                    Record sensations, timing, sleep, and daily patterns in plain language without medical jargon or diagnostic pressure.
                  </p>
                </div>
                <div className="mt-8 pt-4 border-t border-hairline-sage/70 text-xs text-slate-quiet flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-thyme-deep/60" aria-hidden="true" />
                  <span>Structured symptom journaling</span>
                </div>
              </div>

              {/* Step 02 (Staggered) */}
              <div className="lg:col-span-4 lg:mt-6 bg-surface-paper border border-hairline-sage rounded-xl p-7 sm:p-8 flex flex-col justify-between hover:border-thyme-deep/40 transition-colors">
                <div>
                  <div className="flex items-center justify-between pb-5 border-b border-hairline-sage mb-5">
                    <span className="font-mono text-2xl text-thyme-deep font-semibold">02</span>
                    <span className="text-xs text-slate-quiet">Plain context</span>
                  </div>
                  <h3 className="text-xl font-semibold text-ink-graphite mb-3">
                    Explore general information
                  </h3>
                  <p className="text-base text-slate-quiet leading-relaxed">
                    Look at everyday triggers, recovery patterns, and general health explanations—always clearly separated from medical advice.
                  </p>
                </div>
                <div className="mt-8 pt-4 border-t border-hairline-sage/70 text-xs text-slate-quiet flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-thyme-deep/60" aria-hidden="true" />
                  <span>Transparent uncertainty</span>
                </div>
              </div>

              {/* Step 03 (Staggered further) */}
              <div className="lg:col-span-4 lg:mt-12 bg-surface-paper border border-hairline-sage rounded-xl p-7 sm:p-8 flex flex-col justify-between hover:border-thyme-deep/40 transition-colors">
                <div>
                  <div className="flex items-center justify-between pb-5 border-b border-hairline-sage mb-5">
                    <span className="font-mono text-2xl text-thyme-deep font-semibold">03</span>
                    <span className="text-xs text-slate-quiet">Appointment prep</span>
                  </div>
                  <h3 className="text-xl font-semibold text-ink-graphite mb-3">
                    Prepare questions for a clinician
                  </h3>
                  <p className="text-base text-slate-quiet leading-relaxed">
                    Keep a running checklist of questions and export a concise timeline brief so your visit feels focused and unhurried.
                  </p>
                </div>
                <div className="mt-8 pt-4 border-t border-hairline-sage/70 text-xs text-slate-quiet flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-thyme-deep/60" aria-hidden="true" />
                  <span>Portable visit brief</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: TWO-PANE PRODUCT PREVIEW */}
        <section
          id="journal-preview"
          className="w-full max-w-[1360px] mx-auto px-5 sm:px-8 py-16 md:py-24"
        >
          <div className="max-w-2xl mb-10">
            <span className="font-mono text-xs text-thyme-deep tracking-wider uppercase block mb-2">
              Inside the companion
            </span>
            <h2 className="text-2xl md:text-3xl font-semibold text-ink-graphite tracking-tight">
              Dialogue without clinical pretense
            </h2>
            <p className="text-base text-slate-quiet mt-2 leading-relaxed">
              Luma asks one clarifying question at a time to help organize what you are experiencing—never jumping to a diagnosis.
            </p>
          </div>

          <div className="bg-surface-paper rounded-xl border border-hairline-sage shadow-[0_8px_30px_rgba(32,37,34,0.04)] overflow-hidden">
            {/* Subtle Header Strip */}
            <div className="bg-surface-low px-6 py-3 border-b border-hairline-sage flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-thyme-deep" aria-hidden="true" />
                <span className="font-mono text-xs text-ink-graphite font-medium">
                  Example Conversation &amp; Summary
                </span>
              </div>
              <span className="text-xs text-slate-quiet">Not real patient data</span>
            </div>

            {/* Dialogue & Summary Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-hairline-sage">
              {/* Left: Conversation Flow */}
              <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
                <div className="flex flex-col items-end">
                  <div className="w-full max-w-lg bg-surface-low border border-hairline-sage rounded-xl rounded-tr-sm p-4">
                    <div className="font-mono text-[11px] text-slate-quiet uppercase mb-1">
                      Patient Note · 16:42
                    </div>
                    <p className="text-base text-ink-graphite leading-relaxed">
                      I&apos;ve had dull pressure behind both eyes by 3pm on workdays for the past week. Taking a break helps a little.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-start">
                  <div className="w-full max-w-xl bg-surface-paper border border-hairline-sage rounded-xl rounded-tl-sm p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-hairline-sage pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-ink-graphite font-semibold">
                          Luma Companion
                        </span>
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-surface-container text-slate-quiet">
                          AI-GENERATED
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-quiet">16:43</span>
                    </div>

                    <p className="text-base text-ink-graphite leading-relaxed">
                      Thank you for noting the timing and what eases it. To help frame this clearly for your notes:
                    </p>

                    <div className="p-3.5 bg-surface-low rounded-lg border-l-2 border-thyme-deep">
                      <p className="text-base text-ink-graphite font-medium">
                        Does the pressure feel worse with prolonged screen reading, or is there any sensitivity to bright light?
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-1 text-slate-quiet">
                      <ShieldCheck className="w-4 h-4 text-thyme-deep" aria-hidden="true" />
                      <span className="text-xs">
                        General educational information · Not a clinical diagnosis
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-hairline-sage">
                  <div className="flex items-center gap-3 bg-surface-low border border-hairline-sage rounded-lg px-4 py-3 text-slate-quiet text-sm">
                    <Edit3 className="w-4 h-4" aria-hidden="true" />
                    <span className="flex-1">Add observation or reply to Luma...</span>
                    <Link
                      href="/sign-in?mode=first-time"
                      className="font-mono text-xs px-2.5 py-1 rounded bg-surface-paper border border-hairline-sage text-thyme-deep hover:bg-surface-container transition-colors"
                    >
                      Try it out →
                    </Link>
                  </div>
                </div>
              </div>

              {/* Right: Clinician Summary Ledger */}
              <div className="lg:col-span-5 p-6 sm:p-8 bg-canvas-porcelain/45 flex flex-col justify-between gap-6">
                <div className="space-y-6">
                  <div className="flex items-center justify-between pb-3 border-b border-hairline-sage">
                    <span className="font-mono text-xs uppercase tracking-wider text-thyme-deep font-semibold">
                      Clinician Summary Draft
                    </span>
                    <span className="w-2 h-2 rounded-full bg-thyme-deep/50" aria-hidden="true" />
                  </div>

                  <div className="bg-surface-paper border border-hairline-sage rounded-lg p-4 space-y-2.5">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-slate-quiet block">
                      Discussion point for visit:
                    </span>
                    <p className="text-base text-ink-graphite font-medium leading-snug">
                      Afternoon eye strain and forehead pressure following sustained near-distance screen focus.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <span className="font-mono text-xs uppercase tracking-wider text-slate-quiet block">
                      Captured Context
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <span className="px-2.5 py-1 rounded bg-surface-paper border border-hairline-sage font-mono text-xs text-ink-graphite">
                        Past 7 days
                      </span>
                      <span className="px-2.5 py-1 rounded bg-surface-paper border border-hairline-sage font-mono text-xs text-ink-graphite">
                        Afternoon (~3pm)
                      </span>
                      <span className="px-2.5 py-1 rounded bg-surface-paper border border-hairline-sage font-mono text-xs text-ink-graphite">
                        Both eyes
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-surface-low rounded-lg border border-hairline-sage text-slate-quiet text-xs leading-relaxed">
                    Urgent-symptom checks run independently of chat replies so severe red flags always trigger immediate emergency-care guidance.
                  </div>
                </div>

                <div className="pt-4 border-t border-hairline-sage text-xs text-slate-quiet flex items-center justify-between">
                  <span className="font-mono">Ready for visit export</span>
                  <Link href="/sign-in?mode=first-time" className="text-thyme-deep font-medium hover:underline">
                    Start your journal →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: CARE, SAFETY & CLINICAL BOUNDARIES */}
        <section
          id="clinical-boundaries"
          className="w-full bg-surface-low border-t border-hairline-sage py-16 md:py-24"
        >
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8">
            <div className="max-w-2xl mb-10">
              <span className="font-mono text-xs text-thyme-deep tracking-wider uppercase block mb-2">
                Care &amp; Boundaries
              </span>
              <h2 className="text-2xl md:text-3xl font-semibold text-ink-graphite tracking-tight">
                Built with clinical humility and data dignity
              </h2>
              <p className="text-base text-slate-quiet mt-3 leading-relaxed">
                Technology is best used to help you organize observations and prepare clear questions—not replace the judgment of trained clinicians.
              </p>
            </div>

            {/* Emergency Safety Callout */}
            <div className="bg-surface-paper rounded-xl border border-hairline-sage border-l-4 border-l-alert-soft p-6 md:p-8 mb-10">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <AlertCircle className="w-6 h-6 text-alert-soft mt-0.5 flex-shrink-0" aria-hidden="true" />
                  <div>
                    <span className="font-mono text-xs uppercase tracking-wider text-alert-soft font-semibold block mb-1">
                      When to seek urgent care
                    </span>
                    <p className="text-base text-ink-graphite leading-relaxed">
                      If you experience sudden severe symptoms—such as chest pain, shortness of breath, speech difficulty, or vision loss—seek immediate emergency medical care.
                    </p>
                  </div>
                </div>
                <div className="shrink-0 font-mono text-xs text-alert-soft border border-alert-soft/30 px-3 py-1.5 rounded">
                  CALL 911 / 112 / 999
                </div>
              </div>
            </div>

            {/* Three Pillars */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-surface-paper border border-hairline-sage rounded-xl p-6 sm:p-7">
                <Stethoscope className="w-6 h-6 text-thyme-deep mb-4" aria-hidden="true" />
                <h3 className="text-lg font-semibold text-ink-graphite mb-2">
                  Not a diagnostic service
                </h3>
                <p className="text-sm text-slate-quiet leading-relaxed">
                  Luma is an AI health companion, not a licensed healthcare provider, and does not diagnose conditions, prescribe medications, or replace medical care.
                </p>
              </div>

              <div className="bg-surface-paper border border-hairline-sage rounded-xl p-6 sm:p-7">
                <KeyRound className="w-6 h-6 text-thyme-deep mb-4" aria-hidden="true" />
                <h3 className="text-lg font-semibold text-ink-graphite mb-2">
                  Private to your session
                </h3>
                <p className="text-sm text-slate-quiet leading-relaxed">
                  Health entries stay in your current session memory without persisting to browser storage, and you decide when to export a copy.
                </p>
              </div>

              <div className="bg-surface-paper border border-hairline-sage rounded-xl p-6 sm:p-7">
                <BookOpen className="w-6 h-6 text-thyme-deep mb-4" aria-hidden="true" />
                <h3 className="text-lg font-semibold text-ink-graphite mb-2">
                  Clear, plain language
                </h3>
                <p className="text-sm text-slate-quiet leading-relaxed">
                  Every generated prompt is clearly labeled so your own observations and general educational notes never get mixed up.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: CLOSING INVITATION */}
        <section className="w-full bg-canvas-porcelain py-16 md:py-24 border-t border-hairline-sage">
          <div className="max-w-[1360px] mx-auto px-5 sm:px-8 text-center">
            <div className="max-w-xl mx-auto flex flex-col items-center">
              <h2 className="text-2xl md:text-4xl font-semibold text-ink-graphite tracking-tight mb-4">
                Begin organizing your health reflections today.
              </h2>
              <p className="text-base sm:text-lg text-slate-quiet mb-8 leading-relaxed">
                Take deliberate notes, follow symptom patterns over time, and arrive at your next appointment prepared.
              </p>

              <div className="flex flex-col sm:flex-row items-center gap-3.5 w-full sm:w-auto">
                {isSignedIn ? (
                  <>
                    <Link
                      href="/overview"
                      className="w-full sm:w-auto min-h-[48px] px-7 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium flex items-center justify-center gap-2 shadow-sm active:translate-y-px transition-all"
                    >
                      <span>Open Overview</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/conversation"
                      className="w-full sm:w-auto min-h-[48px] px-6 rounded-[10px] bg-surface-paper border border-hairline-sage text-slate-quiet hover:text-ink-graphite text-sm font-medium flex items-center justify-center transition-colors"
                    >
                      Go to Conversation
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/sign-in?mode=first-time"
                      className="w-full sm:w-auto min-h-[48px] px-7 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium flex items-center justify-center gap-2 shadow-sm active:translate-y-px transition-all"
                    >
                      <span>Get started</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    <Link
                      href="/sign-in"
                      className="w-full sm:w-auto min-h-[48px] px-6 rounded-[10px] bg-surface-paper border border-hairline-sage text-slate-quiet hover:text-ink-graphite text-sm font-medium flex items-center justify-center transition-colors"
                    >
                      Already have an account? Sign in
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="w-full bg-canvas-porcelain border-t border-hairline-sage">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-12">
          <div className="p-5 rounded-xl bg-alert-soft/[0.04] border border-alert-soft/20 mb-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-shrink-0">
              <Info className="w-5 h-5 text-alert-soft" aria-hidden="true" />
              <span className="font-mono text-xs uppercase tracking-wider text-alert-soft font-medium">
                Safety Notice
              </span>
            </div>
            <p className="text-sm text-slate-quiet leading-relaxed">
              Luma offers personal health journaling and general information, not medical diagnosis or triage. In an emergency, dial local emergency services (911 / 112) immediately.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-quiet">
            <div className="flex items-center gap-2.5">
              <LumaLogo size={22} />
              <span className="font-medium text-ink-graphite">Luma — Personal Health Companion</span>
            </div>
            <div className="flex items-center gap-6">
              {!isSignedIn ? (
                <Link href="/sign-in" className="hover:text-ink-graphite transition-colors">
                  Sign in
                </Link>
              ) : (
                <Link href="/conversations" className="hover:text-ink-graphite transition-colors">
                  Past Chats
                </Link>
              )}
              <Link
                href={isSignedIn ? "/health-history" : "/onboarding"}
                className="hover:text-ink-graphite transition-colors"
              >
                {isSignedIn ? "Health History" : "Onboarding"}
              </Link>
              <Link href="/overview" className="hover:text-ink-graphite transition-colors">
                Overview
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
