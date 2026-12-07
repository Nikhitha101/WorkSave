// LocalStorage + IndexedDB persistence layer for WorkSave

const DB_NAME = 'worksave_db';
const DB_VERSION = 1;
const STORE_DOCS = 'documents';
const STORE_HISTORY = 'history';

const DEVICE_ID_KEY = 'worksave_device_id';
const DEMO_USER_KEY = 'worksave_demo_user';
const SYNC_QUEUE_KEY = 'worksave_sync_queue';

export function getDeviceId() {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = 'dev_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function getDeviceLabel() {
  const ua = navigator.userAgent || '';
  if (/Mobile|Android|iPhone/i.test(ua)) return 'Mobile Browser';
  if (/Mac/i.test(ua)) return 'MacBook Browser';
  if (/Windows/i.test(ua)) return 'Windows Browser';
  return 'Web Browser';
}

export function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const database = req.result;
      if (!database.objectStoreNames.contains(STORE_DOCS)) {
        database.createObjectStore(STORE_DOCS, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(STORE_HISTORY)) {
        const hist = database.createObjectStore(STORE_HISTORY, { keyPath: 'snapshotId' });
        hist.createIndex('docId', 'docId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDocLocal(doc) {
  // Save in LocalStorage for instant synchronous recovery
  try {
    localStorage.setItem(`worksave_doc_${doc.id}`, JSON.stringify(doc));
  } catch {
    // Ignore quota errors on LocalStorage; IndexedDB handles larger payloads
  }

  // Save in IndexedDB for durable offline storage
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_DOCS, 'readwrite');
    tx.objectStore(STORE_DOCS).put(doc);
    tx.oncomplete = () => resolve(doc);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getDocLocal(docId) {
  const database = await openDB();
  const idbDoc = await new Promise((resolve) => {
    const tx = database.transaction(STORE_DOCS, 'readonly');
    const req = tx.objectStore(STORE_DOCS).get(docId);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => resolve(null);
  });
  if (idbDoc) return idbDoc;

  const raw = localStorage.getItem(`worksave_doc_${docId}`);
  return raw ? JSON.parse(raw) : null;
}

export async function getAllDocsLocal(userId) {
  const database = await openDB();
  return new Promise((resolve) => {
    const tx = database.transaction(STORE_DOCS, 'readonly');
    const req = tx.objectStore(STORE_DOCS).getAll();
    req.onsuccess = () => {
      const all = (req.result || []).filter((d) => !userId || d.userId === userId);
      all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      resolve(all);
    };
    req.onerror = () => resolve([]);
  });
}

export async function deleteDocLocal(docId) {
  localStorage.removeItem(`worksave_doc_${docId}`);
  const database = await openDB();
  return new Promise((resolve) => {
    const tx = database.transaction(STORE_DOCS, 'readwrite');
    tx.objectStore(STORE_DOCS).delete(docId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function addHistorySnapshot(doc, reason = 'Auto-save') {
  const snapshot = {
    snapshotId: `${doc.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    docId: doc.id,
    userId: doc.userId,
    title: doc.title,
    content: doc.content,
    workflowStage: doc.workflowStage,
    cursorPosition: doc.cursorPosition,
    scrollPosition: doc.scrollPosition,
    version: doc.version,
    deviceLabel: doc.deviceLabel || getDeviceLabel(),
    reason,
    savedAt: Date.now(),
  };

  const database = await openDB();
  return new Promise((resolve) => {
    const tx = database.transaction(STORE_HISTORY, 'readwrite');
    tx.objectStore(STORE_HISTORY).put(snapshot);
    tx.oncomplete = () => resolve(snapshot);
    tx.onerror = () => resolve(snapshot);
  });
}

export async function getHistoryForDoc(docId) {
  const database = await openDB();
  return new Promise((resolve) => {
    const tx = database.transaction(STORE_HISTORY, 'readonly');
    const index = tx.objectStore(STORE_HISTORY).index('docId');
    const req = index.getAll(docId);
    req.onsuccess = () => {
      const list = req.result || [];
      list.sort((a, b) => b.savedAt - a.savedAt);
      resolve(list.slice(0, 30));
    };
    req.onerror = () => resolve([]);
  });
}

export async function getAllHistory(userId) {
  const database = await openDB();
  return new Promise((resolve) => {
    const tx = database.transaction(STORE_HISTORY, 'readonly');
    const req = tx.objectStore(STORE_HISTORY).getAll();
    req.onsuccess = () => {
      const list = (req.result || []).filter((s) => !userId || s.userId === userId);
      list.sort((a, b) => b.savedAt - a.savedAt);
      resolve(list.slice(0, 50));
    };
    req.onerror = () => resolve([]);
  });
}

export function getSyncQueue() {
  try {
    return JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || '[]');
  } catch {
    return [];
  }
}

export function queueDocForSync(docId) {
  const queue = getSyncQueue();
  if (!queue.includes(docId)) {
    queue.push(docId);
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
  }
  return queue;
}

export function clearDocFromSyncQueue(docId) {
  const queue = getSyncQueue().filter((id) => id !== docId);
  localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
  return queue;
}

export function getDemoUser() {
  try {
    const raw = localStorage.getItem(DEMO_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setDemoUser(user) {
  if (user) {
    localStorage.setItem(DEMO_USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(DEMO_USER_KEY);
  }
}
