import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TOB_BEE — Игры и стримы",
  description: "Игровая библиотека и голосования сообщества TOB_BEE.",
  icons: {
    icon: "/logo.webp",
    shortcut: "/logo.webp",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body className="antialiased">{children}</body>
    </html>
  );
}
