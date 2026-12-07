import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookmarkCheck, Check, CloudOff, Loader2, Save } from 'lucide-react';
import { createDebounce, saveDocumentState } from '../utils/autosave';
import { formatRelativeTime } from '../utils/recovery';

const WORKFLOW_STAGES = ['Brainstorming', 'Drafting', 'Reviewing', 'Finalizing', 'Ready to Submit'];

export default function DocumentEditor({
  doc,
  isOnline,
  onBack,
  onDocUpdated,
  onConflictDetected,
}) {
  const [title, setTitle] = useState(doc.title || '');
  const [content, setContent] = useState(doc.content || '');
  const [workflowStage, setWorkflowStage] = useState(doc.workflowStage || 'Drafting');
  const [saveState, setSaveState] = useState('saved'); // 'saving' | 'saved' | 'offline'
  const [lastSavedAt, setLastSavedAt] = useState(doc.updatedAt || Date.now());
  const [cursorPos, setCursorPos] = useState(doc.cursorPosition || { start: 0, end: 0 });
  const [restoredNotice, setRestoredNotice] = useState(true);

  const textareaRef = useRef(null);
  const latestDocRef = useRef(doc);

  // Restore cursor position and scroll position when opening the document
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;

    const start = Math.min(doc.cursorPosition?.start ?? 0, (doc.content || '').length);
    const end = Math.min(doc.cursorPosition?.end ?? start, (doc.content || '').length);

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, end);
      if (typeof doc.scrollPosition === 'number') {
        el.scrollTop = doc.scrollPosition;
      }
    });

    const timer = setTimeout(() => setRestoredNotice(false), 4000);
    return () => clearTimeout(timer);
  }, [doc.id]);

  // Keep latest doc reference synced
  useEffect(() => {
    latestDocRef.current = doc;
  }, [doc]);

  const performSave = async (nextFields, snapshotReason = null) => {
    setSaveState('saving');
    const payload = {
      ...latestDocRef.current,
      ...nextFields,
    };

    const result = await saveDocumentState(payload, { snapshotReason });
    latestDocRef.current = result.doc;
    onDocUpdated(result.doc);
    setLastSavedAt(result.doc.updatedAt);

    if (result.status === 'conflict') {
      setSaveState('offline');
      onConflictDetected(result.doc, result.cloudDoc);
    } else if (result.status === 'offline-queued') {
      setSaveState('offline');
    } else {
      setSaveState('saved');
    }
  };

  const debouncedSave = useMemo(
    () =>
      createDebounce((fields) => {
        performSave(fields);
      }, 600),
    []
  );

  const captureCursorAndScroll = () => {
    const el = textareaRef.current;
    if (!el) return { cursorPosition: cursorPos, scrollPosition: 0 };
    const nextCursor = { start: el.selectionStart || 0, end: el.selectionEnd || 0 };
    setCursorPos(nextCursor);
    return {
      cursorPosition: nextCursor,
      scrollPosition: el.scrollTop || 0,
    };
  };

  const handleTitleChange = (e) => {
    const nextTitle = e.target.value;
    setTitle(nextTitle);
    setSaveState('saving');
    debouncedSave({ title: nextTitle, content, workflowStage, ...captureCursorAndScroll() });
  };

  const handleContentChange = (e) => {
    const nextContent = e.target.value;
    setContent(nextContent);
    setSaveState('saving');
    const meta = captureCursorAndScroll();
    debouncedSave({ title, content: nextContent, workflowStage, ...meta });
  };

  const handleStageChange = (e) => {
    const nextStage = e.target.value;
    setWorkflowStage(nextStage);
    performSave(
      { title, content, workflowStage: nextStage, ...captureCursorAndScroll() },
      `Stage: ${nextStage}`
    );
  };

  const handleManualCheckpoint = () => {
    performSave(
      { title, content, workflowStage, ...captureCursorAndScroll() },
      'Manual Checkpoint'
    );
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div className="editor-page">
      <div className="editor-toolbar">
        <button className="btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} />
          <span>Back to Dashboard</span>
        </button>

        <div className="editor-toolbar-right">
          <div className="stage-picker">
            <label htmlFor="workflow-stage">Workflow Stage:</label>
            <select id="workflow-stage" value={workflowStage} onChange={handleStageChange}>
              {WORKFLOW_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>

          <div className={`save-indicator ${saveState}`}>
            {saveState === 'saving' && (
              <>
                <Loader2 size={14} className="spin" />
                <span>Saving...</span>
              </>
            )}
            {saveState === 'saved' && (
              <>
                <Check size={14} />
                <span>Saved {formatRelativeTime(lastSavedAt)}</span>
              </>
            )}
            {saveState === 'offline' && (
              <>
                <CloudOff size={14} />
                <span>{isOnline ? 'Sync Queued' : 'Saved Locally (Offline)'}</span>
              </>
            )}
          </div>

          <button className="btn-secondary" onClick={handleManualCheckpoint}>
            <Save size={15} />
            <span>Save Checkpoint</span>
          </button>
        </div>
      </div>

      {restoredNotice && (
        <div className="banner success">
          <BookmarkCheck size={16} />
          <span>
            State restored: Stage <strong>{workflowStage}</strong>, cursor at character{' '}
            <strong>{cursorPos.start}</strong>, scroll position{' '}
            <strong>{Math.round(doc.scrollPosition || 0)}px</strong>.
          </span>
        </div>
      )}

      <div className="editor-surface">
        <input
          type="text"
          className="editor-title-input"
          placeholder="Document Title..."
          value={title}
          onChange={handleTitleChange}
        />

        <textarea
          ref={textareaRef}
          className="editor-textarea"
          placeholder="Start writing here... Your text, cursor position, scroll position, and workflow stage are captured automatically even if you go offline or close the browser."
          value={content}
          onChange={handleContentChange}
          onKeyUp={captureCursorAndScroll}
          onClick={captureCursorAndScroll}
          onScroll={() => {
            const el = textareaRef.current;
            if (el) {
              debouncedSave({
                title,
                content,
                workflowStage,
                cursorPosition: cursorPos,
                scrollPosition: el.scrollTop,
              });
            }
          }}
        />

        <div className="editor-statusbar">
          <span>{wordCount} words</span>
          <span>{content.length} characters</span>
          <span>Cursor: char {cursorPos.start}</span>
          <span>Scroll: {Math.round(textareaRef.current?.scrollTop || doc.scrollPosition || 0)}px</span>
        </div>
      </div>
    </div>
  );
}
