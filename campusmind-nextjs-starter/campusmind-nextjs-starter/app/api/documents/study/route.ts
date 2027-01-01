import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_STUDY_TEXT = 45000;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to study this document." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const documentId =
      typeof body.documentId === "string" ? body.documentId.trim() : "";

    if (!documentId) {
      return NextResponse.json(
        { error: "A document ID is required." },
        { status: 400 }
      );
    }

    // Confirm that this document belongs to the logged-in user.
    const { data: document, error: documentError } = await supabase
      .from("documents")
      .select("id, file_name, processing_status")
      .eq("id", documentId)
      .eq("user_id", user.id)
      .single();

    if (documentError || !document) {
      return NextResponse.json(
        { error: "Document not found or access denied." },
        { status: 404 }
      );
    }

    if (document.processing_status !== "completed") {
      return NextResponse.json(
        {
          error:
            "This PDF has not finished processing. Please try again when its status is Processed.",
        },
        { status: 400 }
      );
    }

    // Retrieve the extracted PDF text in its original chunk order.
    const { data: chunks, error: chunksError } = await supabase
      .from("document_chunks")
      .select("content, chunk_number")
      .eq("document_id", document.id)
      .order("chunk_number", { ascending: true })
      .limit(100);

    if (chunksError) {
      throw chunksError;
    }

    if (!chunks || chunks.length === 0) {
      return NextResponse.json(
        { error: "No extracted text was found for this PDF." },
        { status: 404 }
      );
    }

    const fullText = chunks
      .map((chunk) => chunk.content)
      .join("\n\n");

    const extractedText = fullText.slice(0, MAX_STUDY_TEXT);

    if (extractedText.trim().length < 20) {
      return NextResponse.json(
        { error: "There is not enough readable text in this PDF to study." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      document: {
        id: document.id,
        file_name: document.file_name,
      },
      text: extractedText,
      truncated: fullText.length > MAX_STUDY_TEXT,
    });
  } catch (error) {
    console.error("PDF study retrieval error:", error);

    return NextResponse.json(
      { error: "Could not prepare this document for studying." },
      { status: 500 }
    );
  }
}
