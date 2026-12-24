
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  reserveAICredits,
  finalizeAIUsage,
  failAIUsage,
  providerForTask,
  type AITask,
} from "@/lib/ai/credits";

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type AIRequestBody = {
  task?: AITask;
  message?: string;
  messages?: ChatMessage[];
  model?: string;
  requestId?: string;
  conversationId?: string;
};

const MODELS = {
  deepseek: "deepseek-v4-flash",
  perplexity: "sonar",
  openai: "gpt-5.6-luna",
} as const;

function isValidTask(value: unknown): value is AITask {
  return (
    value === "assignment" ||
    value === "project" ||
    value === "presentation" ||
    value === "pdf" ||
    value === "general"
  );
}

function getLatestUserMessage(body: AIRequestBody): string {
  if (Array.isArray(body.messages)) {
    const latest = [...body.messages]
      .reverse()
      .find(
        (message) =>
          message?.role === "user" &&
          typeof message.content === "string" &&
          message.content.trim()
      );

    if (latest) return latest.content.trim();
  }

  return typeof body.message === "string"
    ? body.message.trim()
    : "";
}

function getSystemMessages(body: AIRequestBody): ChatMessage[] {
  if (!Array.isArray(body.messages)) return [];

  return body.messages
    .filter(
      (message) =>
        message?.role === "system" &&
        typeof message.content === "string" &&
        message.content.trim()
    )
    .map((message) => ({
      role: "system" as const,
      content: message.content.trim(),
    }));
}

function makeConversationTitle(message: string): string {
  const cleaned = message.replace(/\s+/g, " ").trim();

  if (cleaned.length <= 60) return cleaned;

  return `${cleaned.slice(0, 57).trim()}...`;
}

function calculateCredits(
  provider: "deepseek" | "perplexity" | "openai",
  inputTokens: number,
  outputTokens: number,
  providerCost?: number
) {
  if (provider === "perplexity" && typeof providerCost === "number") {
    return Math.max(1, Math.ceil(providerCost * 100000));
  }

  if (provider === "deepseek") {
    const inputCost = (inputTokens / 1_000_000) * 0.44;
    const outputCost = (outputTokens / 1_000_000) * 1.32;

    return Math.max(1, Math.ceil((inputCost + outputCost) * 100000));
  }

  const inputCost = (inputTokens / 1_000_000) * 0.20;
  const outputCost = (outputTokens / 1_000_000) * 1.20;

  return Math.max(1, Math.ceil((inputCost + outputCost) * 100000));
}

async function callDeepSeek(messages: ChatMessage[], model: string) {
  const apiKey = process.env.DEEPSEEK_API_KEY;

  if (!apiKey) {
    throw new Error("DEEPSEEK_API_KEY is not configured");
  }

  const response = await fetch(
    "https://api.deepseek.com/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
        max_tokens: 1200,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.error?.message || "DeepSeek request failed"
    );
  }

  return {
    content: data?.choices?.[0]?.message?.content || "",
    inputTokens: data?.usage?.prompt_tokens || 0,
    outputTokens: data?.usage?.completion_tokens || 0,
    providerCost: undefined,
  };
}

async function callPerplexity(messages: ChatMessage[], model: string) {
  const apiKey = process.env.PERPLEXITY_API_KEY;

  if (!apiKey) {
    throw new Error("PERPLEXITY_API_KEY is not configured");
  }

  const response = await fetch(
    "https://api.perplexity.ai/v1/sonar",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 1200,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.error?.message || "Perplexity request failed"
    );
  }

  return {
    content: data?.choices?.[0]?.message?.content || "",
    inputTokens: data?.usage?.prompt_tokens || 0,
    outputTokens: data?.usage?.completion_tokens || 0,
    providerCost: data?.usage?.cost?.total_cost,
  };
}

async function callOpenAI(messages: ChatMessage[], model: string) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const response = await fetch(
    "https://api.openai.com/v1/responses",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: messages,
        max_output_tokens: 1200,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.error?.message || "OpenAI request failed"
    );
  }

  return {
    content: data?.output_text || "",
    inputTokens: data?.usage?.input_tokens || 0,
    outputTokens: data?.usage?.output_tokens || 0,
    providerCost: undefined,
  };
}

export async function POST(request: Request) {
  let usageId: string | null = null;

  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          error: "UNAUTHENTICATED",
          message: "Please log in to use CampusMind AI.",
        },
        { status: 401 }
      );
    }

    const body = (await request.json()) as AIRequestBody;

    if (!isValidTask(body.task)) {
      return NextResponse.json(
        {
          error: "INVALID_TASK",
          message: "A valid AI task is required.",
        },
        { status: 400 }
      );
    }

    const task = body.task;
    const latestUserMessage = getLatestUserMessage(body);
    const systemMessages = getSystemMessages(body);

    if (!latestUserMessage) {
      return NextResponse.json(
        {
          error: "EMPTY_MESSAGE",
          message: "Please provide a message.",
        },
        { status: 400 }
      );
    }

    const provider = providerForTask(task);
    const model = body.model || MODELS[provider];

    // Create a new conversation automatically when needed.
    let conversationId = body.conversationId;
    let conversationIsNew = false;

    if (conversationId) {
      const { data: conversation, error } = await supabase
        .from("ai_conversations")
        .select("id")
        .eq("id", conversationId)
        .eq("user_id", user.id)
        .single();

      if (error || !conversation) {
        return NextResponse.json(
          {
            error: "CONVERSATION_NOT_FOUND",
            message: "This conversation could not be found.",
          },
          { status: 404 }
        );
      }
    } else {
      const { data: conversation, error } = await supabase
        .from("ai_conversations")
        .insert({
          user_id: user.id,
          feature: task,
          title: makeConversationTitle(latestUserMessage),
        })
        .select("id")
        .single();

      if (error || !conversation) {
        throw new Error("Could not create AI conversation");
      }

      conversationId = conversation.id;
      conversationIsNew = true;
    }

    // Retrieve the existing conversation history.
    const { data: previousMessages, error: historyError } =
      await supabase
        .from("ai_messages")
        .select("role, content")
        .eq("conversation_id", conversationId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });

    if (historyError) throw historyError;

    const history: ChatMessage[] = (previousMessages ?? [])
      .filter(
        (message) =>
          ["user", "assistant"].includes(message.role) &&
          typeof message.content === "string"
      )
      .map((message) => ({
        role: message.role as "user" | "assistant",
        content: message.content,
      }));

    // Combine system instructions, saved history, and the new message.
    const messages: ChatMessage[] = [
      ...systemMessages,
      ...history,
      {
        role: "user",
        content: latestUserMessage,
      },
    ];

    const requestId = body.requestId || crypto.randomUUID();

    // Reserve CampusMind credits before calling the AI provider.
    const reservation = await reserveAICredits(
      task,
      model,
      requestId
    );

    usageId = reservation.usageId;

    let result;

    if (provider === "deepseek") {
      result = await callDeepSeek(messages, model);
    } else if (provider === "perplexity") {
      result = await callPerplexity(messages, model);
    } else {
      result = await callOpenAI(messages, model);
    }

    if (!result.content.trim()) {
      throw new Error("The AI provider returned an empty response.");
    }

    const creditsCharged = calculateCredits(
      provider,
      result.inputTokens,
      result.outputTokens,
      result.providerCost
    );

    // Save both messages together.
    const { error: saveError } = await supabase
      .from("ai_messages")
      .insert([
        {
          conversation_id: conversationId,
          user_id: user.id,
          role: "user",
          content: latestUserMessage,
          provider,
          model,
          input_tokens: 0,
          output_tokens: 0,
        },
        {
          conversation_id: conversationId,
          user_id: user.id,
          role: "assistant",
          content: result.content,
          provider,
          model,
          input_tokens: result.inputTokens,
          output_tokens: result.outputTokens,
        },
      ]);

    if (saveError) throw saveError;

    // Update the conversation title and activity timestamp.
    const conversationUpdate: {
      updated_at: string;
      title?: string;
    } = {
      updated_at: new Date().toISOString(),
    };

    if (conversationIsNew || history.length === 0) {
      conversationUpdate.title =
        makeConversationTitle(latestUserMessage);
    }

    const { error: updateError } = await supabase
      .from("ai_conversations")
      .update(conversationUpdate)
      .eq("id", conversationId)
      .eq("user_id", user.id);

    if (updateError) throw updateError;

    // Finalize the AI credit usage.
    await finalizeAIUsage({
      usageId,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      creditsCharged,
      metadata: {
        requestId,
        task,
        provider,
        model,
        conversationId,
        providerCost: result.providerCost ?? null,
      },
    });

    return NextResponse.json({
      success: true,
      message: result.content,
      conversationId,
      task,
      provider,
      model,
      usage: {
        inputTokens: result.inputTokens,
        outputTokens: result.outputTokens,
        creditsCharged,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "AI request failed";

    if (usageId) {
      try {
        await failAIUsage(usageId, {
          error: message,
        });
      } catch {
        // Preserve the original error.
      }
    }

    if (message === "INSUFFICIENT_AI_CREDITS") {
      return NextResponse.json(
        {
          error: "INSUFFICIENT_AI_CREDITS",
          message: "You don't have enough CampusMind AI credits.",
        },
        { status: 402 }
      );
    }

    if (message === "UNAUTHENTICATED") {
      return NextResponse.json(
        {
          error: "UNAUTHENTICATED",
          message: "Please log in first.",
        },
        { status: 401 }
      );
    }

    console.error("CampusMind AI error:", error);

    return NextResponse.json(
      {
        error: "AI_REQUEST_FAILED",
        message: "CampusMind AI could not complete your request.",
      },
      { status: 500 }
    );
  }
}
