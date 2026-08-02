export default function manifest() {
  return {
    name: "중앙 회계법인 · 업무관리 보드",
    short_name: "중앙보드",
    description: "감사 진행현황 · 스케줄 · 타임시트 관리 보드",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f7fb",
    theme_color: "#2f57c4",
    lang: "ko",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
