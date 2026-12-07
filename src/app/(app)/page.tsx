import { redirect } from "next/navigation";
import { requireSession, homeFor } from "@/lib/session";

export default async function Home() {
  const s = await requireSession();
  redirect(homeFor(s.role));
}
