
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PDFParse } from "pdf-parse";

export const runtime = "nodejs";

const BUCKET_NAME = "campusmind-documents";
const MAX_CHUNK_SIZE = 8000;
const CHUNK_OVERLAP = 500;
const INSERT_BATCH_SIZE = 50;

function splitTextIntoChunks(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + MAX_CHUNK_SIZE, text.length);

    // Prefer splitting at a paragraph or line boundary.
    if (end < text.length) {
      const paragraphBreak = text.lastIndexOf("\n\n", end);
      const lineBreak = text.lastIndexOf("\n", end);

      const bestBreak = Math.max(paragraphBreak, lineBreak);

      if (bestBreak > start + MAX_CHUNK_SIZE * 0.6) {
        end = bestBreak;
      }
    }

    const chunk = text.slice(start, end).trim();

    if (chunk) {
      chunks.push(chunk);
    }

    if (end >= text.length) break;

    start = Math.max(end - CHUNK_OVERLAP, start + 1);
  }

  return chunks;
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();

  let documentId: string | null = null;

  try {
    // 1. Verify the logged-in user.
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to process your PDF." },
        { status: 401 }
      );
    }

    // 2. Read the document ID.
    const body = await request.json();

    documentId =
      typeof body.documentId === "string" ? body.documentId : null;

    if (
      !documentId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        documentId
      )
    ) {
      return NextResponse.json(
        { error: "A valid document ID is required." },
        { status: 400 }
      );
    }

    // 3. Retrieve the document belonging to this user.
    const { data: document, error: documentError } = await supabase
      .from("documents")
      .select("id, file_name, file_path, processing_status")
      .eq("id", documentId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (documentError) {
      throw documentError;
    }

    if (!document) {
      return NextResponse.json(
        { error: "Document not found." },
        { status: 404 }
      );
    }

    // 4. Mark the document as processing.
    const { error: statusError } = await supabase
      .from("documents")
      .update({
        processing_status: "processing",
      })
      .eq("id", documentId)
      .eq("user_id", user.id);

    if (statusError) {
      throw statusError;
    }

    // 5. Download the PDF from private Supabase Storage.
    const { data: fileData, error: downloadError } = await supabase.storage
      .from(BUCKET_NAME)
      .download(document.file_path);

    if (downloadError || !fileData) {
      throw new Error("PDF_DOWNLOAD_FAILED");
    }

    const pdfBuffer = new Uint8Array(await fileData.arrayBuffer());

    // 6. Extract text from the PDF.
    const parser = new PDFParse({
      data: pdfBuffer,
    });

    let extractedText = "";

    try {
      const result = await parser.getText();
      extractedText = result.text;
    } finally {
      await parser.destroy();
    }

    // 7. Clean extracted text.
    extractedText = extractedText
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    // 8. Detect PDFs that contain no extractable text.
    if (!extractedText || extractedText.length < 20) {
      await supabase
        .from("documents")
        .update({
          processing_status: "needs_ocr",
        })
        .eq("id", documentId)
        .eq("user_id", user.id);

      return NextResponse.json(
        {
          error: "PDF_TEXT_NOT_FOUND",
          message:
            "This PDF appears to be scanned or contains no readable text. OCR processing will be needed.",
        },
        { status: 422 }
      );
    }

    // 9. Split the extracted text into manageable chunks.
    const chunks = splitTextIntoChunks(extractedText);

    if (chunks.length === 0) {
      throw new Error("TEXT_CHUNKING_FAILED");
    }

    // 10. Remove previous chunks if this document is being reprocessed.
    const { error: deleteError } = await supabase
      .from("document_chunks")
      .delete()
      .eq("document_id", documentId);

    if (deleteError) {
      throw deleteError;
    }

    // 11. Save chunks in batches.
    for (let i = 0; i < chunks.length; i += INSERT_BATCH_SIZE) {
      const batch = chunks.slice(i, i + INSERT_BATCH_SIZE);

      const rows = batch.map((content, index) => ({
        document_id: documentId,
        chunk_number: i + index + 1,
        content,
      }));

      const { error: insertError } = await supabase
        .from("document_chunks")
        .insert(rows);

      if (insertError) {
        throw insertError;
      }
    }

    // 12. Mark processing as complete.
    const { error: completionError } = await supabase
      .from("documents")
      .update({
        processing_status: "completed",
      })
      .eq("id", documentId)
      .eq("user_id", user.id);

    if (completionError) {
      throw completionError;
    }

    return NextResponse.json({
      success: true,
      message: "PDF processed successfully.",
      documentId,
      fileName: document.file_name,
      totalCharacters: extractedText.length,
      totalChunks: chunks.length,
    });
  } catch (error) {
    console.error("PDF processing error:", error);

    // Remove incomplete chunks if processing failed.
    if (documentId) {
      await supabase
        .from("document_chunks")
        .delete()
        .eq("document_id", documentId);

      await supabase
        .from("documents")
        .update({
          processing_status: "failed",
        })
        .eq("id", documentId);
    }

    const message =
      error instanceof Error ? error.message : "Unknown processing error";

    return NextResponse.json(
      {
        error: "PDF_PROCESSING_FAILED",
        message:
          message === "PDF_DOWNLOAD_FAILED"
            ? "Could not retrieve the PDF from storage."
            : "Unable to process this PDF. Please try again.",
      },
      { status: 500 }
    );
  }
}
