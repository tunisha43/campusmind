
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function getAuthenticatedProject(
  id: string,
  supabase: Awaited<ReturnType<typeof createClient>>
) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      user: null,
      project: null,
      response: NextResponse.json(
        { error: "Please sign in." },
        { status: 401 }
      ),
    };
  }

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!project) {
    return {
      user,
      project: null,
      response: NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      ),
    };
  }

  return {
    user,
    project,
    response: null,
  };
}

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();

    const access = await getAuthenticatedProject(id, supabase);

    if (access.response) return access.response;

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

    const access = await getAuthenticatedProject(id, supabase);

    if (access.response) return access.response;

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

// Reorder project chapters
export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();

    const access = await getAuthenticatedProject(id, supabase);

    if (access.response) return access.response;

    const body = await request.json();
    const chapterIds = body.chapterIds;

    if (
      !Array.isArray(chapterIds) ||
      chapterIds.some(
        (chapterId) => typeof chapterId !== "string"
      )
    ) {
      return NextResponse.json(
        { error: "Invalid chapter order." },
        { status: 400 }
      );
    }

    if (new Set(chapterIds).size !== chapterIds.length) {
      return NextResponse.json(
        { error: "Duplicate chapter IDs are not allowed." },
        { status: 400 }
      );
    }

    const { data: existingChapters, error: fetchError } =
      await supabase
        .from("project_chapters")
        .select("id, chapter_number")
        .eq("project_id", id);

    if (fetchError || !existingChapters) {
      console.error("Chapter reorder fetch error:", fetchError);

      return NextResponse.json(
        { error: "Unable to retrieve chapters." },
        { status: 500 }
      );
    }

    if (
      chapterIds.length !== existingChapters.length ||
      !existingChapters.every((chapter) =>
        chapterIds.includes(chapter.id)
      )
    ) {
      return NextResponse.json(
        { error: "The chapter order does not match this project." },
        { status: 400 }
      );
    }

    const originalNumbers = new Map(
      existingChapters.map((chapter) => [
        chapter.id,
        chapter.chapter_number,
      ])
    );

    const highestNumber = Math.max(
      0,
      ...existingChapters.map((chapter) => chapter.chapter_number)
    );

    // Temporarily move every chapter to a unique number.
    // This prevents conflicts with the unique project_id/chapter_number constraint.
    for (let index = 0; index < chapterIds.length; index++) {
      const { error } = await supabase
        .from("project_chapters")
        .update({
          chapter_number: highestNumber + index + 1000,
        })
        .eq("id", chapterIds[index])
        .eq("project_id", id);

      if (error) {
        console.error("Temporary chapter reorder error:", error);

        // Attempt to restore the original chapter numbers.
        for (const chapter of existingChapters) {
          await supabase
            .from("project_chapters")
            .update({
              chapter_number: originalNumbers.get(chapter.id),
            })
            .eq("id", chapter.id)
            .eq("project_id", id);
        }

        return NextResponse.json(
          { error: "Unable to reorder chapters." },
          { status: 500 }
        );
      }
    }

    // Apply the new chapter order.
    for (let index = 0; index < chapterIds.length; index++) {
      const { error } = await supabase
        .from("project_chapters")
        .update({
          chapter_number: index + 1,
        })
        .eq("id", chapterIds[index])
        .eq("project_id", id);

      if (error) {
        console.error("Final chapter reorder error:", error);

        return NextResponse.json(
          {
            error:
              "The chapter order could not be fully saved. Please reload the project and check the order.",
          },
          { status: 500 }
        );
      }
    }

    const { data: updatedChapters, error: updatedError } =
      await supabase
        .from("project_chapters")
        .select("*")
        .eq("project_id", id)
        .order("chapter_number", { ascending: true });

    if (updatedError) {
      return NextResponse.json(
        { error: "Chapters were reordered but could not be retrieved." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      chapters: updatedChapters,
    });
  } catch (error) {
    console.error("Chapters PATCH error:", error);

    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}
