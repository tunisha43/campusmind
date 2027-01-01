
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

type CoverTemplate =
  | "academic_classic"
  | "modern_professional"
  | "elegant_dark"
  | "minimal_academic";

type CoverDetails = {
  presenterName?: string;
  matricNumber?: string;
  institution?: string;
  faculty?: string;
  department?: string;
  supervisor?: string;
  courseCode?: string;
  courseTitle?: string;
  lecturer?: string;
  date?: string;
  conference?: string;
};

const DEFAULT_THEME: PresentationTheme = {
  primary: "941B22",
  secondary: "241C19",
  accent: "D99A32",
  background: "FFFFFF",
  text: "413630",
};

const COVER_TEMPLATES: CoverTemplate[] = [
  "academic_classic",
  "modern_professional",
  "elegant_dark",
  "minimal_academic",
];

function safeColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;

  const cleaned = value.trim().replace(/^#/, "");

  return /^[0-9a-fA-F]{6}$/.test(cleaned)
    ? cleaned.toUpperCase()
    : fallback;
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
    background: safeColor(supplied.background, DEFAULT_THEME.background),
    text: safeColor(supplied.text, DEFAULT_THEME.text),
  };
}

function safeText(value: unknown, maxLength = 180): string {
  return typeof value === "string"
    ? value.trim().slice(0, maxLength)
    : "";
}

function getCoverDetails(value: unknown): CoverDetails {
  const supplied =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};

  return {
    presenterName: safeText(supplied.presenterName),
    matricNumber: safeText(supplied.matricNumber),
    institution: safeText(supplied.institution),
    faculty: safeText(supplied.faculty),
    department: safeText(supplied.department),
    supervisor: safeText(supplied.supervisor),
    courseCode: safeText(supplied.courseCode),
    courseTitle: safeText(supplied.courseTitle),
    lecturer: safeText(supplied.lecturer),
    date: safeText(supplied.date, 80),
    conference: safeText(supplied.conference),
  };
}

function getCoverTemplate(value: unknown): CoverTemplate {
  return typeof value === "string" &&
    COVER_TEMPLATES.includes(value as CoverTemplate)
    ? (value as CoverTemplate)
    : "academic_classic";
}

function getPresentationLabel(value: unknown): string {
  const labels: Record<string, string> = {
    academic: "ACADEMIC PRESENTATION",
    project_defence: "PROJECT DEFENCE",
    seminar: "SEMINAR PRESENTATION",
    research: "RESEARCH PRESENTATION",
    lecture: "LECTURE PRESENTATION",
    business: "BUSINESS PRESENTATION",
    custom: "PRESENTATION",
  };

  return typeof value === "string"
    ? labels[value] || "ACADEMIC PRESENTATION"
    : "ACADEMIC PRESENTATION";
}

function addCoverSlide(
  pptx: pptxgen,
  title: string,
  template: CoverTemplate,
  details: CoverDetails,
  presentationType: unknown,
  logoDataUrl: string
) {
  const slide = pptx.addSlide();

  const width = 13.333;
  const height = 7.5;
  const label = getPresentationLabel(presentationType);

  const entries = [
    details.presenterName && `Presented by: ${details.presenterName}`,
    details.matricNumber && `Matriculation number: ${details.matricNumber}`,
    details.faculty && `Faculty: ${details.faculty}`,
    details.department && `Department: ${details.department}`,
    details.courseCode && `Course code: ${details.courseCode}`,
    details.courseTitle && `Course title: ${details.courseTitle}`,
    details.supervisor && `Supervisor: ${details.supervisor}`,
    details.lecturer && `Lecturer: ${details.lecturer}`,
    details.conference && `Conference: ${details.conference}`,
    details.date && `Date: ${details.date}`,
  ].filter((item): item is string => Boolean(item));

  const institution = details.institution || "";

  const addLogo = (x: number, y: number, size: number) => {
    if (!logoDataUrl) return;

    slide.addImage({
      data: logoDataUrl,
      x,
      y,
      w: size,
      h: size,
    });
  };

  const addDetails = (
    x: number,
    y: number,
    w: number,
    color: string,
    fontSize: number,
    lineHeight: number
  ) => {
    entries.forEach((entry, index) => {
      slide.addText(entry, {
        x,
        y: y + index * lineHeight,
        w,
        h: lineHeight - 0.04,
        fontFace: "Aptos",
        fontSize,
        color,
        margin: 0,
        breakLine: false,
      });
    });
  };

  if (template === "academic_classic") {
    slide.background = { color: "FFFFFF" };

    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: width,
      h: 0.18,
      line: { color: "941B22", transparency: 100 },
      fill: { color: "941B22" },
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: 0.55,
      y: 0.65,
      w: 12.23,
      h: 6.2,
      line: { color: "D9C9B7", width: 1 },
      fill: { color: "FFFFFF", transparency: 100 },
    });

    addLogo(6.15, 0.9, 0.75);

    slide.addText(institution.toUpperCase(), {
      x: 1.1,
      y: 1.8,
      w: 11.1,
      h: 0.4,
      fontFace: "Aptos",
      fontSize: 15,
      bold: true,
      color: "241C19",
      align: "center",
      margin: 0,
    });

    slide.addText(
      [details.faculty, details.department].filter(Boolean).join("\n"),
      {
        x: 1.1,
        y: 2.25,
        w: 11.1,
        h: 0.65,
        fontFace: "Aptos",
        fontSize: 11,
        color: "5F554E",
        align: "center",
        margin: 0,
        breakLine: false,
      }
    );

    slide.addShape(pptx.ShapeType.rect, {
      x: 5.6,
      y: 3.05,
      w: 2.1,
      h: 0.045,
      line: { color: "D99A32", transparency: 100 },
      fill: { color: "D99A32" },
    });

    slide.addText(label, {
      x: 1.1,
      y: 3.35,
      w: 11.1,
      h: 0.3,
      fontFace: "Aptos",
      fontSize: 10,
      bold: true,
      color: "941B22",
      align: "center",
      charSpacing: 2,
      margin: 0,
    });

    slide.addText(title, {
      x: 1.1,
      y: 3.8,
      w: 11.1,
      h: 1.1,
      fontFace: "Aptos Display",
      fontSize: title.length > 90 ? 22 : title.length > 55 ? 27 : 32,
      bold: true,
      color: "241C19",
      align: "center",
      valign: "middle",
      margin: 0.08,
      breakLine: false,
      fit: "shrink",
    });

    addDetails(2.1, 5.15, 9.1, "514740", 10, 0.25);

  } else if (template === "modern_professional") {
    slide.background = { color: "F5F7FA" };

    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 4.1,
      h: height,
      line: { color: "17324D", transparency: 100 },
      fill: { color: "17324D" },
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: 4.1,
      y: 0,
      w: 0.12,
      h: height,
      line: { color: "D6A33A", transparency: 100 },
      fill: { color: "D6A33A" },
    });

    addLogo(1.35, 0.85, 1.1);

    slide.addText(institution, {
      x: 0.55,
      y: 2.25,
      w: 3.05,
      h: 0.9,
      fontFace: "Aptos Display",
      fontSize: 16,
      bold: true,
      color: "FFFFFF",
      align: "center",
      margin: 0.04,
      fit: "shrink",
    });

    slide.addText(
      [details.faculty, details.department].filter(Boolean).join("\n"),
      {
        x: 0.55,
        y: 3.35,
        w: 3.05,
        h: 0.9,
        fontFace: "Aptos",
        fontSize: 10,
        color: "DCE4ED",
        align: "center",
        margin: 0,
        fit: "shrink",
      }
    );

    slide.addText(label, {
      x: 4.8,
      y: 1.05,
      w: 7.7,
      h: 0.35,
      fontFace: "Aptos",
      fontSize: 10,
      bold: true,
      color: "B27B1D",
      charSpacing: 2,
      margin: 0,
    });

    slide.addText(title, {
      x: 4.8,
      y: 1.65,
      w: 7.7,
      h: 2,
      fontFace: "Aptos Display",
      fontSize: title.length > 90 ? 24 : 31,
      bold: true,
      color: "17324D",
      margin: 0,
      valign: "middle",
      fit: "shrink",
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: 4.8,
      y: 3.9,
      w: 1.25,
      h: 0.06,
      line: { color: "D6A33A", transparency: 100 },
      fill: { color: "D6A33A" },
    });

    addDetails(4.8, 4.35, 7.7, "3D4B60", 11, 0.3);

  } else if (template === "elegant_dark") {
    slide.background = { color: "171B26" };

    slide.addShape(pptx.ShapeType.rect, {
      x: 0.35,
      y: 0.35,
      w: 12.63,
      h: 6.8,
      line: { color: "C6A15B", width: 1.2 },
      fill: { color: "171B26", transparency: 100 },
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: 0.35,
      y: 0.35,
      w: 0.12,
      h: 6.8,
      line: { color: "C6A15B", transparency: 100 },
      fill: { color: "C6A15B" },
    });

    addLogo(6.2, 0.85, 0.8);

    slide.addText(institution.toUpperCase(), {
      x: 1.1,
      y: 1.8,
      w: 11.1,
      h: 0.4,
      fontFace: "Aptos",
      fontSize: 14,
      bold: true,
      color: "E8D6AF",
      align: "center",
      margin: 0,
    });

    slide.addText(label, {
      x: 1.1,
      y: 2.55,
      w: 11.1,
      h: 0.3,
      fontFace: "Aptos",
      fontSize: 10,
      bold: true,
      color: "C6A15B",
      align: "center",
      charSpacing: 2,
      margin: 0,
    });

    slide.addText(title, {
      x: 1.15,
      y: 3.05,
      w: 11,
      h: 1.25,
      fontFace: "Aptos Display",
      fontSize: title.length > 90 ? 23 : 31,
      bold: true,
      color: "FFFFFF",
      align: "center",
      valign: "middle",
      margin: 0.05,
      fit: "shrink",
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: 5.7,
      y: 4.5,
      w: 1.9,
      h: 0.045,
      line: { color: "C6A15B", transparency: 100 },
      fill: { color: "C6A15B" },
    });

    addDetails(2.1, 4.9, 9.1, "E2E5EC", 10, 0.27);

    slide.addText(
      [details.faculty, details.department].filter(Boolean).join("  |  "),
      {
        x: 1.1,
        y: 6.65,
        w: 11.1,
        h: 0.25,
        fontFace: "Aptos",
        fontSize: 9,
        color: "C6A15B",
        align: "center",
        margin: 0,
      }
    );

  } else {
    slide.background = { color: "FFFFFF" };

    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 0.2,
      h: height,
      line: { color: "245B50", transparency: 100 },
      fill: { color: "245B50" },
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: 0.2,
      y: 0,
      w: width - 0.2,
      h: 0.08,
      line: { color: "245B50", transparency: 100 },
      fill: { color: "245B50" },
    });

    addLogo(11.55, 0.65, 0.85);

    slide.addText(label, {
      x: 1.1,
      y: 1.15,
      w: 9.7,
      h: 0.35,
      fontFace: "Aptos",
      fontSize: 10,
      bold: true,
      color: "245B50",
      charSpacing: 2,
      margin: 0,
    });

    slide.addText(title, {
      x: 1.1,
      y: 1.85,
      w: 10.8,
      h: 1.7,
      fontFace: "Aptos Display",
      fontSize: title.length > 90 ? 24 : 34,
      bold: true,
      color: "202B2A",
      margin: 0,
      valign: "middle",
      fit: "shrink",
    });

    slide.addShape(pptx.ShapeType.rect, {
      x: 1.1,
      y: 3.8,
      w: 1.4,
      h: 0.055,
      line: { color: "C69A43", transparency: 100 },
      fill: { color: "C69A43" },
    });

    slide.addText(institution, {
      x: 1.1,
      y: 4.25,
      w: 10.8,
      h: 0.35,
      fontFace: "Aptos",
      fontSize: 14,
      bold: true,
      color: "245B50",
      margin: 0,
    });

    addDetails(1.1, 4.85, 10.8, "4A5552", 10, 0.27);

    slide.addText(
      [details.faculty, details.department].filter(Boolean).join("  |  "),
      {
        x: 1.1,
        y: 6.75,
        w: 10.8,
        h: 0.25,
        fontFace: "Aptos",
        fontSize: 9,
        color: "71807B",
        margin: 0,
      }
    );
  }

  slide.addNotes("Cover slide generated with CampusMind PowerPoint Studio.");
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
    const coverTemplate = getCoverTemplate(body.coverTemplate);
    const coverDetails = getCoverDetails(body.coverDetails);

    let logoDataUrl = "";

    if (typeof body.logoDataUrl === "string" && body.logoDataUrl.length > 0) {
      if (body.logoDataUrl.length > 2800000) {
        return NextResponse.json(
          { error: "The university logo is too large. Please use a smaller image." },
          { status: 400 }
        );
      }

      if (
        !/^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(
          body.logoDataUrl
        )
      ) {
        return NextResponse.json(
          { error: "The logo must be a PNG or JPG image." },
          { status: 400 }
        );
      }

      logoDataUrl = body.logoDataUrl;
    }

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

    // Add the selected cover as the first slide.
    addCoverSlide(
      pptx,
      title,
      coverTemplate,
      coverDetails,
      body.presentationType,
      logoDataUrl
    );

    // Add the generated presentation content after the cover.
    slides.forEach((item, index) => {
      const slide = pptx.addSlide();

      slide.background = {
        color: theme.background,
      };

      slide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: 13.333,
        h: 0.12,
        line: { color: theme.primary, transparency: 100 },
        fill: { color: theme.primary },
      });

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

      slide.addShape(pptx.ShapeType.rect, {
        x: 0.7,
        y: 1.48,
        w: 1.15,
        h: 0.055,
        line: { color: theme.accent, transparency: 100 },
        fill: { color: theme.accent },
      });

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

      if (item.notes) {
        slide.addNotes(item.notes);
      }
    });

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
