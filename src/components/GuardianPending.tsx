import { useState } from 'react';

import { guardianErrorMessage, sendGuardianMail, verifyGuardianCode } from '../lib/guardian';
import { isValidEmail } from '../lib/auth';
import { Button, Field, FormScreen, Message, TextLink } from './ui';

/** 14세 미만 가입자: 보호자에게 동의 메일을 보내고, 보호자가 받은 코드를 넣으면 시작합니다. */
export function GuardianPending({
  guardianEmail,
  onGranted,
  onSignOut,
}: {
  guardianEmail: string;
  onGranted: () => void;
  onSignOut: () => void;
}) {
  const [email, setEmail] = useState(guardianEmail);
  const [editing, setEditing] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'send' | 'verify' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function send() {
    setError(null);
    setInfo(null);
    if (editing && !isValidEmail(newEmail.trim())) return setError('보호자 이메일 주소를 다시 확인해 주세요.');
    setBusy('send');
    const r = await sendGuardianMail(editing ? newEmail.trim() : undefined, editing ? newName.trim() : undefined);
    setBusy(null);
    if (r.status === 'granted') return onGranted();
    if (r.error) return setError(guardianErrorMessage(r));
    const to = r.guardianEmail ?? email;
    setEmail(to);
    setEditing(false);
    setInfo(`${to} 로 동의 메일을 보냈어요. 보호자가 메일에 있는 6자리 코드를 아래에 넣으면 시작할 수 있어요. 메일이 안 보이면 스팸함도 확인해 주세요.`);
  }

  async function verify() {
    setError(null);
    setInfo(null);
    if (!/^\d{6}$/.test(code.trim())) return setError('메일에 있는 6자리 숫자 코드를 넣어 주세요.');
    setBusy('verify');
    const r = await verifyGuardianCode(code);
    setBusy(null);
    if (r.status === 'granted') return onGranted();
    setError(guardianErrorMessage(r));
  }

  return (
    <FormScreen
      title="보호자 동의가 필요해요"
      subtitle={`만 14세 미만은 보호자 동의가 있어야 쓸 수 있어요. 보호자(${email})에게 동의 메일을 보내고, 보호자가 메일 속 코드를 넣어 주세요.`}
    >
      <Message text={info} tone="info" />
      <Message text={error} />

      {editing ? (
        <>
          <Field label="보호자 이름" value={newName} onChangeText={setNewName} placeholder="예: 홍길동" />
          <Field
            label="새 보호자 이메일"
            value={newEmail}
            onChangeText={setNewEmail}
            keyboardType="email-address"
            placeholder="parent@example.com"
          />
          <Button title="이 주소로 동의 메일 보내기" onPress={send} loading={busy === 'send'} />
          <TextLink title="취소" onPress={() => setEditing(false)} />
        </>
      ) : (
        <>
          <Button title="보호자에게 동의 메일 보내기" onPress={send} loading={busy === 'send'} />
          <TextLink title="보호자 이메일 바꾸기" onPress={() => setEditing(true)} />
        </>
      )}

      <Field
        label="보호자 동의 코드 (6자리)"
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        maxLength={6}
        placeholder="123456"
        textContentType="oneTimeCode"
      />
      <Button title="동의 확인하고 시작하기" onPress={verify} loading={busy === 'verify'} />
      <Button title="로그아웃" variant="outline" onPress={onSignOut} />
    </FormScreen>
  );
}
