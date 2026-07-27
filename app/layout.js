import "./globals.css";

export const metadata = {
  title: "중앙 회계법인 · 업무관리 보드",
  description: "회계법인 주간 업무 · 고객사 기장 현황 · 세무 신고 마감 관리 대시보드",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
