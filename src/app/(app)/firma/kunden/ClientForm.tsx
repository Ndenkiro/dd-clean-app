"use client";
import { useActionState } from "react";
import { saveClient, type CState } from "./actions";

type C = { id?: string; name?: string; email?: string | null; phone?: string | null; address?: string | null };
export default function ClientForm({ c, onDone }: { c?: C; onDone?: () => void }) {
  const [st, action, pending] = useActionState<CState, FormData>(async (p, fd) => { const r = await saveClient(p, fd); if (r.ok) onDone?.(); return r; }, {});
  return (
    <form action={action} style={{ marginTop: 8 }}>
      {c?.id && <input type="hidden" name="id" value={c.id} />}
      <div className="grid2">
        <div><label className="f">Name</label><input name="name" defaultValue={c?.name ?? ""} required /></div>
        <div><label className="f">E-Mail (Login fürs Portal)</label><input type="email" name="email" defaultValue={c?.email ?? ""} /></div>
        <div><label className="f">Telefon</label><input name="phone" defaultValue={c?.phone ?? ""} /></div>
        <div><label className="f">Adresse</label><input name="address" defaultValue={c?.address ?? ""} /></div>
      </div>
      {st.error && <p className="lerr">{st.error}</p>}{st.ok && <p className="hint">✓ {st.ok}</p>}
      <button className="cta" style={{ marginTop: 10 }} disabled={pending}>{pending ? "Speichere …" : c?.id ? "Speichern" : "Kunde anlegen"}</button>
    </form>
  );
}
