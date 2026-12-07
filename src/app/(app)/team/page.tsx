import { requireSession } from "@/lib/session";
export default async function TeamHome() {
  const s = await requireSession(["staff"]);
  return <main className="enter"><h2>Hallo {s.name.split(" ")[0]}</h2><p className="sub">Deine Einsätze erscheinen hier, sobald die Einsatzplanung freigeschaltet ist.</p></main>;
}
