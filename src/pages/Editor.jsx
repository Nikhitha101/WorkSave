import React from 'react';
import DocumentEditor from '../components/DocumentEditor';

export default function Editor({
  doc,
  isOnline,
  onBack,
  onDocUpdated,
  onConflictDetected,
}) {
  if (!doc) return null;

  return (
    <DocumentEditor
      doc={doc}
      isOnline={isOnline}
      onBack={onBack}
      onDocUpdated={onDocUpdated}
      onConflictDetected={onConflictDetected}
    />
  );
}
