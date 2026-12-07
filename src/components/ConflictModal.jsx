import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { formatRelativeTime } from '../utils/recovery';

export default function ConflictModal({ localDoc, cloudDoc, onResolve, onClose }) {
  if (!localDoc || !cloudDoc) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title">
            <AlertTriangle size={20} className="danger-text" />
            <h2>Cross-Device Conflict Detected</h2>
          </div>
          <button className="btn-ghost" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <p className="subtitle">
          <strong>{localDoc.title || 'Untitled Document'}</strong> was modified on another device while
          this device had unsynced changes. Choose which version to keep:
        </p>

        <div className="conflict-grid">
          <div className="conflict-box">
            <div className="conflict-box-header">
              <strong>This Device (Local)</strong>
              <span>{formatRelativeTime(localDoc.updatedAt)}</span>
            </div>
            <pre className="conflict-preview">{localDoc.content || '(Empty)'}</pre>
            <button className="btn-primary full-width" onClick={() => onResolve('local')}>
              Keep This Device&apos;s Version
            </button>
          </div>

          <div className="conflict-box">
            <div className="conflict-box-header">
              <strong>Other Device (Cloud)</strong>
              <span>{formatRelativeTime(cloudDoc.updatedAt)}</span>
            </div>
            <pre className="conflict-preview">{cloudDoc.content || '(Empty)'}</pre>
            <button className="btn-secondary full-width" onClick={() => onResolve('cloud')}>
              Keep Cloud Version
            </button>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-outline full-width" onClick={() => onResolve('merge')}>
            Merge Both Versions (Keep Everything)
          </button>
        </div>
      </div>
    </div>
  );
}
