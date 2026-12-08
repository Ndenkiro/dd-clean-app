import AuthShell from "@/components/AuthShell";

export default function Gesperrt() {
  return (
    <AuthShell>
      <div className="lcard">
        <h2>Zugang gesperrt</h2>
        <p className="sub">Der Zugang Ihrer Firma ist derzeit gesperrt. Bitte wenden Sie sich an den Betreiber der Plattform.</p>
        <form action="/auth/logout" method="post"><button className="cta" type="submit">Abmelden</button></form>
      </div>
    </AuthShell>
  );
}
