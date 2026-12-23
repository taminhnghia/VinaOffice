import { getAllShellNavItems } from '../config/appNavigationGroups.ts';
import { getAllRegisteredTools, normalizeViText } from './toolRegistry.ts';
import { VIETNAMESE_TEMPLATE_HUB_CATALOG } from './templateHubService.ts';
import { canUserSeeObject, type WorkObjectRef } from './connectedObjectsService.ts';
import type { LocalStoredFileEntry } from './localIndexedDbStorage.ts';

export type UniversalSearchCategory =
  | 'app'
  | 'utility'
  | 'template'
  | 'drive_file'
  | 'work_object';

export interface UniversalSearchHit {
  id: string;
  category: UniversalSearchCategory;
  title: string;
  subtitle: string;
  deepLink: string;
  /** Clearly separates local device data from connected workspace records */
  origin: 'local' | 'connected';
  score: number;
}

export interface UniversalSearchInput {
  query: string;
  actorUid: string;
  actorOrgId?: string;
  localFiles?: readonly LocalStoredFileEntry[];
  workObjects?: readonly WorkObjectRef[];
  categories?: readonly UniversalSearchCategory[];
  limit?: number;
}

const RECENT_SEARCH_STORAGE_KEY = 'vinaoffice_recent_searches_v43';

function scoreMatch(haystackRaw: string, tokens: string[]): number {
  const haystack = normalizeViText(haystackRaw);
  if (!haystack) return 0;
  let score = 0;
  for (const tok of tokens) {
    if (!haystack.includes(tok)) return 0;
    score += haystack.startsWith(tok) ? 3 : 1;
  }
  return score;
}

/**
 * Permission-aware, Vietnamese diacritic-insensitive universal search.
 * Strictly filters local files by ownerUid and work objects by canUserSeeObject
 * so private titles/snippets never leak across accounts or organizations.
 */
export function runUniversalSearch(input: UniversalSearchInput): UniversalSearchHit[] {
  const normalizedQ = normalizeViText(input.query);
  if (!normalizedQ) return [];
  const tokens = normalizedQ.split(' ').filter(Boolean);
  if (tokens.length === 0) return [];

  const allow = input.categories && input.categories.length > 0 ? new Set(input.categories) : null;
  const hits: UniversalSearchHit[] = [];

  if (!allow || allow.has('app')) {
    for (const app of getAllShellNavItems()) {
      const score = scoreMatch(`${app.labelVi} ${app.labelEn} ${app.descVi} ${app.groupId}`, tokens);
      if (score > 0) {
        hits.push({
          id: `app:${app.id}`,
          category: 'app',
          title: app.labelVi,
          subtitle: app.descVi,
          deepLink: app.deepLink,
          origin: app.modeTag === 'LOCAL' ? 'local' : 'connected',
          score: score + 2,
        });
      }
    }
  }

  if (!allow || allow.has('utility')) {
    for (const tool of getAllRegisteredTools()) {
      const score = scoreMatch(`${tool.id} ${tool.titleVi} ${tool.titleEn} ${tool.descVi} ${tool.category}`, tokens);
      if (score > 0) {
        hits.push({
          id: `tool:${tool.id}`,
          category: 'utility',
          title: tool.titleVi,
          subtitle: `${tool.pricing} · ${tool.processingMode}`,
          deepLink: `/?section=utilities&tool=${encodeURIComponent(tool.id)}`,
          origin: tool.processingMode === 'local' ? 'local' : 'connected',
          score,
        });
      }
    }
  }

  if (!allow || allow.has('template')) {
    for (const tpl of VIETNAMESE_TEMPLATE_HUB_CATALOG) {
      const score = scoreMatch(`${tpl.titleVi} ${tpl.category} ${tpl.legalSourceRef || ''} ${tpl.format}`, tokens);
      if (score > 0) {
        hits.push({
          id: `tpl:${tpl.id}`,
          category: 'template',
          title: tpl.titleVi,
          subtitle: `Mẫu tham khảo (${tpl.format.toUpperCase()})`,
          deepLink: `/?section=templates&tpl=${encodeURIComponent(tpl.id)}`,
          origin: 'local',
          score,
        });
      }
    }
  }

  if ((!allow || allow.has('drive_file')) && input.localFiles) {
    for (const file of input.localFiles) {
      if (file.trashedAt) continue;
      // Strict account isolation: never expose another account's local file metadata or snippet
      if (file.ownerUid !== input.actorUid) continue;
      const score = scoreMatch(`${file.name} ${file.folder} ${(file.tags || []).join(' ')}`, tokens);
      if (score > 0) {
        hits.push({
          id: `drive:${file.id}`,
          category: 'drive_file',
          title: file.name,
          subtitle: `${file.folder} · v${file.version} · Thiết bị này`,
          deepLink: '/?section=vinadrive',
          origin: 'local',
          score: score + 1,
        });
      }
    }
  }

  if ((!allow || allow.has('work_object')) && input.workObjects) {
    for (const obj of input.workObjects) {
      if (!canUserSeeObject(obj, input.actorUid, input.actorOrgId)) continue;
      const score = scoreMatch(`${obj.title} ${obj.kind} ${obj.scope}`, tokens);
      if (score > 0) {
        hits.push({
          id: `obj:${obj.kind}:${obj.id}`,
          category: 'work_object',
          title: obj.title,
          subtitle: `${obj.kind} · ${obj.scope}`,
          deepLink: `/?section=hub&entity=${encodeURIComponent(`${obj.kind}:${obj.id}`)}`,
          origin: obj.scope === 'personal' ? 'local' : 'connected',
          score,
        });
      }
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, input.limit ?? 20);
}

export function getRecentSearchQueries(): string[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCH_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function recordRecentSearchQuery(query: string): string[] {
  const clean = String(query || '').trim().slice(0, 80);
  if (!clean) return getRecentSearchQueries();
  const next = [clean, ...getRecentSearchQueries().filter((q) => q.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(RECENT_SEARCH_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
  }
  return next;
}
