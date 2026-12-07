import React, { useEffect, useState } from 'react';
import { Clock, RotateCcw } from 'lucide-react';
import { getAllHistory } from '../utils/db';
import { formatRelativeTime } from '../utils/recovery';

export default function ActivityHistory({ userId, onRestoreSnapshot }) {
  const [snapshots, setSnapshots] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getAllHistory(userId).then((list) => {
      if (active) {
        setSnapshots(list);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [userId]);

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1>Activity & Version History</h1>
          <p className="subtitle">
            View previous saves across sessions and restore any earlier version with one click.
          </p>
        </div>
      </div>

      <section className="card-section">
        {loading ? (
          <p className="empty-text">Loading activity history...</p>
        ) : snapshots.length === 0 ? (
          <p className="empty-text">
            No saved snapshots yet. Start editing a document to record automatic checkpoints.
          </p>
        ) : (
          <div className="history-list">
            {snapshots.map((snap) => (
              <div key={snap.snapshotId} className="history-row">
                <div className="history-main">
                  <div className="history-title">
                    <Clock size={15} />
                    <strong>{snap.title || 'Untitled Document'}</strong>
                    <span className="badge neutral">{snap.reason}</span>
                    <span className="badge stage">{snap.workflowStage || 'Drafting'}</span>
                  </div>
                  <div className="doc-meta">
                    Saved {formatRelativeTime(snap.savedAt)} ({new Date(snap.savedAt).toLocaleTimeString()}) •{' '}
                    {snap.deviceLabel} • Cursor pos: {snap.cursorPosition?.start ?? 0}
                  </div>
                  <p className="history-preview">
                    {snap.content ? snap.content.slice(0, 140) : '(Empty document)'}
                    {snap.content && snap.content.length > 140 ? '...' : ''}
                  </p>
                </div>
                <button
                  className="btn-secondary"
                  onClick={() => onRestoreSnapshot(snap)}
                >
                  <RotateCcw size={15} />
                  <span>Restore Version</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
