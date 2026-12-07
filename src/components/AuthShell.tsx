import Bubbles from "./Bubbles";

export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="login">
      <Bubbles />
      <div className="waves" aria-hidden="true"><i className="w1" /><i className="w2" /></div>
      <div className="lwrap">
        <div className="lbrand">
          <span className="logo shine">D&amp;D CLEAN</span>
          <p>Reinigung digital: Checklisten mit Fotobeweis, Einsatzplanung, Kundenberichte und Abrechnung.</p>
        </div>
        {children}
      </div>
    </div>
  );
}
