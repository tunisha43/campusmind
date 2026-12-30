
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { randomUUID } from "crypto";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const BUCKET_NAME = "campusmind-documents";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Confirm authentication
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "You must be logged in to upload a document." },
        { status: 401 }
      );
    }

    // Read uploaded file
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select a PDF file." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "The selected file is empty." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "The PDF file cannot exceed 20 MB." },
        { status: 400 }
      );
    }

    if (
      file.type !== "application/pdf" ||
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      return NextResponse.json(
        { error: "Only PDF files are allowed." },
        { status: 400 }
      );
    }

    // Verify the PDF file signature
    const fileBuffer = await file.arrayBuffer();
    const signature = new TextDecoder().decode(
      new Uint8Array(fileBuffer).slice(0, 5)
    );

    if (signature !== "%PDF-") {
      return NextResponse.json(
        { error: "The uploaded file is not a valid PDF." },
        { status: 400 }
      );
    }

    // Generate a unique, user-specific storage path
    const filePath = `${user.id}/${randomUUID()}.pdf`;

    // Upload to private Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadError) {
      console.error("PDF storage upload error:", uploadError);

      return NextResponse.json(
        { error: "Unable to upload your PDF. Please try again." },
        { status: 500 }
      );
    }

    // Save document information in the database
    const { data: document, error: databaseError } = await supabase
      .from("documents")
      .insert({
        user_id: user.id,
        file_name: file.name,
        file_path: filePath,
        file_type: "application/pdf",
        file_size: file.size,
        processing_status: "uploaded",
      })
      .select(
        "id, file_name, file_path, file_type, file_size, processing_status, created_at"
      )
      .single();

    // Remove uploaded file if database insertion fails
    if (databaseError) {
      console.error("Document database error:", databaseError);

      const { error: cleanupError } = await supabase.storage
        .from(BUCKET_NAME)
        .remove([filePath]);

      if (cleanupError) {
        console.error("Storage cleanup error:", cleanupError);
      }

      return NextResponse.json(
        { error: "Your PDF could not be saved. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        message: "PDF uploaded successfully.",
        document,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("PDF upload error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred while uploading your PDF." },
      { status: 500 }
    );
  }
}
