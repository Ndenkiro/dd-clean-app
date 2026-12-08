import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { email } = await requirePlatformAdmin();
  return (
    <div className="wide">
      <div className="app">
        <div className="bar">
          <div className="t"><Link href="/admin" className="logo" style={{ textDecoration: "none" }}>D&amp;D CLEAN</Link><small>Plattform-Admin · {email}</small></div>
          <Link href="/" className="ghost" style={{ color: "#8fc9ec" }}>Zur eigenen Firma ›</Link>
          <form action="/auth/logout" method="post"><button className="ghost" style={{ color: "#8fc9ec" }} type="submit">Abmelden</button></form>
        </div>
        {children}
      </div>
    </div>
  );
}
