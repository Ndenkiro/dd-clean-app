import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { supabaseServer } from "@/lib/supabase/server";
import { SERVICES, type ChecklistRoom, type Service } from "@/lib/catalog";
import Runner from "./Runner";

export default async function Einsatz({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession(["staff", "admin", "owner"]);
  const { id } = await params;
  const sb = await supabaseServer();
  const { data: m } = await sb.from("missions")
    .select("id,status,scheduled_date,scheduled_time,guest_checkin,note,service,checklist,checks,started_at,ended_at,properties(name,address,access_notes)")
    .eq("id", id).eq("staff_user_id", s.userId).maybeSingle();
  if (!m) notFound();
  const { data: ph } = await sb.from("mission_photos").select("room_key,storage_path").eq("mission_id", id);
  const paths = (ph ?? []).map((p) => p.storage_path as string);
  const signed = paths.length ? (await sb.storage.from("photos").createSignedUrls(paths, 3600)).data ?? [] : [];
  const photos: Record<string, string[]> = {};
  (ph ?? []).forEach((p) => { const u = signed.find((x) => x.path === p.storage_path)?.signedUrl; if (u) (photos[p.room_key] ||= []).push(u); });
  const prop = m.properties as unknown as { name: string; address: string; access_notes: string | null };
  return <Runner id={m.id} status={m.status} name={prop.name} address={prop.address} access={prop.access_notes} note={m.note}
    service={SERVICES[m.service as Service].name} checkin={m.guest_checkin} startedAt={m.started_at} endedAt={m.ended_at}
    checklist={m.checklist as ChecklistRoom[]} checks={m.checks as Record<string, boolean[]>} photos={photos} worker={s.name} />;
}
