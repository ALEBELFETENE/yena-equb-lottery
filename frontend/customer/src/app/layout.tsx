import type { Metadata } from "next";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import { LanguageProvider } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ዕጣ | Discover your next win",
    template: "%s | ዕጣ",
  },
  description: "Explore live ዕጣ, purchase tickets, and verify published draw results.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased"
      >
        <LanguageProvider>
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <SiteFooter />
        </LanguageProvider>
      </body>
    </html>
  );
}
