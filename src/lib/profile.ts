import { LEGAL_VERSION } from '../content/legal';
import { supabase } from './supabase';

export type AgeGroup = '14plus' | 'under14';
export type Consent = { ageGroup: AgeGroup; guardianName: string; guardianEmail: string };
export type AccountProfile = {
  age_group: AgeGroup;
  guardian_status: 'not_required' | 'pending' | 'granted';
  guardian_email: string | null;
};

/** 가입할 때 고른 동의 내용을 계정 메타데이터에 넣을 모양으로 */
export function consentMetadata(c: Consent) {
  return {
    consent: {
      age_group: c.ageGroup,
      guardian_name: c.ageGroup === 'under14' ? c.guardianName.trim() : null,
      guardian_email: c.ageGroup === 'under14' ? c.guardianEmail.trim() : null,
      terms_version: LEGAL_VERSION,
    },
  };
}

export async function getMyProfile(): Promise<AccountProfile | null> {
  const { data, error } = await supabase
    .from('account_profiles')
    .select('age_group, guardian_status, guardian_email')
    .maybeSingle();
  if (error) throw error;
  return data as AccountProfile | null;
}

export async function createMyProfile(c: Consent) {
  const under = c.ageGroup === 'under14';
  const { error } = await supabase.from('account_profiles').insert({
    age_group: c.ageGroup,
    terms_version: LEGAL_VERSION,
    guardian_name: under ? c.guardianName.trim() : null,
    guardian_email: under ? c.guardianEmail.trim() : null,
    guardian_status: under ? 'pending' : 'not_required',
  });
  if (error && error.code !== '23505') throw error; // 이미 있으면 그대로
}

/** 가입할 때 메타데이터에 남긴 동의가 있으면 꺼냅니다. */
export function consentFromMetadata(meta: Record<string, unknown> | undefined): Consent | null {
  const c = meta?.consent as
    | { age_group?: AgeGroup; guardian_name?: string | null; guardian_email?: string | null }
    | undefined;
  if (!c?.age_group) return null;
  if (c.age_group === 'under14' && !c.guardian_email) return null;
  return { ageGroup: c.age_group, guardianName: c.guardian_name ?? '', guardianEmail: c.guardian_email ?? '' };
}
