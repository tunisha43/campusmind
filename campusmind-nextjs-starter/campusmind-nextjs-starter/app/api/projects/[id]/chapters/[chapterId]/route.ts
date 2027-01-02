
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    id: string;
    chapterId: string;
  }>;
};

// Update or rename a chapter.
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

    return NextResponse.json({
      chapter,
      message: "Chapter updated successfully.",
    });
  } catch (error) {
    console.error("Chapter PATCH error:", error);

    return NextResponse.json(
      { error: "Something went wrong while saving." },
      { status: 500 }
    );
  }
}

// Delete a chapter and update the remaining chapter numbers.
export async function DELETE(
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

    // Confirm that the chapter belongs to this project.
    const { data: chapter, error: chapterLookupError } =
      await supabase
        .from("project_chapters")
        .select("id")
        .eq("id", chapterId)
        .eq("project_id", id)
        .maybeSingle();

    if (chapterLookupError || !chapter) {
      return NextResponse.json(
        { error: "Chapter not found." },
        { status: 404 }
      );
    }

    const { error: deleteError } = await supabase
      .from("project_chapters")
      .delete()
      .eq("id", chapterId)
      .eq("project_id", id);

    if (deleteError) {
      console.error("Chapter deletion error:", deleteError);

      return NextResponse.json(
        { error: "Unable to delete this chapter." },
        { status: 500 }
      );
    }

    // Retrieve the remaining chapters in their current order.
    const { data: remainingChapters, error: fetchError } =
      await supabase
        .from("project_chapters")
        .select("id, chapter_number")
        .eq("project_id", id)
        .order("chapter_number", { ascending: true });

    if (fetchError) {
      console.error("Chapter renumbering retrieval error:", fetchError);

      return NextResponse.json({
        message: "Chapter deleted. Chapter numbers may need refreshing.",
      });
    }

    // Renumber remaining chapters starting from Chapter 1.
    for (let index = 0; index < (remainingChapters || []).length; index++) {
      const remainingChapter = remainingChapters![index];
      const newNumber = index + 1;

      if (remainingChapter.chapter_number !== newNumber) {
        const { error: updateError } = await supabase
          .from("project_chapters")
          .update({ chapter_number: newNumber })
          .eq("id", remainingChapter.id)
          .eq("project_id", id);

        if (updateError) {
          console.error("Chapter renumbering error:", updateError);

          return NextResponse.json(
            {
              error:
                "Chapter was deleted, but some chapter numbers could not be updated.",
            },
            { status: 500 }
          );
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: "Chapter deleted successfully.",
    });
  } catch (error) {
    console.error("Chapter DELETE error:", error);

    return NextResponse.json(
      { error: "Something went wrong while deleting the chapter." },
      { status: 500 }
    );
  }
}
