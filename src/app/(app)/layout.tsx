import { requireSession, ROLE_LABEL } from "@/lib/session";
import UserMenu from "@/components/UserMenu";
import Link from "next/link";
import { logoUrl } from "@/lib/logo";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  return (
    <div className={s.role === "staff" ? "" : "wide"}>
      <div className="app">
        <div className="bar">
          <div className="t" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {s.companyLogo && <img src={logoUrl(s.companyLogo)!} alt="" className="cologo" />}
            <div><Link href="/" className="logo" style={{ textDecoration: "none" }}>{s.companyLogo ? s.companyName : "CleanPilot"}</Link>
              {s.role !== "client" && !s.companyLogo && <small>{s.companyName}</small>}</div></div>
          <UserMenu name={s.name} email={s.email} roleLabel={ROLE_LABEL[s.role]} platformAdmin={s.platformAdmin} />
        </div>
        {children}
      </div>
    </div>
  );
}
