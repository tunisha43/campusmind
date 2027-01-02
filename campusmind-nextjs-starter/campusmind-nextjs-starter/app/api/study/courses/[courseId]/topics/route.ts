
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ courseId: string }>;
};

async function getOwnedCourse(courseId: string) {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      supabase,
      user: null,
      course: null,
      error: "Unauthorized",
    };
  }

  const { data: course, error } = await supabase
    .from("courses")
    .select("id")
    .eq("id", courseId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !course) {
    return {
      supabase,
      user,
      course: null,
      error: "Course not found",
    };
  }

  return { supabase, user, course, error: null };
}

// GET: Fetch topics belonging to a course.
export async function GET(
  _request: NextRequest,
  { params }: RouteContext
) {
  const { courseId } = await params;
  const result = await getOwnedCourse(courseId);

  if (!result.user || !result.course) {
    return NextResponse.json(
      { error: result.error },
      { status: result.user ? 404 : 401 }
    );
  }

  const { data, error } = await result.supabase
    .from("course_topics")
    .select("*")
    .eq("course_id", courseId)
    .eq("user_id", result.user.id)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ topics: data });
}

// POST: Add a topic to a course.
export async function POST(
  request: NextRequest,
  { params }: RouteContext
) {
  const { courseId } = await params;
  const result = await getOwnedCourse(courseId);

  if (!result.user || !result.course) {
    return NextResponse.json(
      { error: result.error },
      { status: result.user ? 404 : 401 }
    );
  }

  let body: {
    topic_title?: string;
    description?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }

  const topicTitle = body.topic_title?.trim();

  if (!topicTitle) {
    return NextResponse.json(
      { error: "Topic title is required" },
      { status: 400 }
    );
  }

  const { data, error } = await result.supabase
    .from("course_topics")
    .insert({
      user_id: result.user.id,
      course_id: courseId,
      topic_title: topicTitle,
      description: body.description?.trim() || null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { message: "Topic added successfully", topic: data },
    { status: 201 }
  );
}

// PATCH: Update a topic's title, description, or progress.
export async function PATCH(
  request: NextRequest,
  { params }: RouteContext
) {
  const { courseId } = await params;
  const result = await getOwnedCourse(courseId);

  if (!result.user || !result.course) {
    return NextResponse.json(
      { error: result.error },
      { status: result.user ? 404 : 401 }
    );
  }

  let body: {
    id?: string;
    topic_title?: string;
    description?: string | null;
    status?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }

  if (!body.id) {
    return NextResponse.json(
      { error: "Topic ID is required" },
      { status: 400 }
    );
  }

  const updates: {
    topic_title?: string;
    description?: string | null;
    status?: string;
    updated_at: string;
  } = {
    updated_at: new Date().toISOString(),
  };

  if (body.topic_title !== undefined) {
    const title = body.topic_title.trim();

    if (!title) {
      return NextResponse.json(
        { error: "Topic title cannot be empty" },
        { status: 400 }
      );
    }

    updates.topic_title = title;
  }

  if (body.description !== undefined) {
    updates.description = body.description?.trim() || null;
  }

  if (body.status !== undefined) {
    if (!["not_started", "in_progress", "completed"].includes(body.status)) {
      return NextResponse.json(
        { error: "Invalid topic status" },
        { status: 400 }
      );
    }

    updates.status = body.status;
  }

  const { data, error } = await result.supabase
    .from("course_topics")
    .update(updates)
    .eq("id", body.id)
    .eq("course_id", courseId)
    .eq("user_id", result.user.id)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: "Topic not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    message: "Topic updated successfully",
    topic: data,
  });
}

// DELETE: Remove a topic from a course.
export async function DELETE(
  request: NextRequest,
  { params }: RouteContext
) {
  const { courseId } = await params;
  const result = await getOwnedCourse(courseId);

  if (!result.user || !result.course) {
    return NextResponse.json(
      { error: result.error },
      { status: result.user ? 404 : 401 }
    );
  }

  const topicId = request.nextUrl.searchParams.get("id");

  if (!topicId) {
    return NextResponse.json(
      { error: "Topic ID is required" },
      { status: 400 }
    );
  }

  const { data, error } = await result.supabase
    .from("course_topics")
    .delete()
    .eq("id", topicId)
    .eq("course_id", courseId)
    .eq("user_id", result.user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json(
      { error: "Topic not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    message: "Topic deleted successfully",
  });
}
