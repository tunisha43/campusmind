
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { data, error } = await supabase
      .from("ai_conversations")
      .select("id, title, feature, created_at, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ conversations: data ?? [] });
  } catch (error) {
    console.error("Fetch conversations error:", error);

    return NextResponse.json(
      { error: "Failed to fetch conversations" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();

    const feature =
      typeof body.feature === "string" ? body.feature : "general";

    const title =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim().slice(0, 100)
        : "New conversation";

    const { data, error } = await supabase
      .from("ai_conversations")
      .insert({
        user_id: user.id,
        feature,
        title,
      })
      .select("id, title, feature, created_at, updated_at")
      .single();

    if (error) throw error;

    return NextResponse.json(
      { conversation: data },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create conversation error:", error);

    return NextResponse.json(
      { error: "Failed to create conversation" },
      { status: 500 }
    );
  }
}
