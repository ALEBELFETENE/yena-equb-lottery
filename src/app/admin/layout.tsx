import type { Metadata } from "next";
import { LanguageProvider } from "@/lib/admin-i18n";

export const metadata: Metadata = {
  title: "ዕጣ Admin",
  description: "Manage ዕጣ, orders, and draws.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <LanguageProvider>{children}</LanguageProvider>;
}
