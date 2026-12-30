
"use client";

import { useRef, useState } from "react";
import Link from "next/link";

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

  async function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setStatus("");
    setDocument(null);

    if (file.type !== "application/pdf" ||
        !file.name.toLowerCase().endsWith(".pdf")) {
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

      const uploadData = await uploadResponse.json();

      if (!uploadResponse.ok) {
        throw new Error(
          uploadData.error || "Unable to upload your PDF."
        );
      }

      const uploadedDocument = uploadData.document;

      setDocument(uploadedDocument);

      // Step 2: Process PDF
      setStatus("Upload successful. Extracting PDF text...");

      const processResponse = await fetch(
        "/api/documents/process",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            documentId: uploadedDocument.id,
          }),
        }
      );

      const processData = await processResponse.json();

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
        `PDF processed successfully. ${processData.totalChunks} text sections created.`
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
    <main
      className="main"
      style={{
        marginLeft: 0,
        width: "100%",
        maxWidth: 1000,
        margin: "0 auto",
      }}
    >
      <div className="page-header">
        <div>
          <Link href="/dashboard" className="brand">
            CampusMind
          </Link>

          <h1>Documents</h1>

          <p className="muted">
            Upload study materials for summaries and AI study tools.
          </p>
        </div>

        <button
          className="btn btn-primary"
          onClick={() => inputRef.current?.click()}
          disabled={loading}
        >
          {loading ? "Please wait..." : "Upload PDF"}
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleFileChange}
        style={{ display: "none" }}
      />

      <div className="card" style={{ padding: 30, marginTop: 25 }}>
        <div style={{ textAlign: "center", padding: "25px 10px" }}>
          <div style={{ fontSize: 42, marginBottom: 15 }}>
            📄
          </div>

          <h2>Upload your study materials</h2>

          <p className="muted">
            Select a PDF document to upload and prepare it for
            AI-powered reading, summaries and questions.
          </p>

          <p className="muted" style={{ fontSize: 13 }}>
            PDF files only · Maximum file size: 20 MB
          </p>

          <button
            className="btn btn-primary"
            onClick={() => inputRef.current?.click()}
            disabled={loading}
            style={{ marginTop: 15 }}
          >
            {loading ? "Processing..." : "Choose PDF"}
          </button>
        </div>
      </div>

      {loading && (
        <div className="card" style={{ marginTop: 20, padding: 20 }}>
          <p>{status}</p>
          <p className="muted" style={{ fontSize: 13 }}>
            Please keep this page open while your document is being processed.
          </p>
        </div>
      )}

      {status && !loading && !error && (
        <div
          className="card"
          style={{
            marginTop: 20,
            padding: 20,
            borderLeft: "4px solid #16834a",
          }}
        >
          <h3>Document ready</h3>
          <p>{status}</p>
        </div>
      )}

      {error && (
        <div
          className="card"
          style={{
            marginTop: 20,
            padding: 20,
            borderLeft: "4px solid #dc4444",
          }}
        >
          <h3>Processing notice</h3>
          <p>{error}</p>
        </div>
      )}

      {document && (
        <div className="card" style={{ marginTop: 20, padding: 20 }}>
          <h3>Uploaded document</h3>

          <p>
            <strong>File:</strong> {document.file_name}
          </p>

          <p>
            <strong>Status:</strong>{" "}
            {document.processing_status === "completed"
              ? "Processed successfully"
              : document.processing_status === "needs_ocr"
              ? "Requires OCR"
              : document.processing_status}
          </p>
        </div>
      )}
    </main>
  );
}
