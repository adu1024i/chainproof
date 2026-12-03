import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ChainProof — 链上交付存证",
  description: "在本机生成文件 SHA-256 指纹，写入 EVM 合约，并独立验证交付文件完整性。",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
