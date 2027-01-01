"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Presentation,
  Sparkles,
  LoaderCircle,
  Plus,
  Trash2,
  WandSparkles,
  ShieldCheck,
  Download,
  Palette,
  RotateCcw,
} from "lucide-react";

type DocumentItem = {
  id: string;
  file_name: string;
  processing_status: string;
};

type Slide = {
  title: string;
  bullets: string[];
  notes?: string;
};

type PresentationResult = {
  title: string;
  slides: Slide[];
};

type Theme = {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  text: string;
};

type ThemePreset = {
  name: string;
  description: string;
  colors: Theme;
};

type CoverTemplate =
  | "academic_classic"
  | "modern_professional"
  | "elegant_dark"
  | "minimal_academic";

type CoverDetails = {
  supervisor: string;
  courseCode: string;
  courseTitle: string;
  lecturer: string;
  date: string;
  conference: string;
};

type StudentProfile = {
  fullName: string;
  matricNumber: string;
  institution: string;
  faculty: string;
  department: string;
};

const COVER_TEMPLATE_OPTIONS: {
  id: CoverTemplate;
  name: string;
  description: string;
}[] = [
  {
    id: "academic_classic",
    name: "Academic Classic",
    description: "Traditional university cover layout",
  },
  {
    id: "modern_professional",
    name: "Modern Professional",
    description: "Contemporary split-panel design",
  },
  {
    id: "elegant_dark",
    name: "Elegant Dark",
    description: "Formal dark background with gold details",
  },
  {
    id: "minimal_academic",
    name: "Minimal Academic",
    description: "Clean and simple academic layout",
  },
];

const DEFAULT_THEME: Theme = {
  primary: "941B22",
  secondary: "241C19",
  accent: "D99A32",
  background: "FFFFFF",
  text: "413630",
};

const THEME_PRESETS: ThemePreset[] = [
  {
    name: "CampusMind",
    description: "Red, gold and white",
    colors: DEFAULT_THEME,
  },
  {
    name: "Academic Blue",
    description: "Blue, gold and white",
    colors: {
      primary: "123B65",
      secondary: "193047",
      accent: "D6A33A",
      background: "FFFFFF",
      text: "293847",
    },
  },
  {
    name: "Academic Green",
    description: "Green, gold and white",
    colors: {
      primary: "14543B",
      secondary: "18382C",
      accent: "D6AA45",
      background: "FFFFFF",
      text: "34483D",
    },
  },
  {
    name: "Royal Purple",
    description: "Purple, gold and cream",
    colors: {
      primary: "563477",
      secondary: "30213D",
      accent: "D7AD54",
      background: "FFFCF7",
      text: "41364A",
    },
  },
  {
    name: "Professional",
    description: "Charcoal and silver",
    colors: {
      primary: "292B35",
      secondary: "41434C",
      accent: "9DA5B4",
      background: "FFFFFF",
      text: "34363D",
    },
  },
  {
    name: "Ocean",
    description: "Teal and navy",
    colors: {
      primary: "087E83",
      secondary: "123C4A",
      accent: "E2A94B",
      background: "FFFFFF",
      text: "30464D",
    },
  },
];

const COLOR_FIELDS: {
  key: keyof Theme;
  label: string;
  description: string;
}[] = [
  {
    key: "primary",
    label: "Primary colour",
    description: "Main slide headings and title accents",
  },
  {
    key: "secondary",
    label: "Secondary colour",
    description: "Supporting elements and footer",
  },
  {
    key: "accent",
    label: "Accent colour",
    description: "Dividers and decorative details",
  },
  {
    key: "background",
    label: "Background colour",
    description: "Slide background",
  },
  {
    key: "text",
    label: "Text colour",
    description: "Main slide content",
  },
];

export default function PowerPointStudioPage() {
  const [mode, setMode] = useState<"topic" | "document">("topic");
  const [presentationType, setPresentationType] = useState("academic");
  const [topic, setTopic] = useState("");
  const [selectedDocument, setSelectedDocument] = useState("");
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [documentText, setDocumentText] = useState("");
  const [instructions, setInstructions] = useState("");
  const [slideCount, setSlideCount] = useState("12");
  const [contentHandling, setContentHandling] = useState("summarise");

  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);
  const [coverTemplate, setCoverTemplate] =
    useState<CoverTemplate>("academic_classic");
  const [coverDetails, setCoverDetails] = useState<CoverDetails>({
    supervisor: "",
    courseCode: "",
    courseTitle: "",
    lecturer: "",
    date: "",
    conference: "",
  });
  const [studentProfile, setStudentProfile] = useState<StudentProfile>({
    fullName: "",
    matricNumber: "",
    institution: "",
    faculty: "",
    department: "",
  });
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [logoDataUrl, setLogoDataUrl] = useState("");
  const [logoFileName, setLogoFileName] = useState("");
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [loadingText, setLoadingText] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<PresentationResult | null>(null);
  const [editingSlide, setEditingSlide] = useState<number | null>(null);

  useEffect(() => {
    async function loadStudentProfile() {
      try {
        const response = await fetch("/api/powerpoint/profile", {
          cache: "no-store",
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load your academic profile.");
        }

        setStudentProfile({
          fullName: data.profile?.fullName || "",
          matricNumber: data.profile?.matricNumber || "",
          institution: data.profile?.institution || "",
          faculty: data.profile?.faculty || "",
          department: data.profile?.department || "",
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load your academic profile."
        );
      } finally {
        setLoadingProfile(false);
      }
    }

    loadStudentProfile();
  }, []);

  useEffect(() => {
    async function loadDocuments() {
      try {
        const response = await fetch("/api/documents/library", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load documents.");
        }

        setDocuments(
          (data.documents || []).filter(
            (item: DocumentItem) => item.processing_status === "completed"
          )
        );
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load documents."
        );
      } finally {
        setLoadingDocuments(false);
      }
    }

    loadDocuments();
  }, []);

  function updateTheme(key: keyof Theme, value: string) {
    const cleaned = value.replace("#", "").toUpperCase();

    if (/^[0-9A-F]{6}$/.test(cleaned)) {
      setTheme((current) => ({
        ...current,
        [key]: cleaned,
      }));
    }
  }

  function applyPreset(preset: ThemePreset) {
    setTheme({ ...preset.colors });
  }

  function resetTheme() {
    setTheme({ ...DEFAULT_THEME });
  }

  function updateCoverDetail(key: keyof CoverDetails, value: string) {
    setCoverDetails((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function handleLogoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setError("Please upload a PNG or JPG university logo.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Your logo must be 2MB or smaller.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoDataUrl(reader.result);
        setLogoFileName(file.name);
        setError("");
      }
    };
    reader.onerror = () => {
      setError("Unable to read the logo. Please try another image.");
    };
    reader.readAsDataURL(file);
  }

  async function selectDocument(documentId: string) {
    setSelectedDocument(documentId);
    setDocumentText("");
    setResult(null);
    setError("");

    if (!documentId) return;

    setLoadingText(true);

    try {
      const response = await fetch("/api/documents/study", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ documentId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not retrieve document text.");
      }

      setDocumentText(data.text || "");

      if (data.truncated) {
        setError(
          "This document is long. Available extracted text has been limited to 45,000 characters."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to prepare this document."
      );
    } finally {
      setLoadingText(false);
    }
  }

  function extractJSON(raw: string): PresentationResult {
    let cleaned = raw.trim();

    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");

    let parsed: Record<string, unknown>;

    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const firstBrace = cleaned.indexOf("{");
      const lastBrace = cleaned.lastIndexOf("}");

      if (firstBrace < 0 || lastBrace <= firstBrace) {
        throw new Error("The AI did not return valid presentation data.");
      }

      parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }

    if (
      !parsed ||
      typeof parsed.title !== "string" ||
      !Array.isArray(parsed.slides)
    ) {
      throw new Error("The AI returned an invalid presentation format.");
    }

    const slides: Slide[] = parsed.slides.map(
      (slide: Record<string, unknown>) => ({
        title:
          typeof slide.title === "string" ? slide.title : "Untitled slide",
        bullets: Array.isArray(slide.bullets)
          ? slide.bullets.filter(
              (item): item is string => typeof item === "string"
            )
          : [],
        notes: typeof slide.notes === "string" ? slide.notes : "",
      })
    );

    return {
      title: parsed.title,
      slides,
    };
  }

  async function generatePresentation() {
    setError("");
    setResult(null);

    if (mode === "topic" && !topic.trim()) {
      setError("Please enter a presentation topic.");
      return;
    }

    if (mode === "document" && !selectedDocument) {
      setError("Please select a document from your library.");
      return;
    }

    if (mode === "document" && !documentText.trim()) {
      setError("Your document text is not ready yet.");
      return;
    }

    const selectedFile = documents.find(
      (item) => item.id === selectedDocument
    );

    const sourceText =
      mode === "document"
        ? `SOURCE DOCUMENT: ${selectedFile?.file_name || "Academic document"}

EXTRACTED DOCUMENT CONTENT:
${documentText}`
        : `PRESENTATION TOPIC: ${topic}`;

    const systemPrompt = `
You are CampusMind PowerPoint Studio, an expert academic presentation assistant.

Create a clear, professional, academically appropriate PowerPoint presentation.

PRESENTATION TYPE: ${presentationType}
TARGET SLIDE COUNT: ${slideCount}
CONTENT HANDLING: ${contentHandling}

IMPORTANT RULES:
1. Return ONLY valid JSON. Do not use Markdown code fences.
2. Use this exact structure:
{
  "title": "Presentation title",
  "slides": [
    {
      "title": "Slide heading",
      "bullets": ["Point one", "Point two"],
      "notes": "Optional presenter notes"
    }
  ]
}
3. Keep slide content concise and readable.
4. Do not invent research findings, statistics, references, data or conclusions.
5. When using a supplied document, preserve its actual findings, figures, objectives and research details.
6. Never change numerical results or research statistics.
7. If information is missing from the source, do not fabricate it.
8. For Project Defence Mode, use an appropriate defence structure, including background, problem statement, aim and objectives, methodology, findings, conclusion and recommendations where applicable.
9. Follow the user's instructions about what to include, summarise, extract or exclude.
10. Make the presentation flow logically from introduction to conclusion.
11. Do not include empty slides.
12. Produce approximately the requested number of slides, adjusting only when necessary for a coherent presentation.
`;

    const userPrompt = `
${sourceText}

USER INSTRUCTIONS:
${instructions.trim() || "Create a well-structured academic presentation."}

Prepare the presentation now.
`;

    setGenerating(true);

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          task: "presentation",
          requestId: crypto.randomUUID(),
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Presentation generation failed.");
      }

      if (!data.message) {
        throw new Error("The AI did not return presentation content.");
      }

      const presentation = extractJSON(data.message);
      setResult(presentation);
      setEditingSlide(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while generating your slides."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function exportPresentation() {
    if (!result || result.slides.length === 0) {
      setError("Add at least one slide before exporting.");
      return;
    }

    setError("");
    setExporting(true);

    try {
      const response = await fetch("/api/powerpoint/export", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: result.title,
          slides: result.slides,
          theme,
          coverTemplate,
          coverDetails,
          logoDataUrl,
          presentationType,
        }),
      });

      if (!response.ok) {
        let message = "Unable to export your PowerPoint.";

        try {
          const data = await response.json();
          if (data.error) message = data.error;
        } catch {
          // Keep the default error message.
        }

        throw new Error(message);
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const safeName =
        result.title
          .replace(/[^a-z0-9-_ ]/gi, "")
          .trim()
          .replace(/\s+/g, "-")
          .slice(0, 80) || "CampusMind-Presentation";

      link.href = downloadUrl;
      link.download = `${safeName}.pptx`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to download your presentation."
      );
    } finally {
      setExporting(false);
    }
  }

  function updateSlideTitle(index: number, value: string) {
    if (!result) return;

    const updated = [...result.slides];
    updated[index] = { ...updated[index], title: value };

    setResult({ ...result, slides: updated });
  }

  function updateSlideBullets(index: number, value: string) {
    if (!result) return;

    const updated = [...result.slides];
    updated[index] = {
      ...updated[index],
      bullets: value.split("\n"),
    };

    setResult({ ...result, slides: updated });
  }

  function updateSlideNotes(index: number, value: string) {
    if (!result) return;

    const updated = [...result.slides];
    updated[index] = {
      ...updated[index],
      notes: value,
    };

    setResult({ ...result, slides: updated });
  }

  function deleteSlide(index: number) {
    if (!result) return;

    setResult({
      ...result,
      slides: result.slides.filter((_, i) => i !== index),
    });

    setEditingSlide(null);
  }

  function addSlide() {
    if (!result) return;

    setResult({
      ...result,
      slides: [
        ...result.slides,
        {
          title: "New slide",
          bullets: ["Add your content here"],
          notes: "",
        },
      ],
    });

    setEditingSlide(result.slides.length);
  }

  function ThemeEditor() {
    return (
      <section className="cm-ppt-theme-section">
        <div className="cm-ppt-section-heading">
          <span className="cm-ppt-number">
            <Palette size={16} />
          </span>
          <div>
            <h2>Presentation colour theme</h2>
            <p>
              Use your university or faculty colours, or create your own
              presentation identity.
            </p>
          </div>
        </div>

        <div className="cm-ppt-presets">
          {THEME_PRESETS.map((preset) => (
            <button
              type="button"
              key={preset.name}
              className="cm-ppt-preset"
              onClick={() => applyPreset(preset)}
            >
              <span className="cm-ppt-preset-swatches">
                <span style={{ background: `#${preset.colors.primary}` }} />
                <span style={{ background: `#${preset.colors.accent}` }} />
                <span style={{ background: `#${preset.colors.background}` }} />
              </span>
              <strong>{preset.name}</strong>
              <small>{preset.description}</small>
            </button>
          ))}
        </div>

        <div className="cm-ppt-custom-heading">
          <strong>Customise your colours</strong>
          <button type="button" onClick={resetTheme}>
            <RotateCcw size={13} />
            Reset
          </button>
        </div>

        <div className="cm-ppt-color-grid">
          {COLOR_FIELDS.map((field) => (
            <div className="cm-ppt-color-field" key={field.key}>
              <div className="cm-ppt-color-label">
                <strong>{field.label}</strong>
                <small>{field.description}</small>
              </div>

              <div className="cm-ppt-color-control">
                <input
                  type="color"
                  aria-label={field.label}
                  value={`#${theme[field.key]}`}
                  onChange={(event) =>
                    updateTheme(field.key, event.target.value)
                  }
                />
                <span>#{theme[field.key]}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="cm-ppt-preview-heading">
          <div>
            <strong>Live theme preview</strong>
            <p>See how your colours will look on actual presentation slides.</p>
          </div>
          <span>LIVE PREVIEW</span>
        </div>

        <div className="cm-ppt-preview-grid">
          <div
            className="cm-ppt-preview-slide cm-ppt-title-preview"
            style={{ background: `#${theme.background}` }}
          >
            <div
              className="cm-ppt-preview-band"
              style={{ background: `#${theme.primary}` }}
            />
            <span
              className="cm-ppt-preview-label"
              style={{ color: `#${theme.secondary}` }}
            >
              CAMPUSMIND PRESENTATION
            </span>
            <h3 style={{ color: `#${theme.primary}` }}>
              Your Presentation Title
            </h3>
            <div
              className="cm-ppt-preview-accent"
              style={{ background: `#${theme.accent}` }}
            />
            <p style={{ color: `#${theme.secondary}` }}>
              Student name · Department · Institution
            </p>
          </div>

          <div
            className="cm-ppt-preview-slide cm-ppt-content-preview"
            style={{ background: `#${theme.background}` }}
          >
            <div
              className="cm-ppt-preview-band"
              style={{ background: `#${theme.primary}` }}
            />
            <h3 style={{ color: `#${theme.primary}` }}>
              Introduction
            </h3>
            <div
              className="cm-ppt-preview-accent"
              style={{ background: `#${theme.accent}` }}
            />
            <ul style={{ color: `#${theme.text}` }}>
              <li>Background of the study</li>
              <li>Key research information</li>
              <li>Important findings and insights</li>
            </ul>
            <div
              className="cm-ppt-preview-footer"
              style={{ color: `#${theme.secondary}` }}
            >
              CampusMind Academic Presentation
            </div>
          </div>
        </div>

        <p className="cm-ppt-theme-help">
          Your selected theme will be applied to every slide in your exported
          PowerPoint.
        </p>
      </section>
    );
  }

  return (
    <main className="cm-ppt-page">
      <header className="cm-ppt-header">
        <Link href="/dashboard" className="cm-ppt-brand">
          <span className="cm-ppt-logo">
            <BookOpen size={19} />
          </span>
          <span>
            Campus<span>Mind</span>
          </span>
        </Link>

        <Link href="/dashboard" className="cm-ppt-back">
          <ArrowLeft size={15} />
          Dashboard
        </Link>
      </header>

      <div className="cm-ppt-content">
        <div className="cm-ppt-heading">
          <div>
            <p className="cm-ppt-kicker">
              YOUR ACADEMIC PRESENTATION ASSISTANT
            </p>
            <h1>PowerPoint Studio</h1>
            <p>
              Turn your ideas, assignments and research projects into
              professional presentations.
            </p>
          </div>

          <div className="cm-ppt-heading-icon">
            <Presentation size={35} />
          </div>
        </div>

        <ThemeEditor />

        <section className="cm-ppt-cover-section">
          <div className="cm-ppt-section-heading">
            <span className="cm-ppt-number">
              <Presentation size={16} />
            </span>
            <div>
              <h2>Academic cover slide</h2>
              <p>
                Choose a cover design and add the details that should appear
                on your first PowerPoint slide.
              </p>
            </div>
          </div>

          <div className="cm-ppt-cover-options">
            {COVER_TEMPLATE_OPTIONS.map((template) => (
              <button
                type="button"
                key={template.id}
                className={`cm-ppt-cover-option ${
                  coverTemplate === template.id ? "active" : ""
                }`}
                onClick={() => setCoverTemplate(template.id)}
              >
                <span className={`cm-ppt-cover-sample ${template.id}`}>
                  <span />
                  <span />
                  <span />
                </span>
                <strong>{template.name}</strong>
                <small>{template.description}</small>
              </button>
            ))}
          </div>

          <div className="cm-ppt-cover-profile">
            <div className="cm-ppt-cover-fields-heading">
              <strong>Your academic profile</strong>
              <p>CampusMind automatically uses the details saved in your account.</p>
            </div>

            {loadingProfile ? (
              <p className="cm-ppt-profile-status">Loading your academic details...</p>
            ) : (
              <div className="cm-ppt-profile-summary">
                <div><span>Student</span><strong>{studentProfile.fullName || "Not provided"}</strong></div>
                <div><span>Matric number</span><strong>{studentProfile.matricNumber || "Not provided"}</strong></div>
                <div><span>Institution</span><strong>{studentProfile.institution || "Not provided"}</strong></div>
                <div><span>Faculty</span><strong>{studentProfile.faculty || "Not provided"}</strong></div>
                <div><span>Department</span><strong>{studentProfile.department || "Not provided"}</strong></div>
              </div>
            )}

            {!loadingProfile &&
              (!studentProfile.fullName ||
                !studentProfile.institution ||
                !studentProfile.department) && (
                <p className="cm-ppt-profile-warning">
                  Some academic details are missing. Update your account profile so they can appear on your cover slide.
                </p>
              )}
          </div>

          <div className="cm-ppt-cover-fields-heading">
            <strong>Additional presentation details</strong>
            <p>Only enter information relevant to this particular presentation.</p>
          </div>

          <div className="cm-ppt-cover-fields">
            <div className="cm-ppt-field">
              <label>Project supervisor</label>
              <input
                value={coverDetails.supervisor}
                onChange={(event) => updateCoverDetail("supervisor", event.target.value)}
                placeholder="Supervisor's name (if applicable)"
              />
            </div>
            <div className="cm-ppt-field">
              <label>Course code</label>
              <input
                value={coverDetails.courseCode}
                onChange={(event) => updateCoverDetail("courseCode", event.target.value)}
                placeholder="e.g. CSC 401"
              />
            </div>
            <div className="cm-ppt-field">
              <label>Course title</label>
              <input
                value={coverDetails.courseTitle}
                onChange={(event) => updateCoverDetail("courseTitle", event.target.value)}
                placeholder="Course title"
              />
            </div>
            <div className="cm-ppt-field">
              <label>Lecturer</label>
              <input
                value={coverDetails.lecturer}
                onChange={(event) => updateCoverDetail("lecturer", event.target.value)}
                placeholder="Lecturer's name"
              />
            </div>
            <div className="cm-ppt-field">
              <label>Date</label>
              <input
                value={coverDetails.date}
                onChange={(event) => updateCoverDetail("date", event.target.value)}
                placeholder="e.g. January 2027"
              />
            </div>
            <div className="cm-ppt-field">
              <label>Conference / Event</label>
              <input
                value={coverDetails.conference}
                onChange={(event) => updateCoverDetail("conference", event.target.value)}
                placeholder="Optional conference or event name"
              />
            </div>
          </div>

          <div className="cm-ppt-logo-upload">
            <div>
              <strong>University logo</strong>
              <p>Optional. PNG or JPG, maximum 2MB.</p>
              {logoFileName && <small>{logoFileName}</small>}
            </div>
            <label className="cm-ppt-logo-button">
              Upload logo
              <input type="file" accept="image/png,image/jpeg" onChange={handleLogoUpload} />
            </label>
            {logoDataUrl && (
              <button
                type="button"
                className="cm-ppt-remove-logo"
                onClick={() => {
                  setLogoDataUrl("");
                  setLogoFileName("");
                }}
              >
                Remove
              </button>
            )}
          </div>

          <div className="cm-ppt-cover-preview-heading">
            <strong>Live cover preview</strong>
            <span>FIRST SLIDE</span>
          </div>
          <div className={`cm-ppt-cover-preview ${coverTemplate}`}>
            <div className="cm-ppt-cover-preview-inner">
              {logoDataUrl && (
                <img src={logoDataUrl} alt="University logo preview" className="cm-ppt-cover-preview-logo" />
              )}
              <p className="cm-ppt-cover-preview-institution">
                {studentProfile.institution || "YOUR INSTITUTION"}
              </p>
              <p className="cm-ppt-cover-preview-department">
                {[studentProfile.faculty, studentProfile.department].filter(Boolean).join(" · ") || "Faculty · Department"}
              </p>
              <span className="cm-ppt-cover-preview-label">
                {presentationType.replace(/_/g, " ").toUpperCase()}
              </span>
              <h3>{result?.title || topic.trim() || "Your Presentation Title"}</h3>
              <div className="cm-ppt-cover-preview-line" />
              <p className="cm-ppt-cover-preview-presenter">
                {studentProfile.fullName || "Student / Presenter Name"}
              </p>
              <p className="cm-ppt-cover-preview-meta">
                {[
                  studentProfile.matricNumber,
                  coverDetails.courseCode,
                  coverDetails.date,
                ].filter(Boolean).join(" · ") || "Matric number · Course code · Date"}
              </p>
            </div>
          </div>
          <p className="cm-ppt-theme-help">
            The cover design is selected separately from your presentation
            colour theme. Your chosen cover will be inserted as the first
            slide when you download your PowerPoint.
          </p>
        </section>

        {!result && (
          <section className="cm-ppt-workspace">
            <div className="cm-ppt-section-heading">
              <span className="cm-ppt-number">01</span>
              <div>
                <h2>Choose your starting point</h2>
                <p>How would you like to create your presentation?</p>
              </div>
            </div>

            <div className="cm-ppt-mode-grid">
              <button
                type="button"
                className={`cm-ppt-mode-card ${
                  mode === "topic" ? "active" : ""
                }`}
                onClick={() => {
                  setMode("topic");
                  setResult(null);
                  setError("");
                }}
              >
                <Sparkles size={23} />
                <strong>Start with a topic</strong>
                <span>
                  Generate slides from a topic and your instructions.
                </span>
              </button>

              <button
                type="button"
                className={`cm-ppt-mode-card ${
                  mode === "document" ? "active" : ""
                }`}
                onClick={() => {
                  setMode("document");
                  setResult(null);
                  setError("");
                }}
              >
                <FileText size={23} />
                <strong>Use an existing document</strong>
                <span>
                  Build slides from your uploaded academic documents.
                </span>
              </button>
            </div>

            {mode === "topic" ? (
              <div className="cm-ppt-field">
                <label>Presentation topic</label>
                <input
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  placeholder="e.g. The impact of artificial intelligence on education"
                />
              </div>
            ) : (
              <div className="cm-ppt-field">
                <label>Select a document from your library</label>
                <select
                  value={selectedDocument}
                  onChange={(event) =>
                    selectDocument(event.target.value)
                  }
                >
                  <option value="">Choose an uploaded document</option>
                  {documents.map((document) => (
                    <option key={document.id} value={document.id}>
                      {document.file_name}
                    </option>
                  ))}
                </select>

                {loadingDocuments && (
                  <p className="cm-ppt-help">
                    Loading your document library...
                  </p>
                )}

                {!loadingDocuments && documents.length === 0 && (
                  <p className="cm-ppt-help">
                    No processed documents found. Upload a PDF in your{" "}
                    <Link href="/documents/library">
                      Document Library
                    </Link>.
                  </p>
                )}

                {loadingText && (
                  <p className="cm-ppt-help">
                    <LoaderCircle size={14} className="cm-ppt-spin" />
                    Preparing your document...
                  </p>
                )}

                {documentText && (
                  <p className="cm-ppt-success">
                    <ShieldCheck size={15} />
                    Document successfully loaded and ready for presentation.
                  </p>
                )}
              </div>
            )}

            <div className="cm-ppt-divider" />

            <div className="cm-ppt-section-heading">
              <span className="cm-ppt-number">02</span>
              <div>
                <h2>Presentation settings</h2>
                <p>
                  Choose the format that best fits your academic needs.
                </p>
              </div>
            </div>

            <div className="cm-ppt-field">
              <label>Presentation type</label>
              <select
                value={presentationType}
                onChange={(event) =>
                  setPresentationType(event.target.value)
                }
              >
                <option value="academic">
                  General academic presentation
                </option>
                <option value="project_defence">Project defence</option>
                <option value="seminar">Seminar presentation</option>
                <option value="research">Research presentation</option>
                <option value="lecture">
                  Lecture or classroom presentation
                </option>
                <option value="business">Business presentation</option>
                <option value="custom">Custom presentation</option>
              </select>
            </div>

            <div className="cm-ppt-two-columns">
              <div className="cm-ppt-field">
                <label>Target number of slides</label>
                <select
                  value={slideCount}
                  onChange={(event) => setSlideCount(event.target.value)}
                >
                  <option value="5">5 slides</option>
                  <option value="8">8 slides</option>
                  <option value="10">10 slides</option>
                  <option value="12">12 slides</option>
                  <option value="15">15 slides</option>
                  <option value="20">20 slides</option>
                  <option value="25">25 slides</option>
                  <option value="30">30 slides</option>
                </select>
              </div>

              <div className="cm-ppt-field">
                <label>Document content treatment</label>
                <select
                  value={contentHandling}
                  onChange={(event) =>
                    setContentHandling(event.target.value)
                  }
                >
                  <option value="summarise">Summarise content</option>
                  <option value="extract">
                    Extract important content
                  </option>
                  <option value="balanced">
                    Mix extraction and summaries
                  </option>
                </select>
              </div>
            </div>

            <div className="cm-ppt-field">
              <label>Custom instructions</label>
              <textarea
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                rows={6}
                placeholder={
                  mode === "document"
                    ? "Example: Use Chapter One for the background, extract the objectives exactly as written, use Chapter Four for actual findings, exclude the literature review, and include recommendations."
                    : "Example: Make this suitable for a university seminar. Include practical examples, key points and a conclusion."
                }
              />
              <p className="cm-ppt-help">
                Tell CampusMind what to include, summarise, extract or leave
                out.
              </p>
            </div>

            {error && <div className="cm-ppt-error">{error}</div>}

            <button
              type="button"
              className="cm-ppt-generate"
              onClick={generatePresentation}
              disabled={
                generating ||
                loadingText ||
                (mode === "document" && !documentText)
              }
            >
              {generating ? (
                <>
                  <LoaderCircle size={17} className="cm-ppt-spin" />
                  Generating your presentation...
                </>
              ) : (
                <>
                  <WandSparkles size={17} />
                  Generate presentation
                </>
              )}
            </button>

            <p className="cm-ppt-credit-note">
              Presentation generation uses your CampusMind AI credits.
            </p>
          </section>
        )}

        {result && (
          <section className="cm-ppt-results">
            <div className="cm-ppt-result-heading">
              <div>
                <p className="cm-ppt-kicker">PRESENTATION PREVIEW</p>
                <h2>{result.title}</h2>
                <p>{result.slides.length} slides generated</p>
              </div>

              <button
                type="button"
                className="cm-ppt-secondary"
                onClick={() => {
                  setResult(null);
                  setError("");
                }}
              >
                Create another
              </button>
            </div>

            <div className="cm-ppt-notice">
              <ShieldCheck size={17} />
              Review your slides carefully before using them for academic
              submission or defence. You can edit the content below.
            </div>

            {error && <div className="cm-ppt-error">{error}</div>}

            <div className="cm-ppt-slides">
              {result.slides.map((slide, index) => (
                <article className="cm-ppt-slide" key={index}>
                  <div className="cm-ppt-slide-top">
                    <span>SLIDE {index + 1}</span>

                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingSlide(
                            editingSlide === index ? null : index
                          )
                        }
                      >
                        {editingSlide === index
                          ? "Finish editing"
                          : "Edit"}
                      </button>

                      <button
                        type="button"
                        className="cm-ppt-delete"
                        onClick={() => deleteSlide(index)}
                        title="Delete slide"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {editingSlide === index ? (
                    <div className="cm-ppt-edit-fields">
                      <label>Slide title</label>
                      <input
                        value={slide.title}
                        onChange={(event) =>
                          updateSlideTitle(index, event.target.value)
                        }
                      />

                      <label>Slide content (one point per line)</label>
                      <textarea
                        rows={6}
                        value={slide.bullets.join("\n")}
                        onChange={(event) =>
                          updateSlideBullets(index, event.target.value)
                        }
                      />

                      <label>Presenter notes</label>
                      <textarea
                        rows={4}
                        value={slide.notes || ""}
                        onChange={(event) =>
                          updateSlideNotes(index, event.target.value)
                        }
                      />
                    </div>
                  ) : (
                    <div className="cm-ppt-slide-body">
                      <h3>{slide.title}</h3>
                      <ul>
                        {slide.bullets.map((bullet, bulletIndex) => (
                          <li key={bulletIndex}>{bullet}</li>
                        ))}
                      </ul>
                      {slide.notes && (
                        <details>
                          <summary>Presenter notes</summary>
                          <p>{slide.notes}</p>
                        </details>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>

            <button
              type="button"
              className="cm-ppt-add-slide"
              onClick={addSlide}
            >
              <Plus size={16} />
              Add slide
            </button>

            <button
              type="button"
              className="cm-ppt-export"
              onClick={exportPresentation}
              disabled={exporting || result.slides.length === 0}
            >
              {exporting ? (
                <>
                  <LoaderCircle size={18} className="cm-ppt-spin" />
                  Preparing PowerPoint file...
                </>
              ) : (
                <>
                  <Download size={18} />
                  Download PowerPoint (.pptx)
                </>
              )}
            </button>

            <p className="cm-ppt-credit-note">
              Your selected colour theme and edited slides will be included
              in the downloaded presentation.
            </p>
          </section>
        )}
      </div>

      <style jsx global>{`
        .cm-ppt-page {
          min-height: 100vh;
          background: #faf8f6;
          color: #241c19;
          padding-bottom: 50px;
        }

        .cm-ppt-header {
          height: 65px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 6%;
          background: #fff;
          border-bottom: 1px solid #eee5df;
        }

        .cm-ppt-brand {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #241c19;
          font-size: 17px;
          font-weight: 800;
          text-decoration: none;
        }

        .cm-ppt-brand > span:last-child > span {
          color: #941b22;
        }

        .cm-ppt-logo {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 35px;
          height: 35px;
          color: white;
          background: #941b22;
          border-radius: 9px;
        }

        .cm-ppt-back {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #756b65;
          font-size: 11px;
          text-decoration: none;
        }

        .cm-ppt-content {
          width: 92%;
          max-width: 920px;
          margin: 35px auto;
        }

        .cm-ppt-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 27px;
        }

        .cm-ppt-kicker {
          color: #9a302e;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.2px;
        }

        .cm-ppt-heading h1 {
          font-size: 29px;
          margin: 7px 0;
        }

        .cm-ppt-heading p {
          color: #756b65;
          font-size: 12px;
          line-height: 1.6;
        }

        .cm-ppt-heading-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 65px;
          height: 65px;
          border-radius: 17px;
          background: #f6e7e4;
          color: #941b22;
        }

        .cm-ppt-theme-section,
        .cm-ppt-workspace,
        .cm-ppt-results {
          padding: 25px;
          margin-bottom: 20px;
          border: 1px solid #eadfd9;
          border-radius: 14px;
          background: #fff;
        }

        .cm-ppt-section-heading {
          display: flex;
          gap: 12px;
          align-items: flex-start;
          margin-bottom: 18px;
        }

        .cm-ppt-number {
          display: flex;
          align-items: center;
          justify-content: center;
          min-width: 32px;
          height: 32px;
          color: #941b22;
          background: #f9e9e6;
          border-radius: 8px;
          font-size: 11px;
          font-weight: 800;
        }

        .cm-ppt-section-heading h2 {
          margin: 1px 0 5px;
          font-size: 15px;
        }

        .cm-ppt-section-heading p {
          margin: 0;
          color: #887d77;
          font-size: 10px;
          line-height: 1.6;
        }

        .cm-ppt-cover-section {
          padding: 25px;
          margin-bottom: 20px;
          border: 1px solid #eadfd9;
          border-radius: 14px;
          background: #fff;
        }

        .cm-ppt-cover-options {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 10px;
          margin: 20px 0 25px;
        }

        .cm-ppt-cover-option {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 7px;
          padding: 10px;
          border: 1px solid #eadfd9;
          border-radius: 9px;
          background: #fff;
          text-align: left;
          cursor: pointer;
        }

        .cm-ppt-cover-option.active {
          border: 2px solid #941b22;
          padding: 9px;
          background: #fffafa;
        }

        .cm-ppt-cover-option strong { color: #302721; font-size: 10px; }
        .cm-ppt-cover-option small { color: #887d77; font-size: 9px; line-height: 1.5; }

        .cm-ppt-cover-sample {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 5px;
          width: 100%;
          height: 65px;
          padding: 9px;
          box-sizing: border-box;
          border: 1px solid #e5dfda;
          border-radius: 5px;
        }

        .cm-ppt-cover-sample span {
          display: block;
          height: 4px;
          width: 75%;
          border-radius: 3px;
          background: #b8b8b8;
        }
        .cm-ppt-cover-sample span:nth-child(2) { width: 55%; }
        .cm-ppt-cover-sample span:nth-child(3) { width: 35%; }
        .cm-ppt-cover-sample.academic_classic { background: #fff; border-top: 5px solid #941b22; }
        .cm-ppt-cover-sample.modern_professional { background: linear-gradient(90deg, #17324d 35%, #f5f7fa 35%); }
        .cm-ppt-cover-sample.modern_professional span { margin-left: 42%; background: #17324d; }
        .cm-ppt-cover-sample.elegant_dark { background: #171b26; border: 2px solid #c6a15b; }
        .cm-ppt-cover-sample.elegant_dark span { background: #e8d6af; }
        .cm-ppt-cover-sample.minimal_academic { background: #fff; border-left: 5px solid #245b50; }
        .cm-ppt-cover-sample.minimal_academic span { background: #245b50; }

        .cm-ppt-cover-fields-heading { margin: 10px 0 15px; }
        .cm-ppt-cover-fields-heading strong { font-size: 12px; }
        .cm-ppt-cover-fields-heading p { color: #887d77; font-size: 10px; margin-top: 5px; }
        .cm-ppt-cover-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 0 15px; }

        .cm-ppt-logo-upload {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          padding: 14px;
          margin: 5px 0 22px;
          border: 1px solid #eee5df;
          border-radius: 9px;
        }
        .cm-ppt-logo-upload > div { flex: 1; min-width: 140px; }
        .cm-ppt-logo-upload strong { font-size: 11px; }
        .cm-ppt-logo-upload p, .cm-ppt-logo-upload small { display: block; margin: 5px 0 0; color: #887d77; font-size: 9px; }
        .cm-ppt-logo-button, .cm-ppt-remove-logo {
          padding: 9px 12px;
          border: 1px solid #eadfd9;
          border-radius: 7px;
          background: #fff;
          color: #941b22;
          font-size: 10px;
          font-weight: 700;
          cursor: pointer;
        }
        .cm-ppt-logo-button input { display: none; }

        .cm-ppt-cover-preview-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin: 20px 0 10px;
        }
        .cm-ppt-cover-preview-heading strong { font-size: 11px; }
        .cm-ppt-cover-preview-heading span { color: #756b65; font-size: 8px; font-weight: 800; letter-spacing: 0.7px; }
        .cm-ppt-cover-preview {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 260px;
          padding: 20px;
          overflow: hidden;
          border: 1px solid #e5dfda;
          border-radius: 9px;
          background: #fff;
          box-sizing: border-box;
        }
        .cm-ppt-cover-preview-inner { width: 100%; text-align: center; }
        .cm-ppt-cover-preview-logo { display: block; width: 38px; height: 38px; object-fit: contain; margin: 0 auto 10px; }
        .cm-ppt-cover-preview-institution { margin: 0 0 5px; font-size: 12px; font-weight: 800; }
        .cm-ppt-cover-preview-department { margin: 0 0 15px; font-size: 9px; }
        .cm-ppt-cover-preview-label { display: block; margin: 10px 0; font-size: 8px; font-weight: 800; letter-spacing: 1px; }
        .cm-ppt-cover-preview h3 { max-width: 90%; margin: 12px auto; font-size: 19px; line-height: 1.35; overflow-wrap: anywhere; }
        .cm-ppt-cover-preview-line { width: 55px; height: 4px; margin: 15px auto; background: #d99a32; border-radius: 3px; }
        .cm-ppt-cover-preview-presenter { margin: 8px 0; font-size: 10px; font-weight: 700; }
        .cm-ppt-cover-preview-meta { margin: 5px 0; font-size: 8px; }
        .cm-ppt-cover-preview.academic_classic { border-top: 7px solid #941b22; background: #fff; color: #241c19; }
        .cm-ppt-cover-preview.modern_professional { background: linear-gradient(90deg, #17324d 30%, #f5f7fa 30%); color: #17324d; }
        .cm-ppt-cover-preview.modern_professional .cm-ppt-cover-preview-inner { margin-left: 28%; }
        .cm-ppt-cover-preview.modern_professional .cm-ppt-cover-preview-institution,
        .cm-ppt-cover-preview.modern_professional .cm-ppt-cover-preview-department { color: #17324d; }
        .cm-ppt-cover-preview.elegant_dark { background: #171b26; color: #fff; border: 3px solid #c6a15b; }
        .cm-ppt-cover-preview.elegant_dark .cm-ppt-cover-preview-institution,
        .cm-ppt-cover-preview.elegant_dark .cm-ppt-cover-preview-label { color: #e8d6af; }
        .cm-ppt-cover-preview.minimal_academic { border-left: 8px solid #245b50; background: #fff; color: #245b50; }
        .cm-ppt-cover-preview.minimal_academic h3 { color: #202b2a; }

        .cm-ppt-presets {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          margin-bottom: 23px;
        }

        .cm-ppt-preset {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 6px;
          padding: 12px;
          border: 1px solid #eadfd9;
          border-radius: 9px;
          background: white;
          text-align: left;
          cursor: pointer;
        }

        .cm-ppt-preset:hover {
          border-color: #941b22;
          background: #fffafa;
        }

        .cm-ppt-preset-swatches {
          display: flex;
          width: 100%;
          height: 22px;
          overflow: hidden;
          border: 1px solid #e9e1dc;
          border-radius: 5px;
        }

        .cm-ppt-preset-swatches span {
          flex: 1;
        }

        .cm-ppt-preset strong {
          color: #302721;
          font-size: 10px;
        }

        .cm-ppt-preset small {
          color: #887d77;
          font-size: 9px;
        }

        .cm-ppt-custom-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin: 5px 0 13px;
        }

        .cm-ppt-custom-heading strong {
          font-size: 11px;
        }

        .cm-ppt-custom-heading button {
          display: flex;
          align-items: center;
          gap: 5px;
          border: 0;
          background: transparent;
          color: #941b22;
          font-size: 10px;
          cursor: pointer;
        }

        .cm-ppt-color-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }

        .cm-ppt-color-field {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 11px;
          border: 1px solid #eee5df;
          border-radius: 8px;
        }

        .cm-ppt-color-label {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .cm-ppt-color-label strong {
          color: #413630;
          font-size: 10px;
        }

        .cm-ppt-color-label small {
          color: #887d77;
          font-size: 9px;
          line-height: 1.4;
        }

        .cm-ppt-color-control {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }

        .cm-ppt-color-control input {
          width: 30px;
          height: 30px;
          padding: 2px;
          border: 1px solid #e4dcd7;
          border-radius: 6px;
          background: white;
          cursor: pointer;
        }

        .cm-ppt-color-control span {
          color: #756b65;
          font-family: monospace;
          font-size: 9px;
        }

        .cm-ppt-preview-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin: 24px 0 12px;
        }

        .cm-ppt-preview-heading strong {
          font-size: 11px;
        }

        .cm-ppt-preview-heading p {
          margin: 5px 0 0;
          color: #887d77;
          font-size: 9px;
          line-height: 1.5;
        }

        .cm-ppt-preview-heading > span {
          padding: 5px 8px;
          border-radius: 5px;
          background: #f5f0ec;
          color: #756b65;
          font-size: 8px;
          font-weight: 800;
          letter-spacing: 0.5px;
          white-space: nowrap;
        }

        .cm-ppt-preview-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .cm-ppt-preview-slide {
          position: relative;
          min-height: 190px;
          overflow: hidden;
          padding: 20px 17px 16px;
          border: 1px solid #e8dfda;
          border-radius: 8px;
          box-shadow: 0 3px 10px rgba(40, 25, 15, 0.05);
        }

        .cm-ppt-preview-band {
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 6px;
        }

        .cm-ppt-preview-label {
          display: block;
          margin-top: 10px;
          font-size: 7px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .cm-ppt-preview-slide h3 {
          margin: 16px 0 10px;
          font-size: 17px;
          line-height: 1.3;
        }

        .cm-ppt-preview-accent {
          width: 35px;
          height: 4px;
          border-radius: 3px;
        }

        .cm-ppt-title-preview p {
          margin-top: 30px;
          font-size: 8px;
        }

        .cm-ppt-content-preview h3 {
          margin-top: 14px;
        }

        .cm-ppt-content-preview ul {
          padding-left: 16px;
          margin-top: 13px;
          font-size: 9px;
          line-height: 1.8;
        }

        .cm-ppt-preview-footer {
          position: absolute;
          right: 13px;
          bottom: 10px;
          left: 13px;
          padding-top: 6px;
          border-top: 1px solid #e8dfda;
          font-size: 7px;
        }

        .cm-ppt-theme-help {
          margin: 12px 0 0;
          color: #887d77;
          font-size: 9px;
          line-height: 1.6;
        }

        .cm-ppt-mode-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 13px;
          margin-bottom: 23px;
        }

        .cm-ppt-mode-card {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 9px;
          padding: 19px;
          border: 1px solid #eadfd9;
          border-radius: 10px;
          background: #fff;
          color: #941b22;
          text-align: left;
          cursor: pointer;
        }

        .cm-ppt-mode-card.active {
          border: 2px solid #941b22;
          background: #fff9f8;
          padding: 18px;
        }

        .cm-ppt-mode-card strong {
          color: #241c19;
          font-size: 12px;
        }

        .cm-ppt-mode-card span {
          color: #81766f;
          font-size: 10px;
          line-height: 1.6;
        }

        .cm-ppt-field {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-bottom: 18px;
        }

        .cm-ppt-field label,
        .cm-ppt-edit-fields label {
          color: #413630;
          font-size: 11px;
          font-weight: 700;
        }

        .cm-ppt-field input,
        .cm-ppt-field select,
        .cm-ppt-field textarea,
        .cm-ppt-edit-fields input,
        .cm-ppt-edit-fields textarea {
          width: 100%;
          box-sizing: border-box;
          padding: 12px;
          border: 1px solid #e6dcd6;
          border-radius: 8px;
          background: #fff;
          color: #241c19;
          font-family: inherit;
          font-size: 11px;
          outline: none;
        }

        .cm-ppt-field input:focus,
        .cm-ppt-field select:focus,
        .cm-ppt-field textarea:focus,
        .cm-ppt-edit-fields input:focus,
        .cm-ppt-edit-fields textarea:focus {
          border-color: #941b22;
        }

        .cm-ppt-field textarea {
          resize: vertical;
          line-height: 1.7;
        }

        .cm-ppt-two-columns {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 15px;
        }

        .cm-ppt-help {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #887d77;
          font-size: 10px;
          line-height: 1.6;
          margin: 0;
        }

        .cm-ppt-help a {
          color: #941b22;
        }

        .cm-ppt-success {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #176044;
          font-size: 10px;
        }

        .cm-ppt-divider {
          height: 1px;
          background: #eee5df;
          margin: 25px 0;
        }

        .cm-ppt-generate,
        .cm-ppt-export {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          width: 100%;
          padding: 14px;
          border: 0;
          border-radius: 9px;
          background: #941b22;
          color: white;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .cm-ppt-export {
          margin-top: 22px;
          background: #176044;
        }

        .cm-ppt-generate:disabled,
        .cm-ppt-export:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .cm-ppt-credit-note {
          text-align: center;
          color: #938781;
          font-size: 9px;
          line-height: 1.6;
          margin-top: 12px;
        }

        .cm-ppt-error {
          padding: 12px;
          margin-bottom: 15px;
          border: 1px solid #f0ceca;
          border-radius: 8px;
          background: #fff7f6;
          color: #a52d2d;
          font-size: 11px;
          line-height: 1.6;
        }

        .cm-ppt-result-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          margin-bottom: 20px;
        }

        .cm-ppt-result-heading h2 {
          font-size: 21px;
          margin: 7px 0;
        }

        .cm-ppt-result-heading p {
          color: #81766f;
          font-size: 10px;
        }

        .cm-ppt-secondary {
          padding: 10px 13px;
          border: 1px solid #eadfd9;
          border-radius: 8px;
          background: white;
          color: #941b22;
          font-size: 10px;
          cursor: pointer;
        }

        .cm-ppt-notice {
          display: flex;
          align-items: flex-start;
          gap: 9px;
          padding: 13px;
          margin-bottom: 20px;
          border-radius: 9px;
          background: #edf6ef;
          color: #176044;
          font-size: 10px;
          line-height: 1.6;
        }

        .cm-ppt-slides {
          display: grid;
          gap: 15px;
        }

        .cm-ppt-slide {
          overflow: hidden;
          border: 1px solid #e8dfda;
          border-radius: 10px;
          background: white;
        }

        .cm-ppt-slide-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 14px;
          background: #f8f5f2;
          border-bottom: 1px solid #eee5df;
        }

        .cm-ppt-slide-top > span {
          color: #941b22;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 0.7px;
        }

        .cm-ppt-slide-top > div {
          display: flex;
          gap: 12px;
          align-items: center;
        }

        .cm-ppt-slide-top button {
          border: 0;
          background: transparent;
          color: #756b65;
          font-size: 10px;
          cursor: pointer;
        }

        .cm-ppt-slide-top .cm-ppt-delete {
          color: #a52d2d;
        }

        .cm-ppt-slide-body {
          padding: 22px;
        }

        .cm-ppt-slide-body h3 {
          color: #941b22;
          font-size: 17px;
          margin: 0 0 17px;
        }

        .cm-ppt-slide-body ul {
          padding-left: 20px;
          margin: 0;
        }

        .cm-ppt-slide-body li {
          color: #413630;
          font-size: 11px;
          line-height: 1.8;
          margin-bottom: 8px;
        }

        .cm-ppt-slide-body details {
          margin-top: 15px;
          color: #756b65;
          font-size: 10px;
        }

        .cm-ppt-slide-body details p {
          line-height: 1.7;
        }

        .cm-ppt-edit-fields {
          display: grid;
          gap: 10px;
          padding: 17px;
        }

        .cm-ppt-add-slide {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          width: 100%;
          padding: 12px;
          margin-top: 15px;
          border: 1px dashed #c9b7ae;
          border-radius: 8px;
          background: #fff;
          color: #941b22;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }

        .cm-ppt-spin {
          animation: cm-ppt-rotate 1s linear infinite;
        }

        @keyframes cm-ppt-rotate {
          to {
            transform: rotate(360deg);
          }
        }

        .cm-ppt-cover-profile {
  padding: 14px;
  margin: 12px 0 20px;
  border: 1px solid #eee5df;
  border-radius: 9px;
  background: #fcfaf8;
}

.cm-ppt-profile-status {
  color: #887d77;
  font-size: 10px;
}

.cm-ppt-profile-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.cm-ppt-profile-summary div {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.cm-ppt-profile-summary span {
  color: #887d77;
  font-size: 9px;
}

.cm-ppt-profile-summary strong {
  color: #302721;
  font-size: 10px;
  overflow-wrap: anywhere;
}

.cm-ppt-profile-warning {
  margin-top: 12px;
  color: #8b5a19;
  font-size: 10px;
  line-height: 1.5;
}

@media (max-width: 650px) {
          .cm-ppt-content {
            margin-top: 25px;
          }

          .cm-ppt-heading h1 {
            font-size: 24px;
          }

          .cm-ppt-heading-icon {
            width: 48px;
            height: 48px;
          }

          .cm-ppt-theme-section,
          .cm-ppt-cover-section,
          .cm-ppt-workspace,
          .cm-ppt-results {
            padding: 16px;
          }

          .cm-ppt-cover-options {
            grid-template-columns: 1fr 1fr;
          }

          .cm-ppt-cover-fields {
            grid-template-columns: 1fr;
          }

          .cm-ppt-cover-preview {
            min-height: 230px;
            padding: 14px;
          }

          .cm-ppt-cover-preview.modern_professional {
            background: linear-gradient(90deg, #17324d 18%, #f5f7fa 18%);
          }

          .cm-ppt-cover-preview.modern_professional .cm-ppt-cover-preview-inner {
            margin-left: 12%;
          }

          .cm-ppt-mode-grid,
          .cm-ppt-two-columns,
          .cm-ppt-color-grid,
          .cm-ppt-preview-grid {
            grid-template-columns: 1fr;
          }

          .cm-ppt-presets {
            grid-template-columns: repeat(2, 1fr);
          }

          .cm-ppt-result-heading {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>
    </main>
  );
}
