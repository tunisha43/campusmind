
"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import { useEffect } from "react";

type ProjectEditorProps = {
  content: string;
  onChange: (content: string) => void;
};

function prepareContent(content: string) {
  if (!content) return "";

  // Existing chapters may contain HTML already.
  if (/<(p|h[1-6]|ul|ol|li|blockquote|div)\b/i.test(content)) {
    return content;
  }

  // Convert older plain-text chapters into paragraphs.
  return content
    .split(/\n{2,}/)
    .map((paragraph) => {
      const escaped = paragraph
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\n/g, "<br>");

      return `<p>${escaped}</p>`;
    })
    .join("");
}

export default function ProjectEditor({
  content,
  onChange,
}: ProjectEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
      Placeholder.configure({
        placeholder: "Start writing your chapter here...",
      }),
    ],
    content: prepareContent(content),
    immediatelyRender: false,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        class: "cm-rich-editor-content",
      },
    },
  });

  useEffect(() => {
    if (editor) {
      const newContent = prepareContent(content);

      if (editor.getHTML() !== newContent) {
        editor.commands.setContent(newContent);
      }
    }
  }, [editor, content]);

  if (!editor) {
    return <div className="cm-rich-editor">Loading editor...</div>;
  }

  const buttonStyle = (active: boolean): React.CSSProperties => ({
    padding: "7px 11px",
    border: "1px solid #ddd",
    borderRadius: "6px",
    background: active ? "#7f1d1d" : "#fff",
    color: active ? "#fff" : "#333",
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: 600,
  });

  return (
    <div
      className="cm-rich-editor"
      style={{
        border: "1px solid #ddd",
        borderRadius: "10px",
        overflow: "hidden",
        background: "#fff",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "7px",
          padding: "10px",
          borderBottom: "1px solid #ddd",
          background: "#f8f8f8",
        }}
      >
        <button
          type="button"
          style={buttonStyle(editor.isActive("bold"))}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          B
        </button>

        <button
          type="button"
          style={buttonStyle(editor.isActive("italic"))}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <i>I</i>
        </button>

        <button
          type="button"
          style={buttonStyle(editor.isActive("underline"))}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <u>U</u>
        </button>

        <button
          type="button"
          style={buttonStyle(editor.isActive("heading", { level: 1 }))}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 1 }).run()
          }
        >
          H1
        </button>

        <button
          type="button"
          style={buttonStyle(editor.isActive("heading", { level: 2 }))}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
        >
          H2
        </button>

        <button
          type="button"
          style={buttonStyle(editor.isActive("heading", { level: 3 }))}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 3 }).run()
          }
        >
          H3
        </button>

        <button
          type="button"
          style={buttonStyle(editor.isActive("bulletList"))}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          • List
        </button>

        <button
          type="button"
          style={buttonStyle(editor.isActive("orderedList"))}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          1. List
        </button>

        <button
          type="button"
          style={buttonStyle(false)}
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
        >
          Left
        </button>

        <button
          type="button"
          style={buttonStyle(false)}
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
        >
          Center
        </button>

        <button
          type="button"
          style={buttonStyle(false)}
          onClick={() => editor.chain().focus().setTextAlign("justify").run()}
        >
          Justify
        </button>

        <button
          type="button"
          style={buttonStyle(false)}
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
        >
          Undo
        </button>

        <button
          type="button"
          style={buttonStyle(false)}
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
        >
          Redo
        </button>
      </div>

      <EditorContent
        editor={editor}
        style={{
          minHeight: "450px",
          padding: "22px",
          lineHeight: 1.8,
          color: "#222",
        }}
      />

      <style jsx global>{`
        .cm-rich-editor-content {
          min-height: 450px;
          outline: none;
          font-size: 15px;
          line-height: 1.8;
          color: #222;
          white-space: pre-wrap;
        }

        .cm-rich-editor-content p {
          margin: 0 0 14px;
        }

        .cm-rich-editor-content h1 {
          font-size: 25px;
          font-weight: 700;
          margin: 22px 0 12px;
        }

        .cm-rich-editor-content h2 {
          font-size: 21px;
          font-weight: 700;
          margin: 20px 0 10px;
        }

        .cm-rich-editor-content h3 {
          font-size: 18px;
          font-weight: 700;
          margin: 18px 0 8px;
        }

        .cm-rich-editor-content ul,
        .cm-rich-editor-content ol {
          padding-left: 28px;
          margin-bottom: 14px;
        }

        .cm-rich-editor-content blockquote {
          border-left: 3px solid #7f1d1d;
          padding-left: 15px;
          margin-left: 0;
          color: #555;
        }

        .cm-rich-editor-content .is-empty:first-child::before {
          content: attr(data-placeholder);
          color: #999;
          pointer-events: none;
          float: left;
          height: 0;
        }
      `}</style>
    </div>
  );
}
