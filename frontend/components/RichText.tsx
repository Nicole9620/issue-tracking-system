'use client';
// Rich-text description editor: toolbar + Visual/Text tabs (contenteditable, no libraries)
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type MouseEvent } from 'react';
import { isBlankHtml, sanitizeHtml } from '@/lib/sanitize';

const EMOJIS = ['😀', '😂', '😊', '😍', '👍', '👎', '🎉', '🔥', '✅', '❌', '⚠️', '💡', '🐛', '🚀'];

export interface RichTextHandle { getHtml: () => string }

const RichText = forwardRef<RichTextHandle, { initialHtml: string }>(function RichText({ initialHtml }, ref) {
  const editor = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<'visual' | 'text'>('visual');
  const [source, setSource] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);

  // Load the initial content once; the editor then owns its own DOM
  useEffect(() => {
    if (editor.current) editor.current.innerHTML = sanitizeHtml(initialHtml);
    document.execCommand('styleWithCSS', false, 'true');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({
    // Sanitized HTML ('' when empty)
    getHtml() {
      const html = sanitizeHtml(mode === 'text' ? source : editor.current?.innerHTML || '');
      return isBlankHtml(html) ? '' : html;
    },
  }));

  const run = (cmd: string, val?: string) => { editor.current?.focus(); document.execCommand(cmd, false, val); };

  // Keep the text selection when clicking toolbar buttons
  const keepSelection = (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest('button') && !t.closest('.rte-tab')) e.preventDefault();
  };

  const switchMode = (next: 'visual' | 'text') => {
    if (next === mode) return;
    if (next === 'text') setSource(sanitizeHtml(editor.current?.innerHTML || ''));
    else if (editor.current) editor.current.innerHTML = sanitizeHtml(source);
    setMode(next);
  };

  const addLink = () => {
    const url = prompt('Link address (https://…)');
    if (url && /^(https?:|mailto:)/i.test(url.trim())) run('createLink', url.trim());
    else if (url) alert('Only http(s) and mailto links are allowed.');
  };

  const cmdBtn = (cmd: string, title: string, label: React.ReactNode) =>
    <button type="button" title={title} onClick={() => run(cmd)}>{label}</button>;

  return (
    <div className="rte" onMouseDown={keepSelection}>
      <div className={`rte-toolbar${mode === 'text' ? ' disabled' : ''}`}>
        <select title="Text style" value="" onChange={(e) => run('formatBlock', '<' + (e.target.value || 'p') + '>')}>
          <option value="">Style</option><option value="p">Paragraph</option>
          <option value="h1">Heading 1</option><option value="h2">Heading 2</option><option value="h3">Heading 3</option>
          <option value="blockquote">Quote</option><option value="pre">Code block</option>
        </select>
        <span className="rte-sep" />
        {cmdBtn('bold', 'Bold (Ctrl+B)', <b>B</b>)}
        {cmdBtn('italic', 'Italic (Ctrl+I)', <i>I</i>)}
        {cmdBtn('underline', 'Underline (Ctrl+U)', <u>U</u>)}
        <label className="rte-color" title="Text colour"><span>A</span>
          <input type="color" defaultValue="#d92d20" onChange={(e) => run('foreColor', e.target.value)} /></label>
        <span className="rte-sep" />
        <button type="button" title="Insert link" onClick={addLink}>🔗</button>
        <span className="rte-sep" />
        {cmdBtn('insertUnorderedList', 'Bullet list', '• ≡')}
        {cmdBtn('insertOrderedList', 'Numbered list', '1. ≡')}
        <span className="rte-sep" />
        <span className="rte-emoji-wrap">
          <button type="button" title="Emoji" onClick={() => setEmojiOpen(!emojiOpen)}>☺ ▾</button>
          {emojiOpen && (
            <div className="rte-emoji">
              {EMOJIS.map((em) => (
                <button type="button" key={em} onClick={() => { setEmojiOpen(false); run('insertText', em); }}>{em}</button>
              ))}
            </div>
          )}
        </span>
      </div>
      <div
        ref={editor} className="rte-editor" contentEditable suppressContentEditableWarning role="textbox"
        aria-multiline="true" aria-label="Description" hidden={mode === 'text'}
        onKeyDown={(e) => {
          if (e.altKey && e.key === '0') alert('Shortcuts: Ctrl+B bold, Ctrl+I italic, Ctrl+U underline, Ctrl+Z undo, Ctrl+Y redo.\nUse the Text tab to edit the HTML directly.');
        }}
      />
      <textarea className="rte-source" hidden={mode !== 'text'} spellCheck={false} aria-label="Description (HTML)"
        value={source} onChange={(e) => setSource(e.target.value)} />
      <div className="rte-help">Press Alt+0 for help</div>
      <div className="rte-footer">
        <div>
          <button type="button" className={`rte-tab${mode === 'visual' ? ' active' : ''}`} onClick={() => switchMode('visual')}>Visual</button>
          <button type="button" className={`rte-tab${mode === 'text' ? ' active' : ''}`} onClick={() => switchMode('text')}>Text</button>
        </div>
        <div>{cmdBtn('undo', 'Undo', '↶')}{cmdBtn('redo', 'Redo', '↷')}</div>
      </div>
    </div>
  );
});

export default RichText;
