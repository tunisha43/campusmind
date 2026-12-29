"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import {
  Suspense,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ArrowLeft,
  Bot,
  Copy,
  FileText,
  Menu,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { createClient } from "../../lib/supabase/client";
import "./ai-page.css";

type Assignment = {
  id: string;
  title: string;
  instructions: string | null;
  content: string | null;
  status: string;
  course_id: string | null;
};

type Conversation = {
  id: string;
  title: string;
  feature: string;
  created_at: string;
  updated_at: string;
};

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

function AIWorkspace() {
  const supabase = useMemo(() => createClient(), []);
  const searchParams = useSearchParams();

  const assignmentId = searchParams.get("assignment");
  const isNewChat = searchParams.get("new") === "1";

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<string | null>(
    null
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [sending, setSending] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const suggestions = useMemo(
    () =>
      assignment
        ? [
            "Explain this assignment in simple terms",
            "Create an outline for this assignment",
            "Help me understand what my lecturer expects",
            "Give me ideas for my introduction",
          ]
        : [
            "Explain a difficult topic to me",
            "Help me create an assignment outline",
            "Improve this paragraph",
            "Help me study for an exam",
          ],
    [assignment]
  );

  async function loadConversations() {
    const response = await fetch("/api/ai/conversations", {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data?.error || "Could not load conversations.");
    }

    const list = data.conversations || [];
    setConversations(list);
    return list as Conversation[];
  }

  async function loadConversation(id: string) {
    setLoadingChat(true);
    setActiveConversation(id);
    setSidebarOpen(false);

    try {
      const url = "/api/ai/conversations/" + encodeURIComponent(id);

      const response = await fetch(url, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Could not load this conversation.");
      }

      const loadedMessages = (data.messages || [])
        .filter(
          (message: { role: string; content: string }) =>
            message.role === "user" || message.role === "assistant"
        )
        .map(
          (message: {
            id: string;
            role: "user" | "assistant";
            content: string;
          }) => ({
            id: message.id,
            role: message.role,
            content: message.content,
          })
        );

      setMessages(loadedMessages);
    } catch (error) {
      console.error("Load conversation error:", error);
      setMessages([]);
    } finally {
      setLoadingChat(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          window.location.href = "/login";
          return;
        }

        if (assignmentId) {
          const { data } = await supabase
            .from("assignments")
            .select("id,title,instructions,content,status,course_id")
            .eq("id", assignmentId)
            .eq("user_id", user.id)
            .single();

          if (!cancelled && data) {
            setAssignment(data as Assignment);
          }
        }

        const list = await loadConversations();

        // Dashboard links containing ?new=1 must open a blank chat.
        if (!cancelled && !isNewChat && list.length > 0) {
          await loadConversation(list[0].id);
        }
      } catch (error) {
        console.error("CampusMind initialization error:", error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initialize();

    return () => {
      cancelled = true;
    };
  }, [assignmentId, isNewChat, supabase]);

  function startNewChat() {
    setActiveConversation(null);
    setMessages([]);
    setInput("");
    setSidebarOpen(false);
  }

  async function deleteConversation(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation? This cannot be undone."
    );

    if (!confirmed) return;

    try {
      const url = "/api/ai/conversations/" + encodeURIComponent(id);

      const response = await fetch(url, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Could not delete conversation.");
      }

      setConversations((previous) =>
        previous.filter((conversation) => conversation.id !== id)
      );

      if (activeConversation === id) {
        startNewChat();
      }
    } catch (error) {
      console.error("Delete conversation error:", error);
      window.alert("Could not delete this conversation. Please try again.");
    }
  }

  async function createConversation() {
    const response = await fetch("/api/ai/conversations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        feature: assignment ? "assignment" : "general",
        title: "New conversation",
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.conversation?.id) {
      throw new Error(data?.error || "Could not create a conversation.");
    }

    return data.conversation as Conversation;
  }

  async function sendMessage(text = input) {
    const message = text.trim();

    if (!message || sending) return;

    setInput("");
    setSending(true);

    const userMessage: Message = {
      id: "local-" + Date.now(),
      role: "user",
      content: message,
    };

    setMessages((previous) => [...previous, userMessage]);

    try {
      let conversationId = activeConversation;

      if (!conversationId) {
        const conversation = await createConversation();
        conversationId = conversation.id;
        setActiveConversation(conversationId);
      }

      const assignmentContext = assignment
        ? [
            'The student is currently working on an assignment titled "' +
              assignment.title +
              '".',
            "",
            "Assignment instructions:",
            assignment.instructions || "No instructions provided.",
            "",
            "Existing assignment content:",
            assignment.content || "No content written yet.",
            "",
            "Use this context whenever it is relevant to the student's question.",
          ].join("\n")
        : "";

      const systemMessages = assignmentContext
        ? [
            {
              role: "system",
              content:
                "You are CampusMind AI, an academic assistant helping a university student.\n\n" +
                assignmentContext +
                "\n\nGive clear, useful academic assistance. Do not unnecessarily repeat the assignment information.",
            },
          ]
        : [];

      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          task: assignment ? "assignment" : "general",
          message,
          conversationId,
          requestId: crypto.randomUUID(),
          messages: systemMessages,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data?.error === "INSUFFICIENT_AI_CREDITS") {
          throw new Error(
            "You don't have enough CampusMind AI credits for this request. Please check your AI credits."
          );
        }

        if (data?.error === "UNAUTHENTICATED") {
          throw new Error("Your session has expired. Please log in again.");
        }

        throw new Error(
          data?.message || "Sorry, I couldn't complete your request."
        );
      }

      setMessages((previous) => [
        ...previous,
        {
          id: "local-" + Date.now() + "-assistant",
          role: "assistant",
          content: data.message || "No response was returned.",
        },
      ]);

      if (data.conversationId) {
        setActiveConversation(data.conversationId);
      }

      await loadConversations();
    } catch (error) {
      console.error("CampusMind AI error:", error);

      setMessages((previous) => [
        ...previous,
        {
          id: "error-" + Date.now(),
          role: "assistant",
          content:
            error instanceof Error
              ? error.message
              : "Something went wrong. Please try again.",
        },
      ]);

      try {
        await loadConversations();
      } catch {
        // Keep the original error visible.
      }
    } finally {
      setSending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void sendMessage();
  }

  async function copyMessage(content: string) {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      window.alert("Unable to copy this message.");
    }
  }

  function formatDate(date: string) {
    const value = new Date(date);
    const today = new Date();

    if (value.toDateString() === today.toDateString()) {
      return "Today";
    }

    return value.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
    });
  }

  if (loading) {
    return (
      <div className="cm-full-loader">
        <div className="cm-loader" />
        <span>Loading CampusMind AI...</span>
      </div>
    );
  }

  return (
    <div className={"cm-ai-page " + (sidebarOpen ? "menu-open" : "")}>
      <header className="cm-ai-topbar">
        <div className="cm-ai-top-left">
          <button
            className="cm-ai-menu-button"
            onClick={() => setSidebarOpen((value) => !value)}
            aria-label="Toggle sidebar"
          >
            {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
          </button>

          <Link href="/dashboard" className="cm-ai-back">
            <ArrowLeft size={15} />
            Dashboard
          </Link>

          <div className="cm-ai-brand">
            <div className="cm-ai-brand-icon">
              <Sparkles size={15} />
            </div>
            <div>
              <b>CampusMind AI</b>
              <span>Study assistant</span>
            </div>
          </div>
        </div>

        <button className="cm-ai-new" onClick={startNewChat}>
          <Plus size={15} />
          New chat
        </button>
      </header>

      <div className="cm-ai-layout">
        {sidebarOpen && (
          <button
            className="cm-ai-overlay"
            aria-label="Close sidebar"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside className="cm-ai-sidebar">
          <div className="cm-ai-sidebar-heading">
            <span>WORKSPACE</span>
            <button
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <X size={17} />
            </button>
          </div>

          <button className="cm-ai-tool active" onClick={startNewChat}>
            <Bot size={16} />
            AI Chat
          </button>

          <div className="cm-ai-history-heading">
            <span>RECENT CONVERSATIONS</span>
            <button onClick={startNewChat} title="New conversation">
              <Plus size={16} />
            </button>
          </div>

          <div className="cm-ai-history-list">
            {conversations.length === 0 ? (
              <div className="cm-ai-history-empty">
                Your conversations will appear here.
              </div>
            ) : (
              conversations.map((conversation) => (
                <div
                  key={conversation.id}
                  className={
                    "cm-ai-history-item " +
                    (activeConversation === conversation.id ? "selected" : "")
                  }
                >
                  <button
                    className="cm-ai-history-select"
                    onClick={() => void loadConversation(conversation.id)}
                  >
                    <MessageSquare size={15} />
                    <span>
                      <strong>{conversation.title}</strong>
                      <small>{formatDate(conversation.updated_at)}</small>
                    </span>
                  </button>

                  <button
                    className="cm-ai-history-delete"
                    onClick={() => void deleteConversation(conversation.id)}
                    title="Delete conversation"
                    aria-label="Delete conversation"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>

          {assignment && (
            <div className="cm-ai-context">
              <p>ASSIGNMENT CONTEXT</p>
              <div>
                <FileText size={15} />
                <span>{assignment.title}</span>
              </div>
              <Link href={"/assignments/" + assignment.id}>
                Open assignment
              </Link>
            </div>
          )}

          <div className="cm-ai-sidebar-bottom">
            <Link href="/dashboard" className="cm-ai-tool">
              <ArrowLeft size={15} />
              Back to dashboard
            </Link>
          </div>
        </aside>

        <main className="cm-ai-main">
          <div className="cm-ai-chat">
            {loadingChat ? (
              <div className="cm-ai-chat-loading">
                <div className="cm-loader" />
                <span>Loading conversation...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="cm-ai-welcome">
                <div className="cm-ai-welcome-icon">
                  <Sparkles size={24} />
                </div>

                <p className="cm-page-kicker">YOUR STUDY ASSISTANT</p>

                <h1>
                  {assignment
                    ? "Let's work on your assignment."
                    : "What can I help you study?"}
                </h1>

                <p>
                  Ask questions, understand difficult topics, plan assignments,
                  or improve your academic writing.
                </p>

                <div className="cm-ai-suggestions">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => void sendMessage(suggestion)}
                      disabled={sending}
                    >
                      <Sparkles size={14} />
                      <span>{suggestion}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="cm-ai-messages">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={"cm-ai-message-row " + message.role}
                  >
                    <div
                      className={
                        "cm-ai-avatar " +
                        (message.role === "assistant" ? "ai" : "user")
                      }
                    >
                      {message.role === "assistant" ? (
                        <Sparkles size={15} />
                      ) : (
                        <UserRound size={15} />
                      )}
                    </div>

                    <div className="cm-ai-message-body">
                      <div className="cm-ai-message-name">
                        {message.role === "assistant" ? "CampusMind AI" : "You"}
                      </div>

                      <div className="cm-ai-message-text">
                        {message.content}
                      </div>

                      {message.role === "assistant" && (
                        <button
                          className="cm-ai-copy"
                          onClick={() => void copyMessage(message.content)}
                        >
                          <Copy size={12} />
                          Copy
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {sending && (
                  <div className="cm-ai-message-row assistant">
                    <div className="cm-ai-avatar ai">
                      <Sparkles size={15} />
                    </div>

                    <div className="cm-ai-message-body">
                      <div className="cm-ai-message-name">CampusMind AI</div>
                      <div className="cm-ai-thinking">
                        <span />
                        <span />
                        <span />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="cm-ai-input-area">
            <form className="cm-ai-input-form" onSubmit={submit}>
              <input
                type="text"
                className="cm-ai-input"
                placeholder="Ask CampusMind anything..."
                value={input}
                onChange={(event) => setInput(event.target.value)}
                disabled={sending || loadingChat}
              />

              <button
                type="submit"
                disabled={sending || loadingChat || !input.trim()}
                className="cm-ai-send-btn"
                aria-label="Send message"
              >
                <Send size={18} />
              </button>
            </form>

            <p className="cm-ai-disclaimer">
              CampusMind AI can make mistakes. Review important academic work
              before submitting.
            </p>
          </div>
        </main>
      </div>
</div>
  );
}

function AILoadingFallback() {
  return (
    <div className="cm-full-loader">
      <div className="cm-loader" />
      <span>Loading CampusMind AI...</span>
    </div>
  );
}

export default function AIPage() {
  return (
    <Suspense fallback={<AILoadingFallback />}>
      <AIWorkspace />
    </Suspense>
  );
}
