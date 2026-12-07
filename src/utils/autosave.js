import { doc as firestoreDoc, getDoc, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import {
  addHistorySnapshot,
  clearDocFromSyncQueue,
  getDeviceId,
  getDeviceLabel,
  queueDocForSync,
  saveDocLocal,
} from './db';

/**
 * Saves document state locally (LocalStorage + IndexedDB) immediately,
 * and pushes to Cloud Firestore when online & Firebase is configured.
 * Detects version conflicts if another device updated the cloud document.
 */
export async function saveDocumentState(docState, { forceOverwrite = false, snapshotReason = null } = {}) {
  const now = Date.now();
  const deviceId = getDeviceId();
  const deviceLabel = getDeviceLabel();

  const updatedDoc = {
    ...docState,
    updatedAt: now,
    deviceId,
    deviceLabel,
    version: (docState.version || 0) + 1,
    baseVersion: docState.baseVersion ?? docState.version ?? 0,
    syncStatus: navigator.onLine ? 'syncing' : 'offline-queued',
  };

  // 1. Always save locally first so zero work is lost
  await saveDocLocal(updatedDoc);

  if (snapshotReason) {
    await addHistorySnapshot(updatedDoc, snapshotReason);
  }

  // 2. If offline, queue for later synchronization
  if (!navigator.onLine) {
    queueDocForSync(updatedDoc.id);
    return { status: 'offline-queued', doc: updatedDoc };
  }

  // 3. If Firebase is not configured, run in Local-First Demo mode
  if (!isFirebaseConfigured || !db) {
    const syncedLocal = { ...updatedDoc, syncStatus: 'synced-local', baseVersion: updatedDoc.version };
    await saveDocLocal(syncedLocal);
    clearDocFromSyncQueue(updatedDoc.id);
    return { status: 'synced-local', doc: syncedLocal };
  }

  // 4. Push to Cloud Firestore with conflict detection
  try {
    const ref = firestoreDoc(db, 'documents', updatedDoc.id);
    if (!forceOverwrite) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const cloud = snap.data();
        if (
          cloud.version > (docState.baseVersion ?? 0) &&
          cloud.deviceId &&
          cloud.deviceId !== deviceId
        ) {
          queueDocForSync(updatedDoc.id);
          const conflictedDoc = { ...updatedDoc, syncStatus: 'conflict' };
          await saveDocLocal(conflictedDoc);
          return {
            status: 'conflict',
            doc: conflictedDoc,
            cloudDoc: cloud,
          };
        }
      }
    }

    const cloudPayload = {
      ...updatedDoc,
      baseVersion: updatedDoc.version,
      syncStatus: 'synced',
    };
    await setDoc(ref, cloudPayload, { merge: true });
    await saveDocLocal(cloudPayload);
    clearDocFromSyncQueue(updatedDoc.id);

    return { status: 'synced', doc: cloudPayload };
  } catch (err) {
    console.warn('Cloud sync failed, queued locally:', err);
    queueDocForSync(updatedDoc.id);
    const queuedDoc = { ...updatedDoc, syncStatus: 'offline-queued' };
    await saveDocLocal(queuedDoc);
    return { status: 'offline-queued', doc: queuedDoc, error: err.message };
  }
}

export function createDebounce(fn, delayMs = 700) {
  let timer = null;
  return (...args) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delayMs);
  };
}
