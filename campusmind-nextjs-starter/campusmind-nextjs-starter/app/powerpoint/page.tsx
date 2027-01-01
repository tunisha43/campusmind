
"use client";

import { useEffect, useState } from "react";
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
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [loadingText, setLoadingText] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<PresentationResult | null>(null);
  const [editingSlide, setEditingSlide] = useState<number | null>(null);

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
          "This document is long. The available extracted text has been limited to 45,000 characters."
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

    const parsed = JSON.parse(cleaned);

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

  function deleteSlide(index: number) {
    if (!result) return;

    setResult({
      ...result,
      slides: result.slides.filter((_, i) => i !== index),
    });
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
            <p className="cm-ppt-kicker">YOUR ACADEMIC PRESENTATION ASSISTANT</p>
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
                className={`cm-ppt-mode-card ${mode === "topic" ? "active" : ""}`}
                onClick={() => {
                  setMode("topic");
                  setResult(null);
                  setError("");
                }}
              >
                <Sparkles size={23} />
                <strong>Start with a topic</strong>
                <span>Generate slides from a topic and your instructions.</span>
              </button>

              <button
                className={`cm-ppt-mode-card ${mode === "document" ? "active" : ""}`}
                onClick={() => {
                  setMode("document");
                  setResult(null);
                  setError("");
                }}
              >
                <FileText size={23} />
                <strong>Use an existing document</strong>
                <span>Build slides from your uploaded academic documents.</span>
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
                  onChange={(event) => selectDocument(event.target.value)}
                >
                  <option value="">Choose an uploaded document</option>
                  {documents.map((document) => (
                    <option key={document.id} value={document.id}>
                      {document.file_name}
                    </option>
                  ))}
                </select>

                {loadingDocuments && (
                  <p className="cm-ppt-help">Loading your document library...</p>
                )}

                {!loadingDocuments && documents.length === 0 && (
                  <p className="cm-ppt-help">
                    No processed documents found. Upload a PDF in your{" "}
                    <Link href="/documents/library">Document Library</Link>.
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
                <p>Choose the format that best fits your academic needs.</p>
              </div>
            </div>

            <div className="cm-ppt-field">
              <label>Presentation type</label>
              <select
                value={presentationType}
                onChange={(event) => setPresentationType(event.target.value)}
              >
                <option value="academic">General academic presentation</option>
                <option value="project_defence">Project defence</option>
                <option value="seminar">Seminar presentation</option>
                <option value="research">Research presentation</option>
                <option value="lecture">Lecture or classroom presentation</option>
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
                  onChange={(event) => setContentHandling(event.target.value)}
                >
                  <option value="summarise">Summarise content</option>
                  <option value="extract">Extract important content</option>
                  <option value="balanced">Mix extraction and summaries</option>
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
                Tell CampusMind what to include, summarise, extract or leave out.
              </p>
            </div>

            {error && (
              <div className="cm-ppt-error">
                {error}
              </div>
            )}

            <button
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
                className="cm-ppt-secondary"
                onClick={() => setResult(null)}
              >
                Create another
              </button>
            </div>

            <div className="cm-ppt-notice">
              <ShieldCheck size={17} />
              Review your slides carefully before using them for academic
              submission or defence. You can edit the content below.
            </div>

            <div className="cm-ppt-slides">
              {result.slides.map((slide, index) => (
                <article className="cm-ppt-slide" key={index}>
                  <div className="cm-ppt-slide-top">
                    <span>SLIDE {index + 1}</span>

                    <div>
                      <button
                        onClick={() =>
                          setEditingSlide(
                            editingSlide === index ? null : index
                          )
                        }
                      >
                        {editingSlide === index ? "Finish editing" : "Edit"}
                      </button>

                      <button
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

            <button className="cm-ppt-add-slide" onClick={addSlide}>
              <Plus size={16} />
              Add slide
            </button>

            <div className="cm-ppt-export-placeholder">
              <Presentation size={24} />
              <div>
                <strong>Your presentation is ready for review.</strong>
                <p>
                  The next development step will add PowerPoint file export,
                  themes and downloadable .pptx files.
                </p>
              </div>
            </div>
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

        .cm-ppt-workspace,
        .cm-ppt-results {
          padding: 25px;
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

        .cm-ppt-generate {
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

        .cm-ppt-generate:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .cm-ppt-credit-note {
          text-align: center;
          color: #938781;
          font-size: 9px;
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

        .cm-ppt-export-placeholder {
          display: flex;
          align-items: flex-start;
          gap: 13px;
          padding: 18px;
          margin-top: 22px;
          border: 1px solid #eadfd9;
          border-radius: 10px;
          background: #faf8f6;
          color: #941b22;
        }

        .cm-ppt-export-placeholder strong {
          color: #241c19;
          font-size: 11px;
        }

        .cm-ppt-export-placeholder p {
          color: #81766f;
          font-size: 10px;
          line-height: 1.6;
        }

        .cm-ppt-spin {
          animation: cm-ppt-rotate 1s linear infinite;
        }

        @keyframes cm-ppt-rotate {
          to {
            transform: rotate(360deg);
          }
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

          .cm-ppt-workspace,
          .cm-ppt-results {
            padding: 16px;
          }

          .cm-ppt-mode-grid,
          .cm-ppt-two-columns {
            grid-template-columns: 1fr;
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
