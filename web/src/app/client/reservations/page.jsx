import ClientReservations from "@/views/client/Reservations";

// Lit les paramètres d’URL (useSearchParams) : rendu à la demande, HTML complet côté serveur.
export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <ClientReservations />
  );
}
