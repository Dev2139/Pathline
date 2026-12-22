import DOMPurify from 'dompurify';
import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';

export function sanitizeRichHtml(input: string): string {
  const fragment = DOMPurify.sanitize(input, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: [
      'b',
      'strong',
      'i',
      'em',
      'u',
      'del',
      's',
      'strike',
      'font',
      'span',
      'div',
      'p',
      'br',
      'h1',
      'h2',
      'h3',
      'ul',
      'ol',
      'li',
      'a',
    ],
    ALLOWED_ATTR: ['href', 'color', 'size', 'align', 'style'],
  });
  if (!fragment) return '';
  for (const el of fragment.querySelectorAll<HTMLElement>('[style]')) {
    const align = el.style.textAlign;
    el.removeAttribute('style');
    if (/^(left|right|center|justify)$/.test(align)) el.style.textAlign = align;
  }
  const container = document.createElement('div');
  container.append(fragment);
  return container.innerHTML;
}

function toInitialHtml(raw: string): string {
  const clean = sanitizeRichHtml(raw);
  if (!clean.trim()) return '';
  if (/<[a-z][\s\S]*>/i.test(clean)) return clean;
  return `<p>${clean
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n+/g, '</p><p>')}</p>`;
}

const FONT_SIZE_OPTIONS = [
  { label: 'Small (12px)', cmdValue: '2' },
  { label: 'Normal (14px)', cmdValue: '3' },
  { label: 'Medium (16px)', cmdValue: '4' },
  { label: 'Large (18px)', cmdValue: '5' },
  { label: 'Heading (22px)', cmdValue: '6' },
];

const TEXT_COLORS = [
  { label: 'Dark Navy', value: '#101828' },
  { label: 'Slate', value: '#475467' },
  { label: 'Emerald', value: '#047857' },
  { label: 'Amber', value: '#B45309' },
  { label: 'Blue', value: '#1D4ED8' },
  { label: 'Crimson', value: '#B91C1C' },
];

export const RichTextEditor: React.FC<{
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  minHeightClass?: string;
}> = ({
  value,
  onChange,
  placeholder = 'Write formatted clinical details, indications, and overview...',
  disabled = false,
  minHeightClass = 'min-h-[200px]',
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const [blockType, setBlockType] = useState('P');
  const [fontSize, setFontSize] = useState('3');
  const [textColor, setTextColor] = useState('#101828');
  const lastEmittedRef = useRef<string>('');

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const normalized = toInitialHtml(value);
    if (normalized !== lastEmittedRef.current && el.innerHTML !== normalized) {
      el.innerHTML = normalized;
      lastEmittedRef.current = normalized;
    }
  }, [value]);

  const emit = () => {
    const el = editorRef.current;
    if (!el) return;
    const clean = sanitizeRichHtml(el.innerHTML);
    lastEmittedRef.current = clean;
    onChange(clean);
  };

  const exec = (cmd: string, arg?: string) => {
    if (disabled) return;
    editorRef.current?.focus();
    document.execCommand(cmd, false, arg);
    emit();
  };

  const insertLink = () => {
    if (disabled) return;
    const rawUrl = window.prompt('Enter hyperlink URL (https://...)');
    if (!rawUrl) return;
    const trimmed = rawUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      window.alert('Only valid http:// or https:// links are allowed.');
      return;
    }
    exec('createLink', trimmed);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const plain = e.clipboardData.getData('text/plain');
    if (html) {
      const clean = sanitizeRichHtml(html);
      document.execCommand('insertHTML', false, clean);
    } else if (plain) {
      document.execCommand('insertText', false, plain);
    }
    emit();
  };

  const btnCls =
    'inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-[#344054] transition hover:border-[#E4E7EC] hover:bg-white hover:text-[#101828] disabled:opacity-40';

  return (
    <div className="overflow-hidden rounded-xl border border-[#E4E7EC] bg-white focus-within:border-[#FFCC00] focus-within:ring-2 focus-within:ring-[#FFCC00]/25">
      <div className="flex flex-wrap items-center gap-1 border-b border-[#E4E7EC] bg-[#F8FAFC] px-2.5 py-2">
        <select
          aria-label="Paragraph style"
          disabled={disabled}
          value={blockType}
          onChange={(e) => {
            const next = e.target.value;
            setBlockType(next);
            exec('formatBlock', next);
          }}
          className="h-7 rounded-md border border-[#E4E7EC] bg-white px-2 text-[11px] font-semibold text-[#101828]"
        >
          <option value="P">Paragraph</option>
          <option value="H1">Heading 1</option>
          <option value="H2">Heading 2</option>
          <option value="H3">Heading 3</option>
        </select>

        <select
          aria-label="Font size"
          disabled={disabled}
          value={fontSize}
          onChange={(e) => {
            const next = e.target.value;
            setFontSize(next);
            exec('fontSize', next);
          }}
          className="h-7 rounded-md border border-[#E4E7EC] bg-white px-2 text-[11px] font-semibold text-[#101828]"
        >
          {FONT_SIZE_OPTIONS.map((opt) => (
            <option key={opt.cmdValue} value={opt.cmdValue}>
              {opt.label}
            </option>
          ))}
        </select>

        <label className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E4E7EC] bg-white px-1.5 text-[11px]">
          <span className="text-[10px] font-semibold text-[#667085]">Color</span>
          <select
            aria-label="Text color"
            disabled={disabled}
            value={textColor}
            onChange={(e) => {
              const next = e.target.value;
              setTextColor(next);
              exec('foreColor', next);
            }}
            className="bg-transparent text-[11px] font-bold text-[#101828] focus:outline-none"
          >
            {TEXT_COLORS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <span className="mx-1 h-4 w-px bg-[#E4E7EC]" />

        <button
          type="button"
          title="Bold"
          disabled={disabled}
          onClick={() => exec('bold')}
          className={btnCls}
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Italic"
          disabled={disabled}
          onClick={() => exec('italic')}
          className={btnCls}
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Underline"
          disabled={disabled}
          onClick={() => exec('underline')}
          className={btnCls}
        >
          <Underline className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Strikethrough"
          disabled={disabled}
          onClick={() => exec('strikeThrough')}
          className={btnCls}
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-[#E4E7EC]" />

        <button
          type="button"
          title="Bulleted List"
          disabled={disabled}
          onClick={() => exec('insertUnorderedList')}
          className={btnCls}
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Numbered List"
          disabled={disabled}
          onClick={() => exec('insertOrderedList')}
          className={btnCls}
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-[#E4E7EC]" />

        <button
          type="button"
          title="Align Left"
          disabled={disabled}
          onClick={() => exec('justifyLeft')}
          className={btnCls}
        >
          <AlignLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Align Center"
          disabled={disabled}
          onClick={() => exec('justifyCenter')}
          className={btnCls}
        >
          <AlignCenter className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Align Right"
          disabled={disabled}
          onClick={() => exec('justifyRight')}
          className={btnCls}
        >
          <AlignRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Justify"
          disabled={disabled}
          onClick={() => exec('justifyFull')}
          className={btnCls}
        >
          <AlignJustify className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-[#E4E7EC]" />

        <button
          type="button"
          title="Insert Hyperlink"
          disabled={disabled}
          onClick={insertLink}
          className={btnCls}
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Undo"
          disabled={disabled}
          onClick={() => exec('undo')}
          className={btnCls}
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Redo"
          disabled={disabled}
          onClick={() => exec('redo')}
          className={btnCls}
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          title="Clear Formatting"
          disabled={disabled}
          onClick={() => exec('removeFormat')}
          className={btnCls}
        >
          <Eraser className="h-3.5 w-3.5" />
        </button>
      </div>

      <div
        ref={editorRef}
        contentEditable={!disabled}
        suppressContentEditableWarning
        onInput={emit}
        onBlur={emit}
        onDrop={(e) => e.preventDefault()}
        onPaste={handlePaste}
        data-placeholder={placeholder}
        className={`${minHeightClass} prose prose-sm max-w-none p-3.5 text-[13px] leading-relaxed text-[#101828] focus:outline-none empty:before:pointer-events-none empty:before:text-[#98A2B3] empty:before:content-[attr(data-placeholder)]`}
      />
    </div>
  );
};
