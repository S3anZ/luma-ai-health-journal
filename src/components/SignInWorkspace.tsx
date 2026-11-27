"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { LumaLogo } from "./LumaLogo";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

type AuthMode = "signin" | "signup" | "forgot";

export function SignInWorkspace() {
  const router = useRouter();
  const supabaseReady = isSupabaseConfigured();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "first-time") {
        setMode("signup");
      }
      if (params.get("error") === "auth_callback_failed") {
        setErrorMsg("Your sign-in link expired or was invalid. Please try again.");
      }
    }
  }, []);

  const handleKeyCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.getModifierState) {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  const handleResendConfirmation = async () => {
    const supabase = createClient();
    if (!supabase || !pendingConfirmationEmail) return;
    setErrorMsg(null);
    setInfoMsg(null);

    const { error } = await supabase.auth.resend({
      type: "signup",
      email: pendingConfirmationEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setInfoMsg(`Confirmation email re-sent to ${pendingConfirmationEmail}.`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const supabase = createClient();

    if (!supabase) {
      setErrorMsg("Supabase environment variables are not configured in .env.local.");
      return;
    }

    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setErrorMsg("Please enter your email address.");
      return;
    }

    if (mode === "forgot") {
      setIsSubmitting(true);
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: `${window.location.origin}/auth/callback?next=/settings-and-profile`,
      });
      setIsSubmitting(false);

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setInfoMsg(
        `If an account exists for ${trimmedEmail}, a password reset link has been sent.`
      );
      return;
    }

    if (!password) {
      setErrorMsg("Please enter your password.");
      return;
    }

    if (mode === "signup") {
      if (password.length < 6) {
        setErrorMsg("Password must be at least 6 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg("Passwords do not match.");
        return;
      }
    }

    setIsSubmitting(true);

    try {
      if (mode === "signup") {
        const cleanName = fullName.trim();
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              full_name: cleanName,
              preferred_name: cleanName,
              name: cleanName,
              has_completed_onboarding: false,
            },
          },
        });

        if (error) {
          setErrorMsg(error.message);
          setIsSubmitting(false);
          return;
        }

        if (data.user && cleanName) {
          await supabase.from("profiles").upsert(
            {
              id: data.user.id,
              email: trimmedEmail,
              full_name: cleanName,
              preferred_name: cleanName,
            },
            { onConflict: "id" }
          );
        }

        if (!data.session) {
          setPendingConfirmationEmail(trimmedEmail);
          setInfoMsg(
            `Account created for ${trimmedEmail}. Please check your inbox to confirm your email, then sign in.`
          );
          setMode("signin");
          setPassword("");
          setConfirmPassword("");
          setIsSubmitting(false);
          return;
        }

        router.push("/onboarding");
        router.refresh();
        return;
      }

      // Sign in
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        setIsSubmitting(false);
        return;
      }

      const user = data.user;
      if (user) {
        const metaOnboarded = Boolean(user.user_metadata?.has_completed_onboarding);
        if (!metaOnboarded) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("has_completed_onboarding")
            .eq("id", user.id)
            .maybeSingle();

          if (!profile || !profile.has_completed_onboarding) {
            router.push("/onboarding");
            router.refresh();
            return;
          }
        }
      }

      router.push("/overview");
      router.refresh();
    } catch {
      setErrorMsg("Unable to reach authentication service. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-canvas-porcelain text-ink-graphite min-h-screen flex flex-col justify-between">
      {/* Top Header */}
      <header className="fixed top-0 w-full z-50 bg-canvas-porcelain/95 border-b border-hairline-sage/80">
        <div className="h-16 max-w-[1360px] mx-auto px-4 sm:px-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <LumaLogo
              size={28}
              className="transition-transform duration-200 group-hover:scale-105"
            />
            <span className="text-lg font-semibold text-ink-graphite tracking-tight">Luma</span>
          </Link>
          <Link
            href="/"
            className="flex items-center gap-1.5 text-[13px] font-medium text-slate-quiet hover:text-thyme-deep transition-colors px-2 py-2 min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Luma</span>
          </Link>
        </div>
      </header>

      <main className="w-full pt-20 pb-10 flex-1 flex flex-col justify-center items-center px-4 sm:px-6">
        <div className="w-full max-w-[440px] flex flex-col gap-6 py-4">
          {/* Screen Title */}
          <div className="flex flex-col items-center text-center gap-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container text-slate-quiet">
              <span className="w-1.5 h-1.5 rounded-full bg-thyme-deep" aria-hidden="true" />
              <span className="font-mono text-xs tracking-wider uppercase">
                {mode === "signup"
                  ? "Create Account"
                  : mode === "forgot"
                  ? "Password Recovery"
                  : "Account Access"}
              </span>
            </div>
            <h1 className="text-3xl font-semibold text-ink-graphite tracking-tight">
              {mode === "signup"
                ? "Start your journal"
                : mode === "forgot"
                ? "Reset password"
                : "Welcome back"}
            </h1>
            <p className="text-base text-slate-quiet max-w-[380px]">
              {mode === "signup"
                ? "Create a private Supabase account to store your health notes and visit agendas."
                : mode === "forgot"
                ? "Enter your account email and we will send a recovery link."
                : "Sign in to access your personal health journal and clinician summaries."}
            </p>
          </div>

          {/* Main Authentication Sheet */}
          <div className="bg-surface-paper border border-hairline-sage/80 shadow-sm rounded-xl p-6 sm:p-8 flex flex-col gap-6">
            {mode !== "forgot" && (
              <div className="grid grid-cols-2 p-1 rounded-lg bg-surface-low border border-hairline-sage/70">
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setErrorMsg(null);
                  }}
                  className={`min-h-[38px] rounded-md text-sm font-medium transition-colors ${
                    mode === "signin"
                      ? "bg-surface-paper text-ink-graphite shadow-xs"
                      : "text-slate-quiet hover:text-ink-graphite"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`min-h-[38px] rounded-md text-sm font-medium transition-colors ${
                    mode === "signup"
                      ? "bg-surface-paper text-ink-graphite shadow-xs"
                      : "text-slate-quiet hover:text-ink-graphite"
                  }`}
                >
                  Create account
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
              {mode === "signup" && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="signup-name" className="text-sm text-ink-graphite font-medium">
                      Full or preferred name
                    </label>
                    <span className="text-xs text-slate-quiet">Optional</span>
                  </div>
                  <input
                    id="signup-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                    className="w-full min-h-[44px] px-3.5 bg-canvas-porcelain border border-hairline-sage rounded-lg text-ink-graphite text-base placeholder:text-slate-quiet/70 focus:bg-surface-paper focus:border-thyme-deep transition-colors"
                  />
                </div>
              )}

              {/* Email Field */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="signin-email" className="text-sm text-ink-graphite font-medium">
                  Email address
                </label>
                <input
                  id="signin-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="name@example.com"
                  className="w-full min-h-[44px] px-3.5 bg-canvas-porcelain border border-hairline-sage rounded-lg text-ink-graphite text-base placeholder:text-slate-quiet/70 focus:bg-surface-paper focus:border-thyme-deep transition-colors"
                />
              </div>

              {/* Password Field */}
              {mode !== "forgot" && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="signin-password"
                      className="text-sm text-ink-graphite font-medium"
                    >
                      Password
                    </label>
                    {mode === "signin" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setErrorMsg(null);
                          setInfoMsg(null);
                        }}
                        className="text-[13px] font-medium text-thyme-deep hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>

                  <div className="relative flex items-center">
                    <input
                      id="signin-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      onKeyUp={handleKeyCheck}
                      placeholder={mode === "signup" ? "At least 6 characters" : "Enter password"}
                      className="w-full min-h-[44px] pl-3.5 pr-11 bg-canvas-porcelain border border-hairline-sage rounded-lg text-ink-graphite text-base placeholder:text-slate-quiet/70 focus:bg-surface-paper focus:border-thyme-deep transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2 p-2 text-slate-quiet hover:text-ink-graphite rounded transition-colors flex items-center justify-center"
                    >
                      {showPassword ? (
                        <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {capsLockOn && (
                    <div
                      role="status"
                      className="flex items-center gap-2 p-2.5 rounded-lg bg-alert-soft/10 text-alert-soft text-xs font-medium"
                    >
                      <AlertTriangle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                      <span>Caps Lock is active. Passwords are case-sensitive.</span>
                    </div>
                  )}
                </div>
              )}

              {mode === "signup" && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="signup-confirm-password"
                    className="text-sm text-ink-graphite font-medium"
                  >
                    Confirm password
                  </label>
                  <input
                    id="signup-confirm-password"
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Re-enter password"
                    className="w-full min-h-[44px] px-3.5 bg-canvas-porcelain border border-hairline-sage rounded-lg text-ink-graphite text-base placeholder:text-slate-quiet/70 focus:bg-surface-paper focus:border-thyme-deep transition-colors"
                  />
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-alert-soft/10 border border-alert-soft/30 text-xs text-alert-soft font-medium"
                >
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="p-3 rounded-lg bg-thyme-tint/50 border border-thyme-deep/30 text-xs text-thyme-deep font-medium flex flex-col gap-2"
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{infoMsg}</span>
                  </div>
                  {pendingConfirmationEmail && (
                    <button
                      type="button"
                      onClick={() => void handleResendConfirmation()}
                      className="self-start text-xs underline hover:text-ink-graphite"
                    >
                      Resend confirmation email
                    </button>
                  )}
                </div>
              )}

              {/* Primary Action Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[44px] bg-thyme-deep hover:bg-thyme-hover text-white text-sm font-medium rounded-[10px] flex items-center justify-center gap-2 transition-all active:translate-y-px shadow-sm disabled:opacity-80"
              >
                <span>
                  {isSubmitting
                    ? mode === "signup"
                      ? "Creating account..."
                      : mode === "forgot"
                      ? "Sending link..."
                      : "Signing in..."
                    : mode === "signup"
                    ? "Create account & continue"
                    : mode === "forgot"
                    ? "Send reset link"
                    : "Sign in"}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              {mode === "forgot" && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="text-xs font-medium text-slate-quiet hover:text-ink-graphite text-center"
                >
                  Back to sign in
                </button>
              )}
            </form>
          </div>

          {/* Medical Scope Notice */}
          <div className="p-4 rounded-xl bg-surface-container flex flex-col gap-2">
            <div className="flex items-start gap-2 text-slate-quiet">
              <Info className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
              <p className="text-xs text-slate-quiet leading-relaxed">
                <strong className="text-ink-graphite font-medium">Clinical Notice:</strong> Luma provides personal health organization and educational information. It is not a licensed clinician and does not provide medical diagnosis or triage.
              </p>
            </div>
            <div className="pt-1 flex items-center justify-between text-slate-quiet font-mono text-[11px]">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-thyme-deep" aria-hidden="true" />
                <span>{supabaseReady ? "SUPABASE AUTH READY" : "ENV CONFIG MISSING"}</span>
              </span>
              <span>ROW-LEVEL ISOLATION</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="w-full py-6 text-center">
        <div className="max-w-[1360px] mx-auto px-4 flex items-center justify-center gap-4 text-slate-quiet text-xs">
          <span>Luma Health Companion</span>
          <span aria-hidden="true">•</span>
          <Link href="/#clinical-boundaries" className="hover:text-ink-graphite transition-colors">
            Practice Scope
          </Link>
          <span aria-hidden="true">•</span>
          <Link href="/#clinical-boundaries" className="hover:text-ink-graphite transition-colors">
            Privacy &amp; Safety
          </Link>
        </div>
      </footer>
    </div>
  );
}
