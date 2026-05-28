import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "ComPrice — Don't compromise with your data",
  description:
    "Commodity price intelligence across Indian APMC mandis. Don't compromise with your data. ComPrice it.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${mono.variable} font-sans antialiased bg-neutral-50 text-neutral-900`}>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
