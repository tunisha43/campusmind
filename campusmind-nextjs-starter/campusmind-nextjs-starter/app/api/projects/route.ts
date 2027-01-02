
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const qualifications = ["undergraduate", "masters", "phd"] as const;

const projectTypes = [
  "final_year",
  "research",
  "thesis",
  "dissertation",
  "other",
] as const;

// Default project structures for each qualification level.
const chapterStructures: Record<string, string[]> = {
  undergraduate: [
    "Introduction",
    "Literature Review",
    "Research Methodology",
    "Data Presentation, Analysis and Discussion",
    "Summary, Conclusion and Recommendations",
  ],

  masters: [
    "Introduction",
    "Literature Review and Theoretical Framework",
    "Research Methodology",
    "Results, Analysis and Discussion",
    "Summary, Conclusions and Recommendations",
  ],

  phd: [
    "Introduction",
    "Critical Literature Review and Theoretical Framework",
    "Research Methodology and Research Design",
    "Results, Analysis and Discussion of Findings",
    "Summary, Conclusions, Contributions to Knowledge and Recommendations",
  ],
};

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to view your projects." },
        { status: 401 }
      );
    }

    const { data: projects, error } = await supabase
      .from("projects")
      .select(
        "id, title, description, project_type, qualification_level, status, created_at, updated_at"
      )
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false });

    if (error) {
      console.error("Project retrieval error:", error);

      return NextResponse.json(
        { error: "Unable to retrieve your projects." },
        { status: 500 }
      );
    }

    return NextResponse.json({ projects });
  } catch (error) {
    console.error("Projects GET error:", error);

    return NextResponse.json(
      { error: "Something went wrong while loading projects." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to create a project." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const title =
      typeof body.title === "string" ? body.title.trim() : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    const qualification =
      typeof body.qualification_level === "string"
        ? body.qualification_level
        : "undergraduate";

    const projectType =
      typeof body.project_type === "string"
        ? body.project_type
        : "other";

    if (!title) {
      return NextResponse.json(
        { error: "Project title is required." },
        { status: 400 }
      );
    }

    if (title.length > 200) {
      return NextResponse.json(
        { error: "Project title cannot exceed 200 characters." },
        { status: 400 }
      );
    }

    if (description.length > 5000) {
      return NextResponse.json(
        { error: "Project description is too long." },
        { status: 400 }
      );
    }

    if (
      !qualifications.includes(
        qualification as (typeof qualifications)[number]
      )
    ) {
      return NextResponse.json(
        { error: "Invalid qualification level." },
        { status: 400 }
      );
    }

    if (
      !projectTypes.includes(
        projectType as (typeof projectTypes)[number]
      )
    ) {
      return NextResponse.json(
        { error: "Invalid project category." },
        { status: 400 }
      );
    }

    // Create the project.
    const { data: project, error } = await supabase
      .from("projects")
      .insert({
        user_id: user.id,
        title,
        description: description || null,
        qualification_level: qualification,
        project_type: projectType,
        status: "draft",
      })
      .select(
        "id, title, description, project_type, qualification_level, status, created_at, updated_at"
      )
      .single();

    if (error || !project) {
      console.error("Project creation error:", error);

      return NextResponse.json(
        { error: "Unable to save your project. Please try again." },
        { status: 500 }
      );
    }

    // Generate the appropriate chapter outline.
    const chapterTitles = chapterStructures[qualification];

    const chapters = chapterTitles.map((chapterTitle, index) => ({
      project_id: project.id,
      chapter_number: index + 1,
      title: `Chapter ${index + 1}: ${chapterTitle}`,
      content: "",
      status: "draft",
    }));

    // Save all five chapters in Supabase.
    const { data: savedChapters, error: chapterError } = await supabase
      .from("project_chapters")
      .insert(chapters)
      .select("id, project_id, chapter_number, title, content, status");

    if (chapterError) {
      console.error("Automatic chapter creation error:", chapterError);

      // Remove the project if its chapter outline could not be created.
      await supabase
        .from("projects")
        .delete()
        .eq("id", project.id)
        .eq("user_id", user.id);

      return NextResponse.json(
        {
          error:
            "The project outline could not be created. Please try again.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        project,
        chapters: savedChapters,
        message: "Project and chapter outline created successfully.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Projects POST error:", error);

    return NextResponse.json(
      { error: "Something went wrong while creating your project." },
      { status: 500 }
    );
  }
}
