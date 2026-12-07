import { requireSession } from "@/lib/session";
export default async function KundeHome() {
  const s = await requireSession(["client"]);
  return <main className="enter"><h2>Hallo {s.name}</h2><p className="sub">Ihr Kundenportal: Termine, Berichte und Rechnungen folgen in Kürze.</p></main>;
}
