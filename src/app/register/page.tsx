import AuthShell from "@/components/AuthShell";
import RegisterForm from "./RegisterForm";
import { supabaseServer } from "@/lib/supabase/server";

export default async function RegisterPage() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  return <AuthShell><RegisterForm companyOnly={!!user} /></AuthShell>;
}
