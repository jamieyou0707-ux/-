import { supabase } from './supabase';

export type Subject = { id: string; name: string; color: string; sort_order: number };
export type Unit = { id: string; subject_id: string; name: string; sort_order: number };

export const SUBJECT_COLORS = ['#ef4444', '#ea580c', '#ca8a04', '#16a34a', '#0891b2', '#2563eb', '#9333ea', '#db2777', '#475569'];

function check<T>(res: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (res.error) throw res.error;
  return res.data as T;
}

/** 이름이 겹칠 때 등 DB 오류를 쉬운 말로 */
export function dbErrorMessage(error: unknown): string {
  const e = error as { code?: string; message?: string };
  if (e?.code === '23505') return '같은 이름이 이미 있어요.';
  if (e?.code === '23514') return '이름이 비어 있거나 너무 길어요.';
  if (e?.code === 'PGRST205' || e?.code === '42P01' || e?.code === 'PGRST202')
    return '서버에 표가 아직 없어요. README의 "DB 만들기"를 먼저 해 주세요.';
  const msg = e?.message ?? String(error);
  if (msg.toLowerCase().includes('fetch') || msg.toLowerCase().includes('network')) return '인터넷 연결을 확인해 주세요.';
  return `문제가 생겼어요: ${msg}`;
}

// ── 과목 ──────────────────────────────────────────

export async function listSubjects(): Promise<Subject[]> {
  const load = async () =>
    check(await supabase.from('subjects').select('id, name, color, sort_order').order('sort_order').order('created_at'));
  let rows = await load();
  if (rows.length === 0) {
    // 처음 쓰는 사람이면 기본 5과목을 만들어 줍니다.
    check(await supabase.rpc('ensure_default_subjects'));
    rows = await load();
  }
  return rows;
}

export async function getSubject(id: string): Promise<Subject> {
  return check(await supabase.from('subjects').select('id, name, color, sort_order').eq('id', id).single());
}

export async function addSubject(name: string, color: string, sortOrder: number) {
  check(await supabase.from('subjects').insert({ name: name.trim(), color, sort_order: sortOrder }));
}

export async function updateSubject(id: string, patch: Partial<Pick<Subject, 'name' | 'color'>>) {
  const p = { ...patch, ...(patch.name !== undefined ? { name: patch.name.trim() } : {}) };
  check(await supabase.from('subjects').update(p).eq('id', id));
}

export async function deleteSubject(id: string) {
  check(await supabase.from('subjects').delete().eq('id', id));
}

export async function countNotes(subjectId: string): Promise<number> {
  const { count, error } = await supabase
    .from('notes')
    .select('id', { count: 'exact', head: true })
    .eq('subject_id', subjectId);
  if (error) throw error;
  return count ?? 0;
}

// ── 단원 ──────────────────────────────────────────

export async function listUnits(subjectId: string): Promise<Unit[]> {
  return check(
    await supabase
      .from('units')
      .select('id, subject_id, name, sort_order')
      .eq('subject_id', subjectId)
      .order('sort_order')
      .order('created_at'),
  );
}

export async function addUnit(subjectId: string, name: string, sortOrder: number) {
  check(await supabase.from('units').insert({ subject_id: subjectId, name: name.trim(), sort_order: sortOrder }));
}

export async function renameUnit(id: string, name: string) {
  check(await supabase.from('units').update({ name: name.trim() }).eq('id', id));
}

export async function deleteUnit(id: string) {
  check(await supabase.from('units').delete().eq('id', id));
}

// ── 순서 바꾸기 (과목·단원 공통) ──────────────────────

/** 목록 순서대로 sort_order를 0,1,2… 로 다시 매깁니다. */
export async function saveOrder(table: 'subjects' | 'units', ids: string[]) {
  const results = await Promise.all(
    ids.map((id, i) => supabase.from(table).update({ sort_order: i }).eq('id', id)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

/** 배열에서 index 항목을 위(-1)나 아래(+1)로 한 칸 옮긴 새 배열 */
export function moveItem<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const to = index + delta;
  if (to < 0 || to >= items.length) return items;
  const next = items.slice();
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}
