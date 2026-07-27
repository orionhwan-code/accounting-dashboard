# 세림 회계법인 · 업무관리 보드

회계법인의 주간 업무, 고객사 기장 현황, 세무 신고 마감 일정을 한눈에 보는 대시보드입니다.
(참고 사이트 `weekly-work-report-amber.vercel.app` 의 재경팀 주간업무 보드를 **회계법인 업무관리용**으로 재구성했습니다.)

- **로그인 없이** 접속하면 바로 대시보드가 뜹니다.
- 프레임워크: **Next.js 14 (App Router)** + **Tailwind CSS**
- 데이터: `lib/data.js` 의 **샘플(목업) 데이터**로 동작 — 실제 서비스 시 DB/API 응답으로 교체하세요.

## 화면 구성

1. **요약 지표** — 이번 주 업무 완료 건수, 진행률, 관리 고객사 수, 마감 임박 신고
2. **업무 상태 분포** — 완료 / 진행중 / 대기 / 보류
3. **담당자별 진행률** — 배정 대비 완료율
4. **주간 업무 현황** — 상태 필터가 되는 업무 테이블
5. **세무 신고 마감 일정** — D-day, 세목 태그(원천세·법인세·지급명세서 등)
6. **공지사항**
7. **고객사별 기장 현황**
8. **핵심 가치**

## 로컬 실행

```bash
npm install
npm run dev       # http://localhost:3000
```

프로덕션 빌드 확인:

```bash
npm run build
npm run start
```

## Vercel 배포 방법

1. 이 폴더를 GitHub 저장소에 올립니다.
   ```bash
   git init && git add . && git commit -m "init"
   git branch -M main
   git remote add origin <내-깃허브-저장소-URL>
   git push -u origin main
   ```
2. [vercel.com](https://vercel.com) 로그인 → **Add New… → Project** → 해당 저장소 **Import**
3. 프레임워크가 **Next.js** 로 자동 인식됩니다. 별도 설정 없이 **Deploy** 클릭
4. 몇 분 뒤 `https://<프로젝트명>.vercel.app` 주소가 생성됩니다.

> 또는 CLI로: `npm i -g vercel && vercel` (안내에 따라 진행)

## 커스터마이징 포인트

- **법인명 / 팀명 / 기준 주차**: `lib/data.js` 의 `firm`
- **담당자 · 고객사 · 업무 · 마감 · 공지**: `lib/data.js` 의 각 배열
- **브랜드 색상**: `tailwind.config.js` 의 `colors.brand`
- **폰트**: 기본 Pretendard (CDN). `app/globals.css` 상단 import 수정

## 실제 서비스로 확장할 때

- `lib/data.js` 를 서버 액션 / API Route / DB(예: Supabase, Prisma+PostgreSQL) 조회로 교체
- 필요 시 로그인(NextAuth 등)과 권한, 담당자별 뷰 추가
- 홈택스 신고 일정은 매년 국세청 일정에 맞춰 갱신
