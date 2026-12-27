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
      <head>
        <link rel="preload" as="image" href="/room-wide.webp" media="(width > 720px)"/>
        <link rel="preload" as="image" href="/room-small.webp" media="(width <= 720px)"/>
        {["press-start-2p-latin-400","press-start-2p-cyrillic-400","russo-one-cyrillic-400","rubik-cyrillic-400"].map(font=>(
          <link key={font} rel="preload" href={"/"+font+"-normal.woff2"} as="font" type="font/woff2" crossOrigin="anonymous"/>
        ))}
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
