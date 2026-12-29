"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

export function RichText({ value, onChange, label }: { value: string; onChange: (html: string) => void; label: string }) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [3, 4] }, code: false, codeBlock: false, strike: false, underline: false, horizontalRule: false, link: { openOnClick: false } })],
    content: value,
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: { attributes: { class: "prose-text min-h-52 p-4 outline-none", role: "textbox", "aria-multiline": "true", "aria-label": label } },
  });
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive("bold"), italic: e?.isActive("italic"), h3: e?.isActive("heading", { level: 3 }),
      ul: e?.isActive("bulletList"), ol: e?.isActive("orderedList"), link: e?.isActive("link"),
    }),
  });
  if (!editor) return <div className="min-h-64 rounded-control border border-field" />;

  const tools: [string, boolean | undefined, () => void][] = [
    ["Tučně", active?.bold, () => editor.chain().focus().toggleBold().run()],
    ["Kurzíva", active?.italic, () => editor.chain().focus().toggleItalic().run()],
    ["Mezititulek", active?.h3, () => editor.chain().focus().toggleHeading({ level: 3 }).run()],
    ["Odrážky", active?.ul, () => editor.chain().focus().toggleBulletList().run()],
    ["Číslování", active?.ol, () => editor.chain().focus().toggleOrderedList().run()],
  ];
  return (
    <div className="rounded-control border border-field focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ink">
      <div role="toolbar" aria-label={`Formátování: ${label}`} className="flex flex-wrap gap-1 border-b border-line bg-soft p-1.5">
        {tools.map(([name, on, run]) => (
          <button key={name} type="button" aria-pressed={Boolean(on)} onClick={run} className={`min-h-9 rounded px-3 text-sm ${on ? "bg-ink text-white" : "hover:bg-line"}`}>{name}</button>
        ))}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
