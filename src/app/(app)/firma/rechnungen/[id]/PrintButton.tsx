"use client";
export default function PrintButton() {
  return <button className="cta" style={{ background: "var(--navy)" }} onClick={() => window.print()}>PDF / Drucken</button>;
}
