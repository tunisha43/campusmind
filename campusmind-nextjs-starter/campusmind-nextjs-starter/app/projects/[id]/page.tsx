
"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import ProjectEditor from "@/components/ProjectEditor";
import ProjectReferences from "@/components/ProjectReferences";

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
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Keeps track of the latest editor content during an ongoing save.
  const latestChapterRef = useRef<Chapter | null>(null);
  latestChapterRef.current = activeChapter;

  const completedChapters = chapters.filter((chapter) =>
    ["completed", "complete", "done"].includes(
      (chapter.status || "").toLowerCase()
    )
  ).length;

  const inProgressChapters = chapters.filter((chapter) =>
    ["in_progress", "in progress", "ongoing"].includes(
      (chapter.status || "").toLowerCase()
    )
  ).length;

  const pendingChapters = Math.max(
    0,
    chapters.length - completedChapters - inProgressChapters
  );

  const projectProgress =
    chapters.length > 0
      ? Math.round((completedChapters / chapters.length) * 100)
      : 0;

  async function updateChapterStatus(
    chapter: Chapter,
    status: "draft" | "in_progress" | "completed"
  ) {
    if (saving || reordering || exporting) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/projects/${projectId}/chapters/${chapter.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update chapter status.");
      }

      setChapters((previous) =>
        previous.map((item) =>
          item.id === chapter.id ? result.chapter : item
        )
      );

      if (activeChapter?.id === chapter.id) {
        setActiveChapter(result.chapter);
        setSaved(true);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update chapter status."
      );
    } finally {
      setSaving(false);
    }
  }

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

      setSaved(true);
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
      setSaved(true);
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
    const chapterToSave = latestChapterRef.current;

    if (!chapterToSave) return false;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/projects/${projectId}/chapters/${chapterToSave.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: chapterToSave.title,
            content: chapterToSave.content,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save chapter.");
      }

      const latestChapter = latestChapterRef.current;

      const noNewerEdits =
        latestChapter?.id === chapterToSave.id &&
        latestChapter.title === chapterToSave.title &&
        latestChapter.content === chapterToSave.content;

      if (noNewerEdits) {
        setActiveChapter(result.chapter);
        setSaved(true);
      }

      setChapters((previous) =>
        previous.map((chapter) => {
          if (chapter.id !== result.chapter.id) return chapter;

          const stillMatchesSavedVersion =
            chapter.title === chapterToSave.title &&
            chapter.content === chapterToSave.content;

          return stillMatchesSavedVersion ? result.chapter : chapter;
        })
      );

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

  // AUTOSAVE: save 1.5 seconds after the student stops editing.
  useEffect(() => {
    if (!activeChapter || saved || loading) return;

    const timer = setTimeout(() => {
      void saveChapter();
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    activeChapter?.id,
    activeChapter?.title,
    activeChapter?.content,
    saved,
    loading,
  ]);

  async function exportWord(chapterId?: string) {
    if (!project || exporting || saving) return;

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
        err instanceof Error ? err.message : "Word export failed."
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
        setSaved(true);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to rename chapter."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteChapter(chapter: Chapter) {
    if (activeChapter?.id === chapter.id && !saved) {
      const successfullySaved = await saveChapter();
      if (!successfullySaved) return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete "${chapter.title}"? This will permanently delete its content.`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/projects/${projectId}/chapters/${chapter.id}`,
        { method: "DELETE" }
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

      setSaved(true);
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

    if (!saved && activeChapter) {
      const successfullySaved = await saveChapter();
      if (!successfullySaved) return;
    }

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

      setSaved(true);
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

    if (!saved) {
      const successfullySaved = await saveChapter();
      if (!successfullySaved) return;
    }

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
    <main className="cm-module-page cm-project-studio">
      <header className="cm-module-topbar">
        <a href="/projects" className="cm-back-link">
          ← All projects
        </a>
        <span className="cm-topbar-label">Project Studio</span>
      </header>

      <div className="cm-workspace">
        <div className="cm-workspace-heading cm-studio-heading">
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

        <section className="cm-project-progress">
          <div className="cm-project-progress-top">
            <div>
              <span className="cm-studio-eyebrow">PROJECT OVERVIEW</span>
              <h2>Project progress</h2>
              <p>
                Mark each chapter as pending, in progress or completed to keep
                this overview up to date.
              </p>
            </div>
            <strong className="cm-project-progress-percent">
              {projectProgress}%
            </strong>
          </div>

          <div
            className="cm-project-progress-track"
            role="progressbar"
            aria-label="Completed project chapters"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={projectProgress}
          >
            <div
              className="cm-project-progress-fill"
              style={{ width: `${projectProgress}%` }}
            />
          </div>

          <div className="cm-project-progress-stats">
            <div>
              <strong>{completedChapters}</strong>
              <span>Completed</span>
            </div>
            <div>
              <strong>{inProgressChapters}</strong>
              <span>In progress</span>
            </div>
            <div>
              <strong>{pendingChapters}</strong>
              <span>Pending</span>
            </div>
            <div>
              <strong>{chapters.length}</strong>
              <span>Total chapters</span>
            </div>
          </div>
        </section>

        {error && (
          <div className="cm-form-error" style={{ marginTop: 18 }}>
            {error}
          </div>
        )}

        <div className="cm-studio-layout">
          <aside
            className={`cm-studio-sidebar ${
              sidebarOpen ? "is-open" : "is-collapsed"
            }`}
          >
            <div className="cm-studio-sidebar-header">
              {sidebarOpen && (
                <div>
                  <span className="cm-studio-eyebrow">DOCUMENT OUTLINE</span>
                  <h2>Chapters</h2>
                  <p>{chapters.length} sections in this project</p>
                </div>
              )}

              <button
                type="button"
                className="cm-sidebar-toggle"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                aria-label={
                  sidebarOpen ? "Collapse chapter sidebar" : "Expand chapter sidebar"
                }
                title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
              >
                {sidebarOpen ? "←" : "→"}
              </button>
            </div>

            {sidebarOpen && (
              <>
                <button
                  type="button"
                  className="cm-add-chapter-button"
                  onClick={() => setShowChapterForm(!showChapterForm)}
                >
                  + Add new chapter
                </button>

                {showChapterForm && (
                  <form
                    onSubmit={addChapter}
                    className="cm-studio-add-form"
                  >
                    <input
                      value={newChapterTitle}
                      onChange={(e) =>
                        setNewChapterTitle(e.target.value)
                      }
                      placeholder="Enter chapter title"
                      required
                      maxLength={200}
                    />

                    <div>
                      <button
                        type="submit"
                        className="cm-primary-button compact"
                        disabled={saving || reordering || exporting}
                      >
                        {saving ? "Adding..." : "Create chapter"}
                      </button>

                      <button
                        type="button"
                        className="cm-studio-cancel"
                        onClick={() => {
                          setShowChapterForm(false);
                          setNewChapterTitle("");
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <div className="cm-studio-chapter-list">
                  {chapters.length === 0 ? (
                    <div className="cm-studio-no-chapters">
                      <span>📖</span>
                      <p>No chapters yet.</p>
                      <small>Create your first chapter to begin.</small>
                    </div>
                  ) : (
                    chapters.map((chapter, index) => (
                      <div
                        key={chapter.id}
                        className={`cm-studio-chapter ${
                          activeChapter?.id === chapter.id
                            ? "active"
                            : ""
                        }`}
                      >
                        <button
                          type="button"
                          className="cm-studio-chapter-select"
                          disabled={saving}
                          onClick={async () => {
                            if (activeChapter?.id === chapter.id || saving) {
                              return;
                            }

                            if (!saved && activeChapter) {
                              const successfullySaved = await saveChapter();
                              if (!successfullySaved) return;
                            }

                            setActiveChapter(chapter);
                            setSaved(true);
                            setError("");
                          }}
                        >
                          <span className="cm-studio-chapter-number">
                            {String(chapter.chapter_number).padStart(2, "0")}
                          </span>

                          <span className="cm-studio-chapter-name">
                            <strong>Chapter {chapter.chapter_number}</strong>
                            <small>{chapter.title}</small>
                          </span>

                          {activeChapter?.id === chapter.id && (
                            <span className="cm-studio-active-dot" />
                          )}
                        </button>

                        <div className="cm-studio-chapter-actions">
                          <select
                            className="cm-chapter-status-select"
                            aria-label={`Status for ${chapter.title}`}
                            value={
                              ["completed", "complete", "done"].includes(
                                (chapter.status || "").toLowerCase()
                              )
                                ? "completed"
                                : ["in_progress", "in progress", "ongoing"].includes(
                                    (chapter.status || "").toLowerCase()
                                  )
                                  ? "in_progress"
                                  : "draft"
                            }
                            onChange={(e) =>
                              updateChapterStatus(
                                chapter,
                                e.target.value as
                                  | "draft"
                                  | "in_progress"
                                  | "completed"
                              )
                            }
                            disabled={saving || reordering || exporting}
                          >
                            <option value="draft">Pending</option>
                            <option value="in_progress">In progress</option>
                            <option value="completed">Completed</option>
                          </select>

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
                          >
                            ↓
                          </button>

                          <button
                            type="button"
                            onClick={() => renameChapter(chapter)}
                            disabled={saving || reordering || exporting}
                          >
                            Rename
                          </button>

                          <button
                            type="button"
                            className="delete"
                            onClick={() => deleteChapter(chapter)}
                            disabled={saving || reordering || exporting}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {reordering && (
                  <p className="cm-studio-sidebar-note">
                    Updating chapter order...
                  </p>
                )}
              </>
            )}

            {!sidebarOpen && (
              <div className="cm-studio-collapsed-count">
                <span>{chapters.length}</span>
                <small>Chapters</small>
              </div>
            )}
          </aside>

          <section className="cm-studio-writing">
            {activeChapter ? (
              <>
                <div className="cm-studio-writing-header">
                  <div className="cm-studio-writing-title">
                    <span className="cm-studio-eyebrow">
                      CURRENTLY EDITING
                    </span>
                    <h2>{activeChapter.title}</h2>
                    <p>
                      Chapter {activeChapter.chapter_number} of {chapters.length}
                    </p>
                  </div>

                  <div className="cm-studio-save-status">
                    {saving ? (
                      <span className="cm-studio-unsaved">
                        ◌ Saving changes...
                      </span>
                    ) : saved ? (
                      <span className="cm-studio-saved">
                        ✓ All changes saved
                      </span>
                    ) : (
                      <span className="cm-studio-unsaved">
                        ● Changes pending...
                      </span>
                    )}
                  </div>
                </div>

                <div className="cm-studio-editor-content">
                  <label className="cm-field">
                    <span>Chapter title</span>
                    <input
                      value={activeChapter.title}
                      onChange={(e) =>
                        updateActiveChapter("title", e.target.value)
                      }
                    />
                  </label>

                  <div className="cm-studio-editor">
                    <ProjectEditor
                      key={activeChapter.id}
                      content={activeChapter.content || ""}
                      onChange={(content) =>
                        updateActiveChapter("content", content)
                      }
                    />
                  </div>
                </div>

                <div className="cm-studio-editor-footer">
                  <span>
                    {saving
                      ? "Saving your latest changes..."
                      : saved
                        ? "Your chapter is up to date."
                        : "Your changes will be saved automatically."}
                  </span>

                  <div>
                    <button
                      type="button"
                      className="cm-secondary-button"
                      onClick={() => exportWord(activeChapter.id)}
                      disabled={exporting || saving || reordering}
                    >
                      {exporting ? "Preparing..." : "↓ Export chapter"}
                    </button>

                    <button
                      type="button"
                      className="cm-primary-button"
                      onClick={saveChapter}
                      disabled={saving || reordering || exporting || saved}
                    >
                      {saving ? "Saving..." : "Save chapter"}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="cm-studio-empty-editor">
                <div>📖</div>
                <h2>Your writing space is ready</h2>
                <p>
                  Add a chapter or select an existing chapter from the
                  sidebar to begin writing.
                </p>
                <button
                  type="button"
                  className="cm-primary-button"
                  onClick={() => {
                    setSidebarOpen(true);
                    setShowChapterForm(true);
                  }}
                >
                  + Create your first chapter
                </button>
              </div>
            )}
          </section>

          <aside className="cm-studio-assistant">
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

              <div className="cm-side-detail">
                <span>Project type</span>
                <strong>{project.project_type || "Not specified"}</strong>
              </div>
            </div>

            <div className="cm-side-ai">
              <div className="cm-side-ai-icon">✦</div>
              <p className="cm-page-kicker">CAMPUSMIND AI</p>
              <h2>Writing assistant</h2>

              <p>
                Need help getting started? Generate an academic first
                draft for the chapter you are currently working on.
              </p>

              <button
                type="button"
                className="cm-primary-button full"
                onClick={generateChapter}
                disabled={
                  !activeChapter ||
                  generating ||
                  reordering ||
                  exporting ||
                  saving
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

                <ProjectReferences projectId={projectId} />
        
      </div>

      <style jsx>{`
        .cm-project-progress {
          margin-top: 20px;
          padding: 20px 22px;
          border: 1px solid #eee4df;
          border-radius: 14px;
          background: #fff;
        }

        .cm-project-progress-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }

        .cm-project-progress-top h2 {
          margin: 5px 0 4px;
          color: #302824;
          font-size: 18px;
        }

        .cm-project-progress-top p {
          margin: 0;
          color: #887b74;
          font-size: 12px;
          line-height: 1.5;
        }

        .cm-project-progress-percent {
          color: #8e3c31;
          font-size: 28px;
          white-space: nowrap;
        }

        .cm-project-progress-track {
          height: 10px;
          margin-top: 18px;
          overflow: hidden;
          border-radius: 99px;
          background: #f0e8e3;
        }

        .cm-project-progress-fill {
          height: 100%;
          border-radius: inherit;
          background: #8e3c31;
          transition: width 180ms ease;
        }

        .cm-project-progress-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
          margin-top: 16px;
        }

        .cm-project-progress-stats > div {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 10px 12px;
          border-radius: 9px;
          background: #fffaf7;
        }

        .cm-project-progress-stats strong {
          color: #302824;
          font-size: 18px;
        }

        .cm-project-progress-stats span {
          color: #887b74;
          font-size: 10px;
        }

        .cm-chapter-status-select {
          max-width: 125px;
          padding: 5px 7px;
          border: 1px solid #e8ded8;
          border-radius: 5px;
          background: #fffaf7;
          color: #67564e;
          font-size: 10px;
        }

        .cm-chapter-status-select:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .cm-studio-layout {
          display: grid;
          grid-template-columns: 255px minmax(0, 1fr) 245px;
          gap: 16px;
          align-items: start;
          margin-top: 24px;
          min-width: 0;
        }

        .cm-studio-sidebar,
        .cm-studio-writing,
        .cm-studio-assistant {
          min-width: 0;
          background: #fff;
          border: 1px solid #eee4df;
          border-radius: 14px;
          overflow: hidden;
        }

        .cm-studio-sidebar {
          position: sticky;
          top: 18px;
        }

        .cm-studio-sidebar.is-collapsed {
          display: flex;
          flex-direction: column;
          align-items: center;
          min-height: 160px;
        }

        .cm-studio-sidebar-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 18px 15px;
          border-bottom: 1px solid #eee4df;
        }

        .cm-studio-sidebar.is-collapsed .cm-studio-sidebar-header {
          border-bottom: 0;
          justify-content: center;
          padding: 12px;
        }

        .cm-studio-eyebrow {
          display: block;
          color: #a16b5c;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1.1px;
        }

        .cm-studio-sidebar-header h2 {
          margin: 5px 0 3px;
          font-size: 18px;
          color: #302824;
        }

        .cm-studio-sidebar-header p {
          margin: 0;
          color: #887b74;
          font-size: 11px;
        }

        .cm-sidebar-toggle {
          flex-shrink: 0;
          width: 32px;
          height: 32px;
          border: 1px solid #eaded8;
          border-radius: 8px;
          background: #fffaf7;
          color: #633b32;
          cursor: pointer;
          font-size: 17px;
        }

        .cm-sidebar-toggle:hover {
          background: #f8e9e5;
        }

        .cm-add-chapter-button {
          display: block;
          width: calc(100% - 24px);
          margin: 12px;
          padding: 10px;
          border: 1px dashed #cda69a;
          border-radius: 8px;
          background: #fffaf7;
          color: #813e32;
          font-weight: 700;
          font-size: 12px;
          cursor: pointer;
        }

        .cm-add-chapter-button:hover {
          background: #f9e9e5;
        }

        .cm-studio-add-form {
          padding: 12px;
          background: #fffaf7;
          border-top: 1px solid #eee4df;
          border-bottom: 1px solid #eee4df;
        }

        .cm-studio-add-form input {
          width: 100%;
          box-sizing: border-box;
          padding: 10px;
          border: 1px solid #ded3cc;
          border-radius: 7px;
          background: white;
          font-size: 12px;
          margin-bottom: 9px;
        }

        .cm-studio-add-form > div {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .cm-studio-cancel {
          border: 0;
          background: transparent;
          color: #766b65;
          cursor: pointer;
          font-size: 12px;
        }

        .cm-studio-chapter {
          padding: 10px 12px;
          border-bottom: 1px solid #f1eae6;
          border-left: 3px solid transparent;
        }

        .cm-studio-chapter.active {
          background: #fff5f2;
          border-left-color: #9d3d30;
        }

        .cm-studio-chapter-select {
          display: flex;
          width: 100%;
          align-items: center;
          gap: 10px;
          padding: 5px 0;
          border: 0;
          background: transparent;
          text-align: left;
          cursor: pointer;
          color: #302824;
        }

        .cm-studio-chapter-number {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          width: 32px;
          height: 32px;
          border-radius: 8px;
          background: #f5efeb;
          color: #805447;
          font-size: 11px;
          font-weight: 800;
        }

        .cm-studio-chapter.active .cm-studio-chapter-number {
          background: #8e3c31;
          color: white;
        }

        .cm-studio-chapter-name {
          flex: 1;
          min-width: 0;
        }

        .cm-studio-chapter-name strong {
          display: block;
          font-size: 10px;
          color: #9a6d60;
          margin-bottom: 4px;
        }

        .cm-studio-chapter-name small {
          display: block;
          overflow-wrap: anywhere;
          font-size: 12px;
          line-height: 1.4;
          color: #302824;
        }

        .cm-studio-active-dot {
          width: 7px;
          height: 7px;
          flex-shrink: 0;
          border-radius: 50%;
          background: #a14335;
        }

        .cm-studio-chapter-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 5px;
          margin: 8px 0 0 41px;
        }

        .cm-studio-chapter-actions button {
          padding: 4px 6px;
          border: 1px solid #e8ded8;
          border-radius: 5px;
          background: #fff;
          color: #67564e;
          font-size: 10px;
          cursor: pointer;
        }

        .cm-studio-chapter-actions button:hover:not(:disabled) {
          background: #f8eee9;
        }

        .cm-studio-chapter-actions button.delete {
          color: #a12c26;
          border-color: #e7c5c1;
        }

        .cm-studio-chapter-actions button:disabled {
          opacity: 0.35;
          cursor: not-allowed;
        }

        .cm-studio-no-chapters {
          padding: 28px 15px;
          text-align: center;
          color: #776b64;
        }

        .cm-studio-no-chapters span {
          font-size: 25px;
        }

        .cm-studio-no-chapters p {
          margin: 8px 0 4px;
          font-size: 13px;
          font-weight: 700;
        }

        .cm-studio-no-chapters small {
          font-size: 11px;
        }

        .cm-studio-sidebar-note {
          padding: 0 14px 12px;
          color: #887b74;
          font-size: 10px;
        }

        .cm-studio-collapsed-count {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 5px;
          margin-top: 12px;
        }

        .cm-studio-collapsed-count span {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          border-radius: 9px;
          background: #f8e9e5;
          color: #813e32;
          font-size: 13px;
          font-weight: 800;
        }

        .cm-studio-collapsed-count small {
          color: #887b74;
          font-size: 9px;
        }

        .cm-studio-writing {
          min-height: 680px;
          display: flex;
          flex-direction: column;
        }

        .cm-studio-writing-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 20px 22px;
          border-bottom: 1px solid #eee4df;
          background: #fff;
        }

        .cm-studio-writing-title h2 {
          margin: 5px 0 4px;
          color: #302824;
          font-size: 21px;
          overflow-wrap: anywhere;
        }

        .cm-studio-writing-title p {
          margin: 0;
          color: #887b74;
          font-size: 11px;
        }

        .cm-studio-save-status {
          flex-shrink: 0;
          font-size: 11px;
        }

        .cm-studio-saved {
          color: #31805a;
        }

        .cm-studio-unsaved {
          color: #b0782f;
        }

        .cm-studio-editor-content {
          padding: 22px;
          flex: 1;
          min-width: 0;
        }

        .cm-studio-editor-content > .cm-field {
          max-width: 600px;
          margin-bottom: 20px;
        }

        .cm-studio-editor {
          width: 100%;
          min-width: 0;
        }

        .cm-studio-editor-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 15px 22px;
          border-top: 1px solid #eee4df;
          background: #fffdfb;
        }

        .cm-studio-editor-footer > span {
          color: #887b74;
          font-size: 11px;
        }

        .cm-studio-editor-footer > div {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }

        .cm-studio-editor-footer button:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .cm-studio-empty-editor {
          display: flex;
          flex: 1;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 500px;
          padding: 30px;
          text-align: center;
        }

        .cm-studio-empty-editor > div {
          font-size: 42px;
        }

        .cm-studio-empty-editor h2 {
          margin: 15px 0 8px;
          color: #302824;
        }

        .cm-studio-empty-editor p {
          max-width: 340px;
          margin: 0 0 20px;
          color: #887b74;
          font-size: 13px;
          line-height: 1.7;
        }

        .cm-studio-assistant {
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding: 12px;
          background: #fffaf7;
        }

        .cm-studio-assistant .cm-side-card,
        .cm-studio-assistant .cm-side-ai {
          margin: 0;
        }

        .cm-studio-assistant .cm-side-card {
          padding: 15px;
        }

        .cm-studio-assistant .cm-side-ai {
          padding: 17px 14px;
        }

        .cm-studio-assistant .cm-side-ai h2 {
          font-size: 18px;
        }

        .cm-studio-assistant .cm-side-ai p {
          font-size: 12px;
          line-height: 1.65;
        }

        .cm-studio-heading {
          gap: 16px;
        }

        @media (max-width: 1150px) {
          .cm-studio-layout {
            grid-template-columns: 235px minmax(0, 1fr);
          }

          .cm-studio-assistant {
            grid-column: 1 / -1;
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 700px) {
          .cm-project-progress {
            padding: 16px;
            margin-top: 14px;
          }

          .cm-project-progress-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .cm-project-progress-percent {
            font-size: 24px;
          }

          .cm-studio-layout {
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
            margin-top: 16px;
          }

          .cm-studio-sidebar {
            position: static;
          }

          .cm-studio-sidebar.is-collapsed {
            min-height: auto;
          }

          .cm-studio-sidebar.is-collapsed .cm-studio-sidebar-header {
            justify-content: space-between;
            width: 100%;
            box-sizing: border-box;
          }

          .cm-studio-collapsed-count {
            display: none;
          }

          .cm-studio-writing {
            min-height: 560px;
          }

          .cm-studio-writing-header {
            align-items: flex-start;
            flex-direction: column;
            padding: 16px;
          }

          .cm-studio-editor-content {
            padding: 14px;
          }

          .cm-studio-editor-footer {
            align-items: stretch;
            flex-direction: column;
            padding: 14px;
          }

          .cm-studio-editor-footer > div {
            width: 100%;
          }

          .cm-studio-editor-footer button {
            flex: 1;
          }

          .cm-studio-assistant {
            grid-column: auto;
            grid-template-columns: minmax(0, 1fr);
          }

          .cm-studio-heading {
            align-items: flex-start;
            flex-direction: column;
          }

          .cm-studio-heading > button {
            width: 100%;
          }
        }
      `}</style>
    </main>
  );
}
