
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import pptxgen from "pptxgenjs";

export const runtime = "nodejs";

type SlideData = {
  title: string;
  bullets: string[];
  notes?: string;
};

type PresentationTheme = {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  text: string;
};

const DEFAULT_THEME: PresentationTheme = {
  primary: "941B22",
  secondary: "241C19",
  accent: "D99A32",
  background: "FFFFFF",
  text: "413630",
};

// Accept only six-digit HEX colours.
// Invalid values automatically fall back to the default theme.
function safeColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;

  const cleaned = value.trim().replace(/^#/, "");

  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return cleaned.toUpperCase();
  }

  return fallback;
}

function getTheme(value: unknown): PresentationTheme {
  const supplied =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};

  return {
    primary: safeColor(supplied.primary, DEFAULT_THEME.primary),
    secondary: safeColor(supplied.secondary, DEFAULT_THEME.secondary),
    accent: safeColor(supplied.accent, DEFAULT_THEME.accent),
    background: safeColor(
      supplied.background,
      DEFAULT_THEME.background
    ),
    text: safeColor(supplied.text, DEFAULT_THEME.text),
  };
}

export async function POST(request: NextRequest) {
  try {
    // Confirm the user is logged in.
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

    if (!title) {
      return NextResponse.json(
        { error: "A presentation title is required." },
        { status: 400 }
      );
    }

    if (
      !Array.isArray(body.slides) ||
      body.slides.length < 1 ||
      body.slides.length > 60
    ) {
      return NextResponse.json(
        { error: "Your presentation must contain between 1 and 60 slides." },
        { status: 400 }
      );
    }

    const slides: SlideData[] = [];

    for (const item of body.slides) {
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

      if (
        item.bullets.length > 12 ||
        !item.bullets.every(
          (bullet: unknown) =>
            typeof bullet === "string" && bullet.length <= 2000
        )
      ) {
        return NextResponse.json(
          { error: "One or more slides contain invalid bullet points." },
          { status: 400 }
        );
      }

      slides.push({
        title: item.title.trim().slice(0, 200) || "Untitled slide",
        bullets: item.bullets.map((bullet: string) => bullet.trim()),
        notes:
          typeof item.notes === "string"
            ? item.notes.slice(0, 5000)
            : "",
      });
    }

    const theme = getTheme(body.theme);

    // Create presentation.
    const pptx = new pptxgen();

    pptx.layout = "LAYOUT_WIDE";
    pptx.author = "CampusMind";
    pptx.company = "CampusMind";
    pptx.subject = "Academic Presentation";
    pptx.title = title;

    pptx.theme = {
      headFontFace: "Aptos Display",
      bodyFontFace: "Aptos",
    };

    slides.forEach((item, index) => {
      const slide = pptx.addSlide();

      slide.background = {
        color: theme.background,
      };

      // Top colour band.
      slide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 13.333,
        h: 0.12,
        line: { color: theme.primary, transparency: 100 },
        fill: { color: theme.primary },
      });

      // Slide heading.
      slide.addText(item.title, {
        x: 0.7,
        y: 0.55,
        w: 11.9,
        h: 0.8,
        fontFace: "Aptos Display",
        fontSize: item.title.length > 65 ? 21 : 27,
        bold: true,
        color: theme.primary,
        margin: 0,
      });

      // Accent divider.
      slide.addShape(pptx.ShapeType.rect, {
        x: 0.7,
        y: 1.48,
        w: 1.15,
        h: 0.055,
        line: { color: theme.accent, transparency: 100 },
        fill: { color: theme.accent },
      });

      // Main slide content.
      if (item.bullets.length === 0) {
        slide.addText("No content added to this slide.", {
          x: 0.85,
          y: 2,
          w: 11.5,
          h: 0.6,
          fontFace: "Aptos",
          fontSize: 17,
          color: theme.secondary,
          margin: 0,
        });
      } else {
        const count = item.bullets.length;
        const availableHeight = 4.9;
        const rowHeight = Math.min(0.85, availableHeight / count);

        item.bullets.forEach((bullet, bulletIndex) => {
          slide.addText(`•  ${bullet}`, {
            x: 0.85,
            y: 1.85 + bulletIndex * rowHeight,
            w: 11.6,
            h: rowHeight - 0.04,
            fontFace: "Aptos",
            fontSize: count > 8 ? 13 : count > 6 ? 15 : 17,
            color: theme.text,
            margin: 5,
          });
        });
      }

      // Footer divider.
      slide.addShape(pptx.ShapeType.rect, {
        x: 0.7,
        y: 6.95,
        w: 11.95,
        h: 0.015,
        line: {
          color: theme.accent,
          transparency: 35,
        },
        fill: {
          color: theme.accent,
          transparency: 35,
        },
      });

      slide.addText("CampusMind | Academic Presentation", {
        x: 0.7,
        y: 7.05,
        w: 7,
        h: 0.2,
        fontFace: "Aptos",
        fontSize: 8,
        color: theme.secondary,
        margin: 0,
      });

      slide.addText(`${index + 1} / ${slides.length}`, {
        x: 11.5,
        y: 7.05,
        w: 1.15,
        h: 0.2,
        fontFace: "Aptos",
        fontSize: 8,
        color: theme.secondary,
        align: "right",
        margin: 0,
      });

      // Presenter notes.
      if (item.notes) {
        slide.addNotes(item.notes);
      }
    });

    // Export PowerPoint.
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
