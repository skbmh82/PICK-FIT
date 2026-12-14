import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { getLang, getT } from "@/lib/i18n/server";
import { I18nProvider } from "@/lib/i18n/client";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// viewport-fit=cover: 휴대폰 하단 시스템 바(제스처·버튼) 영역 값을 env(safe-area-inset-*)로 받기 위해 필요
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("meta.title"), description: t("meta.desc") };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const lang = await getLang();
  return (
    <html
      lang={lang}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Pi Browser 감지 → html.pi-browser (하단 시스템 바 여백 보정, globals.css). 화면 그리기 전에 실행 */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(/PiBrowser/i.test(navigator.userAgent)||/\\.pinet\\.com$/.test(location.hostname))document.documentElement.classList.add("pi-browser")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <I18nProvider lang={lang}>{children}</I18nProvider>
      </body>
    </html>
  );
}
