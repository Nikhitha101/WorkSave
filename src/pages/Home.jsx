import React from 'react';
import Dashboard from '../components/Dashboard';
import SyncStatus from '../components/SyncStatus';
import ActivityHistory from '../components/ActivityHistory';

export default function Home({
  user,
  activeView,
  documents,
  lastActiveDoc,
  isOnline,
  isFirebaseConfigured,
  onCreateDoc,
  onOpenDoc,
  onDeleteDoc,
  onSyncNow,
  onResolveConflict,
  onRestoreSnapshot,
}) {
  if (activeView === 'sync') {
    return (
      <SyncStatus
        isOnline={isOnline}
        isFirebaseConfigured={isFirebaseConfigured}
        documents={documents}
        onSyncNow={onSyncNow}
        onOpenDoc={onOpenDoc}
        onResolveConflict={onResolveConflict}
      />
    );
  }

  if (activeView === 'history') {
    return (
      <ActivityHistory
        userId={user.uid}
        onRestoreSnapshot={onRestoreSnapshot}
      />
    );
  }

  return (
    <Dashboard
      documents={documents}
      lastActiveDoc={lastActiveDoc}
      onCreateDoc={onCreateDoc}
      onOpenDoc={onOpenDoc}
      onDeleteDoc={onDeleteDoc}
    />
  );
}
