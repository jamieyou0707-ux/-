import { useState } from 'react';

import { Button, Field, FormScreen, Message, TextLink } from '../../components/ui';
import { authErrorMessage, isValidEmail, MIN_PASSWORD_LENGTH } from '../../lib/auth';
import { supabase } from '../../lib/supabase';

export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function sendCode() {
    setError(null);
    if (!isValidEmail(email)) return setError('이메일 주소를 확인해 주세요.');
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    setLoading(false);
    if (error) return setError(authErrorMessage(error));
    setStep('reset');
    setInfo(`${email.trim()} 로 코드를 보냈어요. 가입된 이메일이면 곧 도착해요.`);
  }

  async function resetPassword() {
    setError(null);
    if (!/^\d{6,10}$/.test(code.trim())) return setError('메일로 받은 숫자 코드를 넣어 주세요.');
    if (password.length < MIN_PASSWORD_LENGTH)
      return setError(`새 비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상으로 정해 주세요.`);
    setLoading(true);
    const verified = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'recovery' });
    if (verified.error) {
      setLoading(false);
      return setError(authErrorMessage(verified.error));
    }
    // 코드가 맞으면 로그인 상태가 되므로, 바로 새 비밀번호로 바꿉니다.
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) setError(authErrorMessage(error));
  }

  if (step === 'reset') {
    return (
      <FormScreen title="새 비밀번호 정하기" subtitle="메일로 받은 코드와 새 비밀번호를 넣어 주세요.">
        <Message text={info} tone="info" />
        <Field
          label="인증 코드"
          value={code}
          onChangeText={setCode}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={10}
        />
        <Field
          label={`새 비밀번호 (${MIN_PASSWORD_LENGTH}자 이상)`}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          textContentType="newPassword"
          autoComplete="new-password"
          onSubmitEditing={resetPassword}
        />
        <Message text={error} />
        <Button title="비밀번호 바꾸기" onPress={resetPassword} loading={loading} />
        <TextLink title="코드 다시 받기" onPress={sendCode} />
      </FormScreen>
    );
  }

  return (
    <FormScreen title="비밀번호 찾기" subtitle="가입한 이메일로 비밀번호를 바꿀 수 있는 코드를 보내 드려요.">
      <Field
        label="이메일"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        onSubmitEditing={sendCode}
      />
      <Message text={error} />
      <Button title="코드 받기" onPress={sendCode} loading={loading} />
    </FormScreen>
  );
}
