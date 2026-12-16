import Link from "next/link";

export default function FirmaNav({ active, owner }: { active: "home" | "abo" | "kunden" | "team" | "rechnungen" | "profil" | "integrationen" | "eingang"; owner?: boolean }) {
  const tab = (href: string, key: string, label: string) =>
    <Link href={href} aria-current={active === key ? "page" : undefined} className={active === key ? "on" : ""}>{label}</Link>;
  return (
    <div className="tabs" role="navigation" aria-label="Bereich">
      {tab("/firma", "home", "📋 Planung")}
      <Link href="/team">🧹 Meine Einsätze</Link>
      {tab("/firma/kunden", "kunden", "🤝 Kunden")}
      {tab("/firma/team", "team", "👥 Team")}
      {tab("/firma/eingang", "eingang", "📥 Eingang")}
      {owner && tab("/firma/rechnungen", "rechnungen", "💶 Rechnungen")}
      {owner && tab("/firma/integrationen", "integrationen", "🔗 Buchungen")}
      {owner && tab("/firma/profil", "profil", "🏢 Profil")}
      {owner && tab("/firma/abo", "abo", "💳 Abo")}
    </div>
  );
}
