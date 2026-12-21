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
