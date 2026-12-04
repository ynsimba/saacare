import { redirect } from "next/navigation";

const LEGACY = { "home-service": "home", walet: "wale" };

/** Ancienne URL de recherche : /trouver-un-prestataire?domaine=… → /prestataires?service=… */
export default async function LegacySearch({ searchParams }) {
  const params = new URLSearchParams(await searchParams);
  const service = params.get("domaine") || params.get("service");
  params.delete("domaine");
  if (service) params.set("service", LEGACY[service] ?? service);
  const qs = params.toString();
  redirect(`/prestataires${qs ? `?${qs}` : ""}`);
}
