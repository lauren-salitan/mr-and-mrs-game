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
  title: "Mr. & Mrs.",
  description: "A two-player how-well-do-you-know-each-other game.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-dvh antialiased`}
    >
      <body className="h-dvh flex flex-col overflow-hidden bg-gradient-to-br from-rose-50 via-pink-50 to-fuchsia-100 dark:from-zinc-950 dark:via-rose-950 dark:to-fuchsia-950 text-zinc-900 dark:text-zinc-100">
        {children}
      </body>
    </html>
  );
}
