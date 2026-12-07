import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { deleteDoc, doc as firestoreDoc, getDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './firebase/config';
import {
  clearDocFromSyncQueue,
  deleteDocLocal,
  getDemoUser,
  getDeviceId,
  getDeviceLabel,
  getSyncQueue,
  setDemoUser,
} from './utils/db';
import { saveDocumentState } from './utils/autosave';
import {
  flushSyncQueue,
  getLastActiveDocId,
  loadUserDocuments,
  setLastActiveDocId,
} from './utils/recovery';
import Navbar from './components/Navbar';
import ConflictModal from './components/ConflictModal';
import Login from './pages/Login';
import Home from './pages/Home';
import Editor from './pages/Editor';

export default function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [activeDocId, setActiveDocId] = useState(null);
  const [activeView, setActiveView] = useState('dashboard'); // 'dashboard' | 'sync' | 'history'
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [queuedCount, setQueuedCount] = useState(getSyncQueue().length);
  const [conflictPair, setConflictPair] = useState(null);

  // 1. Initialize Auth (Firebase or Local Demo Mode)
  useEffect(() => {
    if (isFirebaseConfigured && auth) {
      const unsub = onAuthStateChanged(auth, (fbUser) => {
        if (fbUser) {
          setUser({ uid: fbUser.uid, email: fbUser.email });
        } else {
          setUser(null);
        }
        setAuthReady(true);
      });
      return () => unsub();
    } else {
      setUser(getDemoUser());
      setAuthReady(true);
    }
  }, []);

  const refreshDocuments = useCallback(async (uid) => {
    if (!uid) return;
    const docs = await loadUserDocuments(uid);
    setDocuments(docs);
    setQueuedCount(getSyncQueue().length);
  }, []);

  // 2. Load documents & restore last active session when user logs in
  useEffect(() => {
    if (!user?.uid) {
      setDocuments([]);
      setActiveDocId(null);
      return;
    }

    refreshDocuments(user.uid).then(() => {
      const lastId = getLastActiveDocId();
      if (lastId) {
        setActiveDocId(lastId);
      }
    });
  }, [user?.uid, refreshDocuments]);

  // 3. Online/Offline detection + automatic sync on reconnect
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      const res = await flushSyncQueue();
      setQueuedCount(getSyncQueue().length);
      if (user?.uid) {
        await refreshDocuments(user.uid);
      }
      if (res.conflicts.length > 0) {
        setConflictPair(res.conflicts[0]);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user?.uid, refreshDocuments]);

  const handleCreateDoc = async () => {
    if (!user) return;
    const newDoc = {
      id: 'doc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      userId: user.uid,
      title: 'Untitled Document',
      content: '',
      workflowStage: 'Brainstorming',
      cursorPosition: { start: 0, end: 0 },
      scrollPosition: 0,
      version: 0,
      baseVersion: 0,
      deviceId: getDeviceId(),
      deviceLabel: getDeviceLabel(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const res = await saveDocumentState(newDoc, { snapshotReason: 'Document Created' });
    setDocuments((prev) => [res.doc, ...prev]);
    setQueuedCount(getSyncQueue().length);
    setActiveDocId(res.doc.id);
    setLastActiveDocId(res.doc.id);
  };

  const handleOpenDoc = (docId) => {
    setActiveDocId(docId);
    setLastActiveDocId(docId);
  };

  const handleBackToDashboard = () => {
    setActiveDocId(null);
    setLastActiveDocId(null);
    if (user?.uid) refreshDocuments(user.uid);
  };

  const handleDocUpdated = (updatedDoc) => {
    setDocuments((prev) => {
      const exists = prev.some((d) => d.id === updatedDoc.id);
      if (!exists) return [updatedDoc, ...prev];
      return prev
        .map((d) => (d.id === updatedDoc.id ? updatedDoc : d))
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    });
    setQueuedCount(getSyncQueue().length);
  };

  const handleDeleteDoc = async (docId) => {
    await deleteDocLocal(docId);
    clearDocFromSyncQueue(docId);
    if (isFirebaseConfigured && db && navigator.onLine) {
      try {
        await deleteDoc(firestoreDoc(db, 'documents', docId));
      } catch {
        // Ignore cloud delete error if offline
      }
    }
    if (activeDocId === docId) {
      setActiveDocId(null);
      setLastActiveDocId(null);
    }
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    setQueuedCount(getSyncQueue().length);
  };

  const handleSyncNow = async () => {
    const res = await flushSyncQueue();
    setQueuedCount(getSyncQueue().length);
    if (user?.uid) {
      await refreshDocuments(user.uid);
    }
    if (res.conflicts.length > 0) {
      setConflictPair(res.conflicts[0]);
    }
    return res;
  };

  const handleOpenConflictForDoc = async (localDoc) => {
    if (isFirebaseConfigured && db && navigator.onLine) {
      const snap = await getDoc(firestoreDoc(db, 'documents', localDoc.id));
      if (snap.exists()) {
        setConflictPair({ localDoc, cloudDoc: snap.data() });
        return;
      }
    }
    setConflictPair({ localDoc, cloudDoc: { ...localDoc, content: '(Cloud version unavailable offline)' } });
  };

  const handleResolveConflict = async (choice) => {
    if (!conflictPair) return;
    const { localDoc, cloudDoc } = conflictPair;

    let resolvedContent = localDoc.content;
    if (choice === 'cloud') {
      resolvedContent = cloudDoc.content;
    } else if (choice === 'merge') {
      resolvedContent = `${localDoc.content}\n\n--- Merged from other device ---\n\n${cloudDoc.content}`;
    }

    const baseDoc = choice === 'cloud' ? cloudDoc : localDoc;
    const res = await saveDocumentState(
      {
        ...baseDoc,
        content: resolvedContent,
        baseVersion: Math.max(localDoc.version || 0, cloudDoc.version || 0),
        version: Math.max(localDoc.version || 0, cloudDoc.version || 0),
      },
      { forceOverwrite: true, snapshotReason: `Conflict Resolved (${choice})` }
    );

    handleDocUpdated(res.doc);
    setConflictPair(null);
  };

  const handleRestoreSnapshot = async (snapshot) => {
    const existing = documents.find((d) => d.id === snapshot.docId);
    const restored = {
      ...(existing || {
        id: snapshot.docId,
        userId: user.uid,
        createdAt: snapshot.savedAt,
        version: snapshot.version || 1,
      }),
      title: snapshot.title,
      content: snapshot.content,
      workflowStage: snapshot.workflowStage,
      cursorPosition: snapshot.cursorPosition || { start: 0, end: 0 },
      scrollPosition: snapshot.scrollPosition || 0,
    };

    const res = await saveDocumentState(restored, {
      forceOverwrite: true,
      snapshotReason: 'Restored from History',
    });
    handleDocUpdated(res.doc);
    setActiveDocId(res.doc.id);
    setLastActiveDocId(res.doc.id);
    setActiveView('dashboard');
  };

  const handleLogout = async () => {
    setLastActiveDocId(null);
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    } else {
      setDemoUser(null);
      setUser(null);
    }
  };

  if (!authReady) {
    return <div className="loading-screen">Restoring your workspace...</div>;
  }

  if (!user) {
    return <Login onLoginSuccess={(u) => setUser(u)} />;
  }

  const activeDoc = documents.find((d) => d.id === activeDocId) || null;
  const lastActiveDoc = !activeDoc && documents.length > 0 ? documents[0] : null;

  return (
    <div className="app-shell">
      <Navbar
        user={user}
        activeView={activeView}
        onNavigate={(view) => {
          setActiveDocId(null);
          setActiveView(view);
        }}
        isOnline={isOnline}
        queuedCount={queuedCount}
        isFirebaseConfigured={isFirebaseConfigured}
        onLogout={handleLogout}
      />

      <main className="main-content">
        {activeDoc ? (
          <Editor
            doc={activeDoc}
            isOnline={isOnline}
            onBack={handleBackToDashboard}
            onDocUpdated={handleDocUpdated}
            onConflictDetected={(localDoc, cloudDoc) => setConflictPair({ localDoc, cloudDoc })}
          />
        ) : (
          <Home
            user={user}
            activeView={activeView}
            documents={documents}
            lastActiveDoc={lastActiveDoc}
            isOnline={isOnline}
            isFirebaseConfigured={isFirebaseConfigured}
            onCreateDoc={handleCreateDoc}
            onOpenDoc={handleOpenDoc}
            onDeleteDoc={handleDeleteDoc}
            onSyncNow={handleSyncNow}
            onResolveConflict={handleOpenConflictForDoc}
            onRestoreSnapshot={handleRestoreSnapshot}
          />
        )}
      </main>

      {conflictPair && (
        <ConflictModal
          localDoc={conflictPair.localDoc}
          cloudDoc={conflictPair.cloudDoc}
          onResolve={handleResolveConflict}
          onClose={() => setConflictPair(null)}
        />
      )}
    </div>
  );
}
