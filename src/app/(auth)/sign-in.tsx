import { router } from 'expo-router';
import { useState } from 'react';

import { Button, Field, FormScreen, Message, TextLink } from '../../components/ui';
import { authErrorMessage, isValidEmail } from '../../lib/auth';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setError(null);
    if (!isValidEmail(email)) return setError('이메일 주소를 확인해 주세요.');
    if (!password) return setError('비밀번호를 입력해 주세요.');
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) {
      if (error.code === 'email_not_confirmed') {
        router.push({ pathname: '/sign-up', params: { verifyEmail: email.trim() } });
        return;
      }
      setError(authErrorMessage(error));
    }
    // 성공하면 화면이 자동으로 홈으로 바뀝니다.
  }

  return (
    <FormScreen title="오답노트" subtitle="틀린 문제를 모아 두고 다시 풀어 보세요.">
      <Field
        label="이메일"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        placeholder="you@example.com"
      />
      <Field
        label="비밀번호"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="password"
        autoComplete="current-password"
        onSubmitEditing={signIn}
      />
      <Message
        text={isSupabaseConfigured ? error : '서버 설정(Supabase 키)이 아직 없어요. README를 확인해 주세요.'}
      />
      <Button title="로그인" onPress={signIn} loading={loading} />
      <Button title="이메일로 회원가입" variant="outline" onPress={() => router.push('/sign-up')} />
      <TextLink title="비밀번호를 잊었어요" onPress={() => router.push('/forgot-password')} />
    </FormScreen>
  );
}
