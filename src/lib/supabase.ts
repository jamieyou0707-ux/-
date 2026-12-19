import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// .env 파일에 넣은 값을 읽어 옵니다. (README의 "Supabase 키 넣기" 참고)
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/** .env에 Supabase 주소와 키가 들어 있는지 */
export const isSupabaseConfigured =
  supabaseUrl.startsWith('https://') &&
  supabaseKey.length > 0 &&
  !supabaseUrl.includes('여기에');

export const supabase = createClient(
  // 키가 없어도 앱이 멈추지 않도록 임시 주소를 넣어 둡니다. 실제 요청은 보내지 않습니다.
  isSupabaseConfigured ? supabaseUrl : 'https://not-configured.supabase.co',
  isSupabaseConfigured ? supabaseKey : 'not-configured',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

export type ConnectionStatus =
  | { state: 'not-configured' }
  | { state: 'ok' }
  | { state: 'error'; message: string };

/** Supabase 서버에 실제로 닿는지 확인합니다. */
export async function checkSupabaseConnection(): Promise<ConnectionStatus> {
  if (!isSupabaseConfigured) return { state: 'not-configured' };
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/health`, {
      headers: { apikey: supabaseKey },
    });
    if (res.ok) return { state: 'ok' };
    if (res.status === 401 || res.status === 403) {
      return { state: 'error', message: '키가 맞지 않아요. .env의 키를 다시 확인해 주세요.' };
    }
    return { state: 'error', message: `서버 응답 오류 (${res.status})` };
  } catch {
    return { state: 'error', message: '서버에 연결하지 못했어요. 주소와 인터넷 연결을 확인해 주세요.' };
  }
}
