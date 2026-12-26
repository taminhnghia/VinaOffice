export interface SafePwaUpdateState {
  updateAvailable: boolean;
  hasUnsavedWork: boolean;
  deferredBecauseDirty: boolean;
  messageVi: string;
}

const dirtyFlags = new Set<string>();

/**
 * Mark an active editor/module as having unsaved local changes so PWA updates
 * never interrupt or reload the user's open document automatically.
 */
export function setUnsavedWorkFlag(moduleId: string, isDirty: boolean): void {
  const key = String(moduleId || '').trim();
  if (!key) return;
  if (isDirty) dirtyFlags.add(key);
  else dirtyFlags.delete(key);
}

export function hasAnyUnsavedWork(): boolean {
  return dirtyFlags.size > 0;
}

export function getDirtyModules(): string[] {
  return Array.from(dirtyFlags);
}

export function evaluateSafePwaUpdate(updateWaiting: boolean): SafePwaUpdateState {
  const dirty = hasAnyUnsavedWork();
  if (!updateWaiting) {
    return {
      updateAvailable: false,
      hasUnsavedWork: dirty,
      deferredBecauseDirty: false,
      messageVi: 'Ứng dụng đang ở phiên bản mới nhất.',
    };
  }
  if (dirty) {
    return {
      updateAvailable: true,
      hasUnsavedWork: true,
      deferredBecauseDirty: true,
      messageVi:
        'Đã có phiên bản mới. Hệ thống tạm hoãn tự tải lại vì bạn có tài liệu chưa lưu — hãy lưu trước khi cập nhật.',
    };
  }
  return {
    updateAvailable: true,
    hasUnsavedWork: false,
    deferredBecauseDirty: false,
    messageVi: 'Đã có phiên bản mới sẵn sàng. Nhấn để cập nhật an toàn.',
  };
}

export function applyPwaUpdateSafely(
  reloadFn: () => void,
  options: { force?: boolean } = {}
): { applied: boolean; reason: 'ok' | 'blocked_unsaved_work' } {
  if (hasAnyUnsavedWork() && !options.force) {
    return { applied: false, reason: 'blocked_unsaved_work' };
  }
  reloadFn();
  return { applied: true, reason: 'ok' };
}

export const SAFE_RUNTIME_CACHE_NAMES = [
  'vinaoffice-editors-v470',
  'vinaoffice-vendors-v470',
  'google-fonts-cache',
  'gstatic-fonts-cache',
] as const;

export interface SmartPwaCacheSummary {
  supported: boolean;
  cacheNames: string[];
  totalEntries: number;
  preservesIndexedDb: true;
}

export async function getSmartPwaCacheSummary(): Promise<SmartPwaCacheSummary> {
  if (typeof caches === 'undefined' || !caches) {
    return { supported: false, cacheNames: [], totalEntries: 0, preservesIndexedDb: true };
  }
  try {
    const names = await caches.keys();
    let totalEntries = 0;
    for (const name of names) {
      const c = await caches.open(name);
      const keys = await c.keys();
      totalEntries += keys.length;
    }
    return { supported: true, cacheNames: names, totalEntries, preservesIndexedDb: true };
  } catch {
    return { supported: false, cacheNames: [], totalEntries: 0, preservesIndexedDb: true };
  }
}

/**
 * Deletes only stale/runtime CacheStorage assets (editors/vendors/old versions).
 * Never touches IndexedDB (`vinaoffice_local_drive_v2`) or localStorage user data.
 */
export async function clearSafeRuntimeCaches(
  options: { includeOutdatedOnly?: boolean } = {}
): Promise<{ deletedCount: number; preservedIndexedDb: true }> {
  if (typeof caches === 'undefined' || !caches) {
    return { deletedCount: 0, preservedIndexedDb: true };
  }
  let deletedCount = 0;
  try {
    const names = await caches.keys();
    for (const name of names) {
      const isCurrentShell = name.includes('vinaoffice-shell-v470');
      const isCurrentRuntime = (SAFE_RUNTIME_CACHE_NAMES as readonly string[]).includes(name);
      const shouldDelete = options.includeOutdatedOnly
        ? !isCurrentShell && !isCurrentRuntime
        : !isCurrentShell;
      if (shouldDelete) {
        const ok = await caches.delete(name);
        if (ok) deletedCount += 1;
      }
    }
  } catch {
    // ignore CacheStorage access restrictions
  }
  return { deletedCount, preservedIndexedDb: true };
}

