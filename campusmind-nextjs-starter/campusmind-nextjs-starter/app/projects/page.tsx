"use client";

import { useEffect, useState } from "react";

type QualificationLevel = "undergraduate" | "masters" | "phd";

type Project = {
  id: string;
  title: string;
  description: string | null;
  project_type: string | null;
  qualification_level: QualificationLevel;
  status: string;
  created_at: string;
  updated_at: string;
};

const qualificationLabels: Record<QualificationLevel, string> = {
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

function formatDate(date: string) {
  return new Date(date).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [qualification, setQualification] =
    useState<QualificationLevel>("undergraduate");
  const [projectType, setProjectType] = useState("final_year");

  async function loadProjects() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/projects");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load projects.");
      }

      setProjects(result.projects || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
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

    if (!title.trim()) {
      setError("Please enter a project title.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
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
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main
      className="main"
      style={{
        marginLeft: 0,
        width: "100%",
        maxWidth: 1100,
        margin: "0 auto",
        padding: "24px 16px",
      }}
    >
      <div
        className="page-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
        }}
      >
        <div>
          <a href="/dashboard" className="brand">
            CampusMind
          </a>
          <h1>Projects</h1>
          <p className="muted">
            Plan, write and manage your academic projects.
          </p>
        </div>

        <button
          className="btn btn-primary"
          onClick={() => {
            setError("");
            setShowForm(!showForm);
          }}
        >
          {showForm ? "Cancel" : "+ New project"}
        </button>
      </div>

      {error && (
        <div
          style={{
            padding: 14,
            marginBottom: 20,
            borderRadius: 8,
            background: "#fff0f0",
            color: "#a32323",
          }}
        >
          {error}
        </div>
      )}

      {showForm && (
        <section className="card" style={{ marginBottom: 24 }}>
          <h2>Create a new project</h2>
          <p className="muted">
            Enter your project details to create your workspace.
          </p>

          <form onSubmit={createProject}>
            <div style={{ marginBottom: 16 }}>
              <label
                htmlFor="project-title"
                style={{ display: "block", marginBottom: 8 }}
              >
                Project title
              </label>

              <input
                id="project-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter your project topic or title"
                required
                maxLength={200}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #ccc",
                }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label
                htmlFor="project-description"
                style={{ display: "block", marginBottom: 8 }}
              >
                Project description
              </label>

              <textarea
                id="project-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe what your project is about..."
                rows={4}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #ccc",
                  resize: "vertical",
                }}
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 16,
                marginBottom: 20,
              }}
            >
              <div>
                <label
                  htmlFor="qualification"
                  style={{ display: "block", marginBottom: 8 }}
                >
                  Qualification level
                </label>

                <select
                  id="qualification"
                  value={qualification}
                  onChange={(e) =>
                    setQualification(e.target.value as QualificationLevel)
                  }
                  style={{
                    width: "100%",
                    padding: 12,
                    borderRadius: 8,
                    border: "1px solid #ccc",
                  }}
                >
                  <option value="undergraduate">Undergraduate</option>
                  <option value="masters">Master&apos;s</option>
                  <option value="phd">PhD</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="project-type"
                  style={{ display: "block", marginBottom: 8 }}
                >
                  Project category
                </label>

                <select
                  id="project-type"
                  value={projectType}
                  onChange={(e) => setProjectType(e.target.value)}
                  style={{
                    width: "100%",
                    padding: 12,
                    borderRadius: 8,
                    border: "1px solid #ccc",
                  }}
                >
                  {projectTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving}
            >
              {saving ? "Creating project..." : "Create project"}
            </button>
          </form>
        </section>
      )}

      <section>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 16,
          }}
        >
          <h2>Your projects</h2>
          <span className="muted">{projects.length} projects</span>
        </div>

        {loading ? (
          <div className="card">
            <p className="muted">Loading your projects...</p>
          </div>
        ) : projects.length === 0 ? (
          <div className="card empty">
            <h2>No projects yet</h2>
            <p className="muted">
              Create your first project to get started with your academic
              writing.
            </p>
            <button
              className="btn btn-primary"
              onClick={() => setShowForm(true)}
            >
              Create your first project
            </button>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: 16,
            }}
          >
            {projects.map((project) => (
              <article
                className="card"
                key={project.id}
                style={{ padding: 20 }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 10,
                    flexWrap: "wrap",
                    marginBottom: 12,
                  }}
                >
                  <span
                    style={{
                      fontSize: 12,
                      padding: "5px 9px",
                      borderRadius: 20,
                      background: "#f2f2f2",
                    }}
                  >
                    {qualificationLabels[project.qualification_level] ||
                      project.qualification_level}
                  </span>

                  <span className="muted" style={{ fontSize: 12 }}>
                    {project.status.replace("_", " ")}
                  </span>
                </div>

                <h3 style={{ marginBottom: 8 }}>{project.title}</h3>

                <p className="muted" style={{ fontSize: 14 }}>
                  {project.description || "No description added."}
                </p>

                <div
                  style={{
                    marginTop: 18,
                    paddingTop: 12,
                    borderTop: "1px solid #eee",
                    fontSize: 12,
                  }}
                  className="muted"
                >
                  Created {formatDate(project.created_at)}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
