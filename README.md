# 오답노트

틀린 문제 사진을 올리고, 풀이과정을 쓰고, 과목별로 모아 두는 아이패드용 오답노트 앱입니다.
Expo(React Native, TypeScript)와 Supabase(로그인·DB·사진 저장)로 만듭니다.

- 기획 문서: https://claude.ai/artifact/SbTmxJyfksbCwDmeDAjuY3
- 지금 단계: **1단계 개발 시작** (빈 앱 + Supabase 연결 확인 화면)

## 아이패드만으로 작업하기 (PC 없이)

코드는 Claude가 고치고, GitHub이 자동으로 앱을 Expo 서버에 올립니다. 아이패드에서는 QR 코드만 찍어 확인하면 됩니다.
처음 한 번만 아래를 아이패드 사파리에서 해 주세요.

1. **Expo 토큰 만들기**: https://expo.dev 로그인 → 오른쪽 위 프로필 → **Account settings → Access tokens → Create token** → 이름 아무거나 → 나온 토큰 복사
2. **GitHub에 토큰 넣기**: 이 저장소 → **Settings → Secrets and variables → Actions → Secrets 탭 → New repository secret**
   - Name: `EXPO_TOKEN`, Secret: 복사한 토큰
3. **Supabase 값 넣기**: 같은 화면의 **Variables 탭 → New repository variable** 로 두 개
   - `EXPO_PUBLIC_SUPABASE_URL` = Project URL
   - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = Publishable key
4. 아이패드에 **Expo Go** 앱을 설치하고 같은 Expo 계정으로 로그인
5. PR에 달린 **QR 코드 댓글**을 아이패드 카메라로 찍으면 Expo Go에서 앱이 열립니다.

(나중에 Expo Go에 들어 있지 않은 기능이 필요해지면, 그때는 Apple 개발자 계정으로 클라우드 빌드를 해서 TestFlight로 설치합니다.)

## 웹으로 출시하기 (무료)

앱스토어 없이 누구나 브라우저로 쓸 수 있게 웹사이트로도 올립니다. 호스팅은 Expo Hosting 무료 플랜이에요.

- `.github/workflows/web-deploy.yml`이 자동으로 해요. 설정은 아이패드 미리보기와 같은 Secret·Variables를 그대로 씁니다.
- 기본 브랜치에 합쳐지면 정식 주소 **https://odapnote.expo.app** 가 새 버전으로 바뀝니다.
- PR을 열면 미리보기 주소가 PR 댓글로 달려요. 정식 주소는 합칠 때까지 그대로예요.
- 주소 이름(`odapnote`)은 처음 올릴 때 정해지고 바꿀 수 없어요. 다른 이름을 원하면 첫 배포 전에 Variable `WEB_DOMAIN`을 만드세요. 이미 누가 쓰는 이름이면 Actions 기록에 오류가 나요.
- 아이패드 Safari에서 열고 공유 버튼 → **홈 화면에 추가**를 누르면 앱처럼 아이콘으로 열 수 있어요.
- 웹에서는 복습 알림이 없어요(앱 전용). 손글씨는 처음 열 때 그리기 엔진(약 8MB)을 한 번 받아요.
- Supabase 대시보드 Authentication > URL Configuration의 Site URL을 웹 주소로 바꿔 두면 좋아요.

## DB 만들기 (Supabase SQL)

과목·단원·오답·사진을 저장할 표와 "내 데이터는 나만" 규칙을 만듭니다. 처음 한 번, 그리고 새 SQL 파일이 생길 때마다 해 주세요.

`supabase/migrations/` 폴더의 SQL 파일을 **번호 순서대로** 실행합니다. 이미 실행한 파일은 건너뛰어도 되고, 다시 실행해도 괜찮아요.

- `0001_init.sql`: 과목·단원·오답·사진 표
- `0002_account.sql`: 약관 동의·보호자 동의 기록, 회원 탈퇴 기능
- `0003_guardian.sql`: 보호자 동의 코드 보관
- `0004_review.sql`: 간격 복습(1·3·7·14·30일)과 복습 기록

1. SQL 파일을 열고 오른쪽 위 **Raw** 를 누른 뒤 글 전체를 복사합니다. (아이패드: 글을 길게 눌러 **전체 선택 → 복사**)
2. Supabase 대시보드 왼쪽 메뉴 **SQL Editor → New query** 를 누르고 붙여 넣습니다.
3. **Run** 을 누릅니다. "Success" 가 나오면 끝입니다. 여러 번 실행해도 괜찮아요.

## 메일 발송 설정 (Gmail)

가입 인증 코드, 비밀번호 재설정 코드, 보호자 동의 코드를 **앱 전용 Gmail 주소**로 보냅니다. 무료이고 하루 약 500통까지 보낼 수 있어요.

### 1. 앱 전용 Gmail 만들고 앱 비밀번호 받기
1. 앱 전용 Gmail 계정을 새로 만듭니다. (예: `odapnote.app@gmail.com`) 개인 메일을 쓰면 그 주소가 모든 사용자에게 보여요.
2. https://myaccount.google.com/security 에서 **2단계 인증**을 켭니다.
3. https://myaccount.google.com/apppasswords 에서 이름을 `supabase` 로 넣고 **만들기** → 나온 16자리 **앱 비밀번호**를 복사합니다. (띄어쓰기는 빼도 돼요)

### 2. Supabase 로그인 메일을 Gmail로 보내기
Supabase 대시보드 → **Authentication → Emails → SMTP Settings** → **Enable custom SMTP** 켜기
- Sender email: 앱 전용 Gmail 주소 / Sender name: `오답노트`
- Host: `smtp.gmail.com` / Port: `465`
- Username: 앱 전용 Gmail 주소 / Password: 앱 비밀번호
- **Save**

그 다음 같은 **Emails** 화면의 **Templates** 에서 두 개를 고칩니다.
- **Confirm signup**: 제목 `오답노트 가입 인증 코드`, 본문
  ```html
  <h2>오답노트 가입 인증</h2>
  <p>앱에 아래 인증 코드를 입력해 주세요.</p>
  <h1>{{ .Token }}</h1>
  ```
- **Reset password**: 제목 `오답노트 비밀번호 재설정 코드`, 본문
  ```html
  <h2>오답노트 비밀번호 재설정</h2>
  <p>앱에 아래 코드를 입력하고 새 비밀번호를 정해 주세요.</p>
  <h1>{{ .Token }}</h1>
  ```

마지막으로 **Authentication → Sign In / Providers → Email** 에서 **Confirm email** 을 다시 켜고 Save 합니다.

### 3. 보호자 동의 메일 서버 함수
1. Supabase 대시보드 → **Edge Functions → Secrets** 에서 두 개를 추가하고 Save
   - `SMTP_USER` = 앱 전용 Gmail 주소
   - `SMTP_PASS` = 앱 비밀번호
2. https://supabase.com/dashboard/account/tokens 에서 **Generate new token** → 이름 `github` → 토큰 복사
3. 이 저장소 **Settings → Secrets and variables → Actions → New repository secret**
   - Name: `SUPABASE_ACCESS_TOKEN`, Secret: 복사한 토큰
4. SQL `0003_guardian.sql` 을 실행합니다. (위 "DB 만들기" 참고)

그러면 `supabase/functions` 가 바뀔 때마다 GitHub Actions(**Supabase functions**)가 함수를 자동으로 올려요. 처음 한 번은 Actions 탭 → **Supabase functions → Run workflow** 로 올릴 수 있어요.

## 처음 한 번만 준비하기 (Windows)

1. **Node.js 설치**: https://nodejs.org 에서 "LTS" 버전을 받아 설치합니다.
2. **코드 받기**: GitHub Desktop 또는 Git으로 이 저장소를 내 PC에 내려받습니다.
3. **터미널 열기**: 내려받은 폴더를 연 뒤, 주소창에 `cmd` 라고 치고 Enter를 누르면 그 폴더에서 명령 창이 열립니다.
4. **필요한 부품 설치**: 명령 창에 아래를 입력합니다. (몇 분 걸려요)

   ```
   npm install
   ```

## Supabase 키 넣기

앱이 내 Supabase 서버를 찾아가려면 **프로젝트 주소**와 **Publishable 키** 두 가지가 필요합니다.

1. https://supabase.com/dashboard 에 들어가 내 프로젝트를 엽니다. (아직 없으면 "New project"로 하나 만드세요. 지역은 Seoul 추천)
2. 화면 위쪽의 **Connect** 버튼을 누르거나, 왼쪽 아래 **Project Settings → API Keys** 로 갑니다.
3. 두 값을 복사해 둡니다.
   - **Project URL**: `https://abcdefgh.supabase.co` 처럼 생긴 주소
   - **Publishable key**: `sb_publishable_...` 로 시작하는 키 (예전 화면이면 `anon` `public` 키를 써도 됩니다)
4. 명령 창에 아래 두 줄을 입력하면 `.env` 파일이 만들어지고 메모장으로 열립니다.

   ```
   copy .env.example .env
   notepad .env
   ```

5. `=` 뒤의 예시 글자를 지우고 복사한 값을 붙여 넣은 뒤 저장합니다.

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://abcdefgh.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
   ```

> `.env` 파일은 GitHub에 올라가지 않도록 막아 두었습니다.
> **secret 키(`sb_secret_...`, `service_role`)는 절대 넣지 마세요.** 앱에는 Publishable 키만 넣습니다.

## 아이패드에서 실행해 보기

1. 아이패드 앱스토어에서 **Expo Go** 앱을 설치합니다.
2. PC 명령 창에서 아래를 입력합니다.

   ```
   npx expo start
   ```

3. 화면에 QR 코드가 나오면, 아이패드 **카메라 앱**으로 비추고 뜨는 알림을 누릅니다. Expo Go에서 앱이 열립니다.
4. 화면에 **"✅ Supabase에 연결됐어요"** 가 보이면 준비 끝입니다.

잘 안 될 때:
- PC와 아이패드가 **같은 와이파이**에 있어야 합니다.
- 그래도 안 되면 `npx expo start --tunnel` 로 실행해 보세요.
- "키를 아직 넣지 않았어요"가 나오면 `.env` 를 저장했는지 확인하고, 명령 창에서 `Ctrl + C` 로 끈 뒤 다시 `npx expo start` 하세요.

## 개발용 명령

```
npx expo start      # 개발 서버 실행
npm run typecheck   # 타입 검사
```

## 폴더 구조

```
src/app/        화면 (파일 하나가 화면 하나, Expo Router)
src/lib/        공용 코드 (supabase.ts: 서버 연결)
assets/         아이콘, 시작 화면 이미지
```
