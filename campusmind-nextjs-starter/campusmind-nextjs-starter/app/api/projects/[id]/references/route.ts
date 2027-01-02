
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const allowedTypes = [
  "book",
  "journal",
  "website",
  "conference",
  "thesis",
  "report",
  "other",
];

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

    const { data, error } = await supabase
      .from("project_references")
      .select("*")
      .eq("project_id", id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Fetch references error:", error);
      return NextResponse.json(
        { error: "Unable to retrieve references." },
        { status: 500 }
      );
    }

    return NextResponse.json({ references: data || [] });
  } catch (error) {
    console.error("References GET error:", error);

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

    const body = await request.json();

    const authors = String(body.authors || "").trim();
    const title = String(body.title || "").trim();
    const sourceType = String(
      body.source_type || "website"
    ).toLowerCase();

    if (!authors || !title) {
      return NextResponse.json(
        { error: "Authors and title are required." },
        { status: 400 }
      );
    }

    if (!allowedTypes.includes(sourceType)) {
      return NextResponse.json(
        { error: "Invalid reference type." },
        { status: 400 }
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

    const { data, error } = await supabase
      .from("project_references")
      .insert({
        project_id: id,
        user_id: user.id,
        source_type: sourceType,
        authors,
        publication_year: body.publication_year || null,
        title,
        source_name: body.source_name || null,
        volume: body.volume || null,
        issue: body.issue || null,
        pages: body.pages || null,
        doi: body.doi || null,
        url: body.url || null,
      })
      .select()
      .single();

    if (error) {
      console.error("Create reference error:", error);

      return NextResponse.json(
        { error: "Unable to save reference." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { reference: data },
      { status: 201 }
    );
  } catch (error) {
    console.error("References POST error:", error);

    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}
