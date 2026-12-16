import AuthShell from "@/components/AuthShell";

export default async function Gesperrt({ searchParams }: { searchParams: Promise<{ abo?: string }> }) {
  const { abo } = await searchParams;
  return (
    <AuthShell>
      <div className="lcard">
        <h2>Zugang gesperrt</h2>
        <p className="sub">{abo ? "Die Testphase bzw. das Abo Ihrer Firma ist abgelaufen. Bitte wenden Sie sich an den Inhaber Ihrer Firma." : "Der Zugang Ihrer Firma ist derzeit gesperrt. Bitte wenden Sie sich an den Betreiber der Plattform."}</p>
        <form action="/auth/logout" method="post"><button className="cta" type="submit">Abmelden</button></form>
      </div>
    </AuthShell>
  );
}
