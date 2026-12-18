import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentSingleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

let firestoreInstance: Firestore;
try {
  // Use auto-detect long polling for reliable Cloud Run / iframe / proxy writes,
  // and single-tab forced ownership cache so partitioned/multi-tab storage never deadlocks.
  firestoreInstance = initializeFirestore(
    app,
    {
      experimentalAutoDetectLongPolling: true,
      localCache: persistentLocalCache({
        tabManager: persistentSingleTabManager({ forceOwnership: true }),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  try {
    // Fallback to memory cache if IndexedDB is blocked in third-party iframe / private mode
    firestoreInstance = initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        localCache: memoryLocalCache(),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    // Fallback if Firestore was already initialized (e.g. hot reload)
    firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = firestoreInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFriendlyCloudError(error: unknown, lang: 'vi' | 'en' = 'vi'): string {
  let raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string') {
      raw = parsed.error;
    }
  } catch {
    // raw string
  }
  const lower = raw.toLowerCase();
  if (lower.includes('payload_too_large') || lower.includes('exceeds the maximum allowed size')) {
    return lang === 'vi'
      ? 'Tài liệu vượt quá giới hạn 1MB của Firestore (thường do ảnh nhúng quá lớn). Hãy nén ảnh hoặc giảm kích thước ảnh.'
      : 'Document exceeds Firestore 1MB limit (usually due to large embedded images). Please resize/compress images.';
  }
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return lang === 'vi'
      ? 'Không có quyền đọc/ghi dữ liệu trên Firestore (PERMISSION_DENIED). Hãy đăng nhập lại bằng Google.'
      : 'Firestore permission denied. Please sign in again with Google.';
  }
  if (lower.includes('resource-exhausted') || lower.includes('quota exceeded')) {
    return lang === 'vi'
      ? 'Hết hạn mức đọc/ghi Firestore miễn phí trong ngày. Hạn mức sẽ tự động làm mới vào ngày mai.'
      : 'Daily Firestore free-tier quota exceeded. Quota resets tomorrow.';
  }
  if (lower.includes('unavailable') || lower.includes('offline') || lower.includes('network')) {
    return lang === 'vi'
      ? 'Không thể kết nối máy chủ Firestore. Kiểm tra mạng và bấm "Thử lưu lại".'
      : 'Unable to reach Firestore server. Check your network and retry.';
  }
  if (lower.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    return lang === 'vi'
      ? `Tên miền "${host || 'hiện tại'}" chưa được cấp phép đăng nhập Google trong Firebase Auth.`
      : `Domain "${host || 'current'}" is not authorized in Firebase Auth.`;
  }
  if (lower.includes('popup-blocked')) {
    return lang === 'vi'
      ? 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng cho phép popup rồi thử lại.'
      : 'Browser blocked the Google sign-in popup. Please allow popups and retry.';
  }
  if (lower.includes('popup-closed-by-user') || lower.includes('cancelled-popup-request') || lower.includes('desktop-auth-cancelled')) {
    return lang === 'vi'
      ? 'Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất. Hãy bấm Đăng nhập Google để thử lại.'
      : 'Google sign-in window was closed before finishing. Click Sign in with Google to retry.';
  }
  if (lower.includes('desktop-auth-timeout')) {
    return lang === 'vi'
      ? 'Hết thời gian chờ xác thực Google trên trình duyệt. Hãy bấm Đăng nhập Google lại.'
      : 'Timed out waiting for browser sign-in. Please click Sign in with Google again.';
  }
  return lang === 'vi' ? `Lỗi đồng bộ đám mây: ${raw.slice(0, 160)}` : `Cloud sync error: ${raw.slice(0, 160)}`;
}

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  const scheduleProbe = () => {
    void testConnection();
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(scheduleProbe, { timeout: 2500 });
  } else {
    window.setTimeout(scheduleProbe, 1800);
  }
} else {
  void testConnection();
}
