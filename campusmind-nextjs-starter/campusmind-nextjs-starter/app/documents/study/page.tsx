"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Lightbulb,
  List,
  LoaderCircle,
  MessageSquare,
  Send,
  Sparkles,
  X,
} from "lucide-react";

type StudyMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const STUDY_LIMIT = 45000;

function StudyWorkspace() {
  const searchParams = useSearchParams();
  const documentId = searchParams.get("documentId");

  const [documentName, setDocumentName] = useState("");
  const [studyText, setStudyText] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<StudyMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const [loadingDocument, setLoadingDocument] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sourceReady, setSourceReady] = useState(false);
  const [activeMobilePanel, setActiveMobilePanel] = useState<
    "document" | "assistant"
  >("document");
  const [readerSearch, setReaderSearch] = useState("");
  const [activeSearchMatch, setActiveSearchMatch] = useState(0);
  const readerContentRef = useRef<HTMLDivElement>(null);

  const searchMatches = useMemo(() => {
    const term = readerSearch.trim().toLocaleLowerCase();
    if (!term) return [];

    const source = studyText.toLocaleLowerCase();
    const matches: Array<{ start: number; end: number }> = [];
    let position = 0;

    while (position < source.length) {
      const found = source.indexOf(term, position);
      if (found === -1) break;
      matches.push({ start: found, end: found + term.length });
      position = found + Math.max(term.length, 1);
    }

    return matches;
  }, [readerSearch, studyText]);

  useEffect(() => {
    if (!searchMatches.length) {
      setActiveSearchMatch(0);
      return;
    }
    if (activeSearchMatch >= searchMatches.length) {
      setActiveSearchMatch(searchMatches.length - 1);
    }
  }, [activeSearchMatch, searchMatches]);

  useEffect(() => {
    const active = readerContentRef.current?.querySelector(
      `[data-study-match="${activeSearchMatch}"]`
    );
    active?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeSearchMatch, searchMatches]);

  useEffect(() => {
    if (!documentId) return;

    let cancelled = false;

    async function loadDocument() {
      setLoadingDocument(true);
      setError("");
      setSourceReady(false);

      try {
        const response = await fetch("/api/documents/study", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ documentId }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Could not load this document."
          );
        }

        if (!cancelled) {
          setDocumentName(data.document?.file_name || "PDF document");
          setStudyText(data.text || "");
          setSourceReady(true);

          if (data.truncated) {
            setError(
              "This document is lengthy. The study assistant will use the first section of its extracted text."
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load this document."
          );
        }
      } finally {
        if (!cancelled) setLoadingDocument(false);
      }
    }

    loadDocument();

    return () => {
      cancelled = true;
    };
  }, [documentId]);

  function usePastedText() {
    const text = pastedText.trim();

    if (text.length < 20) {
      setError("Please paste at least 20 characters of study material.");
      return;
    }

    if (text.length > STUDY_LIMIT) {
      setError(
        "Your text is too long. Please keep it below 45,000 characters."
      );
      return;
    }

    setStudyText(text);
    setDocumentName("Pasted study material");
    setSourceReady(true);
    setMessages([]);
    setConversationId(null);
    setInput("");
    setError("");
  }

  function clearStudy() {
    setStudyText("");
    setPastedText("");
    setDocumentName("");
    setMessages([]);
    setConversationId(null);
    setSourceReady(false);
    setError("");
  }

  async function askAI(question: string) {
    const cleanQuestion = question.trim();

    if (!cleanQuestion || sending || !studyText) return;

    setSending(true);
    setError("");
    setInput("");

    const userMessage: StudyMessage = {
      id: "user-" + Date.now(),
      role: "user",
      content: cleanQuestion,
    };

    setMessages((previous) => [...previous, userMessage]);

    const systemPrompt = [
      "You are CampusMind Study Assistant, an academic learning assistant.",
      "Help the student understand and study the supplied material.",
      "Use the supplied material as your primary source.",
      "Do not invent information or pretend that something is in the document when it is not.",
      "Explain difficult ideas clearly and use headings and bullet points where useful.",
      "If the student asks something not covered by the material, say so and distinguish general knowledge from the document.",
      "",
      "DOCUMENT TITLE:",
      documentName,
      "",
      "STUDY MATERIAL:",
      studyText,
    ].join("\n");

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          task: "pdf",
          message: cleanQuestion,
          conversationId: conversationId || undefined,
          requestId: crypto.randomUUID(),
          messages: [
            {
              role: "system",
              content: systemPrompt,
            },
          ],
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data?.error === "INSUFFICIENT_AI_CREDITS") {
          throw new Error(
            "You don't have enough CampusMind AI credits for this request."
          );
        }

        if (data?.error === "UNAUTHENTICATED") {
          throw new Error("Your session has expired. Please log in again.");
        }

        throw new Error(
          data?.message || "The study assistant could not complete your request."
        );
      }

      if (data.conversationId) {
        setConversationId(data.conversationId);
      }

      setMessages((previous) => [
        ...previous,
        {
          id: "assistant-" + Date.now(),
          role: "assistant",
          content: data.message || "No response was returned.",
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );

      setMessages((previous) =>
        previous.filter((message) => message.id !== userMessage.id)
      );
    } finally {
      setSending(false);
    }
  }

  const studyActions = [
    {
      title: "Full summary",
      description: "Get a clear summary of the material.",
      icon: FileText,
      prompt:
        "Create a comprehensive but easy-to-understand summary of this study material. Organise it with headings and include the most important information.",
    },
    {
      title: "Key points",
      description: "Identify the most important ideas.",
      icon: Lightbulb,
      prompt:
        "Extract the most important points from this material. Explain each briefly and highlight facts and concepts I should remember.",
    },
    {
      title: "Chapter breakdown",
      description: "Understand each section.",
      icon: List,
      prompt:
        "Break down this material into its chapters or major sections. Explain what each section covers and how the ideas connect. If chapter headings are not available, organise it by topic.",
    },
    {
      title: "Study notes",
      description: "Create organised revision notes.",
      icon: BookOpen,
      prompt:
        "Turn this material into detailed, well-organised study notes. Use headings, definitions, explanations, examples from the material and important points to remember.",
    },
  ];

  return (
    <main className="cm-study-page">
      <header className="cm-study-header">
        <Link href="/documents/library" className="cm-study-back">
          <ArrowLeft size={17} />
          Document Library
        </Link>

        <div className="cm-study-brand">
          <div className="cm-study-brand-icon">
            <Sparkles size={18} />
          </div>
          <div>
            <strong>PDF Study Assistant</strong>
            <span>Your personal study workspace</span>
          </div>
        </div>

        <Link href="/ai" className="cm-study-chat-link">
          <MessageSquare size={16} />
          AI Chat
        </Link>
      </header>

      <div className="cm-study-container">
        <section className="cm-study-intro">
          <span className="cm-study-eyebrow">STUDY SMARTER</span>
          <h1>Understand your materials better.</h1>
          <p>
            Upload or select your study material, generate useful notes,
            and ask questions as you learn.
          </p>
        </section>

        {!sourceReady ? (
          <section className="cm-study-source">
            <div className="cm-study-source-heading">
              <BookOpen size={21} />
              <div>
                <h2>Choose your study material</h2>
                <p>Select a PDF from your library or paste your text.</p>
              </div>
            </div>

            {loadingDocument ? (
              <div className="cm-study-loading">
                <LoaderCircle className="cm-study-spin" size={22} />
                Loading your PDF...
              </div>
            ) : (
              <>
                {documentId && error && (
                  <div className="cm-study-error">{error}</div>
                )}

                <Link
                  href="/documents/library"
                  className="cm-study-library-link"
                >
                  <FileText size={20} />
                  <span>
                    <strong>Choose a PDF from Document Library</strong>
                    <small>Open a processed document and study it.</small>
                  </span>
                  <ArrowLeft size={17} className="cm-study-arrow" />
                </Link>

                <div className="cm-study-or">
                  <span>OR PASTE YOUR TEXT</span>
                </div>

                <textarea
                  className="cm-study-textarea"
                  value={pastedText}
                  onChange={(event) => setPastedText(event.target.value)}
                  placeholder="Paste your lecture notes, textbook extract, assignment material or any text you want to study..."
                  maxLength={STUDY_LIMIT + 100}
                />

                <div className="cm-study-text-footer">
                  <span>
                    {pastedText.length.toLocaleString()} / 45,000 characters
                  </span>
                  <button
                    className="cm-study-primary"
                    onClick={usePastedText}
                    disabled={pastedText.trim().length < 20}
                  >
                    Start studying <ArrowLeft size={15} />
                  </button>
                </div>
              </>
            )}
          </section>
        ) : (
          <section className="cm-study-workspace">
            <div className="cm-study-document">
              <div className="cm-study-document-icon">
                <FileText size={20} />
              </div>

              <div className="cm-study-document-info">
                <strong>{documentName}</strong>
                <span>Study material loaded</span>
              </div>

              <button
                className="cm-study-clear"
                onClick={clearStudy}
                title="Choose another document"
              >
                <X size={18} />
              </button>
            </div>

            <div className="cm-study-panel-tabs">
              <button
                className={activeMobilePanel === "document" ? "active" : ""}
                onClick={() => setActiveMobilePanel("document")}
              >
                <BookOpen size={16} />
                Read Document
              </button>

              <button
                className={activeMobilePanel === "assistant" ? "active" : ""}
                onClick={() => setActiveMobilePanel("assistant")}
              >
                <Sparkles size={16} />
                AI Assistant
              </button>
            </div>

            <div className="cm-study-panels">
              <div
                className={
                  "cm-study-reader " +
                  (activeMobilePanel !== "document" ? "cm-study-mobile-hidden" : "")
                }
              >
                <div className="cm-study-panel-heading">
                  <BookOpen size={18} />
                  <div>
                    <h2>Document Reader</h2>
                    <p>Your extracted study material</p>
                  </div>
                </div>

                <div className="cm-study-reader-tools">
                  <div className="cm-study-reader-search">
                    <input
                      type="search"
                      value={readerSearch}
                      onChange={(event) => {
                        setReaderSearch(event.target.value);
                        setActiveSearchMatch(0);
                      }}
                      placeholder="Find in document..."
                      aria-label="Find text in document"
                    />
                    <span>
                      {readerSearch.trim()
                        ? `${searchMatches.length ? activeSearchMatch + 1 : 0} of ${searchMatches.length}`
                        : "Search text"}
                    </span>
                  </div>
                  <div className="cm-study-reader-nav">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSearchMatch((current) =>
                          searchMatches.length
                            ? (current - 1 + searchMatches.length) % searchMatches.length
                            : 0
                        )
                      }
                      disabled={!searchMatches.length}
                      aria-label="Previous match"
                      title="Previous match"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSearchMatch((current) =>
                          searchMatches.length ? (current + 1) % searchMatches.length : 0
                        )
                      }
                      disabled={!searchMatches.length}
                      aria-label="Next match"
                      title="Next match"
                    >
                      ↓
                    </button>
                  </div>
                </div>

                <div className="cm-study-reader-content" ref={readerContentRef}>
                  {searchMatches.length
                    ? (() => {
                        const parts = [];
                        let cursor = 0;
                        searchMatches.forEach((match, index) => {
                          if (match.start > cursor) {
                            parts.push(
                              <span key={`text-${index}`}>
                                {studyText.slice(cursor, match.start)}
                              </span>
                            );
                          }
                          parts.push(
                            <mark
                              key={`match-${index}`}
                              data-study-match={index}
                              className={
                                index === activeSearchMatch
                                  ? "cm-study-search-active"
                                  : ""
                              }
                            >
                              {studyText.slice(match.start, match.end)}
                            </mark>
                          );
                          cursor = match.end;
                        });
                        if (cursor < studyText.length) {
                          parts.push(
                            <span key="text-end">{studyText.slice(cursor)}</span>
                          );
                        }
                        return parts;
                      })()
                    : studyText}
                </div>

                <div className="cm-study-reader-footer">
                  {studyText.length.toLocaleString()} characters
                </div>
              </div>

              <div
                className={
                  "cm-study-assistant " +
                  (activeMobilePanel !== "assistant" ? "cm-study-mobile-hidden" : "")
                }
              >
                {messages.length === 0 && (
                  <>
                    <div className="cm-study-section-heading">
                      <h2>What would you like to do?</h2>
                      <p>Choose a study tool to get started.</p>
                    </div>

                    <div className="cm-study-actions">
                      {studyActions.map((action) => {
                        const Icon = action.icon;

                        return (
                          <button
                            key={action.title}
                            className="cm-study-action"
                            onClick={() => {
                              setActiveMobilePanel("assistant");
                              void askAI(action.prompt);
                            }}
                            disabled={sending}
                          >
                            <div className="cm-study-action-icon">
                              <Icon size={20} />
                            </div>

                            <strong>{action.title}</strong>
                            <span>{action.description}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                <div className="cm-study-conversation">
                  {messages.map((message) => (
                    <article
                      key={message.id}
                      className={
                        "cm-study-message " +
                        (message.role === "user" ? "is-user" : "is-assistant")
                      }
                    >
                      <div className="cm-study-message-label">
                        {message.role === "user" ? "You" : "CampusMind AI"}
                      </div>

                      <div className="cm-study-message-content">
                        {message.content}
                      </div>
                    </article>
                  ))}

                  {sending && (
                    <div className="cm-study-thinking">
                      <LoaderCircle className="cm-study-spin" size={18} />
                      Working on your study material...
                    </div>
                  )}
                </div>

                {messages.length > 0 && (
                  <div className="cm-study-followup-label">
                    Ask another question about your material
                  </div>
                )}

                <form
                  className="cm-study-input-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setActiveMobilePanel("assistant");
                    void askAI(input);
                  }}
                >
                  <textarea
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder="Ask a question or request an explanation..."
                    rows={2}
                    disabled={sending}
                  />

                  <button
                    type="submit"
                    disabled={!input.trim() || sending}
                    aria-label="Send question"
                  >
                    <Send size={18} />
                  </button>
                </form>

                <p className="cm-study-disclaimer">
                  AI-generated study assistance can contain mistakes. Always
                  verify important academic information.
                </p>
              </div>
            </div>
          </section>
        )}

        {error && !loadingDocument && (
          <div className="cm-study-error">{error}</div>
        )}
      </div>

      <style jsx global>{`
        .cm-study-page {
          min-height: 100vh;
          background: #f7f8fa;
          color: #20252b;
          font-family: Arial, Helvetica, sans-serif;
        }

        .cm-study-header {
          min-height: 72px;
          padding: 0 5%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          background: #fff;
          border-bottom: 1px solid #e9ebef;
        }

        .cm-study-back,
        .cm-study-chat-link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: #555e68;
          text-decoration: none;
          font-size: 13px;
          font-weight: 600;
        }

        .cm-study-brand {
          display: flex;
          align-items: center;
          gap: 11px;
        }

        .cm-study-brand-icon {
          width: 38px;
          height: 38px;
          display: grid;
          place-items: center;
          border-radius: 11px;
          background: #8b1e24;
          color: #fff;
        }

        .cm-study-brand strong,
        .cm-study-brand span {
          display: block;
        }

        .cm-study-brand strong {
          font-size: 14px;
        }

        .cm-study-brand span {
          margin-top: 3px;
          color: #818995;
          font-size: 11px;
        }

        .cm-study-container {
          width: min(900px, 92%);
          margin: 0 auto;
          padding: 48px 0 70px;
        }

        .cm-study-intro {
          margin-bottom: 32px;
        }

        .cm-study-eyebrow {
          color: #a34a2c;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .cm-study-intro h1 {
          margin: 12px 0 9px;
          font-size: clamp(25px, 4vw, 36px);
          letter-spacing: -1px;
        }

        .cm-study-intro p {
          max-width: 570px;
          color: #737c87;
          font-size: 14px;
          line-height: 1.7;
        }

        .cm-study-source,
        .cm-study-workspace {
          padding: 27px;
          border: 1px solid #e8eaee;
          border-radius: 14px;
          background: #fff;
          box-shadow: 0 5px 24px rgba(25, 35, 45, 0.035);
        }

        .cm-study-source-heading {
          display: flex;
          align-items: center;
          gap: 13px;
          margin-bottom: 24px;
          color: #8b1e24;
        }

        .cm-study-source-heading h2,
        .cm-study-section-heading h2 {
          margin: 0;
          color: #242a31;
          font-size: 17px;
        }

        .cm-study-source-heading p,
        .cm-study-section-heading p {
          margin: 6px 0 0;
          color: #818995;
          font-size: 12px;
        }

        .cm-study-library-link {
          min-height: 78px;
          padding: 16px;
          display: flex;
          align-items: center;
          gap: 14px;
          border: 1px solid #e9e9ed;
          border-radius: 10px;
          color: #8b1e24;
          text-decoration: none;
          transition: background 0.2s;
        }

        .cm-study-library-link:hover {
          background: #faf6f6;
        }

        .cm-study-library-link span {
          flex: 1;
        }

        .cm-study-library-link strong,
        .cm-study-library-link small {
          display: block;
        }

        .cm-study-library-link strong {
          color: #30363e;
          font-size: 13px;
        }

        .cm-study-library-link small {
          margin-top: 5px;
          color: #818995;
          font-size: 11px;
        }

        .cm-study-arrow {
          transform: rotate(180deg);
        }

        .cm-study-or {
          display: flex;
          align-items: center;
          gap: 13px;
          margin: 25px 0;
          color: #969da6;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .cm-study-or::before,
        .cm-study-or::after {
          height: 1px;
          flex: 1;
          background: #eceef1;
          content: "";
        }

        .cm-study-textarea {
          width: 100%;
          min-height: 180px;
          padding: 15px;
          resize: vertical;
          border: 1px solid #e2e5e9;
          border-radius: 9px;
          outline: none;
          color: #30363e;
          background: #fff;
          font: inherit;
          font-size: 13px;
          line-height: 1.6;
          box-sizing: border-box;
        }

        .cm-study-textarea:focus,
        .cm-study-input-form textarea:focus {
          border-color: #a34a2c;
        }

        .cm-study-text-footer {
          margin-top: 13px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          color: #969da6;
          font-size: 10px;
        }

        .cm-study-primary {
          min-height: 40px;
          padding: 0 16px;
          display: inline-flex;
          align-items: center;
          gap: 9px;
          border: 0;
          border-radius: 7px;
          background: #8b1e24;
          color: #fff;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .cm-study-primary svg {
          transform: rotate(180deg);
        }

        .cm-study-primary:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .cm-study-document {
          padding-bottom: 19px;
          display: flex;
          align-items: center;
          gap: 12px;
          border-bottom: 1px solid #eceef1;
        }

        .cm-study-document-icon,
        .cm-study-action-icon {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          border-radius: 10px;
          background: #f8eeee;
          color: #8b1e24;
        }

        .cm-study-document-info {
          flex: 1;
          min-width: 0;
        }

        .cm-study-document-info strong,
        .cm-study-document-info span {
          display: block;
          overflow-wrap: anywhere;
        }

        .cm-study-document-info strong {
          font-size: 13px;
        }

        .cm-study-document-info span {
          margin-top: 5px;
          color: #858d97;
          font-size: 10px;
        }

        .cm-study-clear {
          width: 34px;
          height: 34px;
          display: grid;
          place-items: center;
          border: 0;
          border-radius: 7px;
          background: #f4f5f7;
          color: #66707b;
          cursor: pointer;
        }

        .cm-study-section-heading {
          margin: 25px 0 16px;
        }

        .cm-study-actions {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }

        .cm-study-action {
          min-height: 125px;
          padding: 16px;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 9px;
          border: 1px solid #e9ebef;
          border-radius: 10px;
          background: #fff;
          text-align: left;
          cursor: pointer;
          transition: border-color 0.2s, background 0.2s;
        }

        .cm-study-action:hover {
          border-color: #d5b5b7;
          background: #fdfafa;
        }

        .cm-study-action:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .cm-study-action-icon {
          width: 35px;
          height: 35px;
        }

        .cm-study-action strong {
          color: #30363e;
          font-size: 12px;
        }

        .cm-study-action span {
          color: #818995;
          font-size: 11px;
          line-height: 1.5;
        }

        .cm-study-conversation {
          display: flex;
          flex-direction: column;
          gap: 20px;
          margin-top: 25px;
        }

        .cm-study-message {
          max-width: 100%;
        }

        .cm-study-message.is-user {
          align-self: flex-end;
          width: min(85%, 620px);
        }

        .cm-study-message-label {
          margin-bottom: 7px;
          color: #818995;
          font-size: 10px;
          font-weight: 700;
        }

        .cm-study-message-content {
          padding: 16px;
          border: 1px solid #e9ebef;
          border-radius: 10px;
          color: #343b44;
          background: #fafbfc;
          font-size: 13px;
          line-height: 1.75;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .cm-study-message.is-user .cm-study-message-content {
          border-color: #8b1e24;
          background: #8b1e24;
          color: #fff;
        }

        .cm-study-thinking {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #777f89;
          font-size: 12px;
        }

        .cm-study-followup-label {
          margin: 25px 0 9px;
          color: #555e68;
          font-size: 11px;
          font-weight: 700;
        }

        .cm-study-input-form {
          display: flex;
          align-items: flex-end;
          gap: 10px;
          margin-top: 25px;
        }

        .cm-study-input-form textarea {
          min-width: 0;
          flex: 1;
          padding: 13px;
          resize: vertical;
          border: 1px solid #e2e5e9;
          border-radius: 9px;
          outline: none;
          color: #30363e;
          font: inherit;
          font-size: 13px;
        }

        .cm-study-input-form button {
          width: 45px;
          height: 45px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          border: 0;
          border-radius: 9px;
          background: #8b1e24;
          color: #fff;
          cursor: pointer;
        }

        .cm-study-input-form button:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .cm-study-disclaimer {
          margin: 12px 0 0;
          color: #969da6;
          font-size: 10px;
          line-height: 1.5;
        }

        .cm-study-error {
          margin-top: 15px;
          padding: 12px 14px;
          border: 1px solid #f0d7d7;
          border-radius: 8px;
          background: #fff5f5;
          color: #9b3030;
          font-size: 12px;
          line-height: 1.5;
        }

        .cm-study-loading {
          min-height: 120px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          color: #777f89;
          font-size: 13px;
        }

        .cm-study-spin {
          animation: cm-study-rotate 1s linear infinite;
        }

        @keyframes cm-study-rotate {
          to {
            transform: rotate(360deg);
          }
        }

        .cm-study-panel-tabs {
          display: none;
        }

        .cm-study-panels {
          display: grid;
          grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
          gap: 20px;
          margin-top: 22px;
          align-items: start;
        }

        .cm-study-reader,
        .cm-study-assistant {
          min-width: 0;
          border: 1px solid #e9ebef;
          border-radius: 11px;
          background: #fff;
          padding: 18px;
        }

        .cm-study-panel-heading {
          display: flex;
          align-items: center;
          gap: 11px;
          padding-bottom: 15px;
          border-bottom: 1px solid #eceef1;
          color: #8b1e24;
        }

        .cm-study-panel-heading h2 {
          margin: 0;
          color: #30363e;
          font-size: 14px;
        }

        .cm-study-panel-heading p {
          margin: 5px 0 0;
          color: #858d97;
          font-size: 10px;
        }

        .cm-study-reader-tools {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 0 0;
        }

        .cm-study-reader-search {
          min-width: 0;
          flex: 1;
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 0 10px;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          background: #fff;
        }

        .cm-study-reader-search input {
          min-width: 0;
          width: 100%;
          height: 36px;
          border: 0;
          outline: none;
          background: transparent;
          color: #30363e;
          font: inherit;
          font-size: 11px;
        }

        .cm-study-reader-search span {
          flex-shrink: 0;
          color: #858d97;
          font-size: 9px;
          white-space: nowrap;
        }

        .cm-study-reader-nav {
          display: flex;
          gap: 5px;
        }

        .cm-study-reader-nav button {
          width: 34px;
          height: 34px;
          border: 1px solid #e5e7eb;
          border-radius: 7px;
          background: #fff;
          color: #555e68;
          cursor: pointer;
        }

        .cm-study-reader-nav button:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .cm-study-reader-content mark {
          border-radius: 3px;
          background: #fff0a8;
          color: inherit;
        }

        .cm-study-reader-content mark.cm-study-search-active {
          outline: 2px solid #a34a2c;
          background: #ffd36a;
        }

        .cm-study-reader-content {
          max-height: 650px;
          overflow-y: auto;
          padding: 17px 3px;
          color: #343b44;
          font-size: 12px;
          line-height: 1.85;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .cm-study-reader-footer {
          padding-top: 12px;
          border-top: 1px solid #eceef1;
          color: #969da6;
          font-size: 10px;
        }

        .cm-study-assistant {
          min-height: 350px;
        }

        .cm-study-assistant .cm-study-actions {
          grid-template-columns: 1fr 1fr;
        }

        .cm-study-mobile-hidden {
          display: block;
        }

        @media (max-width: 700px) {
          .cm-study-panel-tabs {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
            margin-top: 18px;
          }

          .cm-study-panel-tabs button {
            min-height: 42px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 7px;
            border: 1px solid #e5e7eb;
            border-radius: 8px;
            background: #fff;
            color: #626b76;
            font-size: 11px;
            font-weight: 700;
            cursor: pointer;
          }

          .cm-study-panel-tabs button.active {
            background: #8b1e24;
            border-color: #8b1e24;
            color: #fff;
          }

          .cm-study-panels {
            display: block;
            margin-top: 12px;
          }

          .cm-study-mobile-hidden {
            display: none;
          }

          .cm-study-reader,
          .cm-study-assistant {
            padding: 15px;
          }

          .cm-study-reader-content {
            max-height: 65vh;
          }

          .cm-study-assistant .cm-study-actions {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 600px) {
          .cm-study-header {
            min-height: 65px;
            padding: 0 4%;
            gap: 10px;
          }

          .cm-study-back {
            font-size: 0;
            gap: 0;
          }

          .cm-study-brand {
            gap: 7px;
          }

          .cm-study-brand-icon {
            width: 33px;
            height: 33px;
          }

          .cm-study-brand strong {
            font-size: 12px;
          }

          .cm-study-brand span {
            font-size: 9px;
          }

          .cm-study-chat-link {
            font-size: 0;
            gap: 0;
          }

          .cm-study-container {
            width: 92%;
            padding-top: 32px;
          }

          .cm-study-source,
          .cm-study-workspace {
            padding: 17px;
          }

          .cm-study-actions {
            grid-template-columns: 1fr;
          }

          .cm-study-action {
            min-height: 105px;
          }

          .cm-study-text-footer {
            align-items: flex-start;
            flex-direction: column;
          }

          .cm-study-primary {
            width: 100%;
            justify-content: center;
          }
        }
      `}</style>
    </main>
  );
}

export default function StudyPage() {
  return (
    <Suspense
      fallback={
        <div className="cm-study-loading">
          <LoaderCircle size={22} />
          Loading study workspace...
        </div>
      }
    >
      <StudyWorkspace />
    </Suspense>
  );
}
