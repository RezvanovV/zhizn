// Все обращения к базе — в одном месте. Страницы зовут только эти функции.
import { supabase } from './supabase';
import { detectPlatform } from './format';
import type { ActionStatus, Area, CalendarEvent, Card, CardWithSource, IPhoneSnapshot, RecipeJob, Source, SourceWithCards, WorkerReport } from './types';

type Res = { data: unknown; error: { message: string } | null };
type ReviewApproval = { id: string; areaId: string; type: Card['type'] };

async function q<T>(p: PromiseLike<Res>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}

const CARD_WITH_SOURCE = '*, sources(url, platform, title, created_at)';

export const api = {
  // ---------- сферы ----------
  areas: () => q<Area[]>(supabase.from('areas').select('*').order('position').order('name')),

  area: (id: string) => q<Area>(supabase.from('areas').select('*').eq('id', id).single()),

  addArea: async (name: string, color: string) => {
    const areas = await api.areas();
    const position = Math.max(0, ...areas.map((a) => a.position)) + 1;
    return q<Area>(supabase.from('areas').insert({ name: name.trim(), color, position }).select().single());
  },

  renameArea: (id: string, name: string) => q(supabase.from('areas').update({ name: name.trim() }).eq('id', id)),

  deleteArea: (id: string) => q(supabase.from('areas').delete().eq('id', id)),

  /** Сколько подтверждённых карточек в каждой сфере */
  areaCounts: async (): Promise<Record<string, number>> => {
    const rows = await q<{ area_id: string | null }[]>(
      supabase.from('cards').select('area_id').eq('status', 'approved'),
    );
    const counts: Record<string, number> = {};
    for (const r of rows) if (r.area_id) counts[r.area_id] = (counts[r.area_id] ?? 0) + 1;
    return counts;
  },

  // ---------- источники (входящие) ----------
  sources: () =>
    q<SourceWithCards[]>(
      supabase.from('sources').select(
        'id,url,platform,title,author,duration_sec,thumbnail_url,status,progress,step,error,created_at,processed_at,cards(id,type,status)',
      ).order('created_at', { ascending: false }),
    ),

  source: (id: string) => q<Source>(supabase.from('sources').select('*').eq('id', id).single()),

  workerMonitor: () => q<WorkerReport | null>(supabase.from('processing_monitor')
    .select('updated_at,snapshot').maybeSingle()),

  addSource: (url: string) =>
    q<Source>(supabase.from('sources').insert({ url: url.trim(), platform: detectPlatform(url) }).select().single()),

  retrySource: (id: string) =>
    q(supabase.from('sources').update({ status: 'pending', error: null, progress: 0, step: null }).eq('id', id)),

  deleteSource: (id: string) => q(supabase.from('sources').delete().eq('id', id)),

  addRecipe: (areaId: string, title: string, content: Card['content']) =>
    q<Card>(supabase.from('cards').insert({area_id:areaId,source_id:null,type:'recipe',title,content,status:'approved',approved_at:new Date().toISOString()}).select().single()),
  trashCards: () => q<Card[]>(supabase.from('cards').select('*').eq('status','rejected').not('approved_at','is',null).order('created_at',{ascending:false})),
  restoreCard: (id: string) => q(supabase.from('cards').update({status:'approved'}).eq('id',id).eq('status','rejected')),
  // ---------- карточки ----------
  cardsBySource: (sourceId: string) =>
    q<Card[]>(
      supabase.from('cards').select('*').eq('source_id', sourceId).order('timecode_sec', { nullsFirst: true }),
    ),

  cardsByArea: (areaId: string) =>
    q<CardWithSource[]>(
      supabase
        .from('cards')
        .select(CARD_WITH_SOURCE)
        .eq('area_id', areaId)
        .eq('status', 'approved')
        .order('created_at', { ascending: false }),
    ),

  card: (id: string) => q<CardWithSource>(supabase.from('cards').select(CARD_WITH_SOURCE).eq('id', id).single()),

  updateCard: (id: string, patch: Pick<Card, 'type' | 'title' | 'content'>) =>
    q(supabase.from('cards').update(patch).eq('id', id)),

  recipeJob: (id: string) => q<RecipeJob | null>(
    supabase.from('recipe_jobs').select('status,result,error').eq('card_id', id).maybeSingle(),
  ),

  requestRecipe: (id: string) =>
    q(supabase.from('recipe_jobs').upsert({ card_id: id, status: 'pending', result: null, error: null })),

  dismissRecipe: (id: string) =>
    q(supabase.from('recipe_jobs').update({ status: 'applied' }).eq('card_id', id).eq('status', 'done')),

  reviewCards: async (approvals: ReviewApproval[], rejectIds: string[]) => {
    const groups = new Map<string, { area_id: string; type: Card['type']; ids: string[] }>();
    for (const { id, areaId, type } of approvals) {
      const key = `${areaId}:${type}`;
      const group = groups.get(key) ?? { area_id: areaId, type, ids: [] };
      group.ids.push(id);
      groups.set(key, group);
    }
    const approved_at = new Date().toISOString();
    for (const { ids, ...fields } of groups.values()) {
      await q(
        supabase
          .from('cards')
          .update({ ...fields, status: 'approved', approved_at })
          .eq('status', 'draft')
          .in('id', ids),
      );
    }
    if (rejectIds.length) {
      await q(supabase.from('cards').update({ status: 'rejected' }).eq('status', 'draft').in('id', rejectIds));
    }
  },

  setAction: (id: string, action: ActionStatus) =>
    q(
      supabase
        .from('cards')
        .update(action === 'done' ? { action_status: action, last_done_at: new Date().toISOString() } : { action_status: action })
        .eq('id', id),
    ),

  moveCard: (id: string, areaId: string) => q(supabase.from('cards').update({ area_id: areaId }).eq('id', id)),

  removeCard: (id: string) => q(supabase.from('cards').update({ status: 'rejected' }).eq('id', id)),

  /** Поиск по тексту карточек (русская морфология) */
  search: (text: string) =>
    q<CardWithSource[]>(
      supabase
        .from('cards')
        .select(CARD_WITH_SOURCE)
        .eq('status', 'approved')
        .textSearch('search', text, { type: 'websearch', config: 'russian' })
        .limit(30),
    ),

  /** «Давно лежит»: хотел попробовать больше 2 недель назад */
  staleWant: async () => {
    const twoWeeksAgo = new Date(Date.now() - 14 * 86400_000).toISOString();
    const rows = await q<Card[]>(
      supabase
        .from('cards')
        .select('*')
        .eq('status', 'approved')
        .eq('action_status', 'want')
        .lt('created_at', twoWeeksAgo)
        .order('created_at')
        .limit(1),
    );
    return rows[0] ?? null;
  },

  stats: async () => {
    const cards = await q<{ source_id: string | null }[]>(
      supabase.from('cards').select('source_id').eq('status', 'approved'),
    );
    return { cards: cards.length, sources: new Set(cards.map((c) => c.source_id).filter(Boolean)).size };
  },

  // ---------- календарь ----------
  iPhoneSnapshot: () => q<IPhoneSnapshot | null>(
    supabase.from('iphone_sync').select('last_sync_at,events,reminders').maybeSingle(),
  ),

  iPhoneConnection: () => q<{ key_hash: string | null; last_sync_at: string | null } | null>(
    supabase.from('iphone_sync').select('key_hash,last_sync_at').maybeSingle(),
  ),

  setIPhoneKey: (key_hash: string | null) =>
    q(supabase.from('iphone_sync').upsert(key_hash
      ? { key_hash } : { key_hash, events: [], reminders: [], last_sync_at: null }, { onConflict: 'owner_id' })),

  eventsBetween: (from: Date, to: Date) =>
    q<CalendarEvent[]>(
      supabase
        .from('events')
        .select('*')
        .gte('starts_at', from.toISOString())
        .lt('starts_at', to.toISOString())
        .neq('status', 'cancelled')
        .order('starts_at'),
    ),
};
