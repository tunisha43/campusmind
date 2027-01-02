
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

// GET: Retrieve the student's courses and current academic profile.
export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "You must be logged in to view your courses." },
        { status: 401 }
      );
    }

    const { data: academicProfiles, error: profileError } =
      await supabase
        .from("academic_profiles")
        .select(
          "id, faculty, department, level, semester, session, is_current"
        )
        .eq("user_id", user.id)
        .eq("is_current", true)
        .order("updated_at", { ascending: false })
        .limit(1);

    if (profileError) {
      console.error("Academic profile error:", profileError);

      return NextResponse.json(
        { error: "Could not retrieve your academic profile." },
        { status: 500 }
      );
    }

    const academicProfile = academicProfiles?.[0] ?? null;

    const { data: courses, error: coursesError } = await supabase
      .from("courses")
      .select(
        "id, course_code, course_title, lecturer, credit_unit, semester, academic_profile_id, created_at, updated_at"
      )
      .eq("user_id", user.id)
      .order("course_code", { ascending: true });

    if (coursesError) {
      console.error("Courses retrieval error:", coursesError);

      return NextResponse.json(
        { error: "Could not retrieve your courses." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      courses: courses ?? [],
      academicProfile,
    });
  } catch (error) {
    console.error("Study courses GET error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

// POST: Add a course to the student's course list.
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "You must be logged in to add a course." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const courseCode =
      typeof body.course_code === "string"
        ? body.course_code.trim().toUpperCase()
        : "";

    const courseTitle =
      typeof body.course_title === "string"
        ? body.course_title.trim()
        : "";

    const lecturer =
      typeof body.lecturer === "string"
        ? body.lecturer.trim()
        : null;

    const creditUnit =
      body.credit_unit === "" || body.credit_unit === null
        ? null
        : Number(body.credit_unit);

    const requestedSemester =
      typeof body.semester === "string"
        ? body.semester.trim()
        : "";

    if (!courseCode || !courseTitle) {
      return NextResponse.json(
        { error: "Course code and course title are required." },
        { status: 400 }
      );
    }

    if (courseCode.length > 30 || courseTitle.length > 200) {
      return NextResponse.json(
        { error: "Course code or title is too long." },
        { status: 400 }
      );
    }

    if (
      creditUnit !== null &&
      (!Number.isInteger(creditUnit) || creditUnit < 1 || creditUnit > 30)
    ) {
      return NextResponse.json(
        { error: "Credit unit must be a whole number between 1 and 30." },
        { status: 400 }
      );
    }

    // Find the student's current academic profile.
    const { data: academicProfiles, error: profileError } =
      await supabase
        .from("academic_profiles")
        .select("id, semester")
        .eq("user_id", user.id)
        .eq("is_current", true)
        .order("updated_at", { ascending: false })
        .limit(1);

    if (profileError) {
      console.error("Academic profile lookup error:", profileError);

      return NextResponse.json(
        { error: "Could not verify your academic profile." },
        { status: 500 }
      );
    }

    const academicProfile = academicProfiles?.[0] ?? null;
    const academicProfileId = academicProfile?.id ?? null;

    const semester =
      requestedSemester || academicProfile?.semester || null;

    // Prevent the same course from being added twice
    // to the same academic profile and semester.
    let duplicateQuery = supabase
      .from("courses")
      .select("id")
      .eq("user_id", user.id)
      .eq("course_code", courseCode);

    if (academicProfileId) {
      duplicateQuery = duplicateQuery.eq(
        "academic_profile_id",
        academicProfileId
      );
    } else {
      duplicateQuery = duplicateQuery.is("academic_profile_id", null);
    }

    if (semester) {
      duplicateQuery = duplicateQuery.eq("semester", semester);
    } else {
      duplicateQuery = duplicateQuery.is("semester", null);
    }

    const { data: existingCourses, error: duplicateError } =
      await duplicateQuery.limit(1);

    if (duplicateError) {
      console.error("Course duplicate check error:", duplicateError);

      return NextResponse.json(
        { error: "Could not verify whether this course already exists." },
        { status: 500 }
      );
    }

    if (existingCourses && existingCourses.length > 0) {
      return NextResponse.json(
        { error: "This course has already been added for this semester." },
        { status: 409 }
      );
    }

    const { data: course, error: insertError } = await supabase
      .from("courses")
      .insert({
        user_id: user.id,
        academic_profile_id: academicProfileId,
        course_code: courseCode,
        course_title: courseTitle,
        lecturer: lecturer || null,
        credit_unit: creditUnit,
        semester,
      })
      .select(
        "id, course_code, course_title, lecturer, credit_unit, semester, academic_profile_id, created_at, updated_at"
      )
      .single();

    if (insertError) {
      console.error("Course creation error:", insertError);

      return NextResponse.json(
        { error: "Could not save this course. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        message: "Course added successfully.",
        course,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Study courses POST error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
