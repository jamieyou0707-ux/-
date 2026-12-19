import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from './supabase';

type AuthState = {
  session: Session | null;
  /** 저장된 로그인 정보를 아직 불러오는 중인지 */
  loading: boolean;
};

const AuthContext = createContext<AuthState>({ session: null, loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setState({ session: data.session, loading: false });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({ session, loading: false });
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

/** Supabase 오류를 쉬운 한국어로 바꿉니다. */
export function authErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const code = (error as { code?: string } | null)?.code ?? '';
  const m = message.toLowerCase();
  if (code === 'invalid_credentials' || m.includes('invalid login credentials'))
    return '이메일 또는 비밀번호가 맞지 않아요.';
  if (code === 'email_not_confirmed' || m.includes('email not confirmed'))
    return '이메일 인증이 아직 안 됐어요. 메일로 받은 인증 코드를 넣어 주세요.';
  if (code === 'user_already_exists' || m.includes('already registered'))
    return '이미 가입된 이메일이에요. 로그인해 주세요.';
  if (code === 'weak_password' || m.includes('password should'))
    return '비밀번호가 너무 약해요. 8자 이상으로 정해 주세요.';
  if (code === 'otp_expired' || m.includes('expired') || m.includes('invalid otp') || m.includes('token has expired'))
    return '인증 코드가 틀렸거나 시간이 지났어요. 코드를 다시 받아 주세요.';
  if (code === 'over_email_send_rate_limit' || m.includes('rate limit') || m.includes('security purposes'))
    return '요청이 너무 잦아요. 잠시 후 다시 시도해 주세요.';
  if (code === 'validation_failed' || m.includes('invalid format') || m.includes('unable to validate email'))
    return '이메일 주소 형식을 확인해 주세요.';
  if (m.includes('network') || m.includes('fetch'))
    return '인터넷 연결을 확인해 주세요.';
  return `문제가 생겼어요: ${message}`;
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export const MIN_PASSWORD_LENGTH = 8;
