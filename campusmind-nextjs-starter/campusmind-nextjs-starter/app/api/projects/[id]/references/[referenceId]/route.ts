
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    id: string;
    referenceId: string;
  }>;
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

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id, referenceId } = await context.params;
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

    const updates: Record<string, string | null> = {};

    const fields = [
      "authors",
      "publication_year",
      "title",
      "source_name",
      "volume",
      "issue",
      "pages",
      "doi",
      "url",
    ];

    for (const field of fields) {
      if (field in body) {
        const value = body[field];

        updates[field] =
          value === null || value === ""
            ? null
            : String(value).trim();
      }
    }

    if ("authors" in updates && !updates.authors) {
      return NextResponse.json(
        { error: "Authors cannot be empty." },
        { status: 400 }
      );
    }

    if ("title" in updates && !updates.title) {
      return NextResponse.json(
        { error: "Title cannot be empty." },
        { status: 400 }
      );
    }

    if ("source_type" in body) {
      const sourceType = String(body.source_type).toLowerCase();

      if (!allowedTypes.includes(sourceType)) {
        return NextResponse.json(
          { error: "Invalid reference type." },
          { status: 400 }
        );
      }

      updates.source_type = sourceType;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No changes supplied." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("project_references")
      .update({
        ...updates,
        updated_at: new Date().toISOString(),
      })
      .eq("id", referenceId)
      .eq("project_id", id)
      .eq("user_id", user.id)
      .select()
      .maybeSingle();

    if (error) {
      console.error("Update reference error:", error);

      return NextResponse.json(
        { error: "Unable to update reference." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Reference not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ reference: data });
  } catch (error) {
    console.error("References PATCH error:", error);

    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id, referenceId } = await context.params;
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

    const { data, error } = await supabase
      .from("project_references")
      .delete()
      .eq("id", referenceId)
      .eq("project_id", id)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Delete reference error:", error);

      return NextResponse.json(
        { error: "Unable to delete reference." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Reference not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("References DELETE error:", error);

    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}
