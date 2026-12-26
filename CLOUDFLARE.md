# Cloudflare로 실행하고 배포하기

앱과 서버가 모두 Cloudflare Worker 하나에서 돌아가요.
- **D1**: 데이터베이스(스케줄, 줄, 손글씨, 기념일, 로그인 정보)
- **Durable Objects**: 같은 스케줄을 연 사람들에게 바뀐 내용을 바로 전해 주는 실시간 연결
- **Better Auth**: 이메일 링크·카카오·Google 로그인 (서버 코드는 `server/`)

## 내 컴퓨터에서 실행하기

1. 처음 한 번만 데이터베이스를 만들어요.
   ```
   npm run db:migrate:local
   ```
2. 개발 서버를 켜요.
   ```
   npm run dev
   ```
   - 주소는 예전과 같아요. 컴퓨터에서는 `http://localhost:3000`, 아이패드·폰에서는 `http://192.168.0.75:3000`.
   - 3000번에서 Worker가 `/api`를 처리하고, 나머지 요청은 3001번의 Next 개발 서버로 넘겨요.
3. 로그인 설정은 `.dev.vars` 파일에 있어요. 예시는 `.dev.vars.example`에 있어요.
   - `BETTER_AUTH_SECRET`은 이미 채워 놨어요.
   - 메일 서비스를 설정하지 않으면, 이메일 로그인 링크가 메일로 가지 않고 `npm run dev` 터미널에 `[로그인 링크]`로 찍혀요. 그 주소를 열면 로그인돼요.
   - 카카오·Google 키를 비워 두면 그 로그인 버튼은 나오지 않아요.

내 컴퓨터의 데이터는 `.wrangler/` 폴더에 저장돼요. 이 폴더를 지우면 처음 상태로 돌아가요.

## 배포하기

1. Cloudflare에 로그인해요. 브라우저가 열려요.
   ```
   npx wrangler login
   ```
2. 서버 비밀값을 넣어요. 명령마다 값을 물어봐요. 쓰지 않을 로그인은 건너뛰어도 돼요.
   ```
   npx wrangler secret put BETTER_AUTH_SECRET
   npx wrangler secret put KAKAO_CLIENT_ID
   npx wrangler secret put KAKAO_CLIENT_SECRET
   npx wrangler secret put KAKAO_JS_KEY
   npx wrangler secret put GOOGLE_CLIENT_ID
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret put EMAIL_FROM
   ```
   `BETTER_AUTH_SECRET`에는 `.dev.vars`와 다른 새 값을 쓰세요. 아래 명령으로 만들 수 있어요.
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
3. 배포해요. 처음 배포할 때 D1 데이터베이스가 자동으로 만들어져요.
   ```
   npm run deploy
   ```
4. 처음 한 번만 서버 데이터베이스에 표를 만들어요. 나중에 `migrations/`에 파일이 추가될 때도 다시 실행해요.
   ```
   npm run db:migrate
   ```
5. 배포 주소는 `https://draw-calendar.<계정이름>.workers.dev`예요. 자기 도메인을 연결했다면 `wrangler.jsonc`의 `AUTH_HOSTS`에 그 주소를 추가하고 다시 배포해요.

> OpenNext는 Windows를 완전히 지원하지 않아서 경고가 나와요. 배포가 실패하면 WSL에서 `npm run deploy`를 실행해 보세요.

## 이메일 로그인 메일 보내기 (resend.com)
1. resend.com에 가입하고 보내는 도메인을 인증해요.
2. API 키를 만들어 `RESEND_API_KEY`에 넣어요.
3. 둘 다 넣기 전에는 배포된 앱에 이메일 로그인 칸이 나오지 않아요.
4. `EMAIL_FROM`에는 `손글씨 스케줄러 <login@내도메인>`처럼 인증한 도메인의 주소를 넣어요.

## 카카오·Google 로그인
돌아올 주소(Redirect URI)에 아래 주소를 등록해요. 개발용 주소와 배포 주소를 둘 다 넣어 두면 편해요.
- 카카오: `https://(배포 주소)/api/auth/callback/kakao`, `http://localhost:3000/api/auth/callback/kakao`
- Google: `https://(배포 주소)/api/auth/callback/google`, `http://localhost:3000/api/auth/callback/google`

카카오는 비즈 앱이 아니면 이메일을 주지 않아요. 이때는 이메일 없이 로그인되고, 계정 화면에 이메일이 나오지 않아요.

## 카카오톡으로 초대하기
developers.kakao.com에서 로그인에 쓰는 앱을 열어요.
1. [앱] > [플랫폼 키] > [JavaScript 키]를 눌러 [JavaScript SDK 도메인]에 `https://(배포 주소)`를 등록해요.
2. [앱] > [제품 링크 관리] > [웹 도메인]에도 같은 주소를 등록해요. 메시지의 버튼이 이 주소로만 열려요.
3. JavaScript 키를 `KAKAO_JS_KEY`에 넣어요.

키가 없으면 폰·패드에서는 공유 창이 열리고(카카오톡을 고르면 돼요), 컴퓨터에서는 초대 메시지가 복사돼요.

## 확인하기
- `npm run check:server`: 서버 코드 타입 검사
- `npm run preview`: 배포할 때와 똑같이 빌드해서 `http://localhost:8787`에서 실행해요. 로그인은 `localhost:8787`에서만 돼요.
