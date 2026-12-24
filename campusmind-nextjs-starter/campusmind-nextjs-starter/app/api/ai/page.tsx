
"use client";

import Link from "next/link";
import {
  ArrowLeft,
  ArrowUp,
  Brain,
  ChevronDown,
  GraduationCap,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Sparkles,
  Trash2,
  X,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Conversation = {
  id: string;
  title: string;
  feature: string;
  created_at: string;
  updated_at: string;
};

type ChatMessage = {
  id?: string;
  role: "user" | "assistant";
  content: string;
};

const suggestions = [
  {
    title: "Explain a difficult topic",
    description: "Break down complex academic concepts.",
    prompt: "Help me understand a difficult academic topic.",
  },
  {
    title: "Improve my writing",
    description: "Make your academic writing clearer.",
    prompt: "Help me improve my academic writing.",
  },
  {
    title: "Prepare for an exam",
    description: "Create revision questions and study notes.",
    prompt: "Help me prepare for an upcoming examination.",
  },
  {
    title: "Start an assignment",
    description: "Plan and structure your assignment.",
    prompt: "Help me plan and structure an academic assignment.",
  },
];

export default function AIPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] =
    useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [error, setError] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    try {
      const response = await fetch("/api/ai/conversations");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load conversations.");
      }

      setConversations(data.conversations ?? []);
    } catch (err) {
      console.error("Conversation history error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, sending]);

  async function openConversation(id: string) {
    if (sending || loadingConversation) return;

    setLoadingConversation(true);
    setError("");
    setSidebarOpen(false);

    try {
      const response = await fetch(
        `/api/ai/conversations/${encodeURIComponent(id)}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not open conversation.");
      }

      setActiveConversationId(data.conversation.id);
      setMessages(
        (data.messages ?? [])
          .filter(
            (message: ChatMessage) =>
              message.role === "user" || message.role === "assistant"
          )
          .map((message: ChatMessage) => ({
            id: message.id,
            role: message.role,
            content: message.content,
          }))
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load this conversation."
      );
    } finally {
      setLoadingConversation(false);
    }
  }

  function startNewChat() {
    if (sending) return;

    setActiveConversationId(null);
    setMessages([]);
    setInput("");
    setError("");
    setSidebarOpen(false);
    textareaRef.current?.focus();
  }

  async function deleteConversation(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `/api/ai/conversations/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not delete conversation.");
      }

      setConversations((current) =>
        current.filter((conversation) => conversation.id !== id)
      );

      if (activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not delete conversation."
      );
    }
  }

  async function sendMessage(text?: string) {
    const message = (text ?? input).trim();

    if (!message || sending) return;

    const previousMessages = messages;
    const userMessage: ChatMessage = {
      role: "user",
      content: message,
    };

    setMessages((current) => [...current, userMessage]);
    setInput("");
    setSending(true);
    setError("");

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          task: "general",
          message,
          conversationId: activeConversationId ?? undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "CampusMind AI could not complete your request."
        );
      }

      setActiveConversationId(data.conversationId);

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.message,
        },
      ]);

      await loadConversations();
    } catch (err) {
      setMessages(previousMessages);
      setInput(message);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  }

  function handleInputKeyDown(
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  function formatDate(date: string) {
    const value = new Date(date);
    const today = new Date();

    if (value.toDateString() === today.toDateString()) {
      return "Today";
    }

    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (value.toDateString() === yesterday.toDateString()) {
      return "Yesterday";
    }

    return value.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
    });
  }

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId
  );

  return (
    <div className="ai-workspace">
      {/* Conversation sidebar */}
      <aside
        className={`ai-sidebar ${sidebarOpen ? "mobile-open" : ""} ${
          sidebarCollapsed ? "collapsed" : ""
        }`}
      >
        <div className="ai-sidebar-header">
          <Link href="/dashboard" className="ai-brand">
            <span className="ai-brand-icon">
              <GraduationCap size={21} />
            </span>
            <span>
              Campus<span>Mind</span>
            </span>
          </Link>

          <button
            className="ai-icon-button mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={19} />
          </button>

          <button
            className="ai-icon-button desktop-collapse"
            onClick={() => setSidebarCollapsed(true)}
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose size={19} />
          </button>
        </div>

        <button className="ai-new-chat" onClick={startNewChat}>
          <Plus size={19} />
          <span>New chat</span>
        </button>

        <div className="ai-history">
          <div className="ai-history-heading">
            <span>YOUR CONVERSATIONS</span>
          </div>

          {loading ? (
            <div className="ai-history-loading">
              <Loader2 size={16} className="ai-spinner" />
              <span>Loading chats...</span>
            </div>
          ) : conversations.length === 0 ? (
            <div className="ai-history-empty">
              <MessageSquare size={22} />
              <p>No conversations yet.</p>
              <span>Your chats will appear here.</span>
            </div>
          ) : (
            <div className="ai-history-list">
              {conversations.map((conversation) => (
                <div
                  key={conversation.id}
                  className={`ai-history-item ${
                    activeConversationId === conversation.id
                      ? "selected"
                      : ""
                  }`}
                >
                  <button
                    className="ai-history-select"
                    onClick={() => openConversation(conversation.id)}
                    disabled={sending || loadingConversation}
                  >
                    <MessageSquare size={16} />
                    <span>
                      <strong>{conversation.title || "New conversation"}</strong>
                      <small>{formatDate(conversation.updated_at)}</small>
                    </span>
                  </button>

                  <button
                    className="ai-history-delete"
                    onClick={() => deleteConversation(conversation.id)}
                    aria-label="Delete conversation"
                    title="Delete conversation"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ai-sidebar-footer">
          <Link href="/dashboard">
            <ArrowLeft size={16} />
            <span>Back to dashboard</span>
          </Link>
          <span className="ai-sidebar-caption">
            Your academic workspace
          </span>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          className="ai-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        />
      )}

      {/* Main chat area */}
      <main className="ai-main">
        <header className="ai-topbar">
          <div className="ai-topbar-left">
            <button
              className="ai-icon-button mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open conversation history"
            >
              <Menu size={21} />
            </button>

            <button
              className="ai-icon-button desktop-expand"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen size={19} />
            </button>

            <div className="ai-page-title">
              <span>CampusMind AI</span>
              <small>Academic assistant</small>
            </div>
          </div>

          <div className="ai-topbar-right">
            <div className="ai-model-label">
              <span className="ai-status-dot" />
              <span>AI Assistant</span>
              <ChevronDown size={14} />
            </div>
            <Link href="/dashboard" className="ai-dashboard-link">
              Dashboard
            </Link>
          </div>
        </header>

        <section className="ai-chat-area">
          {messages.length === 0 ? (
            <div className="ai-welcome">
              <div className="ai-welcome-icon">
                <Brain size={31} />
                <span><Sparkles size={14} /></span>
              </div>

              <p className="ai-eyebrow">YOUR ACADEMIC COMPANION</p>

              <h1>
                What are we
                <span> working on today?</span>
              </h1>

              <p className="ai-welcome-description">
                Ask questions, explore ideas, understand difficult topics,
                or get help with your academic work.
              </p>

              <div className="ai-suggestions">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion.title}
                    className="ai-suggestion"
                    onClick={() => sendMessage(suggestion.prompt)}
                    disabled={sending}
                  >
                    <span>
                      <strong>{suggestion.title}</strong>
                      <small>{suggestion.description}</small>
                    </span>
                    <ArrowLeft size={16} />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="ai-messages">
              {activeConversation && (
                <div className="ai-chat-heading">
                  <span>{activeConversation.title}</span>
                  <small>Conversation</small>
                </div>
              )}

              {loadingConversation && (
                <div className="ai-loading-message">
                  <Loader2 size={18} className="ai-spinner" />
                  Loading conversation...
                </div>
              )}

              {messages.map((message, index) => (
                <div
                  key={message.id ?? `${message.role}-${index}`}
                  className={`ai-message-row ${
                    message.role === "user" ? "user-row" : "assistant-row"
                  }`}
                >
                  {message.role === "assistant" && (
                    <div className="ai-message-avatar">
                      <Sparkles size={17} />
                    </div>
                  )}

                  <div
                    className={`ai-message-bubble ${
                      message.role === "user" ? "user-bubble" : "assistant-bubble"
                    }`}
                  >
                    <div className="ai-message-content">
                      {message.content}
                    </div>
                  </div>
                </div>
              ))}

              {sending && (
                <div className="ai-message-row assistant-row">
                  <div className="ai-message-avatar">
                    <Sparkles size={17} />
                  </div>
                  <div className="ai-thinking">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </section>

        <footer className="ai-composer-area">
          {error && (
            <div className="ai-error">
              <span>{error}</span>
              <button onClick={() => setError("")} aria-label="Dismiss error">
                <X size={16} />
              </button>
            </div>
          )}

          <div className="ai-composer">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Ask CampusMind anything..."
              rows={1}
              disabled={sending}
            />

            <button
              className="ai-send-button"
              onClick={() => sendMessage()}
              disabled={!input.trim() || sending}
              aria-label="Send message"
            >
              {sending ? (
                <Loader2 size={19} className="ai-spinner" />
              ) : (
                <ArrowUp size={20} />
              )}
            </button>
          </div>

          <p className="ai-disclaimer">
            CampusMind AI can make mistakes. Check important academic information.
          </p>
        </footer>
      </main>

      <style jsx>{`
        .ai-workspace {
          --red: #b91c35;
          --red-dark: #94152a;
          --orange: #ed8b35;
          --green: #23845d;
          --ink: #24252b;
          --muted: #777b85;
          --line: #ececf0;
          display: flex;
          width: 100%;
          height: 100dvh;
          overflow: hidden;
          background: #fafafb;
          color: var(--ink);
          font-family: inherit;
        }

        .ai-sidebar {
          width: 285px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          background: #fff;
          border-right: 1px solid var(--line);
          transition: width 0.2s ease;
          z-index: 30;
        }

        .ai-sidebar.collapsed {
          display: none;
        }

        .ai-sidebar-header {
          min-height: 72px;
          padding: 0 19px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid var(--line);
        }

        .ai-brand {
          display: flex;
          align-items: center;
          gap: 10px;
          text-decoration: none;
          font-weight: 800;
          font-size: 19px;
          color: var(--ink);
        }

        .ai-brand > span:last-child > span {
          color: var(--red);
        }

        .ai-brand-icon {
          width: 35px;
          height: 35px;
          border-radius: 11px;
          display: grid;
          place-items: center;
          color: #fff;
          background: var(--red);
        }

        .ai-icon-button {
          border: 0;
          background: transparent;
          color: #6d7079;
          display: grid;
          place-items: center;
          width: 36px;
          height: 36px;
          border-radius: 9px;
          cursor: pointer;
        }

        .ai-icon-button:hover {
          background: #f4f4f6;
          color: var(--ink);
        }

        .mobile-close,
        .mobile-menu,
        .desktop-expand {
          display: none;
        }

        .ai-new-chat {
          margin: 20px 16px 23px;
          padding: 12px 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          border: 0;
          border-radius: 10px;
          background: var(--red);
          color: white;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.2s, transform 0.2s;
        }

        .ai-new-chat:hover {
          background: var(--red-dark);
          transform: translateY(-1px);
        }

        .ai-history {
          flex: 1;
          overflow-y: auto;
          padding: 0 12px;
        }

        .ai-history-heading {
          padding: 0 8px 13px;
          color: #92949c;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .ai-history-list {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .ai-history-item {
          display: flex;
          align-items: center;
          border-radius: 9px;
          transition: background 0.2s;
        }

        .ai-history-item:hover,
        .ai-history-item.selected {
          background: #f7f1f2;
        }

        .ai-history-select {
          flex: 1;
          min-width: 0;
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 11px 9px;
          border: 0;
          background: transparent;
          color: #656873;
          text-align: left;
          cursor: pointer;
        }

        .ai-history-select > svg {
          flex-shrink: 0;
          margin-top: 2px;
        }

        .ai-history-select > span {
          display: flex;
          flex-direction: column;
          min-width: 0;
          gap: 4px;
        }

        .ai-history-select strong {
          font-size: 12px;
          font-weight: 600;
          color: #393b43;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          max-width: 175px;
        }

        .ai-history-select small {
          font-size: 10px;
          color: #9698a0;
        }

        .ai-history-delete {
          width: 31px;
          height: 31px;
          margin-right: 5px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          color: #a0a1a8;
          background: transparent;
          border: 0;
          border-radius: 7px;
          opacity: 0;
          cursor: pointer;
        }

        .ai-history-item:hover .ai-history-delete {
          opacity: 1;
        }

        .ai-history-delete:hover {
          color: var(--red);
          background: #fcebed;
        }

        .ai-history-loading,
        .ai-history-empty {
          padding: 20px 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-direction: column;
          gap: 9px;
          color: #999ba3;
          text-align: center;
          font-size: 12px;
        }

        .ai-history-empty p {
          margin: 0;
          color: #676a73;
          font-weight: 600;
        }

        .ai-history-empty span {
          font-size: 11px;
        }

        .ai-sidebar-footer {
          padding: 17px;
          border-top: 1px solid var(--line);
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .ai-sidebar-footer a {
          display: flex;
          align-items: center;
          gap: 9px;
          text-decoration: none;
          color: #666a74;
          font-size: 12px;
          font-weight: 600;
        }

        .ai-sidebar-footer a:hover {
          color: var(--red);
        }

        .ai-sidebar-caption {
          color: #a2a3aa;
          font-size: 10px;
        }

        .ai-main {
          min-width: 0;
          flex: 1;
          display: flex;
          flex-direction: column;
          position: relative;
        }

        .ai-topbar {
          min-height: 72px;
          padding: 0 30px;
          background: rgba(255,255,255,0.94);
          border-bottom: 1px solid var(--line);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .ai-topbar-left,
        .ai-topbar-right {
          display: flex;
          align-items: center;
          gap: 13px;
        }

        .ai-page-title {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }

        .ai-page-title > span {
          font-size: 14px;
          font-weight: 800;
        }

        .ai-page-title small {
          font-size: 10px;
          color: var(--muted);
        }

        .ai-model-label {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 8px 11px;
          background: #f7f7f8;
          border: 1px solid #ededf0;
          border-radius: 20px;
          color: #62656f;
          font-size: 11px;
          font-weight: 600;
        }

        .ai-status-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: var(--green);
        }

        .ai-dashboard-link {
          color: #747782;
          text-decoration: none;
          font-size: 11px;
          font-weight: 600;
        }

        .ai-dashboard-link:hover {
          color: var(--red);
        }

        .ai-chat-area {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 35px 20px 20px;
        }

        .ai-welcome {
          width: 100%;
          max-width: 680px;
          margin: 35px auto 20px;
          text-align: center;
        }

        .ai-welcome-icon {
          position: relative;
          width: 66px;
          height: 66px;
          display: grid;
          place-items: center;
          margin: 0 auto 24px;
          border-radius: 21px;
          color: #fff;
          background: linear-gradient(140deg, #b91c35, #e77b43);
          box-shadow: 0 9px 24px rgba(185,28,53,0.18);
        }

        .ai-welcome-icon > span {
          position: absolute;
          right: -7px;
          top: -7px;
          width: 25px;
          height: 25px;
          display: grid;
          place-items: center;
          background: #fff;
          border: 1px solid #f1e1e3;
          border-radius: 50%;
          color: var(--orange);
        }

        .ai-eyebrow {
          margin: 0 0 12px;
          color: var(--red);
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .ai-welcome h1 {
          margin: 0;
          color: #282931;
          font-size: clamp(29px, 4vw, 43px);
          line-height: 1.17;
          letter-spacing: -1.7px;
          font-weight: 800;
        }

        .ai-welcome h1 span {
          display: block;
          color: var(--red);
        }

        .ai-welcome-description {
          max-width: 490px;
          margin: 17px auto 31px;
          color: #858791;
          font-size: 13px;
          line-height: 1.8;
        }

        .ai-suggestions {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 11px;
          text-align: left;
        }

        .ai-suggestion {
          min-height: 77px;
          padding: 15px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          border: 1px solid #eaeaf0;
          border-radius: 12px;
          background: #fff;
          cursor: pointer;
          transition: border 0.2s, transform 0.2s, box-shadow 0.2s;
        }

        .ai-suggestion:hover {
          border-color: #e3a6ae;
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(0,0,0,0.04);
        }

        .ai-suggestion > span {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .ai-suggestion strong {
          color: #383a43;
          font-size: 12px;
        }

        .ai-suggestion small {
          color: #999ba4;
          font-size: 10px;
          line-height: 1.5;
        }

        .ai-suggestion > svg {
          flex-shrink: 0;
          color: var(--red);
          transform: rotate(180deg);
        }

        .ai-messages {
          max-width: 820px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          gap: 23px;
        }

        .ai-chat-heading {
          padding-bottom: 17px;
          border-bottom: 1px solid var(--line);
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .ai-chat-heading span {
          font-size: 14px;
          font-weight: 700;
        }

        .ai-chat-heading small {
          font-size: 10px;
          color: #999ba3;
        }

        .ai-message-row {
          display: flex;
          align-items: flex-start;
          gap: 11px;
        }

        .user-row {
          justify-content: flex-end;
        }

        .assistant-row {
          justify-content: flex-start;
        }

        .ai-message-avatar {
          width: 31px;
          height: 31px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          border-radius: 10px;
          background: #f8e9eb;
          color: var(--red);
        }

        .ai-message-bubble {
          max-width: min(78%, 680px);
          padding: 13px 16px;
          border-radius: 13px;
        }

        .user-bubble {
          color: #fff;
          background: var(--red);
          border-bottom-right-radius: 4px;
        }

        .assistant-bubble {
          color: #42444d;
          background: #fff;
          border: 1px solid #ececf0;
          border-bottom-left-radius: 4px;
        }

        .ai-message-content {
          font-size: 13px;
          line-height: 1.85;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .ai-thinking {
          height: 39px;
          padding: 0 14px;
          display: flex;
          align-items: center;
          gap: 5px;
          background: white;
          border: 1px solid var(--line);
          border-radius: 12px;
        }

        .ai-thinking span {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #b8a2a6;
          animation: ai-bounce 1s infinite ease-in-out;
        }

        .ai-thinking span:nth-child(2) {
          animation-delay: 0.15s;
        }

        .ai-thinking span:nth-child(3) {
          animation-delay: 0.3s;
        }

        @keyframes ai-bounce {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.5; }
          30% { transform: translateY(-5px); opacity: 1; }
        }

        .ai-loading-message {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 15px;
          color: #858791;
          font-size: 12px;
        }

        .ai-composer-area {
          width: 100%;
          max-width: 900px;
          margin: 0 auto;
          padding: 12px 25px 18px;
        }

        .ai-composer {
          display: flex;
          align-items: flex-end;
          gap: 10px;
          padding: 12px 12px 12px 17px;
          border: 1px solid #e7e7ec;
          border-radius: 15px;
          background: white;
          box-shadow: 0 5px 20px rgba(0,0,0,0.035);
          transition: border 0.2s, box-shadow 0.2s;
        }

        .ai-composer:focus-within {
          border-color: #d9a0a8;
          box-shadow: 0 5px 20px rgba(185,28,53,0.06);
        }

        .ai-composer textarea {
          flex: 1;
          min-width: 0;
          max-height: 140px;
          min-height: 34px;
          padding: 8px 0;
          resize: none;
          outline: none;
          border: 0;
          background: transparent;
          color: #383a43;
          font: inherit;
          font-size: 13px;
          line-height: 1.5;
        }

        .ai-composer textarea::placeholder {
          color: #a0a1a9;
        }

        .ai-send-button {
          width: 37px;
          height: 37px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          border: 0;
          border-radius: 10px;
          color: white;
          background: var(--red);
          cursor: pointer;
        }

        .ai-send-button:hover:not(:disabled) {
          background: var(--red-dark);
        }

        .ai-send-button:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .ai-disclaimer {
          margin: 11px 0 0;
          color: #a1a2a9;
          font-size: 10px;
          text-align: center;
        }

        .ai-error {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 10px;
          padding: 10px 13px;
          border: 1px solid #f1cbd0;
          border-radius: 9px;
          background: #fff2f3;
          color: #a21d32;
          font-size: 11px;
        }

        .ai-error button {
          display: grid;
          place-items: center;
          border: 0;
          background: transparent;
          color: inherit;
          cursor: pointer;
        }

        .ai-spinner {
          animation: ai-spin 1s linear infinite;
        }

        @keyframes ai-spin {
          to { transform: rotate(360deg); }
        }

        @media (min-width: 901px) {
          .ai-sidebar.collapsed ~ .ai-main .desktop-expand {
            display: grid;
          }
        }

        @media (max-width: 900px) {
          .ai-sidebar {
            position: fixed;
            top: 0;
            bottom: 0;
            left: 0;
            width: min(300px, 85vw);
            transform: translateX(-105%);
            transition: transform 0.25s ease;
          }

          .ai-sidebar.mobile-open {
            transform: translateX(0);
          }

          .ai-sidebar.collapsed {
            display: flex;
            transform: translateX(-105%);
          }

          .mobile-close,
          .mobile-menu {
            display: grid;
          }

          .desktop-collapse,
          .desktop-expand {
            display: none;
          }

          .ai-sidebar-overlay {
            position: fixed;
            inset: 0;
            z-index: 20;
            border: 0;
            background: rgba(20,20,25,0.4);
          }

          .ai-topbar {
            padding: 0 17px;
          }

          .ai-welcome {
            margin-top: 40px;
          }
        }

        @media (max-width: 560px) {
          .ai-topbar {
            min-height: 62px;
            padding: 0 12px;
          }

          .ai-model-label {
            padding: 7px 9px;
            font-size: 10px;
          }

          .ai-dashboard-link {
            display: none;
          }

          .ai-chat-area {
            padding: 20px 14px;
          }

          .ai-welcome {
            margin-top: 32px;
          }

          .ai-welcome h1 {
            font-size: 32px;
          }

          .ai-welcome-description {
            font-size: 12px;
          }

          .ai-suggestions {
            grid-template-columns: 1fr;
            gap: 9px;
          }

          .ai-suggestion {
            min-height: 68px;
          }

          .ai-composer-area {
            padding: 10px 12px 13px;
          }

          .ai-message-bubble {
            max-width: 88%;
          }

          .ai-message-content {
            font-size: 12px;
          }
        }
      `}</style>
    </div>
  );
}
