import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fitness · 账号连接",
  description: "Connect ChatGPT to your Fitness training plans and records.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
