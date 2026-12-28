"use client";
import { useEffect, useRef, useState } from "react";

const initials = (n: string) => n.split(/\s+/).filter(Boolean).map((s) => s[0]).join("").slice(0, 2).toUpperCase();

export default function UserMenu({ name, email, roleLabel, platformAdmin }: { name: string; email: string; roleLabel: string; platformAdmin?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("click", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", esc); };
  }, []);
  return (
    <div className="um" ref={box}>
      <button className="avatar" aria-label={`Profilmenü ${name}`} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>{initials(name)}</button>
      <div className="umenu" hidden={!open}>
        <div className="uhead"><span className="avatar big">{initials(name)}</span><div><b>{name}</b><small>{email}</small></div></div>
        <span className="pill">{roleLabel}</span>
        <a className="mi" href="/profil">👤 Mein Profil</a>
        <a className="mi" href="/profil#app">📲 App installieren &amp; Benachrichtigungen</a>
        {platformAdmin && <a className="mi" href="/admin">🛡️ Plattform-Admin</a>}
        <form action="/auth/logout" method="post"><button className="mi out" type="submit">Abmelden</button></form>
      </div>
    </div>
  );
}
