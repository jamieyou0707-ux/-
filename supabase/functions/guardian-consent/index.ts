// 보호자 동의 서버 함수
// 앱(14세 미만 가입자)이 부르면 보호자 이메일로 동의 코드를 보내고(send),
// 보호자가 그 코드를 앱에 넣으면 동의로 기록합니다(verify).
//
// 필요한 Edge Function Secrets (Supabase 대시보드 > Edge Functions > Secrets):
//   SMTP_USER  보내는 메일 주소 (예: Gmail 주소)
//   SMTP_PASS  메일 앱 비밀번호
//   SMTP_HOST  (선택, 기본 smtp.gmail.com)   SMTP_PORT (선택, 기본 465)
import { withSupabase } from 'npm:@supabase/server@1';
import nodemailer from 'npm:nodemailer@6';

const CODE_TTL_MIN = 60 * 24; // 코드 유효 시간: 24시간
const RESEND_GAP_SEC = 60; // 다시 보내기 간격
const MAX_SENDS_PER_DAY = 5;
const MAX_ATTEMPTS = 5;

type Body = { action?: 'send' | 'verify'; code?: string; guardianEmail?: string; guardianName?: string };

function reply(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status });
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function newCode() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return n.toString().padStart(6, '0');
}

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

async function sendMail(to: string, childEmail: string, guardianName: string, code: string) {
  const user = Deno.env.get('SMTP_USER');
  const pass = Deno.env.get('SMTP_PASS');
  if (!user || !pass) throw new Error('mail_not_configured');
  const port = Number(Deno.env.get('SMTP_PORT') ?? '465');
  const transporter = nodemailer.createTransport({
    host: Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  const hello = guardianName ? `${escapeHtml(guardianName)} 님, 안녕하세요.` : '안녕하세요.';
  const child = escapeHtml(childEmail);
  const html = `
<div style="font-family:sans-serif;line-height:1.6;max-width:520px">
  <h2>오답노트 보호자 동의 요청</h2>
  <p>${hello}<br>만 14세 미만 이용자(<b>${child}</b>)가 오답노트 가입을 위해 보호자 동의를 요청했어요.</p>
  <p><b>오답노트</b>는 틀린 문제 사진과 풀이를 과목별로 모아 두는 무료 공부 앱이에요. 광고와 결제가 없어요.</p>
  <p><b>모으는 정보</b>: 아이의 이메일, 비밀번호(암호화), 아이가 올리는 문제·풀이 사진과 글, 보호자의 이름과 이메일<br>
  <b>쓰는 곳</b>: 로그인과 오답 기록 저장·표시에만 써요. 광고나 마케팅에 쓰지 않아요.<br>
  <b>보관 기간</b>: 탈퇴할 때까지이며, 탈퇴하면 바로 지워요.<br>
  <b>보관 업체</b>: Supabase(미국)에 암호화된 통신으로 저장해요.</p>
  <p>동의하시면 아이의 앱 화면에 아래 코드를 넣어 주세요. 코드를 넣는 것으로 위 내용과 오답노트 이용약관·개인정보 처리방침(앱 안에서 볼 수 있어요)에 동의하는 것으로 봐요.</p>
  <p style="font-size:32px;font-weight:bold;letter-spacing:6px">${code}</p>
  <p>코드는 24시간 동안 쓸 수 있어요. 요청한 적이 없거나 동의하지 않으시면 이 메일을 무시하세요. 동의가 없으면 아이 계정은 쓸 수 없고 가입 정보는 지워져요.</p>
  <p>보호자는 언제든 아이 정보의 열람·수정·삭제를 요청할 수 있어요. 문의: jamieyou0707@naver.com</p>
</div>`;
  await transporter.sendMail({
    from: { name: '오답노트', address: user },
    to,
    subject: '[오답노트] 보호자 동의 요청 (동의 코드 안내)',
    html,
    text: `오답노트 보호자 동의 요청\n만 14세 미만 이용자(${childEmail})가 가입을 위해 보호자 동의를 요청했어요.\n동의하시면 아이의 앱 화면에 이 코드를 넣어 주세요: ${code}\n코드는 24시간 동안 쓸 수 있어요. 동의하지 않으시면 이 메일을 무시하세요.\n문의: jamieyou0707@naver.com`,
  });
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
    const userId = ctx.userClaims?.id;
    const userEmail = (ctx.userClaims?.email as string | undefined) ?? '';
    if (!userId) return reply(401, { error: 'not_signed_in' });

    let body: Body;
    try {
      body = await req.json();
    } catch {
      return reply(400, { error: 'bad_request' });
    }

    const admin = ctx.supabaseAdmin;
    const { data: profile, error: pErr } = await admin
      .from('account_profiles')
      .select('age_group, guardian_status, guardian_email, guardian_name')
      .eq('user_id', userId)
      .maybeSingle();
    if (pErr) return reply(500, { error: 'server_error' });
    if (!profile) return reply(404, { error: 'no_profile' });
    if (profile.guardian_status !== 'pending') return reply(200, { status: profile.guardian_status });

    if (body.action === 'send') {
      // 보호자 이메일을 고쳐서 보내는 경우
      let guardianEmail: string = profile.guardian_email ?? '';
      let guardianName: string = profile.guardian_name ?? '';
      const newEmail = body.guardianEmail?.trim();
      if (newEmail) {
        if (!isEmail(newEmail) || newEmail.length > 254) return reply(400, { error: 'bad_email' });
        if (newEmail.toLowerCase() === userEmail.toLowerCase()) return reply(400, { error: 'same_as_child' });
        const newName = (body.guardianName?.trim() || guardianName).trim().slice(0, 50);
        const { error } = await admin
          .from('account_profiles')
          .update({ guardian_email: newEmail, guardian_name: newName || null })
          .eq('user_id', userId)
          .eq('guardian_status', 'pending');
        if (error) return reply(500, { error: 'server_error' });
        guardianEmail = newEmail;
        guardianName = newName;
      }
      if (!guardianEmail) return reply(400, { error: 'bad_email' });

      const { data: prev } = await admin
        .from('guardian_consent_codes')
        .select('sent_on, sent_count, last_sent_at')
        .eq('user_id', userId)
        .maybeSingle();
      const today = new Date().toISOString().slice(0, 10);
      const sentToday = prev && prev.sent_on === today ? prev.sent_count : 0;
      if (prev && Date.now() - new Date(prev.last_sent_at).getTime() < RESEND_GAP_SEC * 1000)
        return reply(429, { error: 'too_soon' });
      if (sentToday >= MAX_SENDS_PER_DAY) return reply(429, { error: 'too_many_today' });

      const code = newCode();
      try {
        await sendMail(guardianEmail, userEmail, guardianName, code);
      } catch (e) {
        console.error('mail failed', e);
        return reply(502, { error: (e as Error).message === 'mail_not_configured' ? 'mail_not_configured' : 'mail_failed' });
      }
      const { error } = await admin.from('guardian_consent_codes').upsert({
        user_id: userId,
        code_hash: await sha256(`${userId}:${code}`),
        expires_at: new Date(Date.now() + CODE_TTL_MIN * 60_000).toISOString(),
        attempts: 0,
        sent_on: today,
        sent_count: sentToday + 1,
        last_sent_at: new Date().toISOString(),
      });
      if (error) return reply(500, { error: 'server_error' });
      return reply(200, { status: 'sent', guardianEmail });
    }

    if (body.action === 'verify') {
      const code = (body.code ?? '').trim();
      if (!/^\d{6}$/.test(code)) return reply(400, { error: 'bad_code' });
      const { data: row } = await admin
        .from('guardian_consent_codes')
        .select('code_hash, expires_at, attempts')
        .eq('user_id', userId)
        .maybeSingle();
      if (!row) return reply(400, { error: 'no_code' });
      if (new Date(row.expires_at).getTime() < Date.now()) return reply(400, { error: 'expired' });
      if (row.attempts >= MAX_ATTEMPTS) return reply(429, { error: 'too_many_attempts' });
      if ((await sha256(`${userId}:${code}`)) !== row.code_hash) {
        await admin.from('guardian_consent_codes').update({ attempts: row.attempts + 1 }).eq('user_id', userId);
        return reply(400, { error: 'wrong_code', left: MAX_ATTEMPTS - row.attempts - 1 });
      }
      const { error } = await admin
        .from('account_profiles')
        .update({ guardian_status: 'granted', guardian_consented_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('guardian_status', 'pending');
      if (error) return reply(500, { error: 'server_error' });
      await admin.from('guardian_consent_codes').delete().eq('user_id', userId);
      return reply(200, { status: 'granted' });
    }

    return reply(400, { error: 'bad_request' });
  }),
};
