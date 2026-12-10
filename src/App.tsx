import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Cloud,
  CloudOff,
  Crown,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Globe,
  Headphones,
  History,
  Lock,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Presentation,
  RefreshCw,
  Save,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Trash2,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { auth, formatFriendlyCloudError, googleProvider } from './firebase';
import { t } from './i18n';
import type {
  AppLanguage,
  AuditEvent,
  CmsConfigData,
  DocType,
  DocumentComment,
  DocumentVersion,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  SupportTicketItem,
  UserAccountProfile,
  WordPayload,
} from './types';
import {
  createBlankExcelPayload,
  createBlankPptPayload,
  createBlankWordPayload,
  getStarterDocuments,
} from './data/defaultDocs';
import {
  addCloudComment,
  checkUserIsAdmin,
  createCloudDocument,
  createCloudSupportTicket,
  DEFAULT_CMS_CONFIG,
  deleteCloudComment,
  deleteCloudDocument,
  ensureUserProfile,
  fetchSharedDocumentById,
  getPlanDisplayLabel,
  loadCloudSupportTickets,
  loadCloudVersions,
  loadCmsConfig,
  saveCloudVersion,
  subscribeDocComments,
  subscribeUserDocuments,
  toggleCloudComment,
  updateCloudDocument,
} from './services/officeStore';
import { useCollabSocket } from './hooks/useCollabSocket';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { WordEditor } from './components/WordEditor';
import { ExcelEditor } from './components/ExcelEditor';
import { PowerPointEditor } from './components/PowerPointEditor';
import { CollabDrawer, ShareModal } from './components/CollabDrawers';
import { PlansAndSupportView, SecurityCenterView } from './components/EnterpriseViews';
import { AdminCmsView } from './components/AdminCmsView';
import { AdvancedConverterHubView } from './components/AdvancedConverterHubView';
import { OfflineIndicator, PWAInstallButton } from './components/PwaWidgets';
import { ErrorBoundary } from './components/ErrorBoundary';

type MainSection = 'hub' | 'word' | 'excel' | 'ppt' | 'converters' | 'security' | 'plans' | 'admin';

const LOCAL_DOCS_KEY = 'vinaoffice_local_docs_v1';
const LOCAL_COMMENTS_KEY = 'vinaoffice_local_comments_v1';
const LOCAL_VERSIONS_KEY = 'vinaoffice_local_versions_v1';
const LOCAL_AUDIT_KEY = 'vinaoffice_local_audit_v1';
const LOCAL_TICKETS_KEY = 'vinaoffice_local_tickets_v1';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function VinaOfficeApp() {
  const isOnline = useOnlineStatus();
  const [lang, setLang] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('vinaoffice_lang');
    return saved === 'en' ? 'en' : 'vi';
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => localStorage.getItem('vinaoffice_theme') === 'dark');

  // Auth & RBAC State
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserAccountProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [cmsConfig, setCmsConfig] = useState<CmsConfigData>(DEFAULT_CMS_CONFIG);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');

  // Navigation & UI State
  const [section, setSection] = useState<MainSection>('hub');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [hubFilter, setHubFilter] = useState<'all' | 'starred' | 'shared'>('all');
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [collabTab, setCollabTab] = useState<'comments' | 'history' | 'chat' | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved');
  const [syncError, setSyncError] = useState('');

  // Data State
  const [localDocs, setLocalDocs] = useState<OfficeDocument[]>(() =>
    loadJson<OfficeDocument[]>(LOCAL_DOCS_KEY, getStarterDocuments('local_guest', 'Khách dùng thử'))
  );
  const [cloudDocs, setCloudDocs] = useState<OfficeDocument[]>([]);
  const [sharedLinkDoc, setSharedLinkDoc] = useState<OfficeDocument | null>(null);

  const [comments, setComments] = useState<DocumentComment[]>([]);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(() =>
    loadJson<AuditEvent[]>(LOCAL_AUDIT_KEY, [])
  );
  const [tickets, setTickets] = useState<SupportTicketItem[]>(() =>
    loadJson<SupportTicketItem[]>(LOCAL_TICKETS_KEY, [])
  );
  const [localCommentsMap, setLocalCommentsMap] = useState<Record<string, DocumentComment[]>>(() =>
    loadJson(LOCAL_COMMENTS_KEY, {})
  );
  const [localVersionsMap, setLocalVersionsMap] = useState<Record<string, DocumentVersion[]>>(() =>
    loadJson(LOCAL_VERSIONS_KEY, {})
  );

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingCloudDocRef = useRef<OfficeDocument | null>(null);
  const isRemotePatchRef = useRef(false);

  // Sync theme & language
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('vinaoffice_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('vinaoffice_lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  // Persist local collections
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(localDocs));
    } catch {
      // Ignore storage quota errors
    }
  }, [localDocs]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_COMMENTS_KEY, JSON.stringify(localCommentsMap));
    } catch {
      // ignore
    }
  }, [localCommentsMap]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_VERSIONS_KEY, JSON.stringify(localVersionsMap));
    } catch {
      // ignore
    }
  }, [localVersionsMap]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(auditEvents.slice(0, 50)));
    } catch {
      // ignore
    }
  }, [auditEvents]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_TICKETS_KEY, JSON.stringify(tickets));
    } catch {
      // ignore
    }
  }, [tickets]);

  // Load Public CMS Pricing & Announcement Config
  useEffect(() => {
    loadCmsConfig().then(setCmsConfig).catch(() => {});
  }, []);

  // Auth Readiness Gate + RBAC Role Check (Isolated via allSettled so one auxiliary error never blocks session)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      setSyncError('');
      if (u) {
        const [profileRes, adminRes, ticketsRes] = await Promise.allSettled([
          ensureUserProfile(u, lang),
          checkUserIsAdmin(u),
          loadCloudSupportTickets(u),
        ]);
        const resolvedProfile = profileRes.status === 'fulfilled' ? profileRes.value : null;
        if (resolvedProfile) {
          setUserProfile(resolvedProfile);
        } else if (profileRes.status === 'rejected') {
          setSyncError(formatFriendlyCloudError(profileRes.reason, lang));
        }
        const resolvedAdmin = adminRes.status === 'fulfilled' ? adminRes.value : false;
        setIsAdmin(resolvedAdmin || resolvedProfile?.role === 'admin');
        if (ticketsRes.status === 'fulfilled') {
          setTickets(ticketsRes.value);
        }
      } else {
        setUserProfile(null);
        setIsAdmin(false);
        setSection((curr) => (curr === 'admin' ? 'hub' : curr));
      }
    });
    return unsub;
  }, []);

  // Live Firestore Documents Subscription (Gated on authReady + uid)
  useEffect(() => {
    if (!authReady || !user) {
      setCloudDocs([]);
      return;
    }
    const unsub = subscribeUserDocuments(
      user,
      (docs) => {
        setCloudDocs(docs);
        setSyncError('');
      },
      (err) => {
        setSyncError(formatFriendlyCloudError(err, lang));
      }
    );
    return unsub;
  }, [authReady, user?.uid]);

  // Check URL ?doc=<id> for direct shared link opening
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const linkedDocId = params.get('doc');
    if (!linkedDocId) return;
    if (authReady && user) {
      fetchSharedDocumentById(linkedDocId)
        .then((d) => {
          if (d) {
            setSharedLinkDoc(d);
            setActiveDocId(d.id);
          }
        })
        .catch(() => {});
    } else if (localDocs.some((d) => d.id === linkedDocId)) {
      setActiveDocId(linkedDocId);
    }
  }, [authReady, user?.uid]);

  // Unified Document List (Cloud when signed in, Local otherwise)
  const allDocs = useMemo(() => {
    const base = user ? [...cloudDocs] : [...localDocs];
    if (sharedLinkDoc && !base.some((d) => d.id === sharedLinkDoc.id)) {
      base.unshift(sharedLinkDoc);
    }
    return base;
  }, [user, cloudDocs, localDocs, sharedLinkDoc]);

  const activeDoc = useMemo(
    () => allDocs.find((d) => d.id === activeDocId) || null,
    [allDocs, activeDocId]
  );

  // Subscribe to comments & load versions for active document
  useEffect(() => {
    if (!activeDoc) {
      setComments([]);
      setVersions([]);
      return;
    }
    if (user && activeDoc.isCloudSynced) {
      const unsub = subscribeDocComments(activeDoc.id, setComments);
      loadCloudVersions(activeDoc.id).then(setVersions).catch(() => setVersions([]));
      return unsub;
    } else {
      setComments(localCommentsMap[activeDoc.id] || []);
      setVersions(localVersionsMap[activeDoc.id] || []);
    }
  }, [activeDoc?.id, activeDoc?.isCloudSynced, user?.uid, localCommentsMap, localVersionsMap]);

  const recordAudit = useCallback(
    (docTitle: string, action: string) => {
      const ev: AuditEvent = {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        docTitle,
        action,
        actor: user?.displayName || user?.email || (lang === 'vi' ? 'Người dùng cục bộ' : 'Local User'),
        timestamp: Date.now(),
      };
      setAuditEvents((prev) => [ev, ...prev.slice(0, 49)]);
    },
    [user, lang]
  );

  // Real-time WebSocket Collaboration Room
  const handleRemotePatch = useCallback(
    (patch: unknown) => {
      if (!activeDocId || !patch || typeof patch !== 'object') return;
      isRemotePatchRef.current = true;
      const incoming = patch as Partial<OfficeDocument>;
      const applyUpdate = (list: OfficeDocument[]) =>
        list.map((d) =>
          d.id === activeDocId
            ? {
                ...d,
                ...(incoming.title !== undefined ? { title: incoming.title } : {}),
                ...(incoming.payload !== undefined ? { payload: incoming.payload } : {}),
                updatedAt: Date.now(),
              }
            : d
        );
      if (user) {
        setCloudDocs(applyUpdate);
      } else {
        setLocalDocs(applyUpdate);
      }
      setTimeout(() => {
        isRemotePatchRef.current = false;
      }, 60);
    },
    [activeDocId, user]
  );

  const collab = useCollabSocket({
    docId: activeDoc?.id || null,
    userId: user?.uid || 'local_guest',
    userName: user?.displayName || user?.email || (lang === 'vi' ? 'Bạn (Ngoại tuyến)' : 'You (Local)'),
    onRemoteSync: handleRemotePatch,
  });

  // Flush any pending debounced cloud save immediately
  const flushPendingCloudSave = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingCloudDocRef.current;
    if (!pending || !user || !pending.isCloudSynced) return;
    pendingCloudDocRef.current = null;
    setSaveState('saving');
    try {
      await updateCloudDocument(pending, user, pending.ownerId === user.uid);
      setSyncError('');
      setSaveState('saved');
    } catch (e) {
      console.error('Flush cloud save failed:', e);
      setSyncError(formatFriendlyCloudError(e, lang));
      setSaveState('error');
    }
  }, [user, lang]);

  // Update active document (Optimistic local + WebSocket delta + Debounced Firestore write with real error state)
  const mutateActiveDoc = useCallback(
    (updater: (doc: OfficeDocument) => OfficeDocument, immediateCloud = false) => {
      if (!activeDoc) return;
      const updated: OfficeDocument = {
        ...updater(activeDoc),
        lastEditedBy: user?.displayName || user?.email || 'Bạn',
        updatedAt: Date.now(),
      };

      if (user && activeDoc.isCloudSynced) {
        setCloudDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
        if (sharedLinkDoc?.id === updated.id) setSharedLinkDoc(updated);
      } else {
        setLocalDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      }

      if (!isRemotePatchRef.current) {
        collab.broadcastPatch({ title: updated.title, payload: updated.payload });
      }

      if (user && activeDoc.isCloudSynced) {
        setSaveState('saving');
        pendingCloudDocRef.current = updated;
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        const persist = async () => {
          saveTimerRef.current = null;
          pendingCloudDocRef.current = null;
          try {
            await updateCloudDocument(updated, user, updated.ownerId === user.uid);
            setSyncError('');
            setSaveState('saved');
          } catch (e) {
            console.error('Cloud update failed:', e);
            setSyncError(formatFriendlyCloudError(e, lang));
            setSaveState('error');
          }
        };
        if (immediateCloud) {
          persist();
        } else {
          saveTimerRef.current = setTimeout(persist, 1200);
        }
      }
    },
    [activeDoc, user, collab, sharedLinkDoc, lang]
  );

  const persistNewDocument = async (newDoc: OfficeDocument, auditLabel: string) => {
    if (user) {
      setSaveState('saving');
      setCloudDocs((prev) => [newDoc, ...prev.filter((d) => d.id !== newDoc.id)]);
      setActiveDocId(newDoc.id);
      try {
        await createCloudDocument(newDoc, user);
        setSyncError('');
        setSaveState('saved');
      } catch (e) {
        console.error('Cloud create failed:', e);
        setSyncError(formatFriendlyCloudError(e, lang));
        setSaveState('error');
      }
    } else {
      setLocalDocs((prev) => [newDoc, ...prev]);
      setActiveDocId(newDoc.id);
    }
    recordAudit(newDoc.title, auditLabel);
    setMobileMenuOpen(false);
  };

  const handleCreateDoc = async (type: DocType) => {
    const id = `doc_${type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const defaultTitles: Record<DocType, string> = {
      word: lang === 'vi' ? 'Tài liệu Văn bản mới' : 'New Word Document',
      excel: lang === 'vi' ? 'Bảng tính Dữ liệu mới' : 'New Excel Workbook',
      ppt: lang === 'vi' ? 'Bài thuyết trình mới' : 'New Presentation Deck',
    };
    const payload =
      type === 'word'
        ? createBlankWordPayload()
        : type === 'excel'
        ? createBlankExcelPayload()
        : createBlankPptPayload();

    const newDoc: OfficeDocument = {
      id,
      ownerId: user?.uid || 'local_guest',
      ownerName: user?.displayName || user?.email || 'Bạn',
      title: defaultTitles[type],
      type,
      folder: lang === 'vi' ? 'Chung' : 'General',
      starred: false,
      confidential: false,
      shareMode: 'private',
      collaboratorEmails: [],
      payload,
      lastEditedBy: user?.displayName || user?.email || 'Bạn',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isCloudSynced: Boolean(user),
    };

    await persistNewDocument(newDoc, lang === 'vi' ? 'Tạo tài liệu mới' : 'Created document');
  };

  const handleCreateExcelFromGpa = async (docTitle: string, excelPayload: ExcelPayload) => {
    const id = `doc_excel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newDoc: OfficeDocument = {
      id,
      ownerId: user?.uid || 'local_guest',
      ownerName: user?.displayName || user?.email || 'Bạn',
      title: docTitle,
      type: 'excel',
      folder: lang === 'vi' ? 'Học tập · Sinh viên' : 'Academic',
      starred: false,
      confidential: false,
      shareMode: 'private',
      collaboratorEmails: [],
      payload: excelPayload,
      lastEditedBy: user?.displayName || user?.email || 'Bạn',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isCloudSynced: Boolean(user),
    };
    await persistNewDocument(newDoc, lang === 'vi' ? 'Tạo bảng Excel tính điểm GPA' : 'Created GPA Excel Sheet');
  };

  const handleSaveAsDoc = async (newTitle: string, folder: string) => {
    if (!activeDoc) return;
    const id = `doc_${activeDoc.type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const copyDoc: OfficeDocument = {
      ...activeDoc,
      id,
      ownerId: user?.uid || 'local_guest',
      ownerName: user?.displayName || user?.email || 'Bạn',
      title: newTitle.trim() || `${activeDoc.title} (Copy)`,
      folder: folder.trim() || activeDoc.folder,
      payload: JSON.parse(JSON.stringify(activeDoc.payload)),
      lastEditedBy: user?.displayName || user?.email || 'Bạn',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isCloudSynced: Boolean(user),
    };
    await persistNewDocument(copyDoc, lang === 'vi' ? 'Lưu thành bản sao mới (Save As)' : 'Saved As new document');
  };

  const handleCreatePptFromWord = async (deckTitle: string, pptPayload: PptPayload) => {
    const id = `doc_ppt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newDoc: OfficeDocument = {
      id,
      ownerId: user?.uid || 'local_guest',
      ownerName: user?.displayName || user?.email || 'Bạn',
      title: deckTitle.trim() || 'Bài thuyết trình từ Word',
      type: 'ppt',
      folder: activeDoc?.folder || (lang === 'vi' ? 'Chung' : 'General'),
      starred: false,
      confidential: false,
      shareMode: 'private',
      collaboratorEmails: [],
      payload: pptPayload,
      lastEditedBy: user?.displayName || user?.email || 'Bạn',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isCloudSynced: Boolean(user),
    };
    await persistNewDocument(newDoc, lang === 'vi' ? 'Chuyển Word sang Slide PowerPoint' : 'Converted Word to PowerPoint');
  };

  const handleDeleteDoc = async (docItem: OfficeDocument) => {
    if (user && docItem.isCloudSynced) {
      try {
        await deleteCloudDocument(docItem.id);
        setSyncError('');
      } catch (e) {
        setSyncError(formatFriendlyCloudError(e, lang));
        return;
      }
    } else {
      setLocalDocs((prev) => prev.filter((d) => d.id !== docItem.id));
    }
    if (activeDocId === docItem.id) setActiveDocId(null);
    recordAudit(docItem.title, lang === 'vi' ? 'Xóa tài liệu' : 'Deleted document');
  };

  const handleToggleStar = async (docItem: OfficeDocument) => {
    const updated = { ...docItem, starred: !docItem.starred, updatedAt: Date.now() };
    if (user && docItem.isCloudSynced) {
      try {
        await updateCloudDocument(updated, user, updated.ownerId === user.uid);
        setSyncError('');
      } catch (e) {
        setSyncError(formatFriendlyCloudError(e, lang));
      }
    } else {
      setLocalDocs((prev) => prev.map((d) => (d.id === docItem.id ? updated : d)));
    }
  };

  const handleToggleConfidential = async (docId: string) => {
    const docItem = allDocs.find((d) => d.id === docId);
    if (!docItem) return;
    const updated = { ...docItem, confidential: !docItem.confidential, updatedAt: Date.now() };
    if (user && docItem.isCloudSynced) {
      try {
        await updateCloudDocument(updated, user, updated.ownerId === user.uid);
        setSyncError('');
      } catch (e) {
        setSyncError(formatFriendlyCloudError(e, lang));
        return;
      }
    } else {
      setLocalDocs((prev) => prev.map((d) => (d.id === docId ? updated : d)));
    }
    recordAudit(
      docItem.title,
      updated.confidential
        ? lang === 'vi'
          ? 'Bật bảo mật mật'
          : 'Enabled confidential protection'
        : lang === 'vi'
        ? 'Tắt chế độ mật'
        : 'Disabled confidential mode'
    );
  };

  const handleSeedCloudStarters = async () => {
    if (!user) return;
    const starters = getStarterDocuments(user.uid, user.displayName || user.email || 'Người dùng');
    const stamp = Date.now().toString(36);
    try {
      for (const s of starters) {
        const uniqueDoc: OfficeDocument = {
          ...s,
          id: `${s.id}_${user.uid.slice(0, 6)}_${stamp}`,
          isCloudSynced: true,
        };
        await createCloudDocument(uniqueDoc, user);
      }
      setSyncError('');
      recordAudit('Bộ mẫu doanh nghiệp (3 tệp)', lang === 'vi' ? 'Đồng bộ lên đám mây' : 'Uploaded templates to cloud');
    } catch (e) {
      setSyncError(formatFriendlyCloudError(e, lang));
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatFriendlyCloudError(err, lang));
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveDocId(null);
    setSharedLinkDoc(null);
  };

  // Comments & Version Handlers
  const handleAddComment = async (text: string) => {
    if (!activeDoc) return;
    if (user && activeDoc.isCloudSynced) {
      await addCloudComment(activeDoc.id, user, text);
    } else {
      const c: DocumentComment = {
        id: `cmt_${Date.now()}`,
        docId: activeDoc.id,
        authorId: 'local_guest',
        authorName: 'Bạn',
        text,
        resolved: false,
        createdAt: Date.now(),
      };
      setLocalCommentsMap((prev) => ({ ...prev, [activeDoc.id]: [c, ...(prev[activeDoc.id] || [])] }));
    }
  };

  const handleToggleComment = async (commentId: string) => {
    if (!activeDoc) return;
    const target = comments.find((c) => c.id === commentId);
    if (!target) return;
    if (user && activeDoc.isCloudSynced) {
      await toggleCloudComment(activeDoc.id, commentId, !target.resolved);
    } else {
      setLocalCommentsMap((prev) => ({
        ...prev,
        [activeDoc.id]: (prev[activeDoc.id] || []).map((c) =>
          c.id === commentId ? { ...c, resolved: !c.resolved } : c
        ),
      }));
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!activeDoc) return;
    if (user && activeDoc.isCloudSynced) {
      await deleteCloudComment(activeDoc.id, commentId);
    } else {
      setLocalCommentsMap((prev) => ({
        ...prev,
        [activeDoc.id]: (prev[activeDoc.id] || []).filter((c) => c.id !== commentId),
      }));
    }
  };

  const handleSaveVersion = async (label: string) => {
    if (!activeDoc) return;
    if (user && activeDoc.isCloudSynced) {
      await saveCloudVersion(activeDoc.id, user, label, activeDoc.payload);
      const refreshed = await loadCloudVersions(activeDoc.id);
      setVersions(refreshed);
    } else {
      const v: DocumentVersion = {
        id: `ver_${Date.now()}`,
        docId: activeDoc.id,
        authorId: 'local_guest',
        authorName: 'Bạn',
        label,
        payload: JSON.parse(JSON.stringify(activeDoc.payload)),
        createdAt: Date.now(),
      };
      setLocalVersionsMap((prev) => ({ ...prev, [activeDoc.id]: [v, ...(prev[activeDoc.id] || [])] }));
    }
    recordAudit(activeDoc.title, `${lang === 'vi' ? 'Lưu phiên bản' : 'Saved version'}: ${label}`);
  };

  const handleRestoreVersion = (v: DocumentVersion) => {
    mutateActiveDoc((d) => ({ ...d, payload: v.payload }), true);
    if (activeDoc) {
      recordAudit(activeDoc.title, `${lang === 'vi' ? 'Khôi phục phiên bản' : 'Restored version'}: ${v.label}`);
    }
  };

  const handleSubmitTicket = async (
    subject: string,
    message: string,
    priority: 'normal' | 'high' | 'urgent'
  ) => {
    if (user) {
      const created = await createCloudSupportTicket(user, subject, message, priority);
      setTickets((prev) => [created, ...prev]);
    } else {
      const localTk: SupportTicketItem = {
        id: `tkt_${Date.now()}`,
        subject,
        message,
        priority,
        status: 'open',
        createdAt: Date.now(),
      };
      setTickets((prev) => [localTk, ...prev]);
    }
  };

  // Filtered docs for Hub & Module views
  const filteredDocs = useMemo(() => {
    return allDocs.filter((d) => {
      if (section === 'word' && d.type !== 'word') return false;
      if (section === 'excel' && d.type !== 'excel') return false;
      if (section === 'ppt' && d.type !== 'ppt') return false;
      if (hubFilter === 'starred' && !d.starred) return false;
      if (hubFilter === 'shared' && d.shareMode === 'private' && d.collaboratorEmails.length === 0)
        return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return d.title.toLowerCase().includes(q) || d.folder.toLowerCase().includes(q);
      }
      return true;
    });
  }, [allDocs, section, hubFilter, searchQuery]);

  const docAccent = (type: DocType) => {
    if (type === 'word') return { icon: FileText, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/50', label: 'Word' };
    if (type === 'excel') return { icon: FileSpreadsheet, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/50', label: 'Excel' };
    return { icon: Presentation, color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-50 dark:bg-orange-950/50', label: 'PowerPoint' };
  };

  // If a document is open, render the full-screen Office Studio Editor
  if (activeDoc) {
    const meta = docAccent(activeDoc.type);
    const TypeIconComp = meta.icon;

    return (
      <div className="h-screen flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden">
        {/* Clean Single-Row Studio Header */}
        <header className="no-print h-14 px-3 sm:px-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={async () => {
                await flushPendingCloudSave();
                setActiveDocId(null);
                setShowAiPanel(false);
                setCollabTab(null);
              }}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              title={t(lang, 'backToHub')}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className={`w-8 h-8 rounded-lg ${meta.bg} ${meta.color} flex items-center justify-center shrink-0`}>
              <TypeIconComp className="w-4 h-4" />
            </div>

            <div className="min-w-0 flex-1 max-w-md">
              <input
                value={activeDoc.title}
                onChange={(e) => mutateActiveDoc((d) => ({ ...d, title: e.target.value }))}
                className="w-full text-sm font-semibold text-slate-900 dark:text-slate-100 bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-blue-500 rounded px-1.5 py-0.5 focus:outline-none truncate"
              />
              <div className="flex items-center gap-1.5 px-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                <span className={saveState === 'error' ? 'text-red-600 dark:text-red-400 font-semibold' : ''}>
                  {activeDoc.isCloudSynced
                    ? saveState === 'saving'
                      ? t(lang, 'syncing')
                      : saveState === 'error'
                      ? lang === 'vi'
                        ? 'Lỗi ghi nhận đám mây'
                        : 'Cloud sync failed'
                      : t(lang, 'cloudSynced')
                    : t(lang, 'localMode')}
                </span>
                {activeDoc.confidential && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-600 dark:text-red-400 font-medium">
                      {lang === 'vi' ? 'Mật' : 'Confidential'}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Studio Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Live Presence Avatars */}
            {collab.collaborators.length > 0 && (
              <div className="hidden lg:flex items-center -space-x-1.5 mr-2">
                {collab.collaborators.slice(0, 4).map((u) => (
                  <div
                    key={u.clientId}
                    title={`${u.name}${u.locationLabel ? ` (${u.locationLabel})` : ''}`}
                    className="w-7 h-7 rounded-full border-2 border-white dark:border-slate-900 text-[11px] font-bold text-white flex items-center justify-center"
                    style={{ backgroundColor: u.color }}
                  >
                    {u.name.slice(0, 1).toUpperCase()}
                  </div>
                ))}
              </div>
            )}

            {user && activeDoc.isCloudSynced && (
              <button
                type="button"
                onClick={() => mutateActiveDoc((d) => d, true)}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{t(lang, 'saveNow')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setShowAiPanel((v) => !v);
                if (!showAiPanel) setCollabTab(null);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                showAiPanel
                  ? 'bg-blue-600 text-white'
                  : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t(lang, 'aiAssistant')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCollabTab(collabTab === 'comments' ? null : 'comments');
                setShowAiPanel(false);
              }}
              className={`p-2 rounded-lg transition-colors ${
                collabTab === 'comments'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={t(lang, 'comments')}
            >
              <MessageSquare className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setCollabTab(collabTab === 'chat' ? null : 'chat');
                setShowAiPanel(false);
              }}
              className={`p-2 rounded-lg transition-colors ${
                collabTab === 'chat'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={t(lang, 'teamChat')}
            >
              <Users className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setCollabTab(collabTab === 'history' ? null : 'history');
                setShowAiPanel(false);
              }}
              className={`hidden sm:flex p-2 rounded-lg transition-colors ${
                collabTab === 'history'
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title={t(lang, 'history')}
            >
              <History className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t(lang, 'share')}</span>
            </button>
          </div>
        </header>

        {/* Visible Cloud Sync Error Alert with Retry (Never silently fail!) */}
        {syncError && (
          <div className="no-print px-4 py-2 bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-900 text-red-700 dark:text-red-200 text-xs flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="truncate">{syncError}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => mutateActiveDoc((d) => d, true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{lang === 'vi' ? 'Thử lưu lại' : 'Retry'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSyncError('')}
                className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Active Editor Body + Optional Collab Drawer */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {activeDoc.type === 'word' && (
            <WordEditor
              title={activeDoc.title}
              payload={activeDoc.payload as WordPayload}
              confidential={activeDoc.confidential}
              lang={lang}
              allDocs={allDocs}
              excelDocs={allDocs.filter((d) => d.type === 'excel')}
              versions={versions}
              onCreateDoc={handleCreateDoc}
              onOpenDoc={(id) => setActiveDocId(id)}
              onSaveNow={() => mutateActiveDoc((d) => d, true)}
              onSaveAs={handleSaveAsDoc}
              onCreatePptDoc={handleCreatePptFromWord}
              onChange={(next) => mutateActiveDoc((d) => ({ ...d, payload: next }))}
              onLocationChange={collab.sendLocation}
              showAiPanel={showAiPanel}
              onCloseAiPanel={() => setShowAiPanel(false)}
            />
          )}

          {activeDoc.type === 'excel' && (
            <ExcelEditor
              title={activeDoc.title}
              payload={activeDoc.payload as ExcelPayload}
              lang={lang}
              allDocs={allDocs}
              onCreateDoc={handleCreateDoc}
              onOpenDoc={(id) => setActiveDocId(id)}
              onSaveNow={() => mutateActiveDoc((d) => d, true)}
              onSaveAs={handleSaveAsDoc}
              onChange={(next) => mutateActiveDoc((d) => ({ ...d, payload: next }))}
              onLocationChange={collab.sendLocation}
              showAiPanel={showAiPanel}
              onCloseAiPanel={() => setShowAiPanel(false)}
            />
          )}

          {activeDoc.type === 'ppt' && (
            <PowerPointEditor
              title={activeDoc.title}
              payload={activeDoc.payload as PptPayload}
              lang={lang}
              allDocs={allDocs}
              onCreateDoc={handleCreateDoc}
              onOpenDoc={(id) => setActiveDocId(id)}
              onSaveNow={() => mutateActiveDoc((d) => d, true)}
              onSaveAs={handleSaveAsDoc}
              onChange={(next) => mutateActiveDoc((d) => ({ ...d, payload: next }))}
              onLocationChange={collab.sendLocation}
              showAiPanel={showAiPanel}
              onCloseAiPanel={() => setShowAiPanel(false)}
            />
          )}

          {collabTab && (
            <CollabDrawer
              tab={collabTab}
              lang={lang}
              comments={comments}
              versions={versions}
              collaborators={collab.collaborators}
              chatMessages={collab.chatMessages}
              wsConnected={collab.connected}
              onAddComment={handleAddComment}
              onToggleComment={handleToggleComment}
              onDeleteComment={handleDeleteComment}
              onSaveVersion={handleSaveVersion}
              onRestoreVersion={handleRestoreVersion}
              onSendChat={collab.sendChatMessage}
              onChangeTab={setCollabTab}
              onClose={() => setCollabTab(null)}
            />
          )}
        </div>

        {showShareModal && (
          <ShareModal
            doc={activeDoc}
            lang={lang}
            onUpdateShare={(patch) => {
              mutateActiveDoc((d) => ({ ...d, ...patch }), true);
              recordAudit(activeDoc.title, lang === 'vi' ? 'Cập nhật phân quyền chia sẻ' : 'Updated sharing policy');
            }}
            onClose={() => setShowShareModal(false)}
          />
        )}

        <OfflineIndicator lang={lang} />
      </div>
    );
  }

  // Workspace Sidebar Content (reused for desktop fixed sidebar & mobile slide-over)
  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            setSection('hub');
            setMobileMenuOpen(false);
          }}
          className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
        >
          {t(lang, 'brand')}
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-slate-400"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Create Suite Actions */}
      <div className="p-4 space-y-2 border-b border-slate-200 dark:border-slate-800">
        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1">
          {t(lang, 'newDoc')}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => handleCreateDoc('word')}
            className="flex flex-col items-center gap-1 py-2.5 px-1 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-colors"
          >
            <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Word</span>
          </button>
          <button
            type="button"
            onClick={() => handleCreateDoc('excel')}
            className="flex flex-col items-center gap-1 py-2.5 px-1 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Excel</span>
          </button>
          <button
            type="button"
            onClick={() => handleCreateDoc('ppt')}
            className="flex flex-col items-center gap-1 py-2.5 px-1 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-orange-400 hover:bg-orange-50/50 dark:hover:bg-orange-950/30 transition-colors"
          >
            <Presentation className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Slides</span>
          </button>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {(
          [
            { id: 'hub', icon: FolderOpen, label: t(lang, 'navDashboard') },
            { id: 'word', icon: FileText, label: t(lang, 'navWord') },
            { id: 'excel', icon: FileSpreadsheet, label: t(lang, 'navExcel') },
            { id: 'ppt', icon: Presentation, label: t(lang, 'navPpt') },
            { id: 'converters', icon: ArrowLeftRight, label: lang === 'vi' ? 'Chuyển đổi & Tiện ích' : 'Converters & Tools' },
            { id: 'security', icon: ShieldCheck, label: t(lang, 'navSecurity') },
            { id: 'plans', icon: Headphones, label: t(lang, 'navPlans') },
          ] as const
        ).map((item) => {
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}

        {isAdmin && (
          <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setSection('admin');
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                section === 'admin'
                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300'
                  : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
              }`}
            >
              <Crown className="w-4 h-4 shrink-0" />
              <span>{lang === 'vi' ? 'Quản trị Admin CMS' : 'Admin CMS'}</span>
            </button>
          </div>
        )}
      </nav>

      {/* Bottom Controls: PWA Install, Language, Dark Mode, Cloud Auth */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
        <PWAInstallButton lang={lang} />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'vi' ? 'en' : 'vi'))}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Tiếng Việt' : 'English'}</span>
          </button>
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            title={darkMode ? 'Light mode' : 'Dark mode'}
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>

        {user ? (
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center gap-2 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {user.displayName || 'Người dùng'}
                </div>
                <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-1.5 text-[10px] font-semibold">
              <span
                className={`px-2 py-0.5 rounded ${
                  isAdmin
                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                }`}
              >
                {isAdmin ? 'Admin CMS' : lang === 'vi' ? 'Thành viên' : 'Member'}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 truncate">
                {getPlanDisplayLabel(userProfile?.plan, lang)}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t(lang, 'signOut')}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t(lang, 'signInGoogle')}</span>
            </button>
            {authError && <p className="text-[11px] text-red-600 px-1">{authError}</p>}
          </div>
        )}
      </div>
    </div>
  );

  // Main Workspace Dashboard View
  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div className="flex-1 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Workspace Top Bar */}
        <header className="h-14 px-4 sm:px-6 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {section === 'hub'
                ? t(lang, 'navDashboard')
                : section === 'word'
                ? t(lang, 'navWord')
                : section === 'excel'
                ? t(lang, 'navExcel')
                : section === 'ppt'
                ? t(lang, 'navPpt')
                : section === 'converters'
                ? lang === 'vi'
                  ? 'Chuyển đổi & Tiện ích'
                  : 'Converters & Tools'
                : section === 'security'
                ? t(lang, 'navSecurity')
                : section === 'admin'
                ? lang === 'vi'
                  ? 'Quản trị Admin CMS'
                  : 'Admin CMS'
                : t(lang, 'navPlans')}
            </div>
            <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {user && isOnline ? (
                <>
                  <Cloud className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{t(lang, 'cloudSynced')}</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-amber-600" />
                  <span>{t(lang, 'localMode')}</span>
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCreateDoc(section === 'excel' ? 'excel' : section === 'ppt' ? 'ppt' : 'word')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t(lang, 'newDoc')}</span>
            </button>
          </div>
        </header>

        {/* Live Admin CMS System Announcement Banner */}
        {cmsConfig.announcementEnabled && cmsConfig.announcementText.trim() && (
          <div
            className={`px-4 sm:px-6 py-2 text-xs font-medium flex items-center gap-2 border-b ${
              cmsConfig.announcementType === 'promo'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
                : cmsConfig.announcementType === 'warning'
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
                : 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900 text-blue-800 dark:text-blue-200'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1">{cmsConfig.announcementText}</span>
          </div>
        )}

        {/* Dashboard Cloud Sync Error Banner */}
        {syncError && (
          <div className="px-4 sm:px-6 py-2 bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-900 text-red-700 dark:text-red-200 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="truncate">{syncError}</span>
            </div>
            <button
              type="button"
              onClick={() => setSyncError('')}
              className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Viewport Body */}
        <main className="flex-1 overflow-y-auto">
          {section === 'admin' && isAdmin && user ? (
            <AdminCmsView
              user={user}
              lang={lang}
              cmsConfig={cmsConfig}
              onCmsConfigSaved={setCmsConfig}
            />
          ) : section === 'converters' ? (
            <AdvancedConverterHubView
              lang={lang}
              onCreateExcelFromGpa={handleCreateExcelFromGpa}
            />
          ) : section === 'security' ? (
            <SecurityCenterView
              docs={allDocs}
              auditEvents={auditEvents}
              lang={lang}
              onToggleConfidential={handleToggleConfidential}
              onOpenDoc={(id) => setActiveDocId(id)}
            />
          ) : section === 'plans' ? (
            <PlansAndSupportView
              lang={lang}
              tickets={tickets}
              currentPlan={userProfile?.plan || 'student_free'}
              isAdmin={isAdmin}
              cmsConfig={cmsConfig}
              onSubmitTicket={handleSubmitTicket}
            />
          ) : (
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-7">
              {/* Quick-Start Office Suite Launcher */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    type: 'word' as const,
                    title: t(lang, 'newWord'),
                    desc:
                      lang === 'vi'
                        ? 'Soạn thảo chuẩn A4, chèn bảng, mục lục và trợ lý AI viết & dịch Việt - Anh.'
                        : 'A4 paginated editor with tables, outline, and bilingual VI/EN AI writing.',
                    icon: FileText,
                    accent: 'text-blue-600 dark:text-blue-400',
                    hover: 'hover:border-blue-400',
                  },
                  {
                    type: 'excel' as const,
                    title: t(lang, 'newExcel'),
                    desc:
                      lang === 'vi'
                        ? 'Động cơ công thức SUM, IF, VLOOKUP, biểu đồ Recharts và AI phân tích số liệu.'
                        : 'Live formula engine (SUM, IF, VLOOKUP), Recharts studio, and AI data analyst.',
                    icon: FileSpreadsheet,
                    accent: 'text-emerald-600 dark:text-emerald-400',
                    hover: 'hover:border-emerald-400',
                  },
                  {
                    type: 'ppt' as const,
                    title: t(lang, 'newPpt'),
                    desc:
                      lang === 'vi'
                        ? 'Canvas 16:9 kéo thả, trình chiếu toàn màn hình và AI tự động dựng bộ slide.'
                        : 'Interactive 16:9 canvas, fullscreen presenter mode, and AI smart deck designer.',
                    icon: Presentation,
                    accent: 'text-orange-600 dark:text-orange-400',
                    hover: 'hover:border-orange-400',
                  },
                ].map((card) => (
                  <button
                    key={card.type}
                    type="button"
                    onClick={() => handleCreateDoc(card.type)}
                    className={`text-left p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 ${card.hover} transition-colors flex flex-col justify-between gap-3`}
                  >
                    <div className="flex items-center justify-between">
                      <card.icon className={`w-5 h-5 ${card.accent}`} />
                      <Plus className="w-4 h-4 text-slate-400" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{card.title}</div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                        {card.desc}
                      </p>
                    </div>
                  </button>
                ))}
              </section>

              {/* Cloud Sync Starter Import Prompt when signed in with empty cloud */}
              {user && cloudDocs.length === 0 && (
                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {lang === 'vi'
                        ? 'Không gian đám mây của bạn đã sẵn sàng'
                        : 'Your Cloud Workspace is Ready'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {lang === 'vi'
                        ? 'Tải ngay 3 mẫu tài liệu doanh nghiệp Việt Nam (Báo cáo Word, Doanh thu Excel, Chiến lược PowerPoint) lên đám mây để dùng thử đồng bộ nhóm.'
                        : 'Load 3 executive templates (Word Report, Excel Revenue Sheet, PowerPoint Strategy Deck) into your cloud workspace.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSeedCloudStarters}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>{lang === 'vi' ? 'Nạp 3 mẫu doanh nghiệp' : 'Load 3 Enterprise Templates'}</span>
                  </button>
                </div>
              )}

              {/* Search & Segmented Filter Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t(lang, 'searchPlaceholder')}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start">
                  {(
                    [
                      { id: 'all', label: t(lang, 'filterAll') },
                      { id: 'starred', label: t(lang, 'filterStarred') },
                      { id: 'shared', label: t(lang, 'filterShared') },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setHubFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                        hubFilter === tab.id
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Documents Table (High-density SaaS Grid, Zero-Pill Metadata) */}
              <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {t(lang, 'recentDocs')}
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {filteredDocs.length} {lang === 'vi' ? 'tài liệu' : 'files'}
                  </span>
                </div>

                {filteredDocs.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {t(lang, 'emptyDocsTitle')}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                      {t(lang, 'emptyDocsDesc')}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredDocs.map((docItem) => {
                      const meta = docAccent(docItem.type);
                      const IconComp = meta.icon;
                      return (
                        <div
                          key={docItem.id}
                          onClick={() => setActiveDocId(docItem.id)}
                          className="group px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-3.5 min-w-0 flex-1">
                            <div className={`w-9 h-9 rounded-lg ${meta.bg} ${meta.color} flex items-center justify-center shrink-0`}>
                              <IconComp className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {docItem.title}
                                </span>
                                {docItem.confidential && (
                                  <Lock className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                <span>{meta.label}</span>
                                <span aria-hidden="true">·</span>
                                <span>{docItem.folder}</span>
                                <span aria-hidden="true">·</span>
                                <span>{docItem.lastEditedBy}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">
                                  {new Date(docItem.updatedAt).toLocaleDateString(
                                    lang === 'vi' ? 'vi-VN' : 'en-US'
                                  )}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleStar(docItem)}
                              className={`p-2 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700 ${
                                docItem.starred ? 'text-amber-500' : 'text-slate-400'
                              }`}
                              title="Star"
                            >
                              <Star className={`w-4 h-4 ${docItem.starred ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDoc(docItem)}
                              className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                              title={t(lang, 'deleteDoc')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </main>
      </div>

      <OfflineIndicator lang={lang} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <VinaOfficeApp />
    </ErrorBoundary>
  );
}
