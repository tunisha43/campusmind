
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  TableOfContents,
} from "docx";

export const runtime = "nodejs";

type Chapter = {
  id: string;
  chapter_number: number;
  title: string;
  content: string | null;
};

type TextStyle = {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
};

function decodeHtml(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, number) =>
      String.fromCharCode(Number(number))
    );
}

function htmlToParagraphs(html: string): Paragraph[] {
  const paragraphs: Paragraph[] = [];

  let runs: TextRun[] = [];
  let style: TextStyle = {};
  let alignment: (typeof AlignmentType)[keyof typeof AlignmentType] =
    AlignmentType.LEFT;
  let paragraphType: "normal" | "h1" | "h2" | "h3" = "normal";
  let listType: "none" | "bullet" | "number" = "none";
  let listCounter = 0;

  function addText(text: string) {
    const cleanText = decodeHtml(text);

    if (!cleanText) return;

    runs.push(
      new TextRun({
        text: cleanText,
        bold: style.bold,
        italics: style.italic,
        underline: style.underline ? {} : undefined,
      })
    );
  }

  function flush() {
    if (runs.length > 0) {
      let children = [...runs];

      if (listType === "bullet") {
        children = [
          new TextRun({ text: "• " }),
          ...children,
        ];
      } else if (listType === "number") {
        listCounter += 1;
        children = [
          new TextRun({ text: `${listCounter}. ` }),
          ...children,
        ];
      }

      paragraphs.push(
        new Paragraph({
          children,
          heading:
            paragraphType === "h1"
              ? HeadingLevel.HEADING_2
              : paragraphType === "h2"
                ? HeadingLevel.HEADING_3
                : paragraphType === "h3"
                  ? HeadingLevel.HEADING_4
                  : undefined,
          alignment,
          spacing: {
            after: 200,
            line: 360,
          },
        })
      );
    }

    runs = [];
    paragraphType = "normal";
    alignment = AlignmentType.LEFT;
    listType = "none";
  }

  const tokens = html.match(/<[^>]*>|[^<]+/g) || [];

  for (const token of tokens) {
    if (!token.startsWith("<")) {
      addText(token);
      continue;
    }

    const tag = token.match(/^<\/?\s*([a-z0-9]+)/i)?.[1]?.toLowerCase();
    const closing = /^<\//.test(token);

    if (!tag) continue;

    if (tag === "strong" || tag === "b") {
      style.bold = !closing;
    } else if (tag === "em" || tag === "i") {
      style.italic = !closing;
    } else if (tag === "u") {
      style.underline = !closing;
    }

    if (
      ["p", "h1", "h2", "h3", "li", "blockquote"].includes(tag)
    ) {
      if (closing) {
        flush();
      } else {
        if (runs.length) flush();

        if (tag === "h1") paragraphType = "h1";
        if (tag === "h2") paragraphType = "h2";
        if (tag === "h3") paragraphType = "h3";

        if (tag === "blockquote") {
          alignment = AlignmentType.LEFT;
        }
      }
    }

    if (tag === "ul" || tag === "ol") {
      if (!closing) {
        listType = tag === "ul" ? "bullet" : "number";
        listCounter = 0;
      } else {
        flush();
        listType = "none";
        listCounter = 0;
      }
    }

    if (tag === "br" && !closing) {
      runs.push(new TextRun({ break: 1 }));
    }

    if (tag === "p" && !closing) {
      const align = token.match(
        /text-align\s*:\s*(left|center|right|justify)/i
      )?.[1];

      if (align === "center") alignment = AlignmentType.CENTER;
      if (align === "right") alignment = AlignmentType.RIGHT;
      if (align === "justify") alignment = AlignmentType.JUSTIFIED;
    }
  }

  flush();

  return paragraphs;
}

function safeFilename(value: string) {
  return (
    value
      .replace(/[^a-z0-9-_ ]/gi, "")
      .trim()
      .replace(/\s+/g, "-")
      .toLowerCase() || "campusmind-project"
  );
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const chapterId = searchParams.get("chapterId");

    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to export your project." },
        { status: 401 }
      );
    }

    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (projectError || !project) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    let chapterQuery = supabase
      .from("project_chapters")
      .select("*")
      .eq("project_id", id)
      .order("chapter_number", { ascending: true });

    if (chapterId) {
      chapterQuery = chapterQuery.eq("id", chapterId);
    }

    const { data: chapters, error: chapterError } =
      await chapterQuery;

    if (chapterError) {
      return NextResponse.json(
        { error: "Unable to retrieve project chapters." },
        { status: 500 }
      );
    }

    if (!chapters || chapters.length === 0) {
      return NextResponse.json(
        { error: "There are no chapters to export." },
        { status: 404 }
      );
    }

    const selectedChapters = chapters as Chapter[];

    const documentChildren: (Paragraph | TableOfContents)[] = [];

    if (!chapterId) {
      documentChildren.push(
        new Paragraph({
          text: project.title,
          heading: HeadingLevel.TITLE,
          alignment: AlignmentType.CENTER,
          spacing: { before: 3000, after: 500 },
        }),

        new Paragraph({
          text: "ACADEMIC PROJECT",
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 },
        }),

        new Paragraph({
          text: `Qualification: ${project.qualification_level || "Not specified"}`,
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
        }),

        new Paragraph({
          text: `Project type: ${project.project_type || "Not specified"}`,
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
        }),

        // Start the Table of Contents on a new page.
        new Paragraph({
          text: "",
          pageBreakBefore: true,
        }),

        // Automatically generated Word Table of Contents.
        new TableOfContents("TABLE OF CONTENTS", {
          hyperlink: true,
          headingStyleRange: "1-4",
        }),

        // Start the first chapter on a new page.
        new Paragraph({
          text: "",
          pageBreakBefore: true,
        })
      );
    }

    for (const chapter of selectedChapters) {
      documentChildren.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `CHAPTER ${chapter.chapter_number}`,
              bold: true,
            }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: { after: 250 },
          pageBreakBefore: true,
        }),

        new Paragraph({
          text: chapter.title,
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 },
        })
      );

      documentChildren.push(
        ...htmlToParagraphs(chapter.content || "")
      );
    }

    const doc = new Document({
      creator: "CampusMind",
      title: project.title,
      description: "Academic project document generated with CampusMind",

      // Ask Word to generate/update the TOC and page numbers.
      features: {
        updateFields: true,
      },

      sections: [
        {
          properties: {
            page: {
              margin: {
                top: 1440,
                right: 1440,
                bottom: 1440,
                left: 1440,
              },
            },
          },
          children: documentChildren,
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);

    const filename = chapterId
      ? `${safeFilename(selectedChapters[0].title)}.docx`
      : `${safeFilename(project.title)}-complete-project.docx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(buffer.length),
      },
    });
  } catch (error) {
    console.error("Project Word export error:", error);

    return NextResponse.json(
      {
        error:
          "Something went wrong while exporting the Word document.",
      },
      { status: 500 }
    );
  }
}
