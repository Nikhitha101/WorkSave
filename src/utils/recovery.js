import { collection, getDocs, query, where } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import {
  clearDocFromSyncQueue,
  getAllDocsLocal,
  getDocLocal,
  getSyncQueue,
  saveDocLocal,
} from './db';
import { saveDocumentState } from './autosave';

const LAST_DOC_KEY = 'worksave_last_active_doc_id';

export function setLastActiveDocId(docId) {
  if (docId) {
    localStorage.setItem(LAST_DOC_KEY, docId);
  } else {
    localStorage.removeItem(LAST_DOC_KEY);
  }
}

export function getLastActiveDocId() {
  return localStorage.getItem(LAST_DOC_KEY);
}

/**
 * Fetches all documents for a user, merging Cloud Firestore + local IndexedDB
 * so cross-device updates and offline edits are both visible.
 */
export async function loadUserDocuments(userId) {
  const localDocs = await getAllDocsLocal(userId);
  const mergedMap = new Map(localDocs.map((d) => [d.id, d]));

  if (navigator.onLine && isFirebaseConfigured && db && userId) {
    try {
      const q = query(collection(db, 'documents'), where('userId', '==', userId));
      const snap = await getDocs(q);
      for (const docSnap of snap.docs) {
        const cloud = docSnap.data();
        const local = mergedMap.get(cloud.id);
        if (!local) {
          await saveDocLocal({ ...cloud, baseVersion: cloud.version, syncStatus: 'synced' });
          mergedMap.set(cloud.id, cloud);
        } else if (cloud.updatedAt > local.updatedAt && local.syncStatus !== 'offline-queued') {
          await saveDocLocal({ ...cloud, baseVersion: cloud.version, syncStatus: 'synced' });
          mergedMap.set(cloud.id, cloud);
        }
      }
    } catch (err) {
      console.warn('Could not fetch cloud documents, using local cache:', err);
    }
  }

  return Array.from(mergedMap.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

/**
 * Flushes all queued offline documents when internet connectivity returns.
 */
export async function flushSyncQueue() {
  if (!navigator.onLine) return { synced: 0, conflicts: [] };
  const queue = getSyncQueue();
  let synced = 0;
  const conflicts = [];

  for (const docId of queue) {
    const localDoc = await getDocLocal(docId);
    if (!localDoc) {
      clearDocFromSyncQueue(docId);
      continue;
    }
    const res = await saveDocumentState(localDoc, { snapshotReason: 'Offline Queue Synced' });
    if (res.status === 'synced' || res.status === 'synced-local') {
      synced += 1;
    } else if (res.status === 'conflict') {
      conflicts.push({ localDoc: res.doc, cloudDoc: res.cloudDoc });
    }
  }

  return { synced, conflicts };
}

export function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Never';
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleString();
}
