import React from 'react';
import { ArrowRight, FileText, Plus, Sparkles, Trash2 } from 'lucide-react';
import { formatRelativeTime } from '../utils/recovery';

export default function Dashboard({
  documents,
  lastActiveDoc,
  onCreateDoc,
  onOpenDoc,
  onDeleteDoc,
}) {
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Your Workspace</h1>
          <p className="subtitle">
            Never lose your work. Every keystroke, cursor position, and workflow stage is preserved.
          </p>
        </div>
        <button className="btn-primary" onClick={onCreateDoc}>
          <Plus size={18} />
          <span>New Document</span>
        </button>
      </div>

      {lastActiveDoc && (
        <div className="resume-banner">
          <div className="resume-banner-content">
            <div className="resume-tag">
              <Sparkles size={14} />
              <span>Unfinished Work Ready to Resume</span>
            </div>
            <h2>{lastActiveDoc.title || 'Untitled Document'}</h2>
            <p>
              Stage: <strong>{lastActiveDoc.workflowStage || 'Drafting'}</strong> • Cursor at character{' '}
              <strong>{lastActiveDoc.cursorPosition?.start ?? 0}</strong> • Last saved{' '}
              <strong>{formatRelativeTime(lastActiveDoc.updatedAt)}</strong>
            </p>
          </div>
          <button className="btn-primary" onClick={() => onOpenDoc(lastActiveDoc.id)}>
            <span>Resume Where You Left Off</span>
            <ArrowRight size={16} />
          </button>
        </div>
      )}

      <section className="card-section">
        <div className="section-header-row">
          <h2 className="section-title">Saved Documents ({documents.length})</h2>
        </div>

        {documents.length === 0 ? (
          <div className="empty-state">
            <FileText size={40} />
            <h3>No documents yet</h3>
            <p>Create your first document to test real-time auto-save, offline recovery, and sync.</p>
            <button className="btn-primary" onClick={onCreateDoc}>
              <Plus size={16} />
              <span>Create Document</span>
            </button>
          </div>
        ) : (
          <div className="doc-grid">
            {documents.map((doc) => {
              const words = doc.content?.trim() ? doc.content.trim().split(/\s+/).length : 0;
              return (
                <div key={doc.id} className="doc-card" onClick={() => onOpenDoc(doc.id)}>
                  <div className="doc-card-top">
                    <span className="badge stage">{doc.workflowStage || 'Drafting'}</span>
                    <span className={`badge ${doc.syncStatus || 'synced'}`}>
                      {doc.syncStatus === 'offline-queued'
                        ? 'Offline Queued'
                        : doc.syncStatus === 'conflict'
                        ? 'Conflict'
                        : 'Synced'}
                    </span>
                  </div>

                  <h3 className="doc-card-title">{doc.title || 'Untitled Document'}</h3>
                  <p className="doc-card-excerpt">
                    {doc.content
                      ? doc.content.slice(0, 120) + (doc.content.length > 120 ? '...' : '')
                      : 'Start typing to capture your progress automatically...'}
                  </p>

                  <div className="doc-card-footer">
                    <span className="doc-meta">
                      {words} words • {formatRelativeTime(doc.updatedAt)}
                    </span>
                    <button
                      className="btn-icon-danger"
                      title="Delete document"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteDoc(doc.id);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
