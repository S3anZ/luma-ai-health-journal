"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Lock } from "lucide-react";
import { useLumaSession } from "@/context/SessionContext";
import { LumaLogo } from "./LumaLogo";

type UnitsChoice = "metric" | "imperial" | null;
type OnboardingStep = 1 | 2 | 3;

export function OnboardingFlow() {
  const router = useRouter();
  const {
    completeOnboarding,
    preferredName: savedName,
    units: savedUnits,
    healthContext: savedContext,
  } = useLumaSession();

  const [step, setStep] = useState<OnboardingStep>(1);
  const [preferredName, setPreferredName] = useState(savedName || "");
  const [units, setUnits] = useState<UnitsChoice>(savedUnits);

  // Step 3 progressive reveal fields (1: Age Range, 2: +Allergies, 3: +Medications, 4: +Conditions)
  const [revealedCount, setRevealedCount] = useState<number>(1);
  const [ageRange, setAgeRange] = useState(savedContext.ageRange || "");
  const [allergies, setAllergies] = useState(savedContext.allergies || "");
  const [medications, setMedications] = useState(savedContext.medications || "");
  const [conditions, setConditions] = useState(savedContext.conditions || "");

  const [error, setError] = useState<string | null>(null);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const allergiesInputRef = useRef<HTMLInputElement>(null);
  const medsInputRef = useRef<HTMLInputElement>(null);
  const conditionsInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step === 1) {
      nameInputRef.current?.focus();
    }
  }, [step]);

  const handleNameAdvance = () => {
    if (!preferredName.trim()) {
      setError("Please enter your name to continue.");
      nameInputRef.current?.focus();
      return;
    }
    setError(null);
    setStep(2);
  };

  const handleUnitsAdvance = () => {
    if (!units) {
      setError("Please choose Metric or Imperial.");
      return;
    }
    setError(null);
    setStep(3);
  };

  const handleFinish = async () => {
    if (!preferredName.trim() || !units) return;
    setIsRedirecting(true);
    await completeOnboarding(preferredName.trim(), units, {
      ageRange,
      allergies: allergies.trim(),
      medications: medications.trim(),
      conditions: conditions.trim(),
    });
    router.push("/overview");
  };

  const handleAgeSelect = (value: string) => {
    setAgeRange(value);
    if (value && revealedCount < 2) {
      setRevealedCount(2);
      setTimeout(() => allergiesInputRef.current?.focus(), 60);
    }
  };

  const revealNextField = (targetCount: number, focusRef?: React.RefObject<HTMLInputElement | null>) => {
    setRevealedCount((prev) => Math.max(prev, targetCount));
    if (focusRef) {
      setTimeout(() => focusRef.current?.focus(), 60);
    }
  };

  return (
    <div className="min-h-screen bg-canvas-porcelain text-ink-graphite flex flex-col justify-between px-5 sm:px-8 py-8 sm:py-12">
      {/* Minimal Top Bar */}
      <header className="w-full max-w-[680px] mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <LumaLogo
            size={28}
            className="transition-transform duration-200 group-hover:scale-105"
          />
          <span className="text-lg font-semibold tracking-tight text-ink-graphite">
            Luma
          </span>
        </Link>

        <div className="flex items-center gap-4">
          {step > 1 && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep((prev) => (prev === 3 ? 2 : 1));
              }}
              className="flex items-center gap-1 text-xs font-medium text-slate-quiet hover:text-ink-graphite transition-colors min-h-[36px] px-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
          )}
          <span className="font-mono text-xs text-slate-quiet">
            0{step} / 03
          </span>
        </div>
      </header>

      {/* Container-free Editorial Stage */}
      <main className="w-full max-w-[540px] mx-auto my-auto py-12 flex flex-col">
        {step === 1 && (
          <section aria-labelledby="step-name-heading" className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-thyme-deep">
                Step 01 · Introduction
              </span>
              <h1
                id="step-name-heading"
                className="text-[clamp(1.75rem,3vw,2.25rem)] leading-tight font-semibold text-ink-graphite tracking-tight"
              >
                What&apos;s your name?
              </h1>
              <p className="text-base text-slate-quiet leading-relaxed">
                These details help tailor general health information to you.
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <label htmlFor="onboarding-name" className="sr-only">
                Preferred name
              </label>
              <input
                ref={nameInputRef}
                id="onboarding-name"
                type="text"
                value={preferredName}
                onChange={(e) => {
                  setPreferredName(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleNameAdvance();
                  }
                }}
                placeholder="Type your preferred name..."
                aria-invalid={!!error}
                className="w-full bg-transparent border-b-2 border-hairline-sage focus:border-thyme-deep py-3 text-2xl sm:text-[26px] text-ink-graphite placeholder:text-slate-quiet/50 focus:outline-none transition-colors"
              />
              {error && (
                <p role="alert" className="text-xs text-alert-soft font-medium pt-1">
                  {error}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-4">
              <span className="font-mono text-xs text-slate-quiet hidden sm:inline">
                Press Enter ↵
              </span>
              <button
                type="button"
                onClick={handleNameAdvance}
                className="min-h-[44px] px-6 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium flex items-center gap-2 transition-all active:translate-y-px ml-auto"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section
            aria-labelledby="step-units-heading"
            className="flex flex-col gap-6"
            onKeyDown={(e) => {
              if (e.key === "Enter" && units) {
                e.preventDefault();
                handleUnitsAdvance();
              }
            }}
          >
            <div className="flex flex-col gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-thyme-deep">
                Step 02 · Preferences
              </span>
              <h1
                id="step-units-heading"
                className="text-[clamp(1.75rem,3vw,2.25rem)] leading-tight font-semibold text-ink-graphite tracking-tight"
              >
                Measurement units
              </h1>
              <p className="text-base text-slate-quiet leading-relaxed">
                Hi {preferredName.trim()}, which units would you like Luma to use for measurements?
              </p>
            </div>

            <fieldset className="flex flex-col divide-y divide-hairline-sage border-y border-hairline-sage">
              <legend className="sr-only">Measurement units</legend>

              <label className="py-4 flex items-center justify-between gap-4 cursor-pointer group">
                <div className="flex items-center gap-3.5">
                  <input
                    type="radio"
                    name="measurement-units"
                    value="metric"
                    checked={units === "metric"}
                    onChange={() => {
                      setUnits("metric");
                      setError(null);
                    }}
                    className="w-4 h-4 accent-thyme-deep cursor-pointer"
                  />
                  <div className="flex flex-col">
                    <span className="text-lg font-medium text-ink-graphite group-hover:text-thyme-deep transition-colors">
                      Metric
                    </span>
                    <span className="font-mono text-xs text-slate-quiet">
                      Kilograms, centimeters, Celsius (kg, cm, °C)
                    </span>
                  </div>
                </div>
                {units === "metric" && (
                  <Check className="w-5 h-5 text-thyme-deep flex-shrink-0" aria-hidden="true" />
                )}
              </label>

              <label className="py-4 flex items-center justify-between gap-4 cursor-pointer group">
                <div className="flex items-center gap-3.5">
                  <input
                    type="radio"
                    name="measurement-units"
                    value="imperial"
                    checked={units === "imperial"}
                    onChange={() => {
                      setUnits("imperial");
                      setError(null);
                    }}
                    className="w-4 h-4 accent-thyme-deep cursor-pointer"
                  />
                  <div className="flex flex-col">
                    <span className="text-lg font-medium text-ink-graphite group-hover:text-thyme-deep transition-colors">
                      Imperial
                    </span>
                    <span className="font-mono text-xs text-slate-quiet">
                      Pounds, inches, Fahrenheit (lbs, in, °F)
                    </span>
                  </div>
                </div>
                {units === "imperial" && (
                  <Check className="w-5 h-5 text-thyme-deep flex-shrink-0" aria-hidden="true" />
                )}
              </label>
            </fieldset>

            {error && (
              <p role="alert" className="text-xs text-alert-soft font-medium">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between pt-2">
              <span className="font-mono text-xs text-slate-quiet hidden sm:inline">
                Select one, then press Enter ↵
              </span>
              <button
                type="button"
                onClick={handleUnitsAdvance}
                className="min-h-[44px] px-6 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium flex items-center gap-2 transition-all active:translate-y-px ml-auto"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {step === 3 && (
          <section aria-labelledby="step-context-heading" className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs uppercase tracking-wider text-thyme-deep">
                  Step 03 · Health Context
                </span>
                <span className="font-mono text-xs text-slate-quiet">OPTIONAL</span>
              </div>
              <h1
                id="step-context-heading"
                className="text-[clamp(1.75rem,3vw,2.25rem)] leading-tight font-semibold text-ink-graphite tracking-tight"
              >
                A little health context
              </h1>
              <p className="text-base text-slate-quiet leading-relaxed">
                Sharing these details is optional. You can fill in what feels helpful or skip straight to your journal.
              </p>
            </div>

            <div className="flex flex-col gap-6 pt-2">
              {/* 1. Age Range */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="context-age-range"
                  className="text-sm font-medium text-ink-graphite"
                >
                  Age range
                </label>
                <select
                  id="context-age-range"
                  value={ageRange}
                  onChange={(e) => handleAgeSelect(e.target.value)}
                  className="w-full min-h-[44px] bg-transparent border-b border-hairline-sage focus:border-thyme-deep py-2 text-base text-ink-graphite focus:outline-none cursor-pointer"
                >
                  <option value="">Select age range...</option>
                  <option value="18–29">18–29</option>
                  <option value="30–39">30–39</option>
                  <option value="40–49">40–49</option>
                  <option value="50–59">50–59</option>
                  <option value="60+">60+</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>

              {/* 2. Allergies (reveals after Age Range) */}
              {revealedCount >= 2 && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="context-allergies"
                      className="text-sm font-medium text-ink-graphite"
                    >
                      Allergies
                    </label>
                    {revealedCount === 2 && (
                      <button
                        type="button"
                        onClick={() => revealNextField(3, medsInputRef)}
                        className="text-xs font-medium text-thyme-deep hover:underline"
                      >
                        Next field →
                      </button>
                    )}
                  </div>
                  <input
                    ref={allergiesInputRef}
                    id="context-allergies"
                    type="text"
                    value={allergies}
                    onChange={(e) => {
                      setAllergies(e.target.value);
                      if (e.target.value.trim() && revealedCount < 3) {
                        setRevealedCount(3);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        revealNextField(3, medsInputRef);
                      }
                    }}
                    placeholder="e.g. Penicillin, pollen, or none"
                    className="w-full min-h-[44px] bg-transparent border-b border-hairline-sage focus:border-thyme-deep py-2 text-base text-ink-graphite placeholder:text-slate-quiet/60 focus:outline-none"
                  />
                </div>
              )}

              {/* 3. Current Medications (reveals after Allergies) */}
              {revealedCount >= 3 && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="context-medications"
                      className="text-sm font-medium text-ink-graphite"
                    >
                      Current medications
                    </label>
                    {revealedCount === 3 && (
                      <button
                        type="button"
                        onClick={() => revealNextField(4, conditionsInputRef)}
                        className="text-xs font-medium text-thyme-deep hover:underline"
                      >
                        Next field →
                      </button>
                    )}
                  </div>
                  <input
                    ref={medsInputRef}
                    id="context-medications"
                    type="text"
                    value={medications}
                    onChange={(e) => {
                      setMedications(e.target.value);
                      if (e.target.value.trim() && revealedCount < 4) {
                        setRevealedCount(4);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        revealNextField(4, conditionsInputRef);
                      }
                    }}
                    placeholder="e.g. Daily supplements or prescriptions, if any"
                    className="w-full min-h-[44px] bg-transparent border-b border-hairline-sage focus:border-thyme-deep py-2 text-base text-ink-graphite placeholder:text-slate-quiet/60 focus:outline-none"
                  />
                </div>
              )}

              {/* 4. Ongoing Conditions (reveals after Current Medications) */}
              {revealedCount >= 4 && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="context-conditions"
                    className="text-sm font-medium text-ink-graphite"
                  >
                    Ongoing conditions
                  </label>
                  <input
                    ref={conditionsInputRef}
                    id="context-conditions"
                    type="text"
                    value={conditions}
                    onChange={(e) => setConditions(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleFinish();
                      }
                    }}
                    placeholder="e.g. Migraines, asthma, or none"
                    className="w-full min-h-[44px] bg-transparent border-b border-hairline-sage focus:border-thyme-deep py-2 text-base text-ink-graphite placeholder:text-slate-quiet/60 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-hairline-sage">
              <button
                type="button"
                onClick={handleFinish}
                className="min-h-[44px] text-sm font-medium text-slate-quiet hover:text-ink-graphite transition-colors"
              >
                Skip for now
              </button>

              <button
                type="button"
                onClick={handleFinish}
                disabled={isRedirecting}
                className="min-h-[44px] px-6 rounded-[10px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium flex items-center gap-2 transition-all active:translate-y-px disabled:opacity-80"
              >
                <span>{isRedirecting ? "Opening Overview..." : "Continue to Overview"}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Quiet Privacy Footer */}
      <footer className="w-full max-w-[680px] mx-auto flex items-start gap-2 text-xs text-slate-quiet leading-relaxed">
        <Lock className="w-3.5 h-3.5 text-thyme-deep mt-0.5 flex-shrink-0" aria-hidden="true" />
        <p>
          Entries stay in this session only and are not saved to browser storage. Luma provides general health information and does not diagnose medical conditions.
        </p>
      </footer>
    </div>
  );
}
