"use client";
import { useState } from "react";
import ClientForm from "./ClientForm";
import InviteClient from "../objekte/[id]/InviteClient";

type C = { id: string; name: string; email: string | null; phone: string | null; address: string | null };
export default function ClientCard({ c, props, hasAccess }: { c: C; props: string[]; hasAccess: boolean }) {
  const [edit, setEdit] = useState(false);
  return (
    <div className="job">
      <div className="row"><h3>{c.name}</h3><button type="button" className="ghost" onClick={() => setEdit(!edit)}>{edit ? "Schließen" : "✏️ Bearbeiten"}</button></div>
      <p>{c.email ?? <span className="dim">keine E-Mail</span>}{c.phone ? ` · ${c.phone}` : ""}</p>
      <p className="dim" style={{ fontSize: 14 }}>🏠 {props.length ? props.join(", ") : "noch kein Objekt"}</p>
      {edit ? <ClientForm c={c} onDone={() => setEdit(false)} />
        : c.email ? <InviteClient clientId={c.id} hasAccess={hasAccess} />
        : <p className="hint">Für das Kundenportal bitte eine E-Mail eintragen.</p>}
    </div>
  );
}
