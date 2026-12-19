import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { authErrorMessage, useAuth } from '../lib/auth';
import { dbErrorMessage } from '../lib/db';
import { consentFromMetadata, createMyProfile, getMyProfile, type AccountProfile, type Consent } from '../lib/profile';
import { supabase } from '../lib/supabase';
import { ConsentForm } from './ConsentForm';
import { Button, FormScreen, Message, colors } from './ui';

type State =
  | { kind: 'loading' }
  | { kind: 'ok' }
  | { kind: 'needConsent' }
  | { kind: 'pending'; profile: AccountProfile }
  | { kind: 'error'; message: string };

/** 로그인 뒤 약관 동의와 (14세 미만이면) 보호자 동의를 확인하고 나서 앱을 보여 줍니다. */
export function AccountGate({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const check = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      let profile = await getMyProfile();
      if (!profile) {
        // 가입할 때 남긴 동의가 있으면 그대로 기록
        const fromSignUp = consentFromMetadata(session?.user.user_metadata);
        if (!fromSignUp) return setState({ kind: 'needConsent' });
        await createMyProfile(fromSignUp);
        profile = await getMyProfile();
        if (!profile) return setState({ kind: 'needConsent' });
      }
      if (profile.guardian_status === 'pending') return setState({ kind: 'pending', profile });
      setState({ kind: 'ok' });
    } catch (e) {
      setState({ kind: 'error', message: dbErrorMessage(e) });
    }
  }, [session?.user.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    check();
  }, [check]);

  async function agree(c: Consent) {
    setSaving(true);
    setSaveError(null);
    try {
      await createMyProfile(c);
      await check();
    } catch (e) {
      setSaveError(dbErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) setSaveError(authErrorMessage(error));
  }

  if (state.kind === 'ok') return <>{children}</>;

  if (state.kind === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (state.kind === 'needConsent') {
    return (
      <FormScreen title="약관 동의" subtitle="오답노트를 쓰려면 약관에 동의해 주세요.">
        <ConsentForm submitTitle="동의하고 시작하기" loading={saving} error={saveError} onSubmit={agree} />
        <Button title="로그아웃" variant="outline" onPress={signOut} />
      </FormScreen>
    );
  }

  if (state.kind === 'pending') {
    return (
      <FormScreen
        title="보호자 동의를 기다리고 있어요"
        subtitle={`만 14세 미만은 보호자 동의가 필요해요. 보호자(${state.profile.guardian_email ?? ''})가 동의하면 바로 쓸 수 있어요.`}
      >
        <Message text={saveError} />
        <Button title="다시 확인" onPress={check} />
        <Button title="로그아웃" variant="outline" onPress={signOut} />
      </FormScreen>
    );
  }

  return (
    <FormScreen title="문제가 생겼어요" subtitle={state.message}>
      <Button title="다시 시도" onPress={check} />
      <Button title="로그아웃" variant="outline" onPress={signOut} />
    </FormScreen>
  );
}
