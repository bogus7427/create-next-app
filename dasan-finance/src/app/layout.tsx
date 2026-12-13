import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "다산교회 재정관리 시스템",
  description: "다산교회 내부 전용 재정·회계 관리 웹앱",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="bg-slate-100 text-slate-900 antialiased">
        <header className="bg-slate-900 text-white shadow">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="rounded bg-blue-600 px-2 py-0.5 text-xs font-bold">
                2026 회계연도
              </span>
              <h1 className="text-lg font-bold tracking-tight">
                다산교회 재정관리 시스템
              </h1>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-300">
              <span>다산교회 재정부 전용</span>
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-emerald-300">
                접속중
              </span>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4">{children}</main>
      </body>
    </html>
  );
}
