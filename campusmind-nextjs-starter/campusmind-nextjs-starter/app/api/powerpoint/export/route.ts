
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import pptxgen from "pptxgenjs";

export const runtime = "nodejs";

type SlideData = {
  title: string;
  bullets: string[];
  notes?: string;
};

export async function POST(request: NextRequest) {
  try {
    // Verify the logged-in user.
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to export your presentation." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const title =
      typeof body.title === "string"
        ? body.title.trim().slice(0, 200)
        : "";

    const slides = body.slides;

    if (!title) {
      return NextResponse.json(
        { error: "A presentation title is required." },
        { status: 400 }
      );
    }

    if (
      !Array.isArray(slides) ||
      slides.length === 0 ||
      slides.length > 60
    ) {
      return NextResponse.json(
        { error: "Your presentation must contain between 1 and 60 slides." },
        { status: 400 }
      );
    }

    // Validate slide content before generating the file.
    const validSlides: SlideData[] = [];

    for (const item of slides) {
      if (
        !item ||
        typeof item.title !== "string" ||
        !Array.isArray(item.bullets)
      ) {
        return NextResponse.json(
          { error: "One or more slides have invalid content." },
          { status: 400 }
        );
      }

      if (item.bullets.length > 12) {
        return NextResponse.json(
          { error: "A slide cannot contain more than 12 bullet points." },
          { status: 400 }
        );
      }

      if (
        !item.bullets.every(
          (bullet: unknown) =>
            typeof bullet === "string" && bullet.length <= 2000
        )
      ) {
        return NextResponse.json(
          { error: "One or more slide bullet points are invalid." },
          { status: 400 }
        );
      }

      validSlides.push({
        title: item.title.trim().slice(0, 200) || "Untitled slide",
        bullets: item.bullets.map((bullet: string) => bullet.trim()),
        notes:
          typeof item.notes === "string"
            ? item.notes.slice(0, 5000)
            : "",
      });
    }

    // Create the PowerPoint presentation.
    const pptx = new pptxgen();

    pptx.layout = "LAYOUT_WIDE";
    pptx.author = "CampusMind";
    pptx.subject = "Academic Presentation";
    pptx.title = title;
    pptx.company = "CampusMind";
    pptx.lang = "en-US";

    pptx.theme = {
      headFontFace: "Aptos Display",
      bodyFontFace: "Aptos",
      lang: "en-US",
    };

    // CampusMind presentation colours.
    const RED = "941B22";
    const DARK = "241C19";
    const GREY = "756B65";
    const LIGHT = "F8F5F2";
    const WHITE = "FFFFFF";

    validSlides.forEach((item, index) => {
      const slide = pptx.addSlide();

      slide.background = {
        color: WHITE,
      };

      // Slide title.
      slide.addText(item.title, {
        x: 0.65,
        y: 0.45,
        w: 12,
        h: 0.75,
        fontFace: "Aptos Display",
        fontSize: item.title.length > 65 ? 22 : 28,
        bold: true,
        color: RED,
        margin: 0,
        valign: "mid",
        breakLine: false,
      });

      // Decorative divider.
      slide.addShape(pptx.ShapeType.rect, {
        x: 0.65,
        y: 1.35,
        w: 1.1,
        h: 0.055,
        line: { color: RED, transparency: 100 },
        fill: { color: RED },
      });

      // Slide content.
      const bulletCount = Math.max(item.bullets.length, 1);
      const availableHeight = 4.9;
      const bulletHeight = Math.min(
        0.8,
        availableHeight / bulletCount
      );

      if (item.bullets.length === 0) {
        slide.addText("No content added to this slide.", {
          x: 0.8,
          y: 2,
          w: 11.7,
          h: 0.6,
          fontSize: 17,
          color: GREY,
          margin: 0,
        });
      } else {
        item.bullets.forEach((bullet, bulletIndex) => {
          const y = 1.75 + bulletIndex * bulletHeight;

          slide.addText(bullet, {
            x: 0.85,
            y,
            w: 11.6,
            h: bulletHeight - 0.04,
            fontFace: "Aptos",
            fontSize: bulletCount > 8 ? 14 : 17,
            color: DARK,
            margin: [4, 5, 4, 5],
            valign: "mid",
            breakLine: false,
            bullet: {
              indent: 17,
            },
            hanging: 4,
            paraSpaceAfterPt: 8,
          });
        });
      }

      // Footer.
      slide.addShape(pptx.ShapeType.line, {
        x: 0.65,
        y: 6.95,
        w: 12,
        h: 0,
        line: {
          color: "E8DFDA",
          width: 1,
        },
      });

      slide.addText("CampusMind | Academic Presentation", {
        x: 0.65,
        y: 7.05,
        w: 7,
        h: 0.2,
        fontSize: 8,
        color: GREY,
        margin: 0,
      });

      slide.addText(`${index + 1} / ${validSlides.length}`, {
        x: 11.5,
        y: 7.05,
        w: 1.15,
        h: 0.2,
        fontSize: 8,
        color: GREY,
        align: "right",
        margin: 0,
      });

      // Include presenter notes when provided.
      if (item.notes) {
        slide.addNotes(item.notes);
      }
    });

    // Generate the actual PowerPoint file.
    const output = await pptx.write({
      outputType: "nodebuffer",
    });

    const fileBuffer = new Uint8Array(output as Uint8Array);

    const safeFileName =
      title
        .replace(/[^a-z0-9-_ ]/gi, "")
        .trim()
        .replace(/\s+/g, "-")
        .slice(0, 80) || "CampusMind-Presentation";

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="${safeFileName}.pptx"`,
        "Content-Length": String(fileBuffer.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("PowerPoint export error:", error);

    return NextResponse.json(
      { error: "Unable to generate your PowerPoint file." },
      { status: 500 }
    );
  }
}
