import { NextResponse } from "next/server";

// 토스 보드(/toss)와 그 API(/api/toss/*)를 HTTP Basic Auth 로 보호합니다.
// 환경변수 TOSS_BOARD_PASSWORD 가 설정된 경우에만 인증을 요구하며,
// 미설정(로컬 개발)이면 그대로 통과시켜 편의를 유지합니다.
// 아이디는 무엇이든 상관없고 비밀번호만 TOSS_BOARD_PASSWORD 와 일치하면 됩니다.

export const config = {
  matcher: ["/toss", "/toss/:path*", "/api/toss/:path*"],
};

export function middleware(req) {
  const pw = process.env.TOSS_BOARD_PASSWORD;
  if (!pw) return NextResponse.next(); // 미설정 → 보호 안 함

  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Basic ")) {
    try {
      const decoded = atob(auth.slice(6));
      const pass = decoded.slice(decoded.indexOf(":") + 1);
      if (pass === pw) return NextResponse.next();
    } catch {
      // 형식 오류 → 아래에서 401
    }
  }

  return new NextResponse("인증이 필요합니다.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="toss-board"' },
  });
}
