"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export type MeasurementUnits = "metric" | "imperial";

export interface HealthContextData {
  ageRange: string;
  allergies: string;
  medications: string;
  conditions: string;
}

export interface ProfilePatch {
  fullName?: string;
  preferredName?: string;
  email?: string;
  phone?: string;
  clinicianName?: string;
  clinicianSpecialty?: string;
  emergencyName?: string;
  emergencyRelation?: string;
  emergencyPhone?: string;
  units?: MeasurementUnits | null;
  vocab?: "standard" | "clinical";
  sensitivity?: "detailed" | "concise" | "minimal";
  highContrast?: boolean;
  textScale?: "100%" | "110%" | "125%";
  reducedMotion?: boolean;
  retention?: "indefinite" | "12m" | "90d";
  notifyPreVisit?: boolean;
  notifyMicroCheck?: boolean;
  notifyWeeklyDigest?: boolean;
}

export interface SessionState {
  userId: string | null;
  userEmail: string;
  isAuthReady: boolean;
  isSupabaseReady: boolean;
  preferredName: string;
  units: MeasurementUnits | null;
  clinicianName: string;
  healthContext: HealthContextData;
  hasCompletedOnboarding: boolean;
  setPreferredName: (name: string) => void;
  setUnits: (units: MeasurementUnits | null) => void;
  setClinicianName: (name: string) => void;
  updateProfile: (patch: ProfilePatch) => Promise<void>;
  completeOnboarding: (
    name: string,
    units: MeasurementUnits,
    context?: HealthContextData
  ) => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const DEFAULT_HEALTH_CONTEXT: HealthContextData = {
  ageRange: "",
  allergies: "",
  medications: "",
  conditions: "",
};

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const isSupabaseReady = isSupabaseConfigured();

  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [isAuthReady, setIsAuthReady] = useState(!isSupabaseReady);

  const [preferredName, setPreferredNameState] = useState("");
  const [units, setUnitsState] = useState<MeasurementUnits | null>(null);
  const [clinicianName, setClinicianNameState] = useState("");
  const [healthContext, setHealthContext] = useState<HealthContextData>(
    DEFAULT_HEALTH_CONTEXT
  );
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);

  const loadUserProfile = useCallback(async (user: User) => {
    const supabase = createClient();
    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const metaName =
      (meta.preferred_name as string) ||
      (meta.full_name as string) ||
      (meta.name as string) ||
      "";
    const metaUnits = (meta.units as MeasurementUnits | undefined) ?? null;
    const metaClinician = (meta.clinician_name as string) || "";
    const metaOnboarded = Boolean(meta.has_completed_onboarding);

    if (!supabase) return;

    const { data } = await supabase
      .from("profiles")
      .select(
        "preferred_name, full_name, email, clinician_name, units, age_range, allergies, medications, conditions, has_completed_onboarding"
      )
      .eq("id", user.id)
      .maybeSingle();

    if (data) {
      setPreferredNameState(data.preferred_name || data.full_name || metaName);
      setUserEmail(data.email || user.email || "");
      setClinicianNameState(data.clinician_name || metaClinician);
      setUnitsState((data.units as MeasurementUnits | null) ?? metaUnits);
      setHealthContext({
        ageRange: data.age_range || (meta.age_range as string) || "",
        allergies: data.allergies || (meta.allergies as string) || "",
        medications: data.medications || (meta.medications as string) || "",
        conditions: data.conditions || (meta.conditions as string) || "",
      });
      setHasCompletedOnboarding(Boolean(data.has_completed_onboarding) || metaOnboarded);
    } else {
      setPreferredNameState(metaName);
      setUserEmail(user.email || "");
      setClinicianNameState(metaClinician);
      setUnitsState(metaUnits);
      setHealthContext({
        ageRange: (meta.age_range as string) || "",
        allergies: (meta.allergies as string) || "",
        medications: (meta.medications as string) || "",
        conditions: (meta.conditions as string) || "",
      });
      setHasCompletedOnboarding(metaOnboarded);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const supabase = createClient();
    if (!supabase) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await loadUserProfile(user);
    }
  }, [loadUserProfile]);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      setIsAuthReady(true);
      return;
    }

    let active = true;

    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!active) return;
      if (user) {
        setUserId(user.id);
        setUserEmail(user.email || "");
        await loadUserProfile(user);
      } else {
        setUserId(null);
      }
      if (active) setIsAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!active) return;
      const user = session?.user ?? null;
      if (user) {
        setUserId(user.id);
        setUserEmail(user.email || "");
        await loadUserProfile(user);
      } else {
        setUserId(null);
        setUserEmail("");
        setPreferredNameState("");
        setUnitsState(null);
        setClinicianNameState("");
        setHealthContext(DEFAULT_HEALTH_CONTEXT);
        setHasCompletedOnboarding(false);
      }
      setIsAuthReady(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const updateProfile = useCallback(
    async (patch: ProfilePatch) => {
      if (patch.preferredName !== undefined) setPreferredNameState(patch.preferredName);
      if (patch.units !== undefined) setUnitsState(patch.units);
      if (patch.clinicianName !== undefined) setClinicianNameState(patch.clinicianName);

      const supabase = createClient();
      if (!supabase || !userId) return;

      // 1. Sync key user details directly into Supabase Auth user_metadata
      const authData: Record<string, unknown> = {};
      if (patch.fullName !== undefined) authData.full_name = patch.fullName;
      if (patch.preferredName !== undefined) {
        authData.preferred_name = patch.preferredName;
        authData.name = patch.preferredName;
      }
      if (patch.phone !== undefined) authData.phone = patch.phone;
      if (patch.clinicianName !== undefined) authData.clinician_name = patch.clinicianName;
      if (patch.units !== undefined) authData.units = patch.units;

      if (Object.keys(authData).length > 0) {
        await supabase.auth.updateUser({ data: authData });
      }

      // 2. Persist full structured profile into public.profiles
      const dbPayload: Record<string, unknown> = {
        id: userId,
        updated_at: new Date().toISOString(),
      };
      if (patch.fullName !== undefined) dbPayload.full_name = patch.fullName;
      if (patch.preferredName !== undefined) dbPayload.preferred_name = patch.preferredName;
      if (patch.email !== undefined) dbPayload.email = patch.email;
      if (patch.phone !== undefined) dbPayload.phone = patch.phone;
      if (patch.clinicianName !== undefined) dbPayload.clinician_name = patch.clinicianName;
      if (patch.clinicianSpecialty !== undefined)
        dbPayload.clinician_specialty = patch.clinicianSpecialty;
      if (patch.emergencyName !== undefined) dbPayload.emergency_name = patch.emergencyName;
      if (patch.emergencyRelation !== undefined)
        dbPayload.emergency_relation = patch.emergencyRelation;
      if (patch.emergencyPhone !== undefined) dbPayload.emergency_phone = patch.emergencyPhone;
      if (patch.units !== undefined) dbPayload.units = patch.units;
      if (patch.vocab !== undefined) dbPayload.vocab = patch.vocab;
      if (patch.sensitivity !== undefined) dbPayload.sensitivity = patch.sensitivity;
      if (patch.highContrast !== undefined) dbPayload.high_contrast = patch.highContrast;
      if (patch.textScale !== undefined) dbPayload.text_scale = patch.textScale;
      if (patch.reducedMotion !== undefined) dbPayload.reduced_motion = patch.reducedMotion;
      if (patch.retention !== undefined) dbPayload.retention = patch.retention;
      if (patch.notifyPreVisit !== undefined) dbPayload.notify_pre_visit = patch.notifyPreVisit;
      if (patch.notifyMicroCheck !== undefined)
        dbPayload.notify_micro_check = patch.notifyMicroCheck;
      if (patch.notifyWeeklyDigest !== undefined)
        dbPayload.notify_weekly_digest = patch.notifyWeeklyDigest;

      await supabase.from("profiles").upsert(dbPayload, { onConflict: "id" });
    },
    [userId]
  );

  const setPreferredName = useCallback(
    (name: string) => {
      void updateProfile({ preferredName: name });
    },
    [updateProfile]
  );

  const setUnits = useCallback(
    (nextUnits: MeasurementUnits | null) => {
      void updateProfile({ units: nextUnits });
    },
    [updateProfile]
  );

  const setClinicianName = useCallback(
    (name: string) => {
      void updateProfile({ clinicianName: name });
    },
    [updateProfile]
  );

  const completeOnboarding = useCallback(
    async (name: string, chosenUnits: MeasurementUnits, context?: HealthContextData) => {
      setPreferredNameState(name);
      setUnitsState(chosenUnits);
      if (context) {
        setHealthContext(context);
      }
      setHasCompletedOnboarding(true);

      const supabase = createClient();
      if (!supabase || !userId) return;

      const onboardingMeta = {
        preferred_name: name,
        name,
        units: chosenUnits,
        age_range: context?.ageRange ?? "",
        allergies: context?.allergies ?? "",
        medications: context?.medications ?? "",
        conditions: context?.conditions ?? "",
        has_completed_onboarding: true,
      };

      await Promise.all([
        supabase.auth.updateUser({ data: onboardingMeta }),
        supabase.from("profiles").upsert(
          {
            id: userId,
            email: userEmail,
            preferred_name: name,
            units: chosenUnits,
            age_range: context?.ageRange ?? "",
            allergies: context?.allergies ?? "",
            medications: context?.medications ?? "",
            conditions: context?.conditions ?? "",
            has_completed_onboarding: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        ),
      ]);
    },
    [userId, userEmail]
  );

  const signOut = useCallback(async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUserId(null);
    setUserEmail("");
    setPreferredNameState("");
    setUnitsState(null);
    setClinicianNameState("");
    setHealthContext(DEFAULT_HEALTH_CONTEXT);
    setHasCompletedOnboarding(false);
  }, []);

  return (
    <SessionContext.Provider
      value={{
        userId,
        userEmail,
        isAuthReady,
        isSupabaseReady,
        preferredName,
        units,
        clinicianName,
        healthContext,
        hasCompletedOnboarding,
        setPreferredName,
        setUnits,
        setClinicianName,
        updateProfile,
        completeOnboarding,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useLumaSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useLumaSession must be used within SessionProvider");
  }
  return ctx;
}
