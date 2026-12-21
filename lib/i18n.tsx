"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type Language = "en" | "am" | "om";
const messages = {
  en: {
    home: "Home", myTickets: "My tickets", signIn: "Sign in", signOut: "Sign out",
    language: "Language", english: "English", amharic: "አማርኛ", raffle: "ዕጣ", footerText: "ዕጣ — discover prizes and follow every draw.",
    createAccount: "Create account", fullName: "Full name", phone: "Phone number",
    password: "Password", passwordHint: "At least 4 characters", confirmPassword: "Confirm password", signingIn: "Signing in…",
    creatingAccount: "Creating account…", newCustomer: "New customer? Create an account",
    existingCustomer: "Already have an account? Sign in", noOtp: "No verification code required. Use a phone number you own; it is not verified.",
    myTicketsTitle: "My Tickets", back: "← Back", loading: "Loading…",
    noTickets: "You haven't bought any tickets yet.", serviceUpdate: "Service update",
    unavailable: "ዕጣዎች ለጊዜው አይገኙም", tryAgain: "Try again", buyTicket: "Buy ticket", viewPrize: "View prize",
  },
  am: {
    home: "መነሻ", myTickets: "ትኬቶቼ", signIn: "ግባ", signOut: "ውጣ",
    language: "ቋንቋ", english: "English", amharic: "አማርኛ", raffle: "ዕጣ", footerText: "የሚሸለሙ ሽልማቶችን ይወቁ እና የዕጣ ውጤቶችን ይከታተሉ።",
    createAccount: "መለያ ፍጠር", fullName: "ሙሉ ስም", phone: "ስልክ ቁጥር",
    password: "የይለፍ ቃል", passwordHint: "ቢያንስ 4 ቁምፊዎች", confirmPassword: "የይለፍ ቃሉን ያረጋግጡ", signingIn: "በመግባት ላይ…",
    creatingAccount: "መለያ በመፍጠር ላይ…", newCustomer: "አዲስ ደንበኛ? መለያ ይፍጠሩ",
    existingCustomer: "መለያ አለዎት? ይግቡ", noOtp: "የማረጋገጫ ኮድ አያስፈልግም። የራስዎን ስልክ ቁጥር ይጠቀሙ፤ ቁጥሩ አይረጋገጥም።",
    myTicketsTitle: "ትኬቶቼ", back: "← ተመለስ", loading: "በመጫን ላይ…",
    noTickets: "እስካሁን ምንም ትኬት አልገዙም።", serviceUpdate: "የአገልግሎት ማሻሻያ",
    unavailable: "ዕጣዎች ለጊዜው አይገኙም", tryAgain: "እንደገና ይሞክሩ", buyTicket: "ትኬት ይግዙ", viewPrize: "ሽልማት ይመልከቱ",
  },
  om: {
    home: "Mana", myTickets: "Tikeetota koo", signIn: "Seeni", signOut: "Ba'i",
    language: "Afaan", english: "English", amharic: "Afaan Amaaraa", raffle: "Tombola", footerText: "Badhaasa argadhu; bu'aa tombolaa hordofi.",
    createAccount: "Akkaawuntii bani", fullName: "Maqaa guutuu", phone: "Lakkoofsa bilbilaa",
    password: "Jecha darbii", passwordHint: "Yoo xiqqaate arfii 4", confirmPassword: "Jecha darbii mirkaneessi", signingIn: "Seenaa jira…",
    creatingAccount: "Akkaawuntii uumaa jira…", newCustomer: "Maamila haaraa? Akkaawuntii bani",
    existingCustomer: "Akkaawuntii qabdaa? Seeni", noOtp: "Koodiin mirkaneessaa hin barbaachisu. Lakkoofsa bilbilaa kee fayyadami.",
    myTicketsTitle: "Tikeetota Koo", back: "← Deebi'i", loading: "Fe'aa jira…",
    noTickets: "Ammaaf tikeetii hin bitne.", serviceUpdate: "Oduu tajaajilaa",
    unavailable: "Tombolawwan yeroo ammaa hin argaman", tryAgain: "Irra deebi'ii yaali", buyTicket: "Tikeetii bitadhu", viewPrize: "Badhaasa ilaali",
  },
} as const;

type Key = keyof typeof messages.en;
const Context = createContext<{ language: Language; setLanguage: (language: Language) => void }>({
  language: "en", setLanguage: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  useEffect(() => {
    const saved = localStorage.getItem("raffle_language");
    if (saved === "en" || saved === "am" || saved === "om") setLanguage(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem("raffle_language", language);
  }, [language]);
  const value = useMemo(() => ({ language, setLanguage }), [language]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useLanguage() {
  const { language, setLanguage } = useContext(Context);
  return { language, setLanguage, t: (key: Key) => messages[language][key] };
}

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <span className="sr-only">{t("language")}</span>
      <select aria-label={t("language")} value={language} onChange={(event) => setLanguage(event.target.value as Language)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800">
        <option value="en">English</option><option value="am">አማርኛ</option><option value="om">Afaan Oromoo</option>
      </select>
    </label>
  );
}
