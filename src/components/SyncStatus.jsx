import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Cloud, CloudOff, RefreshCw, Smartphone } from 'lucide-react';
import { getDeviceId, getDeviceLabel, getSyncQueue } from '../utils/db';
import { formatRelativeTime } from '../utils/recovery';

export default function SyncStatus({
  isOnline,
  isFirebaseConfigured,
  documents,
  onSyncNow,
  onOpenDoc,
  onResolveConflict,
}) {
  const [syncing, setSyncing] = useState(false);
  const [lastSyncMsg, setLastSyncMsg] = useState('');
  const queue = getSyncQueue();
  const conflictedDocs = documents.filter((d) => d.syncStatus === 'conflict');
  const queuedDocs = documents.filter((d) => queue.includes(d.id) || d.syncStatus === 'offline-queued');

  const handleManualSync = async () => {
    setSyncing(true);
    setLastSyncMsg('');
    const result = await onSyncNow();
    setSyncing(false);
    if (result?.conflicts?.length > 0) {
      setLastSyncMsg(`Synced ${result.synced} document(s). ${result.conflicts.length} conflict(s) need review.`);
    } else {
      setLastSyncMsg(`Synchronized ${result?.synced ?? 0} queued document(s) successfully.`);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Sync & Recovery Center</h1>
          <p className="subtitle">
            Monitor connectivity, queued offline edits, and cross-device synchronization.
          </p>
        </div>
        <button
          className="btn-primary"
          onClick={handleManualSync}
          disabled={!isOnline || syncing}
        >
          <RefreshCw size={16} className={syncing ? 'spin' : ''} />
          <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
        </button>
      </div>

      {lastSyncMsg && (
        <div className="banner info">
          <CheckCircle2 size={18} />
          <span>{lastSyncMsg}</span>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className={`stat-icon ${isOnline ? 'green' : 'amber'}`}>
            {isOnline ? <Cloud size={22} /> : <CloudOff size={22} />}
          </div>
          <div>
            <div className="stat-label">Connection Status</div>
            <div className="stat-value">{isOnline ? 'Online' : 'Offline'}</div>
            <div className="stat-hint">
              {isOnline
                ? isFirebaseConfigured
                  ? 'Connected to Cloud Firestore'
                  : 'Local-First Mode (Add .env for Firebase Cloud)'
                : 'Changes are saved safely to IndexedDB & LocalStorage'}
            </div>
          </div>
        </div>

        <div className="stat-card">
          <div className={`stat-icon ${queuedDocs.length > 0 ? 'amber' : 'blue'}`}>
            <RefreshCw size={22} />
          </div>
          <div>
            <div className="stat-label">Queued Offline Changes</div>
            <div className="stat-value">{queuedDocs.length}</div>
            <div className="stat-hint">Automatically syncs when internet returns</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon purple">
            <Smartphone size={22} />
          </div>
          <div>
            <div className="stat-label">Current Device</div>
            <div className="stat-value">{getDeviceLabel()}</div>
            <div className="stat-hint">ID: {getDeviceId().slice(0, 16)}...</div>
          </div>
        </div>
      </div>

      {conflictedDocs.length > 0 && (
        <section className="card-section">
          <h2 className="section-title danger-text">
            <AlertTriangle size={18} />
            <span>Conflicts Detected ({conflictedDocs.length})</span>
          </h2>
          <div className="doc-list">
            {conflictedDocs.map((doc) => (
              <div key={doc.id} className="doc-row conflict-row">
                <div>
                  <strong>{doc.title || 'Untitled Document'}</strong>
                  <div className="doc-meta">
                    Edited on another device while offline • Updated {formatRelativeTime(doc.updatedAt)}
                  </div>
                </div>
                <button className="btn-warning" onClick={() => onResolveConflict(doc)}>
                  Resolve Conflict
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card-section">
        <h2 className="section-title">Document Sync Status</h2>
        {documents.length === 0 ? (
          <p className="empty-text">No documents yet. Create one from the Dashboard.</p>
        ) : (
          <div className="doc-list">
            {documents.map((doc) => (
              <div key={doc.id} className="doc-row">
                <div>
                  <strong>{doc.title || 'Untitled Document'}</strong>
                  <div className="doc-meta">
                    Stage: {doc.workflowStage || 'Drafting'} • Cursor: char {doc.cursorPosition?.start ?? 0} •
                    Last saved {formatRelativeTime(doc.updatedAt)}
                  </div>
                </div>
                <div className="doc-row-actions">
                  <span className={`badge ${doc.syncStatus || 'synced'}`}>
                    {doc.syncStatus === 'offline-queued'
                      ? 'Queued Offline'
                      : doc.syncStatus === 'conflict'
                      ? 'Conflict'
                      : 'Synced'}
                  </span>
                  <button className="btn-secondary" onClick={() => onOpenDoc(doc.id)}>
                    Resume
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
