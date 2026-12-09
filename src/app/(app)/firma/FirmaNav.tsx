import Link from "next/link";

export default function FirmaNav({ active }: { active: "home" | "team" }) {
  return (
    <div className="tabs" role="navigation" aria-label="Bereich">
      <Link href="/firma" aria-current={active === "home" ? "page" : undefined} className={active === "home" ? "on" : ""}>📋 Planung</Link>
      <Link href="/team">🧹 Meine Einsätze</Link>
      <Link href="/firma/team" aria-current={active === "team" ? "page" : undefined} className={active === "team" ? "on" : ""}>👥 Team</Link>
    </div>
  );
}
