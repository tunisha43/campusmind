import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    id: string;
    chapterId: string;
  }>;
};

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id, chapterId } = await context.params;
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in." },
        { status: 401 }
      );
    }

    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!project) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const updates: {
      title?: string;
      content?: string;
      status?: "draft" | "generating" | "completed";
    } = {};

    if (typeof body.title === "string") {
      const title = body.title.trim();

      if (!title || title.length > 200) {
        return NextResponse.json(
          { error: "Enter a valid chapter title." },
          { status: 400 }
        );
      }

      updates.title = title;
    }

    if (typeof body.content === "string") {
      if (body.content.length > 200000) {
        return NextResponse.json(
          { error: "Chapter content is too long." },
          { status: 400 }
        );
      }

      updates.content = body.content;
    }

    if (
      body.status === "draft" ||
      body.status === "completed"
    ) {
      updates.status = body.status;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No valid changes were provided." },
        { status: 400 }
      );
    }

    const { data: chapter, error } = await supabase
      .from("project_chapters")
      .update(updates)
      .eq("id", chapterId)
      .eq("project_id", id)
      .select("*")
      .single();

    if (error || !chapter) {
      console.error("Chapter update error:", error);

      return NextResponse.json(
        { error: "Unable to save this chapter." },
        { status: 500 }
      );
    }

    return NextResponse.json({ chapter });
  } catch (error) {
    console.error("Chapter PATCH error:", error);

    return NextResponse.json(
      { error: "Something went wrong while saving." },
      { status: 500 }
    );
  }
}
