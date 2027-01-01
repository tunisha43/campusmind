import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to view your academic profile." },
        { status: 401 }
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("full_name, matric_number, university_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    let institution = "";

    if (profile?.university_id) {
      const { data: university, error: universityError } = await supabase
        .from("universities")
        .select("name")
        .eq("id", profile.university_id)
        .maybeSingle();

      if (universityError) throw universityError;
      institution = university?.name || "";
    }

    const { data: academicProfile, error: academicError } = await supabase
      .from("academic_profiles")
      .select("faculty, department")
      .eq("user_id", user.id)
      .eq("is_current", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (academicError) throw academicError;

    return NextResponse.json({
      profile: {
        fullName: profile?.full_name || "",
        matricNumber: profile?.matric_number || "",
        institution,
        faculty: academicProfile?.faculty || "",
        department: academicProfile?.department || "",
      },
    });
  } catch (error) {
    console.error("PowerPoint profile fetch error:", error);

    return NextResponse.json(
      { error: "Unable to load your academic profile." },
      { status: 500 }
    );
  }
}
