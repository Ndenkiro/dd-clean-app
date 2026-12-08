import { requireSession, ROLE_LABEL } from "@/lib/session";
import UserMenu from "@/components/UserMenu";
import Link from "next/link";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  return (
    <div className={s.role === "staff" ? "" : "wide"}>
      <div className="app">
        <div className="bar">
          <div className="t"><Link href="/" className="logo" style={{ textDecoration: "none" }}>D&amp;D CLEAN</Link>
            {s.role !== "client" && <small>{s.companyName}</small>}</div>
          <UserMenu name={s.name} email={s.email} roleLabel={ROLE_LABEL[s.role]} platformAdmin={s.platformAdmin} />
        </div>
        {children}
      </div>
    </div>
  );
}
