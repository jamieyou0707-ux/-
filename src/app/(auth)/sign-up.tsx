import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ConsentForm } from '../../components/ConsentForm';
import { Button, Field, FormScreen, Message, TextLink } from '../../components/ui';
import { authErrorMessage, isValidEmail, MIN_PASSWORD_LENGTH } from '../../lib/auth';
import { consentMetadata, type Consent } from '../../lib/profile';
import { supabase } from '../../lib/supabase';

export default function SignUpScreen() {
  // 로그인 화면에서 "인증 안 됨"으로 넘어온 경우 바로 코드 입력 단계로 갑니다.
  const { verifyEmail } = useLocalSearchParams<{ verifyEmail?: string }>();
  const [step, setStep] = useState<'consent' | 'form' | 'verify'>(verifyEmail ? 'verify' : 'consent');
  const [consent, setConsent] = useState<Consent | null>(null);
  const [email, setEmail] = useState(verifyEmail ?? '');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(
    verifyEmail ? '이메일 인증이 필요해요. 메일로 받은 코드를 넣어 주세요.' : null,
  );

  async function signUp() {
    setError(null);
    if (!isValidEmail(email)) return setError('이메일 주소를 확인해 주세요.');
    if (password.length < MIN_PASSWORD_LENGTH)
      return setError(`비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상으로 정해 주세요.`);
    if (password !== password2) return setError('비밀번호가 서로 달라요.');
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: consent ? consentMetadata(consent) : {} },
    });
    setLoading(false);
    if (error) return setError(authErrorMessage(error));
    // 이메일 인증을 꺼 두었으면 바로 로그인되어 홈으로 갑니다.
    if (data.session) return;
    // 이미 가입된 이메일이면 Supabase는 빈 identities를 돌려줍니다.
    if (data.user && data.user.identities?.length === 0)
      return setError('이미 가입된 이메일이에요. 로그인해 주세요.');
    setStep('verify');
    setInfo(`${email.trim()} 로 인증 코드를 보냈어요. 메일함(스팸함도)을 확인해 주세요.`);
  }

  async function verify() {
    setError(null);
    if (!/^\d{6,10}$/.test(code.trim())) return setError('메일로 받은 숫자 코드를 넣어 주세요.');
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setLoading(false);
    if (error) setError(authErrorMessage(error));
    // 성공하면 로그인되어 홈으로 갑니다.
  }

  async function resend() {
    setError(null);
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
    if (error) setError(authErrorMessage(error));
    else setInfo('인증 코드를 다시 보냈어요.');
  }

  if (step === 'consent') {
    return (
      <FormScreen title="회원가입" subtitle="먼저 약관을 확인하고 동의해 주세요.">
        <ConsentForm
          submitTitle="다음"
          onSubmit={(c) => {
            setConsent(c);
            setStep('form');
          }}
        />
      </FormScreen>
    );
  }

  if (step === 'verify') {
    return (
      <FormScreen title="이메일 인증" subtitle="메일로 받은 인증 코드를 입력해 주세요.">
        <Message text={info} tone="info" />
        <Field
          label="인증 코드"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={10}
          onSubmitEditing={verify}
        />
        <Message text={error} />
        <Button title="인증하고 시작하기" onPress={verify} loading={loading} />
        <TextLink title="코드 다시 받기" onPress={resend} />
      </FormScreen>
    );
  }

  return (
    <FormScreen title="회원가입" subtitle="이메일과 비밀번호로 가입해요.">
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
        label={`비밀번호 (${MIN_PASSWORD_LENGTH}자 이상)`}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="newPassword"
        autoComplete="new-password"
      />
      <Field
        label="비밀번호 확인"
        value={password2}
        onChangeText={setPassword2}
        secureTextEntry
        textContentType="newPassword"
        autoComplete="new-password"
        onSubmitEditing={signUp}
      />
      <Message text={error} />
      <Button title="가입하기" onPress={signUp} loading={loading} />
    </FormScreen>
  );
}
