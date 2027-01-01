import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;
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

    const { data: chapters, error } = await supabase
      .from("project_chapters")
      .select("*")
      .eq("project_id", id)
      .order("chapter_number", { ascending: true });

    if (error) {
      console.error("Chapter retrieval error:", error);

      return NextResponse.json(
        { error: "Unable to load chapters." },
        { status: 500 }
      );
    }

    return NextResponse.json({ chapters });
  } catch (error) {
    console.error("Chapters GET error:", error);

    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;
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
    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    if (!title || title.length > 200) {
      return NextResponse.json(
        { error: "Enter a valid chapter title." },
        { status: 400 }
      );
    }

    const { data: latestChapter } = await supabase
      .from("project_chapters")
      .select("chapter_number")
      .eq("project_id", id)
      .order("chapter_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const chapterNumber = (latestChapter?.chapter_number || 0) + 1;

    const { data: chapter, error } = await supabase
      .from("project_chapters")
      .insert({
        project_id: id,
        chapter_number: chapterNumber,
        title,
        content: "",
        status: "draft",
      })
      .select("*")
      .single();

    if (error) {
      console.error("Chapter creation error:", error);

      return NextResponse.json(
        { error: "Unable to create chapter." },
        { status: 500 }
      );
    }

    return NextResponse.json({ chapter }, { status: 201 });
  } catch (error) {
    console.error("Chapters POST error:", error);

    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}
