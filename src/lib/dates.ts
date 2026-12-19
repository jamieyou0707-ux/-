/** 기기 기준 날짜 문자열 (YYYY-MM-DD). offsetDays 만큼 더한 날. */
export function localDate(offsetDays = 0, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offsetDays);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** 'YYYY-MM-DD' → 기기 시간대의 그날 0시 Date */
export function parseLocalDate(s: string) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** '12월 23일 (화)' 모양 */
export function formatDay(s: string) {
  const d = parseLocalDate(s);
  const w = '일월화수목금토'[d.getDay()];
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${w})`;
}

/** 오늘 기준 며칠 뒤인지 ('오늘', '내일', '3일 뒤', '2일 지남') */
export function relativeDay(s: string) {
  const diff = Math.round((parseLocalDate(s).getTime() - parseLocalDate(localDate()).getTime()) / 86_400_000);
  if (diff === 0) return '오늘';
  if (diff === 1) return '내일';
  if (diff > 1) return `${diff}일 뒤`;
  return `${-diff}일 지남`;
}

export const REVIEW_INTERVALS = [1, 3, 7, 14, 30] as const;
