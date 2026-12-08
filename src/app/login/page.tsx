import AuthShell from "@/components/AuthShell";
import LoginForm from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ link?: string; reset?: string }> }) {
  const sp = await searchParams;
  const notice = sp.link === "expired"
    ? "Der Link ist abgelaufen oder wurde schon benutzt. Ist Ihr Konto bestätigt, melden Sie sich einfach an – sonst „Passwort vergessen?“ nutzen."
    : sp.reset ? "Sie sind angemeldet. Vergeben Sie jetzt ein neues Passwort in Ihrem Profil." : undefined;
  return <AuthShell><LoginForm notice={notice} /></AuthShell>;
}
