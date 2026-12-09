import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AppLanguage,
  DocumentComment,
  DocumentVersion,
  OfficeDocument,
  SupportTicketItem,
} from '../types';

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number') return ts;
  return Date.now();
}

function clampString(val: string, max: number, fallback = 'Untitled'): string {
  const s = (val || '').trim();
  if (!s) return fallback.slice(0, max);
  return s.slice(0, max);
}

function sanitizeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export async function ensureUserProfile(user: User, preferredLang: AppLanguage): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: clampString(user.displayName || user.email || 'Người dùng', 100),
        email: clampString(user.email || 'user@vinaoffice.vn', 160),
        photoURL: (user.photoURL || '').slice(0, 500),
        preferredLang,
        plan: 'free',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: clampString(user.displayName || user.email || 'Người dùng', 100),
        photoURL: (user.photoURL || '').slice(0, 500),
        preferredLang,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserDocuments(
  user: User,
  onDocs: (docs: OfficeDocument[]) => void
): () => void {
  const ownedMap = new Map<string, OfficeDocument>();
  const sharedMap = new Map<string, OfficeDocument>();

  const emitMerged = () => {
    const merged = new Map<string, OfficeDocument>();
    for (const [k, v] of sharedMap) merged.set(k, v);
    for (const [k, v] of ownedMap) merged.set(k, v);
    const sorted = Array.from(merged.values()).sort((a, b) => b.updatedAt - a.updatedAt);
    onDocs(sorted);
  };

  const mapSnap = (id: string, data: Record<string, unknown>): OfficeDocument => ({
    id,
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'Chủ sở hữu'),
    title: String(data.title || 'Tài liệu'),
    type: (data.type as OfficeDocument['type']) || 'word',
    folder: String(data.folder || 'Chung'),
    starred: Boolean(data.starred),
    confidential: Boolean(data.confidential),
    shareMode: (data.shareMode as OfficeDocument['shareMode']) || 'private',
    collaboratorEmails: Array.isArray(data.collaboratorEmails)
      ? (data.collaboratorEmails as string[]).slice(0, 20)
      : [],
    payload: data.payload as OfficeDocument['payload'],
    lastEditedBy: String(data.lastEditedBy || ''),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
    isCloudSynced: true,
  });

  const qOwned = query(
    collection(db, 'documents'),
    where('ownerId', '==', user.uid),
    limit(40)
  );
  const unsubOwned = onSnapshot(
    qOwned,
    (snap) => {
      ownedMap.clear();
      snap.forEach((d) => ownedMap.set(d.id, mapSnap(d.id, d.data() as Record<string, unknown>)));
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'documents');
    }
  );

  let unsubShared: (() => void) | null = null;
  if (user.email && user.emailVerified) {
    const qShared = query(
      collection(db, 'documents'),
      where('collaboratorEmails', 'array-contains', user.email.toLowerCase()),
      limit(40)
    );
    unsubShared = onSnapshot(
      qShared,
      (snap) => {
        sharedMap.clear();
        snap.forEach((d) => sharedMap.set(d.id, mapSnap(d.id, d.data() as Record<string, unknown>)));
        emitMerged();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'documents');
      }
    );
  }

  return () => {
    unsubOwned();
    unsubShared?.();
  };
}

export async function fetchSharedDocumentById(docId: string): Promise<OfficeDocument | null> {
  const safeId = sanitizeId(docId);
  const path = `documents/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'documents', safeId));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      id: snap.id,
      ownerId: String(data.ownerId || ''),
      ownerName: String(data.ownerName || 'Chủ sở hữu'),
      title: String(data.title || 'Tài liệu'),
      type: (data.type as OfficeDocument['type']) || 'word',
      folder: String(data.folder || 'Chung'),
      starred: Boolean(data.starred),
      confidential: Boolean(data.confidential),
      shareMode: (data.shareMode as OfficeDocument['shareMode']) || 'private',
      collaboratorEmails: Array.isArray(data.collaboratorEmails)
        ? (data.collaboratorEmails as string[]).slice(0, 20)
        : [],
      payload: data.payload as OfficeDocument['payload'],
      lastEditedBy: String(data.lastEditedBy || ''),
      createdAt: toMillis(data.createdAt),
      updatedAt: toMillis(data.updatedAt),
      isCloudSynced: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createCloudDocument(docItem: OfficeDocument, user: User): Promise<void> {
  const safeId = sanitizeId(docItem.id);
  const path = `documents/${safeId}`;
  try {
    await setDoc(doc(db, 'documents', safeId), {
      ownerId: user.uid,
      ownerName: clampString(user.displayName || user.email || 'Người dùng', 100),
      title: clampString(docItem.title, 200, 'Tài liệu mới'),
      type: docItem.type,
      folder: clampString(docItem.folder || 'Chung', 60, 'Chung'),
      starred: Boolean(docItem.starred),
      confidential: Boolean(docItem.confidential),
      shareMode: docItem.shareMode || 'private',
      collaboratorEmails: (docItem.collaboratorEmails || [])
        .map((e) => e.trim().toLowerCase().slice(0, 160))
        .filter((e) => e.length >= 3)
        .slice(0, 20),
      payload: docItem.payload,
      lastEditedBy: clampString(user.displayName || user.email || 'Người dùng', 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudDocument(
  docItem: OfficeDocument,
  user: User,
  isOwner: boolean
): Promise<void> {
  const safeId = sanitizeId(docItem.id);
  const path = `documents/${safeId}`;
  try {
    const ref = doc(db, 'documents', safeId);
    if (isOwner) {
      await updateDoc(ref, {
        title: clampString(docItem.title, 200, 'Tài liệu'),
        folder: clampString(docItem.folder || 'Chung', 60, 'Chung'),
        starred: Boolean(docItem.starred),
        confidential: Boolean(docItem.confidential),
        shareMode: docItem.shareMode,
        collaboratorEmails: (docItem.collaboratorEmails || [])
          .map((e) => e.trim().toLowerCase().slice(0, 160))
          .filter((e) => e.length >= 3)
          .slice(0, 20),
        payload: docItem.payload,
        lastEditedBy: clampString(user.displayName || user.email || 'Người dùng', 100),
        updatedAt: serverTimestamp(),
      });
    } else {
      // Tier 2 Collaborator content-only update matching Firestore Security Rules
      await updateDoc(ref, {
        title: clampString(docItem.title, 200, 'Tài liệu'),
        payload: docItem.payload,
        lastEditedBy: clampString(user.displayName || user.email || 'Cộng tác viên', 100),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudDocument(docId: string): Promise<void> {
  const safeId = sanitizeId(docId);
  const path = `documents/${safeId}`;
  try {
    await deleteDoc(doc(db, 'documents', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeDocComments(
  docId: string,
  onComments: (comments: DocumentComment[]) => void
): () => void {
  const safeId = sanitizeId(docId);
  const path = `documents/${safeId}/comments`;
  const q = query(collection(db, 'documents', safeId, 'comments'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: DocumentComment[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        list.push({
          id: d.id,
          docId: safeId,
          authorId: String(data.authorId || ''),
          authorName: String(data.authorName || ''),
          text: String(data.text || ''),
          resolved: Boolean(data.resolved),
          createdAt: toMillis(data.createdAt),
        });
      });
      list.sort((a, b) => b.createdAt - a.createdAt);
      onComments(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addCloudComment(docId: string, user: User, text: string): Promise<void> {
  const safeId = sanitizeId(docId);
  const cid = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `documents/${safeId}/comments/${cid}`;
  try {
    await setDoc(doc(db, 'documents', safeId, 'comments', cid), {
      docId: safeId,
      authorId: user.uid,
      authorName: clampString(user.displayName || user.email || 'Thành viên', 100),
      text: clampString(text, 2000),
      resolved: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleCloudComment(docId: string, commentId: string, resolved: boolean): Promise<void> {
  const safeId = sanitizeId(docId);
  const path = `documents/${safeId}/comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'documents', safeId, 'comments', commentId), { resolved });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudComment(docId: string, commentId: string): Promise<void> {
  const safeId = sanitizeId(docId);
  const path = `documents/${safeId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'documents', safeId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCloudVersions(docId: string): Promise<DocumentVersion[]> {
  const safeId = sanitizeId(docId);
  const path = `documents/${safeId}/versions`;
  try {
    const snap = await getDocs(query(collection(db, 'documents', safeId, 'versions'), limit(30)));
    const list: DocumentVersion[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      list.push({
        id: d.id,
        docId: safeId,
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || ''),
        label: String(data.label || ''),
        payload: data.payload as DocumentVersion['payload'],
        createdAt: toMillis(data.createdAt),
      });
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudVersion(
  docId: string,
  user: User,
  label: string,
  payload: OfficeDocument['payload']
): Promise<void> {
  const safeId = sanitizeId(docId);
  const vid = `ver_${Date.now()}`;
  const path = `documents/${safeId}/versions/${vid}`;
  try {
    await setDoc(doc(db, 'documents', safeId, 'versions', vid), {
      docId: safeId,
      authorId: user.uid,
      authorName: clampString(user.displayName || user.email || 'Thành viên', 100),
      label: clampString(label, 120, 'Snapshot'),
      payload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createCloudSupportTicket(
  user: User,
  subject: string,
  message: string,
  priority: 'normal' | 'high' | 'urgent'
): Promise<SupportTicketItem> {
  const tid = `tkt_${Date.now()}`;
  const path = `supportTickets/${tid}`;
  try {
    await setDoc(doc(db, 'supportTickets', tid), {
      userId: user.uid,
      userName: clampString(user.displayName || user.email || 'Khách hàng', 100),
      subject: clampString(subject, 200),
      message: clampString(message, 4000),
      priority,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: tid,
      subject,
      message,
      priority,
      status: 'open',
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadCloudSupportTickets(user: User): Promise<SupportTicketItem[]> {
  const path = 'supportTickets';
  try {
    const snap = await getDocs(
      query(collection(db, 'supportTickets'), where('userId', '==', user.uid), limit(20))
    );
    const list: SupportTicketItem[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      list.push({
        id: d.id,
        subject: String(data.subject || ''),
        message: String(data.message || ''),
        priority: (data.priority as SupportTicketItem['priority']) || 'normal',
        status: (data.status as SupportTicketItem['status']) || 'open',
        createdAt: toMillis(data.createdAt),
      });
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
