import Bubbles from "./Bubbles";

export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="login">
      <Bubbles />
      <div className="waves" aria-hidden="true"><i className="w1" /><i className="w2" /></div>
      <div className="lwrap">
        <div className="lbrand">
          <span className="logo shine">CleanPilot</span><small style={{ display: "block", opacity: .7, fontSize: 12 }}>by D&amp;D Clean</small>
          <p>Reinigung digital: Checklisten mit Fotobeweis, Einsatzplanung, Kundenberichte und Abrechnung.</p>
        </div>
        {children}
      </div>
    </div>
  );
}
