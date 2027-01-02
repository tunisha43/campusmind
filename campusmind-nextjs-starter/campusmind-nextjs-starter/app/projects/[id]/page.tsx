
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ProjectEditor from "@/components/ProjectEditor";

type Project = {
  id: string;
  title: string;
  description: string | null;
  project_type: string | null;
  qualification_level: string;
};

type Chapter = {
  id: string;
  chapter_number: number;
  title: string;
  content: string;
  status: string;
};

export default function ProjectWorkspace() {
  const params = useParams();
  const projectId = params.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [activeChapter, setActiveChapter] = useState<Chapter | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const [newChapterTitle, setNewChapterTitle] = useState("");
  const [showChapterForm, setShowChapterForm] = useState(false);

  async function loadWorkspace() {
    try {
      setLoading(true);
      setError("");

      const [projectResponse, chapterResponse] = await Promise.all([
        fetch(`/api/projects/${projectId}`),
        fetch(`/api/projects/${projectId}/chapters`),
      ]);

      const projectResult = await projectResponse.json();
      const chapterResult = await chapterResponse.json();

      if (!projectResponse.ok) {
        throw new Error(projectResult.error || "Unable to load project.");
      }

      if (!chapterResponse.ok) {
        throw new Error(chapterResult.error || "Unable to load chapters.");
      }

      setProject(projectResult.project);

      const loadedChapters = chapterResult.chapters || [];
      setChapters(loadedChapters);
      setActiveChapter(
        loadedChapters.length > 0 ? loadedChapters[0] : null
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load workspace."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (projectId) loadWorkspace();
  }, [projectId]);

  async function addChapter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!newChapterTitle.trim()) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/projects/${projectId}/chapters`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: newChapterTitle.trim() }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to create chapter.");
      }

      setChapters((previous) => [...previous, result.chapter]);
      setActiveChapter(result.chapter);
      setNewChapterTitle("");
      setShowChapterForm(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create chapter."
      );
    } finally {
      setSaving(false);
    }
  }

  function updateActiveChapter(field: "title" | "content", value: string) {
    if (!activeChapter) return;

    const updated = { ...activeChapter, [field]: value };

    setActiveChapter(updated);

    setChapters((previous) =>
      previous.map((chapter) =>
        chapter.id === updated.id ? updated : chapter
      )
    );

    setSaved(false);
  }

  async function saveChapter(): Promise<boolean> {
    if (!activeChapter) return false;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/projects/${projectId}/chapters/${activeChapter.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: activeChapter.title,
            content: activeChapter.content,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save chapter.");
      }

      setActiveChapter(result.chapter);

      setChapters((previous) =>
        previous.map((chapter) =>
          chapter.id === result.chapter.id ? result.chapter : chapter
        )
      );

      setSaved(true);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save chapter."
      );
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function exportWord(chapterId?: string) {
    if (!project || exporting || saving) return;

    // Save the active chapter before exporting to include the latest edits.
    if (activeChapter && !saved) {
      const successfullySaved = await saveChapter();

      if (!successfullySaved) return;
    }

    setExporting(true);
    setError("");

    try {
      const url = `/api/projects/${projectId}/export${
        chapterId ? `?chapterId=${encodeURIComponent(chapterId)}` : ""
      }`;

      const response = await fetch(url);

      if (!response.ok) {
        let message = "Unable to export Word document.";

        try {
          const result = await response.json();
          message = result.error || message;
        } catch {
          // Use the default error message.
        }

        throw new Error(message);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = objectUrl;

      const cleanName = (value: string) =>
        value.replace(/[<>:"/\\|?*]/g, "").trim();

      link.download = chapterId
        ? `${cleanName(activeChapter?.title || "Chapter")}.docx`
        : `${cleanName(project.title)} - Complete Project.docx`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Word export failed."
      );
    } finally {
      setExporting(false);
    }
  }

  async function renameChapter(chapter: Chapter) {
    const newTitle = window.prompt(
      "Enter the new chapter title:",
      chapter.title
    );

    if (newTitle === null) return;

    const trimmedTitle = newTitle.trim();

    if (!trimmedTitle || trimmedTitle.length > 200) {
      setError("Chapter title must be between 1 and 200 characters.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/projects/${projectId}/chapters/${chapter.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: trimmedTitle }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to rename chapter.");
      }

      setChapters((previous) =>
        previous.map((item) =>
          item.id === chapter.id ? result.chapter : item
        )
      );

      if (activeChapter?.id === chapter.id) {
        setActiveChapter(result.chapter);
      }

      setSaved(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to rename chapter."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteChapter(chapter: Chapter) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${chapter.title}"? This will permanently delete its content.`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/projects/${projectId}/chapters/${chapter.id}`,
        {
          method: "DELETE",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to delete chapter.");
      }

      const remaining = chapters
        .filter((item) => item.id !== chapter.id)
        .map((item, index) => ({
          ...item,
          chapter_number: index + 1,
        }));

      setChapters(remaining);

      if (activeChapter?.id === chapter.id) {
        setActiveChapter(remaining.length > 0 ? remaining[0] : null);
      }

      setSaved(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete chapter."
      );
    } finally {
      setSaving(false);
    }
  }

  async function moveChapter(
    chapterId: string,
    direction: "up" | "down"
  ) {
    if (reordering || saving || generating || exporting) return;

    const currentIndex = chapters.findIndex(
      (chapter) => chapter.id === chapterId
    );

    if (currentIndex === -1) return;

    const targetIndex =
      direction === "up" ? currentIndex - 1 : currentIndex + 1;

    if (targetIndex < 0 || targetIndex >= chapters.length) return;

    const reordered = [...chapters];

    [reordered[currentIndex], reordered[targetIndex]] = [
      reordered[targetIndex],
      reordered[currentIndex],
    ];

    const numberedChapters = reordered.map((chapter, index) => ({
      ...chapter,
      chapter_number: index + 1,
    }));

    setReordering(true);
    setError("");

    try {
      const response = await fetch(
        `/api/projects/${projectId}/chapters`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chapterIds: numberedChapters.map((chapter) => chapter.id),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to reorder chapters.");
      }

      const updatedChapters: Chapter[] = result.chapters;

      setChapters(updatedChapters);

      if (activeChapter) {
        const updatedActive = updatedChapters.find(
          (chapter) => chapter.id === activeChapter.id
        );

        if (updatedActive) {
          setActiveChapter(updatedActive);
        }
      }

      setSaved(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to reorder chapters."
      );
    } finally {
      setReordering(false);
    }
  }

  async function generateChapter() {
    if (!activeChapter || !project) return;

    const confirmed = window.confirm(
      "AI will create a first draft for this chapter. Existing chapter content will be replaced. Continue?"
    );

    if (!confirmed) return;

    setGenerating(true);
    setError("");

    try {
      const prompt = `
You are an academic research writing assistant working inside CampusMind.

PROJECT TITLE:
${project.title}

PROJECT DESCRIPTION:
${project.description || "Not provided"}

QUALIFICATION LEVEL:
${project.qualification_level}

CHAPTER:
${activeChapter.chapter_number}: ${activeChapter.title}

INSTRUCTIONS:
Write a detailed, academically appropriate first draft for this chapter.

Adapt the depth, academic language and research expectations to the qualification level.

Use clear headings and subheadings where appropriate.
Maintain logical flow and academic coherence.
Do not invent research findings, survey results, statistics, sources or references.
Where verified sources or institution-specific information are required but unavailable, clearly indicate what the student must supply.
Do not claim that citations or references are verified unless they actually are.

Return the chapter draft directly, without introductory commentary.
      `;

      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: "project",
          message: prompt,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.message) {
        throw new Error(
          result.error || "AI could not generate this chapter."
        );
      }

      const updated = {
        ...activeChapter,
        content: result.message,
      };

      setActiveChapter(updated);

      setChapters((previous) =>
        previous.map((chapter) =>
          chapter.id === updated.id ? updated : chapter
        )
      );

      setSaved(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "AI generation failed."
      );
    } finally {
      setGenerating(false);
    }
  }

  if (loading) {
    return (
      <div className="cm-full-loader">
        <div className="cm-loader" />
        Loading project workspace...
      </div>
    );
  }

  if (!project) {
    return (
      <div className="cm-module-page">
        <div className="cm-module-empty">
          <h3>Project unavailable</h3>
          <p>{error || "This project could not be found."}</p>
          <a href="/projects" className="cm-primary-button">
            Back to projects
          </a>
        </div>
      </div>
    );
  }

  return (
    <main className="cm-module-page">
      <header className="cm-module-topbar">
        <a href="/projects" className="cm-back-link">
          ← All projects
        </a>
        <span className="cm-topbar-label">Project Studio</span>
      </header>

      <div className="cm-workspace">
        <div className="cm-workspace-heading">
          <div>
            <p className="cm-page-kicker">PROJECT WORKSPACE</p>
            <h1>{project.title}</h1>

            <div className="cm-workspace-meta">
              <span>
                {project.qualification_level === "masters"
                  ? "Master's"
                  : project.qualification_level === "phd"
                    ? "PhD"
                    : "Undergraduate"}
              </span>

              <span>{chapters.length} chapters</span>
            </div>
          </div>

          <button
            type="button"
            className="cm-primary-button"
            onClick={() => exportWord()}
            disabled={exporting || saving || chapters.length === 0}
          >
            {exporting
              ? "Preparing Word file..."
              : "↓ Export complete project"}
          </button>
        </div>

        {error && (
          <div className="cm-form-error" style={{ marginTop: 18 }}>
            {error}
          </div>
        )}

        <div className="cm-workspace-grid">
          <section className="cm-editor-card">
            <div className="cm-editor-header">
              <div>
                <span>CHAPTERS</span>
              </div>

              <button
                className="cm-secondary-button compact"
                onClick={() => setShowChapterForm(!showChapterForm)}
              >
                + Add chapter
              </button>
            </div>

            {showChapterForm && (
              <form
                onSubmit={addChapter}
                style={{
                  padding: 15,
                  borderBottom: "1px solid #eee4df",
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <input
                  value={newChapterTitle}
                  onChange={(e) => setNewChapterTitle(e.target.value)}
                  placeholder="e.g. Introduction"
                  required
                  style={{
                    flex: 1,
                    minWidth: 150,
                    padding: 10,
                    border: "1px solid #ded3cc",
                    borderRadius: 8,
                  }}
                />

                <button
                  type="submit"
                  className="cm-primary-button compact"
                  disabled={saving || reordering || exporting}
                >
                  {saving ? "Adding..." : "Add"}
                </button>
              </form>
            )}

            {chapters.length === 0 ? (
              <div className="cm-module-empty">
                <div className="cm-big-empty-icon">📖</div>
                <h3>Your chapters will appear here</h3>
                <p>
                  Add your first chapter to start organising your research.
                </p>

                <button
                  className="cm-primary-button"
                  onClick={() => setShowChapterForm(true)}
                >
                  Add first chapter
                </button>
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "minmax(150px, 0.65fr) minmax(0, 1.5fr)",
                  minHeight: 520,
                }}
              >
                <div
                  style={{
                    borderRight: "1px solid #eee4df",
                    background: "#fffaf7",
                  }}
                >
                  {chapters.map((chapter, index) => (
                    <div
                      key={chapter.id}
                      style={{
                        padding: "10px 8px",
                        borderBottom: "1px solid #eee4df",
                        background:
                          activeChapter?.id === chapter.id
                            ? "#f9e9e7"
                            : "transparent",
                      }}
                    >
                      <button
                        onClick={() => {
                          setActiveChapter(chapter);
                          setSaved(false);
                          setError("");
                        }}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          padding: "5px 4px",
                          border: 0,
                          background: "transparent",
                          color: "#302824",
                          cursor: "pointer",
                        }}
                      >
                        <strong
                          style={{ display: "block", fontSize: 10 }}
                        >
                          Chapter {chapter.chapter_number}
                        </strong>

                        <span
                          style={{
                            display: "block",
                            fontSize: 11,
                            marginTop: 5,
                            lineHeight: 1.5,
                          }}
                        >
                          {chapter.title}
                        </span>
                      </button>

                      <div
                        style={{
                          display: "flex",
                          gap: 5,
                          marginTop: 8,
                          paddingLeft: 4,
                        }}
                      >
                        <button
                          type="button"
                          title="Move chapter up"
                          aria-label={`Move ${chapter.title} up`}
                          onClick={() => moveChapter(chapter.id, "up")}
                          disabled={
                            index === 0 ||
                            reordering ||
                            saving ||
                            generating ||
                            exporting
                          }
                          style={{
                            border: "1px solid #ded3cc",
                            background: "#fff",
                            borderRadius: 5,
                            padding: "4px 8px",
                            fontSize: 11,
                            cursor: "pointer",
                            opacity: index === 0 ? 0.35 : 1,
                          }}
                        >
                          ↑
                        </button>

                        <button
                          type="button"
                          title="Move chapter down"
                          aria-label={`Move ${chapter.title} down`}
                          onClick={() => moveChapter(chapter.id, "down")}
                          disabled={
                            index === chapters.length - 1 ||
                            reordering ||
                            saving ||
                            generating ||
                            exporting
                          }
                          style={{
                            border: "1px solid #ded3cc",
                            background: "#fff",
                            borderRadius: 5,
                            padding: "4px 8px",
                            fontSize: 11,
                            cursor: "pointer",
                            opacity:
                              index === chapters.length - 1 ? 0.35 : 1,
                          }}
                        >
                          ↓
                        </button>

                        <button
                          type="button"
                          onClick={() => renameChapter(chapter)}
                          disabled={saving || reordering || exporting}
                          style={{
                            border: "1px solid #ded3cc",
                            background: "#fff",
                            borderRadius: 5,
                            padding: "4px 7px",
                            fontSize: 10,
                            cursor: "pointer",
                          }}
                        >
                          Rename
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteChapter(chapter)}
                          disabled={saving || reordering || exporting}
                          style={{
                            border: "1px solid #e7c5c1",
                            color: "#a12c26",
                            background: "#fff",
                            borderRadius: 5,
                            padding: "4px 7px",
                            fontSize: 10,
                            cursor: "pointer",
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {activeChapter && (
                  <div
                    style={{
                      minWidth: 0,
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    <div className="cm-editor-header">
                      <span>CHAPTER EDITOR</span>

                      {saved && (
                        <span className="cm-saved">✓ Saved</span>
                      )}

                      {reordering && (
                        <span
                          style={{ fontSize: 11, color: "#766b65" }}
                        >
                          Updating order...
                        </span>
                      )}
                    </div>

                    <div style={{ padding: 16 }}>
                      <label className="cm-field">
                        <span>Chapter title</span>

                        <input
                          value={activeChapter.title}
                          onChange={(e) =>
                            updateActiveChapter("title", e.target.value)
                          }
                        />
                      </label>
                    </div>

                    <div style={{ padding: "0 16px 16px" }}>
                      <ProjectEditor
                        key={activeChapter.id}
                        content={activeChapter.content || ""}
                        onChange={(content) =>
                          updateActiveChapter("content", content)
                        }
                      />
                    </div>

                    <div
                      style={{
                        padding: 12,
                        borderTop: "1px solid #eee4df",
                        display: "flex",
                        justifyContent: "flex-end",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <button
                        type="button"
                        className="cm-secondary-button"
                        onClick={() => exportWord(activeChapter.id)}
                        disabled={exporting || saving || reordering}
                      >
                        {exporting ? "Preparing..." : "↓ Export chapter"}
                      </button>

                      <button
                        className="cm-primary-button"
                        onClick={saveChapter}
                        disabled={saving || reordering || exporting}
                      >
                        {saving ? "Saving..." : "Save chapter"}
                      </button>
                    </div>
                  </div>
                )}

                {!activeChapter && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: 20,
                      color: "#766b65",
                    }}
                  >
                    Select a chapter to begin.
                  </div>
                )}
              </div>
            )}
          </section>

          <aside className="cm-assignment-side">
            <div className="cm-side-card">
              <div className="cm-side-title">
                <h2>Project information</h2>
              </div>

              <p>
                {project.description ||
                  "No project description provided."}
              </p>

              <div className="cm-side-detail">
                <span>Qualification</span>
                <strong>{project.qualification_level}</strong>
              </div>
            </div>

            <div className="cm-side-ai">
              <div className="cm-side-ai-icon">✦</div>
              <p className="cm-page-kicker">CAMPUSMIND AI</p>
              <h2>Need help writing this chapter?</h2>

              <p>
                Generate an academic first draft based on your project
                topic and qualification level. You can edit the result
                before saving.
              </p>

              <button
                className="cm-primary-button full"
                onClick={generateChapter}
                disabled={
                  !activeChapter ||
                  generating ||
                  reordering ||
                  exporting
                }
              >
                {generating
                  ? "Generating draft..."
                  : "✦ Generate chapter draft"}
              </button>

              <p style={{ marginBottom: 0 }}>
                Review AI-generated content and verify all sources before
                submitting academic work.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
