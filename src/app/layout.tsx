import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LLMOpsキーワード学習Webアプリ | 技術解説プラットフォーム",
  description: "書籍『LLMOps ―本番環境における大規模言語モデル運用ガイド』の全10章の目次構造に基づき、Gemini 2.5 Flash APIが生成する正確で硬派な技術解説を提供する学習プラットフォーム。エンジニアのシステム開発実務に役立つインサイトを提供します。",
  keywords: ["LLMOps", "大規模言語モデル", "AIインフラ", "機械学習運用", "RAG", "エージェント", "評価", "ガバナンス"],
  authors: [{ name: "LLMOps Engineering Team" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-150">
        {children}
      </body>
    </html>
  );
}
