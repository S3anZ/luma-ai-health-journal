import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next");

  const supabase = await createServerSupabaseClient();
  if (!supabase || !code) {
    return NextResponse.redirect(`${origin}/sign-in`);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/sign-in?error=auth_callback_failed`);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (nextParam && nextParam.startsWith("/")) {
    return NextResponse.redirect(`${origin}${nextParam}`);
  }

  let onboarded = Boolean(user?.user_metadata?.has_completed_onboarding);
  if (!onboarded && user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("has_completed_onboarding")
      .eq("id", user.id)
      .maybeSingle();
    onboarded = Boolean(profile?.has_completed_onboarding);
  }

  return NextResponse.redirect(`${origin}${onboarded ? "/overview" : "/onboarding"}`);
}
