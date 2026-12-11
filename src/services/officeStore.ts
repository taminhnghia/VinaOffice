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
  AdminMemberRecord,
  AppLanguage,
  CmsConfigData,
  DocumentComment,
  DocumentVersion,
  OfficeDocument,
  SubscriptionPlanId,
  SupportTicketItem,
  TrialLeadItem,
  TrialLeadSource,
  TrialLeadStatus,
  UserAccountProfile,
  UserRole,
} from '../types';

export const SUPER_ADMIN_EMAILS = ['tmn26101980@gmail.com', 'taminhnghia.com@gmail.com'] as const;
export const SUPER_ADMIN_EMAIL = SUPER_ADMIN_EMAILS[0];

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return (SUPER_ADMIN_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}
const MAX_FIRESTORE_PAYLOAD_BYTES = 940_000;

export const DEFAULT_CMS_CONFIG: CmsConfigData = {
  announcementEnabled: false,
  announcementText: '',
  announcementType: 'info',
  studentPriceMonthly: 0,
  basicPriceMonthly: 19000,
  proPriceMonthly: 49000,
  enterprisePriceMonthly: 129000,
  annualDiscountPct: 20,
  supportHotline: '1900 6868 · support@vinaoffice.vn',
  updatedBy: 'System',
  updatedAt: Date.now(),
};

export function normalizePlanId(plan?: string): 'student_free' | 'basic' | 'pro' | 'enterprise' {
  if (plan === 'basic') return 'basic';
  if (plan === 'pro' || plan === 'sme') return 'pro';
  if (plan === 'enterprise') return 'enterprise';
  return 'student_free';
}

export function getPlanDisplayLabel(plan: SubscriptionPlanId | undefined, lang: AppLanguage): string {
  const norm = normalizePlanId(plan);
  if (norm === 'basic') return lang === 'vi' ? 'Gói Cơ bản (19k)' : 'Basic Plan';
  if (norm === 'pro') return lang === 'vi' ? 'Gói Pro' : 'Pro Plan';
  if (norm === 'enterprise') return lang === 'vi' ? 'Gói Doanh nghiệp' : 'Enterprise';
  return lang === 'vi' ? 'Miễn phí HS - SV' : 'Pupil & Student Free';
}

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

/**
 * Recursively strips `undefined`, `NaN`, and `Infinity` values from nested payloads
 * so Firestore SDK NEVER throws "Unsupported field value: undefined" on setDoc/updateDoc.
 */
function sanitizeForFirestore<T>(input: T): T {
  if (input === null || input === undefined) {
    return null as unknown as T;
  }
  if (typeof input === 'number') {
    return (Number.isFinite(input) ? input : 0) as unknown as T;
  }
  if (typeof input !== 'object') {
    return input;
  }
  if (input instanceof Timestamp || input instanceof Date) {
    return input;
  }
  if (Array.isArray(input)) {
    return input
      .filter((item) => item !== undefined)
      .map((item) => sanitizeForFirestore(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (v === undefined || typeof v === 'function') continue;
    out[k] = sanitizeForFirestore(v);
  }
  return out as T;
}

function prepareCleanPayload(payload: OfficeDocument['payload']): Record<string, unknown> {
  const cleaned = sanitizeForFirestore(payload) as unknown as Record<string, unknown>;
  const safeMap = cleaned && typeof cleaned === 'object' && !Array.isArray(cleaned) ? cleaned : {};
  const byteSize = new TextEncoder().encode(JSON.stringify(safeMap)).length;
  if (byteSize > MAX_FIRESTORE_PAYLOAD_BYTES) {
    throw new Error(
      `PAYLOAD_TOO_LARGE: Document payload is ${Math.round(byteSize / 1024)}KB (Firestore limit is 1024KB).`
    );
  }
  return safeMap;
}

function mapUserProfile(id: string, data: Record<string, unknown>): UserAccountProfile {
  const email = String(data.email || '');
  const isSuper = isSuperAdminEmail(email);
  return {
    uid: String(data.uid || id),
    displayName: String(data.displayName || email || 'Thành viên'),
    email,
    photoURL: data.photoURL ? String(data.photoURL) : undefined,
    preferredLang: data.preferredLang === 'en' ? 'en' : 'vi',
    plan: (data.plan as SubscriptionPlanId) || 'student_free',
    role: isSuper ? 'admin' : data.role === 'admin' ? 'admin' : 'member',
    accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
    orgName: data.orgName ? String(data.orgName) : undefined,
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

export async function checkUserIsAdmin(user: User): Promise<boolean> {
  if (user.emailVerified && isSuperAdminEmail(user.email)) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function ensureUserProfile(user: User, preferredLang: AppLanguage): Promise<UserAccountProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    const nextDisplayName = clampString(user.displayName || user.email || 'Người dùng', 100);
    const nextEmail = clampString(user.email || 'user@vinaoffice.vn', 160);
    const nextPhoto = (user.photoURL || '').slice(0, 500);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: nextDisplayName,
        email: nextEmail,
        photoURL: nextPhoto,
        preferredLang,
        plan: 'student_free',
        role: 'member',
        accountStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        uid: user.uid,
        displayName: nextDisplayName,
        email: nextEmail,
        photoURL: nextPhoto || undefined,
        preferredLang,
        plan: 'student_free',
        role: isSuperAdminEmail(user.email) ? 'admin' : 'member',
        accountStatus: 'active',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
    } else {
      const existingData = snap.data() as Record<string, unknown>;
      const needsSync =
        existingData.displayName !== nextDisplayName ||
        (existingData.photoURL || '') !== nextPhoto ||
        existingData.preferredLang !== preferredLang;
      if (needsSync) {
        try {
          await updateDoc(ref, {
            displayName: nextDisplayName,
            photoURL: nextPhoto,
            preferredLang,
            updatedAt: serverTimestamp(),
          });
        } catch (updateErr) {
          // Do not block session login if profile metadata refresh fails on a legacy record
          console.warn('Profile metadata refresh skipped:', updateErr);
        }
      }
      return mapUserProfile(snap.id, existingData);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCmsConfig(): Promise<CmsConfigData> {
  try {
    const snap = await getDoc(doc(db, 'cmsConfig', 'global'));
    if (!snap.exists()) return DEFAULT_CMS_CONFIG;
    const d = snap.data() as Record<string, unknown>;
    return {
      announcementEnabled: Boolean(d.announcementEnabled),
      announcementText: String(d.announcementText || ''),
      announcementType:
        d.announcementType === 'promo' || d.announcementType === 'warning' ? d.announcementType : 'info',
      studentPriceMonthly: typeof d.studentPriceMonthly === 'number' ? d.studentPriceMonthly : 0,
      basicPriceMonthly: typeof d.basicPriceMonthly === 'number' ? d.basicPriceMonthly : 19000,
      proPriceMonthly: typeof d.proPriceMonthly === 'number' ? d.proPriceMonthly : 49000,
      enterprisePriceMonthly: typeof d.enterprisePriceMonthly === 'number' ? d.enterprisePriceMonthly : 129000,
      annualDiscountPct: typeof d.annualDiscountPct === 'number' ? d.annualDiscountPct : 20,
      supportHotline: String(d.supportHotline || DEFAULT_CMS_CONFIG.supportHotline),
      updatedBy: String(d.updatedBy || 'Admin'),
      updatedAt: toMillis(d.updatedAt),
    };
  } catch {
    return DEFAULT_CMS_CONFIG;
  }
}

export async function saveCmsConfig(user: User, config: CmsConfigData): Promise<void> {
  const path = 'cmsConfig/global';
  try {
    await setDoc(doc(db, 'cmsConfig', 'global'), {
      announcementEnabled: Boolean(config.announcementEnabled),
      announcementText: (config.announcementText || '').trim().slice(0, 300),
      announcementType: config.announcementType,
      studentPriceMonthly: Math.max(0, Math.min(10000000, Math.round(Number(config.studentPriceMonthly) || 0))),
      basicPriceMonthly: Math.max(0, Math.min(10000000, Math.round(Number(config.basicPriceMonthly) || 0))),
      proPriceMonthly: Math.max(0, Math.min(10000000, Math.round(Number(config.proPriceMonthly) || 0))),
      enterprisePriceMonthly: Math.max(0, Math.min(10000000, Math.round(Number(config.enterprisePriceMonthly) || 0))),
      annualDiscountPct: Math.max(0, Math.min(60, Math.round(Number(config.annualDiscountPct) || 0))),
      supportHotline: (config.supportHotline || '').trim().slice(0, 120),
      updatedBy: clampString(user.displayName || user.email || 'Admin', 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminLoadAllUsers(): Promise<UserAccountProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    const list: UserAccountProfile[] = [];
    snap.forEach((d) => list.push(mapUserProfile(d.id, d.data() as Record<string, unknown>)));
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminLoadAdminMembers(): Promise<AdminMemberRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    const list: AdminMemberRecord[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      list.push({
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        displayName: String(data.displayName || 'Admin'),
        grantedBy: String(data.grantedBy || ''),
        createdAt: toMillis(data.createdAt),
      });
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function adminUpdateUserAccount(
  actor: User,
  targetUser: UserAccountProfile,
  patch: {
    plan?: SubscriptionPlanId;
    role?: UserRole;
    accountStatus?: 'active' | 'suspended';
    orgName?: string;
  }
): Promise<void> {
  const safeUid = sanitizeId(targetUser.uid);
  const path = `users/${safeUid}`;
  try {
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.plan !== undefined) updatePayload.plan = patch.plan;
    if (patch.role !== undefined) updatePayload.role = patch.role;
    if (patch.accountStatus !== undefined) updatePayload.accountStatus = patch.accountStatus;
    if (patch.orgName !== undefined) updatePayload.orgName = patch.orgName.trim().slice(0, 120);

    await updateDoc(doc(db, 'users', safeUid), updatePayload);

    // Keep /admins/{uid} allowlist synchronized with RBAC role changes
    if (patch.role === 'admin') {
      await setDoc(doc(db, 'admins', safeUid), {
        uid: safeUid,
        email: clampString(targetUser.email, 160, 'admin@vinaoffice.vn'),
        displayName: clampString(targetUser.displayName, 100, 'Admin'),
        grantedBy: clampString(actor.email || actor.displayName || 'Super Admin', 160),
        createdAt: serverTimestamp(),
      });
    } else if (patch.role === 'member' && !isSuperAdminEmail(targetUser.email)) {
      await deleteDoc(doc(db, 'admins', safeUid)).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminLoadAllTickets(): Promise<SupportTicketItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'supportTickets'), limit(100)));
    const list: SupportTicketItem[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      list.push({
        id: d.id,
        userId: String(data.userId || ''),
        userName: String(data.userName || 'Thành viên'),
        subject: String(data.subject || ''),
        message: String(data.message || ''),
        priority: (data.priority as SupportTicketItem['priority']) || 'normal',
        status: (data.status as SupportTicketItem['status']) || 'open',
        createdAt: toMillis(data.createdAt),
      });
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportTickets');
  }
}

export async function adminUpdateTicketStatus(
  ticketId: string,
  status: 'open' | 'resolved'
): Promise<void> {
  const safeId = sanitizeId(ticketId);
  const path = `supportTickets/${safeId}`;
  try {
    await updateDoc(doc(db, 'supportTickets', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminCountCloudDocuments(): Promise<number> {
  try {
    const snap = await getDocs(query(collection(db, 'documents'), limit(100)));
    return snap.size;
  } catch {
    return 0;
  }
}

export function subscribeUserDocuments(
  user: User,
  onDocs: (docs: OfficeDocument[]) => void,
  onSyncError?: (error: unknown) => void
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
    limit(50)
  );
  const unsubOwned = onSnapshot(
    qOwned,
    (snap) => {
      ownedMap.clear();
      snap.forEach((d) => ownedMap.set(d.id, mapSnap(d.id, d.data() as Record<string, unknown>)));
      emitMerged();
    },
    (error) => {
      console.error('Firestore LIST owned documents failed:', error);
      onSyncError?.(error);
    }
  );

  let unsubShared: (() => void) | null = null;
  if (user.email && user.emailVerified) {
    // Match exact `request.auth.token.email` value so Firestore Query-Based Rules Evaluator passes
    const qShared = query(
      collection(db, 'documents'),
      where('collaboratorEmails', 'array-contains', user.email),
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
        // Non-fatal: do not disrupt owned documents if shared query is unavailable
        console.warn('Firestore LIST shared documents skipped:', error);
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
    const cleanPayload = prepareCleanPayload(docItem.payload);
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
      payload: cleanPayload,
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
    const cleanPayload = prepareCleanPayload(docItem.payload);
    const ref = doc(db, 'documents', safeId);
    if (isOwner) {
      try {
        await updateDoc(ref, {
          title: clampString(docItem.title, 200, 'Tài liệu'),
          folder: clampString(docItem.folder || 'Chung', 60, 'Chung'),
          starred: Boolean(docItem.starred),
          confidential: Boolean(docItem.confidential),
          shareMode: docItem.shareMode || 'private',
          collaboratorEmails: (docItem.collaboratorEmails || [])
            .map((e) => e.trim().toLowerCase().slice(0, 160))
            .filter((e) => e.length >= 3)
            .slice(0, 20),
          payload: cleanPayload,
          lastEditedBy: clampString(user.displayName || user.email || 'Người dùng', 100),
          updatedAt: serverTimestamp(),
        });
      } catch (innerErr) {
        const msg = innerErr instanceof Error ? innerErr.message.toLowerCase() : '';
        if (msg.includes('no document to update') || msg.includes('not-found')) {
          await createCloudDocument({ ...docItem, id: safeId }, user);
          return;
        }
        throw innerErr;
      }
    } else {
      // Tier 2 Collaborator content-only update matching Firestore Security Rules
      await updateDoc(ref, {
        title: clampString(docItem.title, 200, 'Tài liệu'),
        payload: cleanPayload,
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
      console.warn('Comments subscription error:', error);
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
    const cleanPayload = prepareCleanPayload(payload);
    await setDoc(doc(db, 'documents', safeId, 'versions', vid), {
      docId: safeId,
      authorId: user.uid,
      authorName: clampString(user.displayName || user.email || 'Thành viên', 100),
      label: clampString(label, 120, 'Snapshot'),
      payload: cleanPayload,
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

// ============================================================================
// Trial Leads & Upsell CRM (/trialLeads/{leadId})
// ============================================================================

const EMAIL_LEAD_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function recordTrialLead(input: {
  email: string;
  source?: TrialLeadSource;
  templateId?: string;
  lang?: AppLanguage;
}): Promise<boolean> {
  const email = (input.email || '').trim().toLowerCase().slice(0, 160);
  if (email.length < 5 || !EMAIL_LEAD_REGEX.test(email)) return false;

  const source: TrialLeadSource = input.source || 'landing_hero';
  const templateId = (input.templateId || 'hub').trim().slice(0, 80);
  const lang: AppLanguage = input.lang === 'en' ? 'en' : 'vi';
  let utmSource = 'direct';
  try {
    const params = new URLSearchParams(window.location.search);
    const utm = params.get('utm_source') || params.get('ref') || document.referrer || '';
    if (utm.trim()) {
      utmSource = utm.trim().slice(0, 120);
    }
  } catch {
    utmSource = 'direct';
  }

  const leadId = sanitizeId(`lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `trialLeads/${leadId}`;
  try {
    await setDoc(doc(db, 'trialLeads', leadId), {
      email,
      source,
      templateId,
      lang,
      status: 'new',
      note: '',
      utmSource,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    console.warn(`recordTrialLead(${path}) skipped:`, error);
    return false;
  }
}

export async function adminLoadAllTrialLeads(): Promise<TrialLeadItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'trialLeads'), limit(200)));
    const list: TrialLeadItem[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      list.push({
        id: d.id,
        email: String(data.email || ''),
        source: (data.source as TrialLeadSource) || 'landing_hero',
        templateId: String(data.templateId || 'hub'),
        lang: data.lang === 'en' ? 'en' : 'vi',
        status: (data.status as TrialLeadStatus) || 'new',
        note: String(data.note || ''),
        utmSource: String(data.utmSource || 'direct'),
        createdAt: toMillis(data.createdAt),
        updatedAt: toMillis(data.updatedAt),
      });
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'trialLeads');
  }
}

export async function adminUpdateTrialLead(
  leadId: string,
  patch: { status?: TrialLeadStatus; note?: string }
): Promise<void> {
  const safeId = sanitizeId(leadId);
  const path = `trialLeads/${safeId}`;
  try {
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.note !== undefined) updatePayload.note = patch.note.trim().slice(0, 500);
    await updateDoc(doc(db, 'trialLeads', safeId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteTrialLead(leadId: string): Promise<void> {
  const safeId = sanitizeId(leadId);
  const path = `trialLeads/${safeId}`;
  try {
    await deleteDoc(doc(db, 'trialLeads', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
