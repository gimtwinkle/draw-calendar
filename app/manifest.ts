import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "whatev · 손글씨 스케줄러",
    short_name: "whatev",
    description: "타이핑과 펜슬로 함께 쓰는 한 달 스케줄러",
    start_url: "/",
    display: "standalone",
    background_color: "#fdf6f3",
    theme_color: "#fdf6f3",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
