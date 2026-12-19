# 오답노트

틀린 문제 사진을 올리고, 풀이과정을 쓰고, 과목별로 모아 두는 아이패드용 오답노트 앱입니다.
Expo(React Native, TypeScript)와 Supabase(로그인·DB·사진 저장)로 만듭니다.

- 기획 문서: https://claude.ai/artifact/SbTmxJyfksbCwDmeDAjuY3
- 지금 단계: **1단계 개발 시작** (빈 앱 + Supabase 연결 확인 화면)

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
