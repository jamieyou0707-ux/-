import { localDate } from './dates';
import type { StatNote, StatReview, Subject, Unit } from './db';
import { REASONS } from './db';

export type Rate = { correct: number; total: number }; // 복습 성공률 재료
export const rateText = (r: Rate) => (r.total === 0 ? '—' : `${Math.round((r.correct / r.total) * 100)}%`);

export type SubjectStat = { subject: Subject; total: number; mastered: number; rate: Rate };
export type ReasonStat = { reason: string; count: number };
export type UnitStat = { unit: Unit; subject: Subject | undefined; open: number; wrong: number; rate: Rate };
export type WeekStat = { label: string; added: number; rate: Rate };

export type Stats = {
  total: number;
  mastered: number;
  dueToday: number;
  addedThisWeek: number;
  rate30: Rate;
  bySubject: SubjectStat[];
  byReason: ReasonStat[];
  weakUnits: UnitStat[];
  weeks: WeekStat[];
};

const add = (r: Rate, ok: boolean) => {
  r.total++;
  if (ok) r.correct++;
};

export function computeStats(subjects: Subject[], units: Unit[], notes: StatNote[], reviews: StatReview[]): Stats {
  const today = localDate();
  const now = Date.now();
  const DAY = 86_400_000;
  const noteById = new Map(notes.map((n) => [n.id, n]));

  // 과목별
  const bySubjectMap = new Map(subjects.map((s) => [s.id, { subject: s, total: 0, mastered: 0, rate: { correct: 0, total: 0 } }]));
  for (const n of notes) {
    const st = bySubjectMap.get(n.subject_id);
    if (!st) continue;
    st.total++;
    if (n.mastered) st.mastered++;
  }

  // 단원별 (지금 복습 중인 오답 수, 복습에서 또 틀린 횟수)
  const unitMap = new Map(
    units.map((u) => [u.id, { unit: u, subject: subjects.find((s) => s.id === u.subject_id), open: 0, wrong: 0, rate: { correct: 0, total: 0 } }]),
  );
  for (const n of notes) {
    if (n.unit_id && !n.mastered) {
      const st = unitMap.get(n.unit_id);
      if (st) st.open++;
    }
  }

  // 복습 기록: 최근 30일 성공률, 과목·단원별 성공률
  const rate30: Rate = { correct: 0, total: 0 };
  for (const r of reviews) {
    const ok = r.result === 'correct';
    const t = new Date(r.reviewed_at).getTime();
    if (now - t <= 30 * DAY) add(rate30, ok);
    const n = noteById.get(r.note_id);
    if (!n) continue;
    const s = bySubjectMap.get(n.subject_id);
    if (s) add(s.rate, ok);
    const u = n.unit_id ? unitMap.get(n.unit_id) : undefined;
    if (u) {
      add(u.rate, ok);
      if (!ok) u.wrong++;
    }
  }

  // 틀린 이유별 (6종 순서대로)
  const reasonCount = new Map<string, number>(REASONS.map((r) => [r, 0]));
  for (const n of notes) for (const r of n.reasons) reasonCount.set(r, (reasonCount.get(r) ?? 0) + 1);

  // 최근 4주 (이번 주가 맨 오른쪽): 새로 쓴 오답 수와 복습 성공률
  const weeks: WeekStat[] = [];
  for (let w = 3; w >= 0; w--) {
    const end = now - w * 7 * DAY;
    const start = end - 7 * DAY;
    const inRange = (iso: string) => {
      const t = new Date(iso).getTime();
      return t > start && t <= end;
    };
    const rate: Rate = { correct: 0, total: 0 };
    for (const r of reviews) if (inRange(r.reviewed_at)) add(rate, r.result === 'correct');
    weeks.push({ label: w === 0 ? '이번 주' : `${w}주 전`, added: notes.filter((n) => inRange(n.created_at)).length, rate });
  }

  // 약한 단원: 복습 중인 오답이 많고 또 틀린 횟수가 많은 순서 (상위 5개)
  const weakUnits = [...unitMap.values()]
    .filter((u) => u.open > 0 || u.wrong > 0)
    .sort((a, b) => b.open + b.wrong * 2 - (a.open + a.wrong * 2))
    .slice(0, 5);

  return {
    total: notes.length,
    mastered: notes.filter((n) => n.mastered).length,
    dueToday: notes.filter((n) => !n.mastered && n.next_review_at && n.next_review_at <= today).length,
    addedThisWeek: weeks[3].added,
    rate30,
    bySubject: [...bySubjectMap.values()],
    byReason: [...reasonCount.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
    weakUnits,
    weeks,
  };
}
