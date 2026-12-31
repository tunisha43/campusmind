
"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  FileUp,
  FolderOpen,
  GraduationCap,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
  AlertCircle,
} from "lucide-react";

type DocumentResult = {
  id: string;
  file_name: string;
  processing_status: string;
};

export default function Page() {
  const inputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [document, setDocument] = useState<DocumentResult | null>(null);

  async function readResponse(response: Response) {
    const text = await response.text();

    try {
      return text ? JSON.parse(text) : {};
    } catch {
      throw new Error(
        "The server returned an unexpected response. Please try again."
      );
    }
  }

  async function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setStatus("");
    setDocument(null);

    if (
      file.type !== "application/pdf" ||
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Please select a valid PDF file.");
      event.target.value = "";
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setError("Your PDF cannot exceed 20 MB.");
      event.target.value = "";
      return;
    }

    setLoading(true);

    try {
      // Step 1: Upload PDF
      setStatus("Uploading your PDF...");

      const formData = new FormData();
      formData.append("file", file);

      const uploadResponse = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      const uploadData = await readResponse(uploadResponse);

      if (!uploadResponse.ok) {
        throw new Error(
          uploadData.error || "Unable to upload your PDF."
        );
      }

      const uploadedDocument = uploadData.document;

      if (!uploadedDocument?.id) {
        throw new Error("Upload completed, but no document ID was returned.");
      }

      setDocument(uploadedDocument);

      // Step 2: Process PDF
      setStatus("Upload successful. Extracting PDF text...");

      const processResponse = await fetch("/api/documents/process", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          documentId: uploadedDocument.id,
        }),
      });

      const processData = await readResponse(processResponse);

      if (!processResponse.ok) {
        if (processResponse.status === 422) {
          setDocument({
            ...uploadedDocument,
            processing_status: "needs_ocr",
          });

          throw new Error(
            processData.message ||
              "This PDF needs OCR before it can be processed."
          );
        }

        throw new Error(
          processData.message ||
            processData.error ||
            "PDF processing failed."
        );
      }

      setDocument({
        ...uploadedDocument,
        processing_status: "completed",
      });

      setStatus(
        `Your PDF has been processed successfully. ${
          processData.totalChunks ?? 0
        } text sections created.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  return (
    <main className="cm-module-page cm-documents-page">
      <header className="cm-module-topbar">
        <Link href="/dashboard" className="cm-brand">
          <span className="cm-brand-mark">
            <GraduationCap size={19} />
          </span>
          <span>
            Campus<span>Mind</span>
          </span>
        </Link>

        <Link href="/dashboard" className="cm-back-link">
          <ArrowLeft size={15} />
          Back to Dashboard
        </Link>
      </header>

      <div className="cm-module-content">
        <div className="cm-documents-heading">
          <div>
            <p className="cm-page-kicker">YOUR ACADEMIC WORKSPACE</p>
            <h1>PDF Studio</h1>
            <p className="cm-documents-subtitle">
              Upload your study materials and prepare them for
              AI-powered reading, summaries and learning.
            </p>
          </div>

          <div className="cm-pdf-ai-badge">
            <Sparkles size={16} />
            <span>AI-powered document tools</span>
          </div>
        </div>

          <div style={{ marginBottom: "18px" }}>
          <Link
            href="/documents/library"
            className="cm-secondary-button"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              textDecoration: "none",
            }}
          >
            <FolderOpen size={16} />
            Open Document Library
          </Link>
        </div>
        
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
          style={{ display: "none" }}
        />

        <section className="cm-upload-card">
          <div className="cm-upload-icon">
            <FileUp size={29} />
          </div>

          <h2>Upload your study materials</h2>

          <p className="cm-upload-description">
            Bring your lecture notes, textbooks, research papers
            and other academic PDFs into your workspace.
          </p>

          <button
            className="cm-primary-button cm-upload-button"
            onClick={() => inputRef.current?.click()}
            disabled={loading}
          >
            {loading ? (
              <>
                <LoaderCircle size={17} className="cm-upload-spin" />
                Processing...
              </>
            ) : (
              <>
                <FolderOpen size={17} />
                Choose PDF document
              </>
            )}
          </button>

          <div className="cm-upload-requirements">
            <span>
              <FileText size={13} />
              PDF files only
            </span>
            <span>Maximum size: 20 MB</span>
          </div>
        </section>

        <div className="cm-pdf-benefits">
          <div>
            <span className="cm-benefit-icon red">
              <FileText size={17} />
            </span>
            <div>
              <strong>Read documents</strong>
              <p>Prepare your files for AI analysis.</p>
            </div>
          </div>

          <div>
            <span className="cm-benefit-icon orange">
              <Sparkles size={17} />
            </span>
            <div>
              <strong>Get summaries</strong>
              <p>Understand your study materials faster.</p>
            </div>
          </div>

          <div>
            <span className="cm-benefit-icon green">
              <ShieldCheck size={17} />
            </span>
            <div>
              <strong>Private workspace</strong>
              <p>Your documents are stored securely.</p>
            </div>
          </div>
        </div>

        {loading && (
          <section className="cm-document-message cm-document-loading">
            <LoaderCircle size={21} className="cm-upload-spin" />
            <div>
              <strong>Working on your document</strong>
              <p>{status}</p>
              <small>
                Please keep this page open while processing.
              </small>
            </div>
          </section>
        )}

        {status && !loading && !error && (
          <section className="cm-document-message cm-document-success">
            <CheckCircle2 size={23} />
            <div>
              <strong>Document ready!</strong>
              <p>{status}</p>
            </div>
          </section>
        )}

        {error && (
          <section className="cm-document-message cm-document-error">
            <AlertCircle size={23} />
            <div>
              <strong>Processing notice</strong>
              <p>{error}</p>
            </div>
          </section>
        )}

        {document && (
          <section className="cm-document-result">
            <div className="cm-document-result-heading">
              <div>
                <p className="cm-page-kicker">DOCUMENT DETAILS</p>
                <h2>Uploaded document</h2>
              </div>

              <span
                className={
                  document.processing_status === "completed"
                    ? "cm-document-status completed"
                    : "cm-document-status pending"
                }
              >
                {document.processing_status === "completed"
                  ? "Processed"
                  : document.processing_status === "needs_ocr"
                  ? "Needs OCR"
                  : document.processing_status}
              </span>
            </div>

            <div className="cm-document-file">
              <span className="cm-document-file-icon">
                <FileText size={22} />
              </span>

              <div>
                <strong>{document.file_name}</strong>
                <p>PDF document</p>
              </div>
            </div>
          </section>
        )}

        <p className="cm-documents-footer">
          <ShieldCheck size={14} />
          Your academic documents are stored in your private CampusMind workspace.
        </p>
      </div>

      <style jsx global>{`
        .cm-documents-page {
          min-height: 100vh;
        }

        .cm-documents-heading {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: 28px;
        }

        .cm-documents-subtitle {
          color: #756b65;
          font-size: 12px;
          line-height: 1.7;
          max-width: 520px;
          margin: 10px 0 0;
        }

        .cm-pdf-ai-badge {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 11px 14px;
          border: 1px solid #eadfd9;
          background: #fff;
          border-radius: 9px;
          color: #756b65;
          font-size: 10px;
          font-weight: 700;
          white-space: nowrap;
        }

        .cm-pdf-ai-badge svg {
          color: #d85a17;
        }

        .cm-upload-card {
          background: #fff;
          border: 1px solid #eadfd9;
          border-radius: 16px;
          padding: 48px 25px;
          text-align: center;
          box-shadow: 0 8px 30px rgba(53, 20, 10, 0.035);
        }

        .cm-upload-icon {
          width: 65px;
          height: 65px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 19px;
          border-radius: 17px;
          background: #f9e9e6;
          color: #8f171d;
        }

        .cm-upload-card h2 {
          color: #201916;
          font-size: 21px;
          letter-spacing: -0.5px;
          margin: 0;
        }

        .cm-upload-description {
          color: #756b65;
          font-size: 11px;
          line-height: 1.8;
          max-width: 460px;
          margin: 12px auto 20px;
        }

        .cm-upload-button {
          min-height: 42px;
          font-size: 11px;
          padding: 11px 19px;
        }

        .cm-upload-requirements {
          display: flex;
          justify-content: center;
          align-items: center;
          flex-wrap: wrap;
          gap: 18px;
          margin-top: 19px;
          color: #938781;
          font-size: 10px;
        }

        .cm-upload-requirements span {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .cm-pdf-benefits {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 13px;
          margin-top: 20px;
        }

        .cm-pdf-benefits > div {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          padding: 17px;
          border: 1px solid #eadfd9;
          border-radius: 11px;
          background: #fff;
        }

        .cm-benefit-icon {
          width: 35px;
          height: 35px;
          min-width: 35px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 9px;
        }

        .cm-benefit-icon.red {
          color: #8f171d;
          background: #f9e9e6;
        }

        .cm-benefit-icon.orange {
          color: #d85a17;
          background: #fff0e5;
        }

        .cm-benefit-icon.green {
          color: #176044;
          background: #eaf5ed;
        }

        .cm-pdf-benefits strong {
          display: block;
          font-size: 11px;
          color: #201916;
          margin: 2px 0 5px;
        }

        .cm-pdf-benefits p {
          color: #8b807a;
          font-size: 9px;
          line-height: 1.6;
          margin: 0;
        }

        .cm-document-message {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 17px;
          margin-top: 20px;
          border: 1px solid;
          border-radius: 11px;
          background: #fff;
        }

        .cm-document-message strong {
          display: block;
          font-size: 12px;
          margin-bottom: 5px;
        }

        .cm-document-message p {
          font-size: 11px;
          line-height: 1.6;
          margin: 0;
        }

        .cm-document-message small {
          display: block;
          margin-top: 6px;
          font-size: 10px;
          color: #8b807a;
        }

        .cm-document-loading {
          border-color: #eadfd9;
          color: #8f171d;
        }

        .cm-document-success {
          border-color: #cfe6d5;
          background: #f5faf6;
          color: #176044;
        }

        .cm-document-error {
          border-color: #f0ceca;
          background: #fff7f6;
          color: #a52d2d;
        }

        .cm-document-result {
          margin-top: 20px;
          padding: 21px;
          border: 1px solid #eadfd9;
          border-radius: 12px;
          background: #fff;
        }

        .cm-document-result-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .cm-document-result-heading h2 {
          font-size: 16px;
          margin: 0;
        }

        .cm-document-status {
          padding: 6px 10px;
          border-radius: 20px;
          font-size: 9px;
          font-weight: 800;
        }

        .cm-document-status.completed {
          color: #176044;
          background: #eaf5ed;
        }

        .cm-document-status.pending {
          color: #a45b17;
          background: #fff0e5;
        }

        .cm-document-file {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-top: 20px;
          padding: 14px;
          background: #fffaf7;
          border: 1px solid #f0e7e1;
          border-radius: 9px;
        }

        .cm-document-file-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 39px;
          height: 39px;
          border-radius: 9px;
          background: #f9e9e6;
          color: #8f171d;
        }

        .cm-document-file strong {
          display: block;
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .cm-document-file p {
          color: #8b807a;
          font-size: 9px;
          margin: 5px 0 0;
        }

        .cm-documents-footer {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          color: #938781;
          font-size: 9px;
          margin-top: 28px;
        }

        .cm-documents-footer svg {
          color: #176044;
        }

        .cm-upload-spin {
          animation: cm-document-spin 1s linear infinite;
        }

        @keyframes cm-document-spin {
          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 650px) {
          .cm-documents-heading {
            display: block;
          }

          .cm-pdf-ai-badge {
            display: inline-flex;
            margin-top: 15px;
          }

          .cm-upload-card {
            padding: 35px 17px;
          }

          .cm-upload-card h2 {
            font-size: 18px;
          }

          .cm-pdf-benefits {
            grid-template-columns: 1fr;
          }

          .cm-documents-footer {
            align-items: flex-start;
            line-height: 1.6;
          }
        }
      `}</style>
    </main>
  );
}
