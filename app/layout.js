import "./globals.css";
import PWARegister from "@/components/PWARegister";

export const metadata = {
  title: "중앙 회계법인 · 업무관리 보드",
  description: "감사 진행현황 · 스케줄 · 타임시트 관리 대시보드",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "중앙보드",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/icon-192.png",
  },
};

export const viewport = {
  themeColor: "#2f57c4",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>
        {children}
        <PWARegister />
      </body>
    </html>
  );
}
