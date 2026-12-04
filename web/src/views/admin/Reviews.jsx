"use client";

import { useEffect, useState } from "react";
import { useOutletContext } from "@/lib/router";
import { Eye, EyeOff, Star } from "lucide-react";
import Seo from "../../lib/Seo";
import { api } from "../../lib/api";
import { DeskAlert, DeskEmpty, DeskHeading } from "../../components/admin/DeskUI";

const FILTERS = [
  { key: "all", label: "Tous" },
  { key: "published", label: "Publiés" },
  { key: "hidden", label: "Masqués" },
  { key: "low", label: "≤ 2 étoiles" },
];

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
  } catch {
    return "—";
  }
}

function Stars({ value }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`size-4 ${n <= value ? "fill-desk-ink text-desk-ink" : "text-desk-ink/20"}`} aria-hidden="true" />
      ))}
    </span>
  );
}

export default function AdminReviews() {
  const { query = "" } = useOutletContext() || {};
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    api
      .adminReviews()
      .then((res) => setItems(res.items || []))
      .catch((err) => setError(err.message || "Chargement impossible."));
  }, []);

  const toggle = async (item) => {
    const status = item.status === "hidden" ? "published" : "hidden";
    setBusyId(item.id);
    setError("");
    try {
      await api.patchAdminReview(item.id, { status });
      setItems((prev) => prev.map((r) => (r.id === item.id ? { ...r, status } : r)));
    } catch (err) {
      setError(err.message || "Mise à jour impossible.");
    } finally {
      setBusyId(null);
    }
  };

  const shown = items.filter(
    (r) =>
      (filter === "all" || (filter === "low" ? r.rating <= 2 : r.status === filter)) &&
      (!query ||
        [r.body, r.authorName, r.provider?.fullName, r.provider?.reference, r.orderReference]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(query)))
  );

  const published = items.filter((r) => r.status === "published");
  const average = published.length ? published.reduce((s, r) => s + r.rating, 0) / published.length : 0;

  return (
    <>
      <Seo title="Avis clients" path="/admin/avis" noindex />
      <DeskHeading as="h1" count={items.length}>
        Avis clients
      </DeskHeading>
      <p className="mt-2 max-w-xl text-sm text-desk-ink/60">
        Note moyenne publiée : <strong className="text-desk-ink">{average ? average.toFixed(1) : "—"} / 5</strong>. Masquer un avis
        le retire de la fiche publique et recalcule la note du prestataire.
      </p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filtrer les avis">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
              filter === f.key ? "bg-desk-ink text-white" : "bg-white text-desk-ink hover:bg-desk-mint"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-4">
          <DeskAlert>{error}</DeskAlert>
        </div>
      )}

      {shown.length ? (
        <ul className="mt-5 grid gap-3 lg:grid-cols-2">
          {shown.map((r) => (
            <li key={r.id} className={`flex flex-col gap-3 rounded-3xl p-4 sm:p-5 ${r.status === "hidden" ? "bg-white/60" : "bg-white"}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Stars value={r.rating} />
                  <p className="mt-1 text-sm font-semibold text-desk-ink">
                    {r.authorName} <span className="font-normal text-desk-ink/50">→ {r.provider?.fullName || "Prestataire"}</span>
                  </p>
                  <p className="text-xs text-desk-ink/50">
                    {formatDate(r.createdAt)}
                    {r.orderReference ? ` · ${r.orderReference}` : ""}
                  </p>
                </div>
                {r.status === "hidden" && <span className="rounded-full bg-desk-pink px-2.5 py-1 text-xs font-semibold">Masqué</span>}
              </div>
              <p className={`text-pretty text-sm ${r.status === "hidden" ? "text-desk-ink/50" : "text-desk-ink/80"}`}>
                {r.body || <em className="text-desk-ink/40">Sans commentaire</em>}
              </p>
              <button
                type="button"
                onClick={() => toggle(r)}
                disabled={busyId === r.id}
                className="inline-flex h-9 w-fit items-center gap-1.5 rounded-full bg-desk-canvas px-3 text-xs font-semibold text-desk-ink hover:bg-desk-mint disabled:opacity-50"
              >
                {r.status === "hidden" ? <Eye className="size-3.5" aria-hidden="true" /> : <EyeOff className="size-3.5" aria-hidden="true" />}
                {r.status === "hidden" ? "Republier" : "Masquer"}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        !error && (
          <div className="mt-5">
            <DeskEmpty icon={Star}>{query || filter !== "all" ? "Aucun avis ne correspond." : "Aucun avis pour l’instant."}</DeskEmpty>
          </div>
        )
      )}
    </>
  );
}
