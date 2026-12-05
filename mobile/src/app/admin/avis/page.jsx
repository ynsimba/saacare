"use client";

import { useState } from "react";
import { Eye, EyeOff, MessageSquare, MessageSquareQuote, Search, Star, ThumbsDown } from "lucide-react";
import { Alert, Content, Hero, KpiTile, Reveal, Segmented, Skeleton, Stars } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { initials, timeAgo } from "@/lib/format";
import { success } from "@/lib/native";

const TABS = [
  { value: "all", label: "Tous", match: () => true },
  { value: "published", label: "Publiés", match: (r) => r.status === "published" },
  { value: "hidden", label: "Masqués", match: (r) => r.status === "hidden" },
  { value: "low", label: "À surveiller", match: (r) => r.rating <= 2 },
];
const fold = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Bascule publier / masquer : la note moyenne du prestataire est recalculée par le serveur. */
function ToggleButton({ r, busy, onToggle, compact = false }) {
  const published = r.status === "published";
  const Icon = published ? EyeOff : Eye;
  return (
    <button
      type="button"
      onClick={() => onToggle(r)}
      disabled={busy}
      className={`inline-flex items-center justify-center gap-1.5 font-semibold transition-colors disabled:opacity-50 ${
        compact ? "h-9 rounded-lg px-3 text-[0.8rem]" : "h-10 w-full rounded-full text-[0.85rem]"
      } ${published ? "border border-ink-900/10 bg-white text-ink-900 hover:border-coral-800/30 hover:text-coral-800" : "bg-leaf-100 text-brand-700 hover:bg-leaf-200"}`}
    >
      <Icon className="size-4" aria-hidden="true" />
      {busy ? "…" : published ? "Masquer" : "Publier"}
    </button>
  );
}

export default function AdminReviews() {
  const { user } = useSession();
  const { data, setData, error, loading } = useLoad(() => api.adminReviews());
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState("");
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const all = data?.items || [];
  const current = TABS.find((t) => t.value === tab);
  const needle = fold(query.trim());
  const items = all.filter(current.match).filter((r) => !needle || [r.provider?.fullName, r.authorName, r.body, r.orderReference].some((v) => fold(v).includes(needle)));

  const published = all.filter((r) => r.status === "published");
  const average = published.length ? published.reduce((s, r) => s + r.rating, 0) / published.length : null;
  const hidden = all.length - published.length;
  const low = all.filter((r) => r.rating <= 2).length;

  const toggle = async (r) => {
    const status = r.status === "published" ? "hidden" : "published";
    setBusy(r.id);
    setActionError("");
    try {
      await api.patchAdminReview(r.id, status);
      success();
      setData({ items: all.map((x) => (x.id === r.id ? { ...x, status } : x)) });
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Hero wide title="Avis clients" subtitle="Modérez les avis laissés après les missions : un avis masqué ne compte plus dans la note du prestataire." user={user}>
        <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-4">
          <li className="min-w-0">
            <KpiTile icon={Star} label="Note moyenne" value={average != null ? `${average.toFixed(1).replace(".", ",")} / 5` : "–"} tone="primary" hint={`${published.length} avis publiés`} />
          </li>
          <li className="min-w-0">
            <KpiTile icon={MessageSquare} label="Avis au total" value={loading ? "…" : all.length} count />
          </li>
          <li className="min-w-0">
            <KpiTile icon={EyeOff} label="Masqués" value={loading ? "…" : hidden} count hint="Exclus de la note" />
          </li>
          <li className="min-w-0">
            <KpiTile
              icon={ThumbsDown}
              label="Notes de 1 ou 2"
              value={loading ? "…" : low}
              count
              tone={low ? "alert" : "default"}
              hint={low ? "À examiner" : "Aucune mauvaise note"}
              hintTone={low ? "alert" : "muted"}
            />
          </li>
        </ul>
      </Hero>

      <Content wide>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <label className="flex h-12 items-center gap-2.5 rounded-2xl border border-ink-900/[0.08] bg-white px-4 shadow-[0_1px_2px_rgb(19_32_27/0.05)] focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-600/12 lg:min-w-0 lg:flex-1">
              <Search className="size-5 shrink-0 text-ink-600" aria-hidden="true" />
              <span className="sr-only">Rechercher un avis</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Prestataire, client, mot de l’avis, commande…" className="h-full min-w-0 flex-1 bg-transparent text-[0.98rem] outline-none" />
            </label>
            <div className="lg:w-[30rem] lg:shrink-0">
              <Segmented value={tab} onChange={setTab} items={TABS.map((t) => ({ value: t.value, label: t.label, count: t.value === "low" ? low : undefined }))} />
            </div>
          </div>
          <Alert>{actionError || error}</Alert>

          {loading ? (
            <Skeleton rows={3} />
          ) : !items.length ? (
            <Reveal className="rounded-[2rem] bg-white px-6 py-9 text-center shadow-card lg:rounded-2xl">
              <span className="relative mx-auto grid size-20 place-items-center" aria-hidden="true">
                <span className="absolute inset-0 rounded-full bg-leaf-100" />
                <span className="hero-shell relative grid size-11 place-items-center rounded-full text-white">
                  <MessageSquareQuote className="size-5" strokeWidth={2.2} />
                </span>
              </span>
              <h2 className="mt-4 text-[1.1rem] font-bold text-brand-900">{all.length ? "Aucun avis ici" : "Aucun avis pour l’instant"}</h2>
              <p className="mx-auto mt-1.5 max-w-xs text-[0.88rem] text-ink-600">
                {all.length ? "Modifiez la recherche ou changez d’onglet." : "Les avis des clients apparaîtront ici après les missions terminées."}
              </p>
            </Reveal>
          ) : (
            <Reveal key={tab}>
              {/* Mobile : cartes. */}
              <div className="grid gap-3 lg:hidden">
                {items.map((r) => (
                  <article key={r.id} className={`rounded-[1.6rem] bg-white p-4 shadow-card ${r.status === "hidden" ? "opacity-75" : ""}`}>
                    <div className="flex items-center gap-3">
                      <span className="hero-shell grid size-10 shrink-0 place-items-center rounded-full text-[0.8rem] font-bold text-white" aria-hidden="true">
                        {initials(r.provider?.fullName || "")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-brand-900">{r.provider?.fullName || "Prestataire"}</span>
                        <span className="block truncate text-[0.76rem] text-ink-600">
                          par {r.authorName}
                          {r.orderReference ? `, ${r.orderReference}` : ""}, {timeAgo(r.createdAt)}
                        </span>
                      </span>
                      <span className={`shrink-0 text-[0.72rem] font-semibold ${r.status === "published" ? "text-brand-700" : "text-ink-600"}`}>{r.status === "published" ? "Publié" : "Masqué"}</span>
                    </div>
                    <div className="mt-3">
                      <Stars value={r.rating} size="size-4" />
                    </div>
                    {r.body && <p className="mt-2 rounded-2xl bg-paper p-3 text-[0.9rem] leading-snug text-ink-900/80">{r.body}</p>}
                    <div className="mt-3">
                      <ToggleButton r={r} busy={busy === r.id} onToggle={toggle} />
                    </div>
                  </article>
                ))}
              </div>

              {/* Bureau : tableau. */}
              <div className="hidden overflow-hidden rounded-2xl border border-ink-900/[0.06] bg-white lg:block">
                <table className="w-full table-fixed text-left text-[0.88rem]">
                  <caption className="sr-only">Avis clients</caption>
                  <thead className="border-b border-ink-900/[0.07] bg-paper/60 text-[0.75rem] font-semibold text-ink-600">
                    <tr>
                      <th scope="col" className="w-60 px-4 py-3">Prestataire</th>
                      <th scope="col" className="w-28 px-4 py-3">Note</th>
                      <th scope="col" className="px-4 py-3">Avis</th>
                      <th scope="col" className="w-44 px-4 py-3">Client</th>
                      <th scope="col" className="w-28 px-4 py-3">Date</th>
                      <th scope="col" className="w-24 px-4 py-3">Statut</th>
                      <th scope="col" className="w-32 px-4 py-3 text-right">
                        <span className="sr-only">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-900/[0.05]">
                    {items.map((r) => (
                      <tr key={r.id} className={`align-top transition-colors hover:bg-leaf-50/60 ${r.status === "hidden" ? "text-ink-900/60" : ""}`}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="hero-shell grid size-9 shrink-0 place-items-center rounded-lg text-[0.72rem] font-bold text-white" aria-hidden="true">
                              {initials(r.provider?.fullName || "")}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate font-semibold">{r.provider?.fullName || "—"}</span>
                              <span className="block truncate text-[0.75rem] text-ink-600">{r.orderReference || r.provider?.reference || ""}</span>
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <Stars value={r.rating} size="size-3.5" />
                        </td>
                        <td className="px-4 py-3">
                          {r.body ? <p className="line-clamp-2 leading-snug">{r.body}</p> : <span className="text-ink-900/40">Sans commentaire</span>}
                        </td>
                        <td className="truncate px-4 py-3">{r.authorName}</td>
                        <td className="px-4 py-3 text-ink-600">{timeAgo(r.createdAt)}</td>
                        <td className={`px-4 py-3 text-[0.82rem] font-semibold ${r.status === "published" ? "text-brand-700" : "text-ink-600"}`}>{r.status === "published" ? "Publié" : "Masqué"}</td>
                        <td className="px-4 py-2.5 text-right">
                          <ToggleButton r={r} busy={busy === r.id} onToggle={toggle} compact />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>
          )}
        </div>
      </Content>
    </>
  );
}
