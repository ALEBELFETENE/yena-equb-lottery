"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type Language = "en" | "am" | "om";
const messages = {
  en: { language: "Language", raffles: "ዕጣ", newRaffle: "New ዕጣ", orders: "Orders", signOut: "Sign out", workspace: "Management workspace", checking: "Checking admin session…", loading: "Loading…", signIn: "Sign in", admin: "Admin", loginSubtitle: "ዕጣ Control Panel", createFirst: "Create First Admin", creating: "Create your first administrator account", phone: "Admin phone (+2519XXXXXXXX)", password: "Password", confirm: "Confirm password", submit: "Sign In", createAccount: "Create Admin Account", back: "Back to Sign In" },
  am: { language: "ቋንቋ", raffles: "ዕጣዎች", newRaffle: "አዲስ ዕጣ", orders: "ትዕዛዞች", signOut: "ውጣ", workspace: "የአስተዳደር ስራ ቦታ", checking: "የአስተዳዳሪ መለያ በማረጋገጥ ላይ…", loading: "በመጫን ላይ…", signIn: "ግባ", admin: "አስተዳዳሪ", loginSubtitle: "የዕጣ መቆጣጠሪያ", createFirst: "የመጀመሪያውን አስተዳዳሪ ፍጠር", creating: "የመጀመሪያውን የአስተዳዳሪ መለያ ይፍጠሩ", phone: "የአስተዳዳሪ ስልክ (+2519XXXXXXXX)", password: "የይለፍ ቃል", confirm: "የይለፍ ቃሉን ያረጋግጡ", submit: "ግባ", createAccount: "የአስተዳዳሪ መለያ ፍጠር", back: "ወደ መግቢያ ተመለስ" },
  om: { language: "Afaan", raffles: "Tombolawwan", newRaffle: "Tombola haaraa", orders: "Ajajawwan", signOut: "Ba'i", workspace: "Iddoo hojii bulchiinsaa", checking: "Seensa bulchaa mirkaneessaa jira…", loading: "Fe'aa jira…", signIn: "Seeni", admin: "Bulchaa", loginSubtitle: "Too'annoo tombolaa", createFirst: "Bulchaa jalqabaa uumi", creating: "Akkaawuntii bulchaa jalqabaa uumaa jira", phone: "Bilbila bulchaa (+2519XXXXXXXX)", password: "Jecha darbii", confirm: "Jecha darbii mirkaneessi", submit: "Seeni", createAccount: "Akkaawuntii bulchaa uumi", back: "Gara seensaatti deebi'i" },
} as const;
type Key = keyof typeof messages.en;
const Context = createContext<{ language: Language; setLanguage: (language: Language) => void }>({ language: "en", setLanguage: () => {} });
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  useEffect(() => { const saved = localStorage.getItem("raffle_language"); if (saved === "en" || saved === "am" || saved === "om") setLanguage(saved); }, []);
  useEffect(() => { document.documentElement.lang = language; localStorage.setItem("raffle_language", language); }, [language]);
  const value = useMemo(() => ({ language, setLanguage }), [language]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useLanguage() { const { language, setLanguage } = useContext(Context); return { language, setLanguage, t: (key: Key) => messages[language][key] }; }
export function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();
  return <label><span className="sr-only">{t("language")}</span><select aria-label={t("language")} value={language} onChange={(event) => setLanguage(event.target.value as Language)} className="rounded border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-800"><option value="en">English</option><option value="am">አማርኛ</option><option value="om">Afaan Oromoo</option></select></label>;
}
