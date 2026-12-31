import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const BUCKET_NAME = "campusmind-documents";

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to view your documents." },
        { status: 401 }
      );
    }

    const { data: documents, error } = await supabase
      .from("documents")
      .select(
        "id, file_name, file_type, file_size, processing_status, summary, created_at, file_path"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Document library error:", error);
      return NextResponse.json(
        { error: "Unable to load your documents." },
        { status: 500 }
      );
    }

    const library = await Promise.all(
      (documents || []).map(async (document) => {
        const { data: signedFile, error: signedError } =
          await supabase.storage
            .from(BUCKET_NAME)
            .createSignedUrl(document.file_path, 3600);

        return {
          ...document,
          file_url: signedError ? null : signedFile?.signedUrl || null,
        };
      })
    );

    return NextResponse.json({ documents: library });
  } catch (error) {
    console.error("Library GET error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to delete documents." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const documentId = body.documentId;

    if (typeof documentId !== "string" || !documentId.trim()) {
      return NextResponse.json(
        { error: "A valid document ID is required." },
        { status: 400 }
      );
    }

    const { data: document, error: fetchError } = await supabase
      .from("documents")
      .select("id, file_path")
      .eq("id", documentId)
      .eq("user_id", user.id)
      .single();

    if (fetchError || !document) {
      return NextResponse.json(
        { error: "Document not found or access denied." },
        { status: 404 }
      );
    }

    const { error: chunkError } = await supabase
      .from("document_chunks")
      .delete()
      .eq("document_id", documentId);

    if (chunkError) {
      console.error("Document chunks deletion error:", chunkError);
      return NextResponse.json(
        { error: "Unable to remove document data." },
        { status: 500 }
      );
    }

    const { error: storageError } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([document.file_path]);

    if (storageError) {
      console.error("Document storage deletion error:", storageError);
      return NextResponse.json(
        { error: "Unable to remove the stored PDF." },
        { status: 500 }
      );
    }

    const { error: deleteError } = await supabase
      .from("documents")
      .delete()
      .eq("id", documentId)
      .eq("user_id", user.id);

    if (deleteError) {
      console.error("Document deletion error:", deleteError);
      return NextResponse.json(
        { error: "Unable to delete the document record." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: "Document deleted successfully.",
    });
  } catch (error) {
    console.error("Library DELETE error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
