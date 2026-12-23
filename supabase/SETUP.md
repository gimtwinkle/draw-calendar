# Supabase 연결하기

## 1. 프로젝트 만들기
supabase.com → **New project**
- Name: `draw-calendar`
- Region: **Northeast Asia (Seoul)**
- Database password: 아무거나 정해서 따로 보관 (앱에는 안 들어가요)

## 2. 데이터베이스 만들기
왼쪽 메뉴 **SQL Editor** → **New query** → [schema.sql](schema.sql) 내용을 전부 붙여 넣고 **Run**.
"Success"가 나오면 끝이에요. 여러 번 실행해도 괜찮아요.

## 3. 앱에 키 넣기
**Project Settings → API**(새 화면에서는 **API Keys**)에서 두 값을 복사해서, 프로젝트 폴더에
`.env.local` 파일을 만들고 이렇게 넣어요. 예시는 `.env.local.example`에 있어요.

```
NEXT_PUBLIC_SUPABASE_URL=https://(프로젝트).supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=(anon public 키 또는 publishable 키)
```

- 이 두 값은 원래 브라우저에 공개되는 값이에요.
- **service_role / secret 키는 절대 넣지 마세요.**
- 파일을 저장한 뒤 개발 서버를 껐다 켜야 적용돼요.

## 4. 로그인 주소 허용
**Authentication → URL Configuration**
- Site URL: `http://localhost:3000`. 배포한 뒤에는 실제 주소로 바꿔요.
- Redirect URLs에 아래 두 줄을 추가해요. 두 번째 줄은 아이패드나 폰에서 같은 와이파이로 접속할 때 필요해요.
  - `http://localhost:3000/**`
  - `http://192.168.0.75:3000/**`

## 5. 로그인 방법
- **이메일 링크**: 따로 설정할 것이 없어요. 다만 Supabase 기본 메일은 시간당 몇 통으로 제한돼서 시험용으로 쓰기 좋아요.
- **카카오**:
  1. developers.kakao.com에서 앱을 만들고 **카카오 로그인**을 켜요.
  2. Redirect URI에 `https://(프로젝트).supabase.co/auth/v1/callback`을 넣어요.
  3. Supabase **Authentication → Providers → Kakao**에 REST API 키와 Client Secret을 넣어요.
  4. 동의항목에서 닉네임·이메일을 설정해요. 이메일은 비즈 앱 전환이 필요할 수 있어요.
- **Google**:
  1. Google Cloud Console에서 OAuth 클라이언트(웹)를 만들어요.
  2. 승인된 리디렉션 URI에 위와 같은 Supabase callback 주소를 넣어요.
  3. Supabase **Providers → Google**에 Client ID와 Client Secret을 넣어요.

준비되지 않은 로그인 버튼은 `.env.local`에 아래 줄을 넣어 숨길 수 있어요.
```
NEXT_PUBLIC_AUTH_PROVIDERS=email
```
