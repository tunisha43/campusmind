
"use client";

import { useEffect, useState } from "react";

type Reference = {
  id: string;
  source_type: string;
  authors: string;
  publication_year: string | null;
  title: string;
  source_name: string | null;
  volume: string | null;
  issue: string | null;
  pages: string | null;
  doi: string | null;
  url: string | null;
};

type ReferenceForm = {
  source_type: string;
  authors: string;
  publication_year: string;
  title: string;
  source_name: string;
  volume: string;
  issue: string;
  pages: string;
  doi: string;
  url: string;
};

const emptyForm: ReferenceForm = {
  source_type: "website",
  authors: "",
  publication_year: "",
  title: "",
  source_name: "",
  volume: "",
  issue: "",
  pages: "",
  doi: "",
  url: "",
};

function formatAPA(reference: Reference) {
  const year = reference.publication_year || "n.d.";
  let result = `${reference.authors} (${year}). ${reference.title}.`;

  if (reference.source_name) {
    result += ` ${reference.source_name}`;

    if (reference.volume) {
      result += `, ${reference.volume}`;
    }

    if (reference.issue) {
      result += `(${reference.issue})`;
    }

    if (reference.pages) {
      result += `, ${reference.pages}`;
    }

    result += ".";
  }

  if (reference.doi) {
    const doi = reference.doi.replace(/^https?:\/\/doi\.org\//i, "");
    result += ` https://doi.org/${doi}`;
  } else if (reference.url) {
    result += ` ${reference.url}`;
  }

  return result;
}

function formatInTextCitation(reference: Reference) {
  const firstAuthor = reference.authors
    .split(",")[0]
    .trim();

  const surname = firstAuthor.split(" ").filter(Boolean).pop() || firstAuthor;
  const year = reference.publication_year || "n.d.";

  return `(${surname}, ${year})`;
}

export default function ProjectReferences({
  projectId,
}: {
  projectId: string;
}) {
  const [references, setReferences] = useState<Reference[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ReferenceForm>(emptyForm);

  async function loadReferences() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `/api/projects/${projectId}/references`
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load references.");
      }

      setReferences(result.references || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load references."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (projectId) {
      void loadReferences();
    }
  }, [projectId]);

  function updateField(
    field: keyof ReferenceForm,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function startEditing(reference: Reference) {
    setEditingId(reference.id);

    setForm({
      source_type: reference.source_type,
      authors: reference.authors,
      publication_year: reference.publication_year || "",
      title: reference.title,
      source_name: reference.source_name || "",
      volume: reference.volume || "",
      issue: reference.issue || "",
      pages: reference.pages || "",
      doi: reference.doi || "",
      url: reference.url || "",
    });

    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(false);
  }

  async function submitReference(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!form.authors.trim() || !form.title.trim()) {
      setError("Authors and title are required.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        editingId
          ? `/api/projects/${projectId}/references/${editingId}`
          : `/api/projects/${projectId}/references`,
        {
          method: editingId ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(form),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save reference.");
      }

      if (editingId) {
        setReferences((previous) =>
          previous.map((reference) =>
            reference.id === editingId
              ? result.reference
              : reference
          )
        );
        setSuccess("Reference updated successfully.");
      } else {
        setReferences((previous) => [
          result.reference,
          ...previous,
        ]);
        setSuccess("Reference added successfully.");
      }

      resetForm();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save reference."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteReference(reference: Reference) {
    const confirmed = window.confirm(
      `Delete the reference "${reference.title}"?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/projects/${projectId}/references/${reference.id}`,
        { method: "DELETE" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to delete reference.");
      }

      setReferences((previous) =>
        previous.filter((item) => item.id !== reference.id)
      );

      setSuccess("Reference deleted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete reference."
      );
    }
  }

  async function copyText(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setSuccess("Copied to clipboard.");
    } catch {
      setError("Unable to copy. Please select and copy the text manually.");
    }
  }

  async function copyAllReferences() {
    if (references.length === 0) return;

    const formatted = [...references]
      .sort((a, b) =>
        a.authors.localeCompare(b.authors)
      )
      .map(formatAPA)
      .join("\n\n");

    await copyText(formatted);
  }

  return (
    <section className="cm-references">
      <div className="cm-references-header">
        <div>
          <span className="cm-references-eyebrow">
            RESEARCH SOURCES
          </span>
          <h2>Citations & References</h2>
          <p>
            Organise your research sources and prepare APA-style references.
          </p>
        </div>

        <button
          type="button"
          className="cm-ref-primary"
          onClick={() => {
            if (showForm) {
              resetForm();
            } else {
              setForm(emptyForm);
              setEditingId(null);
              setShowForm(true);
              setError("");
            }
          }}
        >
          {showForm ? "Cancel" : "+ Add reference"}
        </button>
      </div>

      {error && <div className="cm-ref-error">{error}</div>}
      {success && <div className="cm-ref-success">{success}</div>}

      {showForm && (
        <form
          className="cm-ref-form"
          onSubmit={submitReference}
        >
          <h3>
            {editingId ? "Edit reference" : "Add a new reference"}
          </h3>

          <label>
            Source type
            <select
              value={form.source_type}
              onChange={(e) =>
                updateField("source_type", e.target.value)
              }
            >
              <option value="book">Book</option>
              <option value="journal">Journal article</option>
              <option value="website">Website</option>
              <option value="conference">Conference paper</option>
              <option value="thesis">Thesis or dissertation</option>
              <option value="report">Report</option>
              <option value="other">Other</option>
            </select>
          </label>

          <label>
            Author(s) *
            <input
              value={form.authors}
              onChange={(e) =>
                updateField("authors", e.target.value)
              }
              placeholder="e.g. Smith, J. A., & Brown, K."
              required
            />
          </label>

          <label>
            Publication year
            <input
              value={form.publication_year}
              onChange={(e) =>
                updateField("publication_year", e.target.value)
              }
              placeholder="e.g. 2024"
            />
          </label>

          <label>
            Title *
            <input
              value={form.title}
              onChange={(e) =>
                updateField("title", e.target.value)
              }
              placeholder="Title of the source"
              required
            />
          </label>

          <label>
            Publisher, journal or website name
            <input
              value={form.source_name}
              onChange={(e) =>
                updateField("source_name", e.target.value)
              }
              placeholder="Source name"
            />
          </label>

          <div className="cm-ref-grid">
            <label>
              Volume
              <input
                value={form.volume}
                onChange={(e) =>
                  updateField("volume", e.target.value)
                }
              />
            </label>

            <label>
              Issue
              <input
                value={form.issue}
                onChange={(e) =>
                  updateField("issue", e.target.value)
                }
              />
            </label>

            <label>
              Pages
              <input
                value={form.pages}
                onChange={(e) =>
                  updateField("pages", e.target.value)
                }
                placeholder="e.g. 20–35"
              />
            </label>
          </div>

          <label>
            DOI
            <input
              value={form.doi}
              onChange={(e) =>
                updateField("doi", e.target.value)
              }
              placeholder="e.g. 10.1000/xyz123"
            />
          </label>

          <label>
            Website URL
            <input
              type="url"
              value={form.url}
              onChange={(e) =>
                updateField("url", e.target.value)
              }
              placeholder="https://..."
            />
          </label>

          <div className="cm-ref-form-actions">
            <button
              type="submit"
              className="cm-ref-primary"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Update reference"
                  : "Save reference"}
            </button>

            <button
              type="button"
              className="cm-ref-cancel"
              onClick={resetForm}
              disabled={saving}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="cm-ref-list-heading">
        <h3>Saved references ({references.length})</h3>

        {references.length > 0 && (
          <button
            type="button"
            className="cm-ref-copy-all"
            onClick={copyAllReferences}
          >
            Copy reference list
          </button>
        )}
      </div>

      {loading ? (
        <p className="cm-ref-empty">Loading references...</p>
      ) : references.length === 0 ? (
        <div className="cm-ref-empty">
          <span>📚</span>
          <strong>No references added yet.</strong>
          <p>Add books, journals, websites and other research sources.</p>
        </div>
      ) : (
        <div className="cm-ref-list">
          {references.map((reference) => (
            <article
              className="cm-ref-item"
              key={reference.id}
            >
              <div className="cm-ref-item-top">
                <span className="cm-ref-type">
                  {reference.source_type}
                </span>

                <div className="cm-ref-actions">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(formatInTextCitation(reference))
                    }
                  >
                    Copy citation
                  </button>

                  <button
                    type="button"
                    onClick={() => startEditing(reference)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    className="cm-ref-delete"
                    onClick={() => deleteReference(reference)}
                  >
                    Delete
                  </button>
                </div>
              </div>

              <p className="cm-ref-formatted">
                {formatAPA(reference)}
              </p>

              <small>
                In-text citation: {formatInTextCitation(reference)}
              </small>
            </article>
          ))}
        </div>
      )}

      <style jsx>{`
        .cm-references {
          margin-top: 22px;
          padding: 20px;
          border: 1px solid #eee4df;
          border-radius: 14px;
          background: #fff;
        }

        .cm-references-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 14px;
        }

        .cm-references-eyebrow {
          color: #a16b5c;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .cm-references-header h2 {
          margin: 5px 0;
          color: #302824;
          font-size: 19px;
        }

        .cm-references-header p {
          margin: 0;
          color: #887b74;
          font-size: 12px;
          line-height: 1.5;
        }

        .cm-ref-primary {
          padding: 10px 13px;
          border: 0;
          border-radius: 7px;
          background: #873d32;
          color: white;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .cm-ref-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .cm-ref-form {
          display: grid;
          gap: 13px;
          margin-top: 20px;
          padding: 17px;
          border: 1px solid #eee4df;
          border-radius: 10px;
          background: #fffaf7;
        }

        .cm-ref-form h3 {
          margin: 0;
          color: #302824;
          font-size: 15px;
        }

        .cm-ref-form label {
          display: grid;
          gap: 6px;
          color: #554740;
          font-size: 11px;
          font-weight: 700;
        }

        .cm-ref-form input,
        .cm-ref-form select {
          width: 100%;
          box-sizing: border-box;
          padding: 10px;
          border: 1px solid #ded3cc;
          border-radius: 7px;
          background: white;
          color: #302824;
          font-size: 12px;
        }

        .cm-ref-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px;
        }

        .cm-ref-form-actions {
          display: flex;
          gap: 10px;
          align-items: center;
        }

        .cm-ref-cancel,
        .cm-ref-copy-all {
          padding: 9px 12px;
          border: 1px solid #e6d8d1;
          border-radius: 7px;
          background: white;
          color: #67564e;
          font-size: 11px;
          cursor: pointer;
        }

        .cm-ref-list-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-top: 24px;
        }

        .cm-ref-list-heading h3 {
          margin: 0;
          color: #302824;
          font-size: 13px;
        }

        .cm-ref-list {
          display: grid;
          gap: 10px;
          margin-top: 12px;
        }

        .cm-ref-item {
          padding: 13px;
          border: 1px solid #eee4df;
          border-radius: 9px;
          background: #fffdfb;
        }

        .cm-ref-item-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-wrap: wrap;
        }

        .cm-ref-type {
          padding: 4px 8px;
          border-radius: 5px;
          background: #f7eae5;
          color: #873d32;
          font-size: 9px;
          font-weight: 800;
          text-transform: uppercase;
        }

        .cm-ref-actions {
          display: flex;
          gap: 5px;
          flex-wrap: wrap;
        }

        .cm-ref-actions button {
          padding: 5px 7px;
          border: 1px solid #e8ded8;
          border-radius: 5px;
          background: white;
          color: #67564e;
          font-size: 10px;
          cursor: pointer;
        }

        .cm-ref-actions .cm-ref-delete {
          color: #a12c26;
        }

        .cm-ref-formatted {
          margin: 12px 0 8px;
          color: #433831;
          font-size: 12px;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .cm-ref-item > small {
          color: #887b74;
          font-size: 10px;
        }

        .cm-ref-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          padding: 25px 12px;
          color: #887b74;
          text-align: center;
          font-size: 12px;
        }

        .cm-ref-empty span {
          font-size: 27px;
        }

        .cm-ref-empty strong {
          color: #554740;
        }

        .cm-ref-empty p {
          margin: 0;
        }

        .cm-ref-error,
        .cm-ref-success {
          margin-top: 12px;
          padding: 10px;
          border-radius: 7px;
          font-size: 12px;
        }

        .cm-ref-error {
          background: #fff0ef;
          color: #a12c26;
        }

        .cm-ref-success {
          background: #edf8f0;
          color: #287344;
        }

        @media (max-width: 600px) {
          .cm-references {
            padding: 14px;
          }

          .cm-references-header {
            flex-direction: column;
          }

          .cm-ref-grid {
            grid-template-columns: 1fr;
          }

          .cm-ref-list-heading {
            align-items: flex-start;
            flex-direction: column;
          }
        }
      `}</style>
    </section>
  );
}
