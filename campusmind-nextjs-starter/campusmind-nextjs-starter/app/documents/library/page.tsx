"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  FileText,
  FolderOpen,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  ExternalLink,
  AlertCircle,
} from "lucide-react";

type DocumentItem = {
  id: string;
  file_name: string;
  file_type: string | null;
  file_size: number | null;
  processing_status: string;
  summary: string | null;
  created_at: string;
  file_url: string | null;
};

export default function DocumentLibraryPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [deleting, setDeleting] = useState("");

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/documents/library", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load documents.");
      }

      setDocuments(data.documents || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading documents."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  async function deleteDocument(documentId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this document?"
    );

    if (!confirmed) return;

    setDeleting(documentId);
    setError("");

    try {
      const response = await fetch("/api/documents/library", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ documentId }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to delete document.");
      }

      setDocuments((current) =>
        current.filter((item) => item.id !== documentId)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Document deletion failed."
      );
    } finally {
      setDeleting("");
    }
  }

  function formatSize(bytes: number | null) {
    if (!bytes) return "Unknown size";
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function statusLabel(status: string) {
    if (status === "completed") return "Processed";
    if (status === "needs_ocr") return "Needs OCR";
    if (status === "failed") return "Failed";
    if (status === "processing") return "Processing";
    return "Uploaded";
  }

  const filteredDocuments = documents.filter((document) =>
    document.file_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="cm-module-page cm-library-page">
      <header className="cm-module-topbar">
        <Link href="/dashboard" className="cm-brand">
          <span className="cm-brand-mark">
            <BookOpen size={19} />
          </span>
          <span>
            Campus<span>Mind</span>
          </span>
        </Link>

        <Link href="/documents" className="cm-back-link">
          <ArrowLeft size={15} />
          Back to PDF Studio
        </Link>
      </header>

      <div className="cm-module-content">
        <div className="cm-library-heading">
          <div>
            <p className="cm-page-kicker">YOUR ACADEMIC WORKSPACE</p>
            <h1>Document Library</h1>
            <p>
              All your uploaded academic documents, organized in one place.
            </p>
          </div>

          <Link href="/documents" className="cm-primary-button">
            <FolderOpen size={16} />
            Upload document
          </Link>
        </div>

        <section className="cm-library-stats">
          <div>
            <span className="cm-library-stat-icon">
              <FileText size={19} />
            </span>
            <div>
              <strong>{documents.length}</strong>
              <p>Total documents</p>
            </div>
          </div>

          <div>
            <span className="cm-library-stat-icon green">
              <ShieldCheck size={19} />
            </span>
            <div>
              <strong>
                {documents.filter(
                  (item) => item.processing_status === "completed"
                ).length}
              </strong>
              <p>Processed documents</p>
            </div>
          </div>
        </section>

        <div className="cm-library-toolbar">
          <div>
            <h2>Your documents</h2>
            <p>Manage and access your uploaded PDFs.</p>
          </div>

          <button
            className="cm-library-refresh"
            onClick={loadDocuments}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        <div className="cm-library-search">
          <Search size={17} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your documents..."
          />
        </div>

        {error && (
          <div className="cm-library-error">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {loading ? (
          <div className="cm-library-empty">
            <LoaderCircle className="cm-library-spin" size={27} />
            <p>Loading your documents...</p>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="cm-library-empty">
            <span>
              <FolderOpen size={30} />
            </span>
            <h3>
              {search ? "No matching documents" : "Your library is empty"}
            </h3>
            <p>
              {search
                ? "Try searching with a different document name."
                : "Upload your first academic PDF to start building your library."}
            </p>

            {!search && (
              <Link href="/documents" className="cm-primary-button">
                Upload your first PDF
              </Link>
            )}
          </div>
        ) : (
          <div className="cm-library-list">
            {filteredDocuments.map((document) => (
              <article className="cm-library-item" key={document.id}>
                <div className="cm-library-file-icon">
                  <FileText size={23} />
                </div>

                <div className="cm-library-file-info">
                  <h3>{document.file_name}</h3>
                  <p>
                    {formatSize(document.file_size)} ·{" "}
                    {formatDate(document.created_at)}
                  </p>

                  <span
                    className={`cm-library-status ${document.processing_status}`}
                  >
                    {statusLabel(document.processing_status)}
                  </span>
                </div>

                <div className="cm-library-actions">
                  {document.processing_status === "completed" && (
                    <Link
                      href={`/documents/study?documentId=${encodeURIComponent(document.id)}`}
                      className="cm-library-study"
                    >
                      <BookOpen size={15} />
                      Study with AI
                    </Link>
                  )}
                  {document.file_url ? (
                    <a
                      href={document.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cm-library-open"
                    >
                      <ExternalLink size={15} />
                      Open
                    </a>
                  ) : (
                    <span className="cm-library-unavailable">
                      Unavailable
                    </span>
                  )}

                  <button
                    className="cm-library-delete"
                    onClick={() => deleteDocument(document.id)}
                    disabled={deleting === document.id}
                    title="Delete document"
                  >
                    {deleting === document.id ? (
                      <LoaderCircle size={16} className="cm-library-spin" />
                    ) : (
                      <Trash2 size={16} />
                    )}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <p className="cm-library-footer">
          <ShieldCheck size={14} />
          Your documents are private and only accessible through your account.
        </p>
      </div>

      <style jsx global>{`
        .cm-library-page {
          min-height: 100vh;
        }

        .cm-library-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          margin-bottom: 25px;
        }

        .cm-library-heading h1 {
          margin: 5px 0;
          color: #201916;
          font-size: 28px;
        }

        .cm-library-heading p,
        .cm-library-toolbar p {
          color: #756b65;
          font-size: 11px;
          line-height: 1.7;
          margin: 7px 0 0;
        }

        .cm-library-heading .cm-primary-button {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          text-decoration: none;
          white-space: nowrap;
        }

        .cm-library-stats {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
          margin-bottom: 30px;
        }

        .cm-library-stats > div {
          display: flex;
          align-items: center;
          gap: 13px;
          background: #fff;
          border: 1px solid #eadfd9;
          border-radius: 12px;
          padding: 18px;
        }

        .cm-library-stat-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 42px;
          height: 42px;
          border-radius: 10px;
          color: #8f171d;
          background: #f9e9e6;
        }

        .cm-library-stat-icon.green {
          color: #176044;
          background: #eaf5ed;
        }

        .cm-library-stats strong {
          color: #201916;
          font-size: 20px;
        }

        .cm-library-stats p {
          color: #756b65;
          font-size: 10px;
          margin: 3px 0 0;
        }

        .cm-library-toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 15px;
        }

        .cm-library-toolbar h2 {
          color: #201916;
          font-size: 16px;
          margin: 0;
        }

        .cm-library-refresh {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 9px 12px;
          border: 1px solid #eadfd9;
          border-radius: 8px;
          background: #fff;
          color: #756b65;
          font-size: 10px;
          cursor: pointer;
        }

        .cm-library-search {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 14px;
          background: #fff;
          border: 1px solid #eadfd9;
          border-radius: 9px;
          color: #938781;
          margin-bottom: 15px;
        }

        .cm-library-search input {
          width: 100%;
          border: 0;
          outline: 0;
          background: transparent;
          color: #201916;
          font-size: 11px;
        }

        .cm-library-list {
          display: grid;
          gap: 10px;
        }

        .cm-library-item {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 16px;
          background: #fff;
          border: 1px solid #eadfd9;
          border-radius: 11px;
        }

        .cm-library-file-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 43px;
          height: 43px;
          min-width: 43px;
          border-radius: 10px;
          background: #f9e9e6;
          color: #8f171d;
        }

        .cm-library-file-info {
          flex: 1;
          min-width: 0;
        }

        .cm-library-file-info h3 {
          color: #201916;
          font-size: 11px;
          overflow-wrap: anywhere;
          margin: 0;
        }

        .cm-library-file-info p {
          color: #938781;
          font-size: 9px;
          margin: 6px 0;
        }

        .cm-library-status {
          display: inline-block;
          padding: 5px 8px;
          border-radius: 20px;
          font-size: 8px;
          font-weight: 700;
          background: #fff0e5;
          color: #a45b17;
        }

        .cm-library-status.completed {
          color: #176044;
          background: #eaf5ed;
        }

        .cm-library-status.failed,
        .cm-library-status.needs_ocr {
          color: #a52d2d;
          background: #fff0ef;
        }

        .cm-library-actions {
          display: flex;
          align-items: center;
          gap: 9px;
        }

        .cm-library-open {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 9px 11px;
          border-radius: 7px;
          color: #8f171d;
          background: #f9e9e6;
          text-decoration: none;
          font-size: 10px;
          font-weight: 700;
        }

        .cm-library-delete {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          border: 1px solid #f0ceca;
          border-radius: 7px;
          background: #fff;
          color: #a52d2d;
          cursor: pointer;
        }

        .cm-library-delete:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .cm-library-unavailable {
          color: #938781;
          font-size: 9px;
        }

        .cm-library-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 55px 20px;
          background: #fff;
          border: 1px dashed #eadfd9;
          border-radius: 12px;
          text-align: center;
          color: #8f171d;
        }

        .cm-library-empty > span {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 55px;
          height: 55px;
          border-radius: 15px;
          background: #f9e9e6;
        }

        .cm-library-empty h3 {
          color: #201916;
          font-size: 14px;
          margin: 0;
        }

        .cm-library-empty p {
          max-width: 350px;
          color: #756b65;
          font-size: 10px;
          line-height: 1.7;
          margin: 0 0 8px;
        }

        .cm-library-empty .cm-primary-button {
          text-decoration: none;
        }

        .cm-library-error {
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 13px;
          margin-bottom: 15px;
          border: 1px solid #f0ceca;
          border-radius: 8px;
          background: #fff7f6;
          color: #a52d2d;
          font-size: 10px;
        }

        .cm-library-footer {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 7px;
          color: #938781;
          font-size: 9px;
          margin-top: 25px;
        }

        .cm-library-footer svg {
          color: #176044;
        }

        .cm-library-spin {
          animation: cm-library-rotate 1s linear infinite;
        }

        @keyframes cm-library-rotate {
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 650px) {
          .cm-library-heading {
            align-items: flex-start;
            flex-direction: column;
          }

          .cm-library-heading h1 {
            font-size: 23px;
          }

          .cm-library-stats {
            grid-template-columns: 1fr;
          }

          .cm-library-item {
            align-items: flex-start;
            flex-wrap: wrap;
          }

          .cm-library-file-info {
            width: calc(100% - 60px);
          }

          .cm-library-actions {
            width: 100%;
            justify-content: flex-end;
          }
        }
        .cm-library-study {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 9px 11px;
          border-radius: 7px;
          color: #176044;
          background: #eaf5ed;
          text-decoration: none;
          font-size: 10px;
          font-weight: 700;
          white-space: nowrap;
        }
        
        .cm-library-study:hover {
          background: #dcefe2;
        }
      `}</style>
    </main>
  );
}
