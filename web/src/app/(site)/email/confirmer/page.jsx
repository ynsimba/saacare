import EmailConfirm from "@/views/EmailConfirm";

// Lit le jeton dans l’URL (useSearchParams) : rendu à la demande.
export const dynamic = "force-dynamic";

export default function Page() {
  return <EmailConfirm />;
}
