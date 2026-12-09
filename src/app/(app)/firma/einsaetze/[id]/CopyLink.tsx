"use client";
import { useState } from "react";
export default function CopyLink({ url, label }: { url: string; label: string }) {
  const [ok, setOk] = useState(false);
  return <button type="button" className="btn2" style={{ marginTop: 0 }} onClick={() => navigator.clipboard?.writeText(url).then(() => setOk(true))}>{ok ? "Kopiert ✓" : label}</button>;
}
