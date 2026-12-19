import { localDate } from './dates';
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

// ── 오답 ──────────────────────────────────────────

export const REASONS = ['개념 부족', '계산 실수', '문제 잘못 읽음', '시간 부족', '찍어서 맞힘', '기타'] as const;
export const OTHER_REASON = '기타';

export type ImageKind = 'problem' | 'solution' | 'handwriting';
export type NoteImage = { id: string; kind: ImageKind; storage_path: string; sort_order: number };

export type NoteFields = {
  subject_id: string;
  unit_id: string | null;
  title: string;
  source: string;
  solution_text: string;
  my_answer: string;
  correct_answer: string;
  reasons: string[];
  reason_other: string;
};

export type Note = NoteFields & {
  id: string;
  mastered: boolean;
  review_stage: number;
  next_review_at: string | null;
  created_at: string;
  updated_at: string;
  note_images: NoteImage[];
};

const NOTE_COLUMNS =
  'id, subject_id, unit_id, title, source, solution_text, my_answer, correct_answer, reasons, reason_other, mastered, review_stage, next_review_at, created_at, updated_at, note_images(id, kind, storage_path, sort_order)';

export type NoteFilter = 'todo' | 'done' | 'all';

export async function listNotes(subjectId: string, filter: NoteFilter, unitId: string | null): Promise<Note[]> {
  let q = supabase.from('notes').select(NOTE_COLUMNS).eq('subject_id', subjectId);
  if (filter === 'todo') q = q.eq('mastered', false);
  if (filter === 'done') q = q.eq('mastered', true);
  if (unitId) q = q.eq('unit_id', unitId);
  const rows = check(await q.order('created_at', { ascending: false }));
  return (rows as Note[]).map(sortImages);
}

export async function getNote(id: string): Promise<Note> {
  return sortImages(check(await supabase.from('notes').select(NOTE_COLUMNS).eq('id', id).single()) as Note);
}

function sortImages(note: Note): Note {
  return { ...note, note_images: [...(note.note_images ?? [])].sort((a, b) => a.sort_order - b.sort_order) };
}

export async function createNote(fields: NoteFields): Promise<string> {
  // 새 오답은 다음 날 첫 복습
  const row = check(
    await supabase
      .from('notes')
      .insert({ ...fields, review_stage: 0, next_review_at: localDate(1) })
      .select('id')
      .single(),
  ) as { id: string };
  return row.id;
}

export async function updateNote(id: string, fields: Partial<NoteFields>) {
  check(await supabase.from('notes').update(fields).eq('id', id));
}

/** 완료 표시를 바꿉니다. 완료를 풀면 복습을 처음(내일)부터 다시 시작해요. */
export async function setMastered(id: string, mastered: boolean) {
  const patch = mastered
    ? { mastered: true, next_review_at: null }
    : { mastered: false, review_stage: 0, next_review_at: localDate(1) };
  check(await supabase.from('notes').update(patch).eq('id', id));
  return patch;
}

// ── 검색 ─────────────────────────────────────────

export type SearchPeriod = 'all' | 'week' | 'month' | 'quarter';
export type SearchQuery = {
  text: string;
  subjectId: string | null;
  unitId: string | null;
  reasons: string[];
  period: SearchPeriod;
  status: NoteFilter;
};
const PERIOD_DAYS: Record<SearchPeriod, number | null> = { all: null, week: 7, month: 30, quarter: 90 };
export const SEARCH_LIMIT = 200;

/** 글자(제목·출처·풀이·기타 이유)와 과목·단원·틀린 이유·기간·상태로 오답 찾기. 최신순, 최대 200개. */
export async function searchNotes(q: SearchQuery): Promise<DueNote[]> {
  let query = supabase.from('notes').select(`${NOTE_COLUMNS}, subjects(name, color)`);
  // 검색어에서 PostgREST 필터 문법에 쓰이는 글자는 빼고 찾습니다.
  const words = q.text.replace(/[,()%*\\:"]/g, ' ').trim().split(/\s+/).filter(Boolean);
  for (const w of words) {
    query = query.or(
      ['title', 'source', 'solution_text', 'reason_other', 'my_answer', 'correct_answer'].map((c) => `${c}.ilike.*${w}*`).join(','),
    );
  }
  if (q.subjectId) query = query.eq('subject_id', q.subjectId);
  if (q.unitId) query = query.eq('unit_id', q.unitId);
  if (q.reasons.length > 0) query = query.overlaps('reasons', q.reasons);
  const days = PERIOD_DAYS[q.period];
  if (days) query = query.gte('created_at', new Date(Date.now() - days * 86_400_000).toISOString());
  if (q.status === 'todo') query = query.eq('mastered', false);
  if (q.status === 'done') query = query.eq('mastered', true);
  const rows = check(await query.order('created_at', { ascending: false }).limit(SEARCH_LIMIT));
  return (rows as unknown as DueNote[]).map((n) => sortImages(n) as DueNote);
}

// ── 통계 ─────────────────────────────────────────

export type StatNote = { id: string; subject_id: string; unit_id: string | null; reasons: string[]; mastered: boolean; created_at: string; next_review_at: string | null };
export type StatReview = { note_id: string; result: ReviewResult; reviewed_at: string };

/** 통계용: 내 오답 전체(가벼운 칸만)와 최근 90일 복습 기록, 단원 이름 */
export async function loadStatsData() {
  const PAGE = 1000;
  const notes: StatNote[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = check(
      await supabase
        .from('notes')
        .select('id, subject_id, unit_id, reasons, mastered, created_at, next_review_at')
        .order('created_at')
        .range(from, from + PAGE - 1),
    ) as StatNote[];
    notes.push(...rows);
    if (rows.length < PAGE) break;
  }
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const reviews: StatReview[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = check(
      await supabase
        .from('reviews')
        .select('note_id, result, reviewed_at')
        .gte('reviewed_at', since)
        .order('reviewed_at')
        .range(from, from + PAGE - 1),
    ) as StatReview[];
    reviews.push(...rows);
    if (rows.length < PAGE) break;
  }
  const units = check(await supabase.from('units').select('id, subject_id, name, sort_order')) as Unit[];
  return { notes, reviews, units };
}

// ── 복습 ─────────────────────────────────────────

export type DueNote = Note & { subjects: { name: string; color: string } | null };

/** 오늘(또는 지난) 복습할 오답. 오래 밀린 것부터. */
export async function listDueNotes(): Promise<DueNote[]> {
  const rows = check(
    await supabase
      .from('notes')
      .select(`${NOTE_COLUMNS}, subjects(name, color)`)
      .eq('mastered', false)
      .lte('next_review_at', localDate())
      .order('next_review_at', { ascending: true })
      .order('created_at', { ascending: true }),
  );
  return (rows as unknown as DueNote[]).map((n) => sortImages(n) as DueNote);
}

/** 완료하지 않은 오답의 다음 복습일 목록 (알림과 홈 요약용) */
export async function listUpcomingReviewDates(): Promise<string[]> {
  const rows = check(
    await supabase.from('notes').select('next_review_at').eq('mastered', false).not('next_review_at', 'is', null),
  ) as { next_review_at: string }[];
  return rows.map((r) => r.next_review_at);
}

export type ReviewResult = 'correct' | 'wrong';

export async function recordReview(noteId: string, result: ReviewResult) {
  const rows = check(
    await supabase.rpc('record_review', { p_note_id: noteId, p_result: result, p_today: localDate() }),
  ) as { review_stage: number; next_review_at: string | null; mastered: boolean }[];
  return rows[0];
}

export async function deleteNoteRow(id: string) {
  check(await supabase.from('notes').delete().eq('id', id));
}

export async function addNoteImages(noteId: string, images: { kind: ImageKind; storage_path: string; sort_order: number }[]) {
  if (images.length === 0) return;
  check(await supabase.from('note_images').insert(images.map((i) => ({ ...i, note_id: noteId }))));
}

export async function deleteNoteImages(ids: string[]) {
  if (ids.length === 0) return;
  check(await supabase.from('note_images').delete().in('id', ids));
}

export async function updateImageOrder(images: { id: string; sort_order: number }[]) {
  const results = await Promise.all(
    images.map((i) => supabase.from('note_images').update({ sort_order: i.sort_order }).eq('id', i.id)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

// ── 회원 탈퇴 ─────────────────────────────────────

export async function deleteMyAccountRow() {
  check(await supabase.rpc('delete_my_account'));
}
