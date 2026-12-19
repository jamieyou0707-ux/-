import { FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from './supabase';

type Result = { status?: string; guardianEmail?: string; error?: string; left?: number };

const MESSAGES: Record<string, string> = {
  bad_email: '보호자 이메일 주소를 다시 확인해 주세요.',
  same_as_child: '보호자 이메일은 내 이메일과 달라야 해요.',
  too_soon: '방금 보냈어요. 1분 뒤에 다시 보낼 수 있어요.',
  too_many_today: '오늘은 더 보낼 수 없어요. 내일 다시 시도해 주세요.',
  mail_not_configured: '아직 메일 발송 설정이 안 되어 있어요. 운영자에게 알려 주세요.',
  mail_failed: '메일을 보내지 못했어요. 잠시 뒤에 다시 시도해 주세요.',
  bad_code: '메일에 있는 6자리 숫자 코드를 넣어 주세요.',
  no_code: '먼저 보호자에게 동의 메일을 보내 주세요.',
  expired: '코드가 만료됐어요. 메일을 다시 보내 주세요.',
  too_many_attempts: '코드를 너무 많이 틀렸어요. 메일을 다시 보내 주세요.',
  no_profile: '약관 동의 기록이 없어요. 다시 로그인해 주세요.',
};

async function call(body: Record<string, unknown>): Promise<Result> {
  const { data, error } = await supabase.functions.invoke<Result>('guardian-consent', { body });
  if (!error) return data ?? {};
  if (error instanceof FunctionsHttpError) {
    try {
      const res = (await error.context.json()) as Result;
      if (res?.error) return res;
    } catch {
      // 아래 기본 메시지
    }
    if (error.context.status === 404) return { error: 'not_deployed' };
  }
  return { error: 'network' };
}

export function guardianErrorMessage(r: Result) {
  if (r.error === 'wrong_code')
    return r.left && r.left > 0 ? `코드가 맞지 않아요. ${r.left}번 더 시도할 수 있어요.` : '코드가 맞지 않아요. 메일을 다시 보내 주세요.';
  if (r.error === 'not_deployed') return '보호자 동의 서버가 아직 준비되지 않았어요. 운영자에게 알려 주세요.';
  if (r.error === 'network') return '연결에 문제가 있어요. 인터넷 연결을 확인하고 다시 시도해 주세요.';
  return (r.error && MESSAGES[r.error]) || '문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요.';
}

/** 보호자에게 동의 코드 메일을 보냅니다. 보호자 이메일을 고칠 때는 newEmail을 넘깁니다. */
export function sendGuardianMail(newEmail?: string, newName?: string) {
  return call({ action: 'send', guardianEmail: newEmail, guardianName: newName });
}

/** 보호자가 받은 코드를 확인합니다. 맞으면 status 'granted'. */
export function verifyGuardianCode(code: string) {
  return call({ action: 'verify', code: code.trim() });
}
