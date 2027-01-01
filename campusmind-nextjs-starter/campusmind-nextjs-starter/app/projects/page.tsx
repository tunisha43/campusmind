"use client";

import { useEffect, useState } from "react";

type Qualification = "undergraduate" | "masters" | "phd";

type Project = {
  id: string;
  title: string;
  description: string | null;
  project_type: string | null;
  qualification_level: Qualification;
  status: string;
  created_at: string;
  updated_at: string;
};

const qualificationLabels: Record<Qualification, string> = {
  undergraduate: "Undergraduate",
  masters: "Master's",
  phd: "PhD",
};

const projectTypes = [
  { value: "final_year", label: "Final-year project" },
  { value: "research", label: "Research project" },
  { value: "thesis", label: "Thesis" },
  { value: "dissertation", label: "Dissertation" },
  { value: "other", label: "Other" },
];

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [qualification, setQualification] =
    useState<Qualification>("undergraduate");
  const [projectType, setProjectType] = useState("final_year");

  async function loadProjects() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/projects");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load projects.");
      }

      setProjects(result.projects || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load projects."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProjects();
  }, []);

  async function createProject(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          qualification_level: qualification,
          project_type: projectType,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to create project.");
      }

      setTitle("");
      setDescription("");
      setQualification("undergraduate");
      setProjectType("final_year");
      setShowForm(false);

      await loadProjects();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to create project."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="cm-module-page">
      <header className="cm-module-topbar">
        <a href="/dashboard" className="cm-back-link">
          ← Back to dashboard
        </a>

        <span className="cm-topbar-label">Project Studio</span>
      </header>

      <div className="cm-module-content">
        <div className="cm-page-intro">
          <div>
            <p className="cm-page-kicker">CAMPUSMIND WORKSPACE</p>
            <h1>Project Studio</h1>
            <p>
              Plan, develop and manage your academic research projects in one
              place.
            </p>
          </div>

          <button
            className="cm-primary-button"
            onClick={() => {
              setError("");
              setShowForm(!showForm);
            }}
          >
            {showForm ? "Cancel" : "+ New project"}
          </button>
        </div>

        {error && (
          <div className="cm-form-error" style={{ marginTop: 20 }}>
            {error}
          </div>
        )}

        {showForm && (
          <section className="cm-form-card" style={{ marginTop: 25 }}>
            <div className="cm-form-heading">
              <p className="cm-page-kicker">GET STARTED</p>
              <h1>Create a project</h1>
              <p>
                Add your project details to create your personal writing
                workspace.
              </p>
            </div>

            <form onSubmit={createProject}>
              <label className="cm-field">
                <span>Project title <b>*</b></span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter your project topic or title"
                  maxLength={200}
                  required
                />
              </label>

              <label className="cm-field">
                <span>Project description</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Briefly describe your research..."
                  rows={4}
                />
              </label>

              <div className="cm-field-grid">
                <label className="cm-field">
                  <span>Qualification level <b>*</b></span>
                  <select
                    value={qualification}
                    onChange={(e) =>
                      setQualification(e.target.value as Qualification)
                    }
                  >
                    <option value="undergraduate">Undergraduate</option>
                    <option value="masters">Master's</option>
                    <option value="phd">PhD</option>
                  </select>
                </label>

                <label className="cm-field">
                  <span>Project category</span>
                  <select
                    value={projectType}
                    onChange={(e) => setProjectType(e.target.value)}
                  >
                    {projectTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="cm-form-actions">
                <button
                  type="button"
                  className="cm-secondary-button"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="cm-primary-button"
                  disabled={saving}
                >
                  {saving ? "Creating..." : "Create project"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section style={{ marginTop: 30 }}>
          <div className="cm-section-heading">
            <div>
              <p className="cm-section-kicker">YOUR WORKSPACE</p>
              <h2>Your projects</h2>
            </div>

            <span className="cm-topbar-label">
              {projects.length} projects
            </span>
          </div>

          <div className="cm-list-panel">
            {loading ? (
              <div className="cm-module-empty">
                <div className="cm-loader" />
                <p>Loading your projects...</p>
              </div>
            ) : projects.length === 0 ? (
              <div className="cm-module-empty">
                <div className="cm-big-empty-icon">📚</div>
                <h3>No projects yet</h3>
                <p>
                  Your academic research journey starts here. Create a project
                  to begin organising your topic, chapters and research work.
                </p>
                <button
                  className="cm-primary-button"
                  onClick={() => setShowForm(true)}
                >
                  Create your first project
                </button>
              </div>
            ) : (
              projects.map((project) => (
                  <a
                    href={`/projects/${project.id}`}
                    className="cm-assignment-row"
                    key={project.id}
                  >
                  <div className="cm-assignment-icon">📘</div>

                  <div className="cm-assignment-main">
                    <h3>{project.title}</h3>

                    <div className="cm-assignment-meta">
                      <span>
                        {qualificationLabels[project.qualification_level]}
                      </span>
                      <span>
                        {projectTypes.find(
                          (type) => type.value === project.project_type
                        )?.label || "Academic project"}
                      </span>
                      <span>
                        Created{" "}
                        {new Date(project.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <span className={`cm-status status-${project.status}`}>
                    {project.status.replace("_", " ")}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
