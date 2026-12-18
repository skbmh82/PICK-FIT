import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // 사진 업로드(서버 액션) 한도: 기본 1MB → 4MB (Vercel 요청 한도 4.5MB 이내)
    // 화면에서 먼저 줄여 올리지만, 줄이기에 실패한 경우를 위한 안전망
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
