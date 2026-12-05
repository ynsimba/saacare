"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, FileCheck2, Phone, Search, ShieldCheck, Users, X } from "lucide-react";
import { Alert, Button, Content, Hero, Reveal, Segmented, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { domainOf, initials, PROVIDER_STATUS, timeAgo } from "@/lib/format";
import { success, tap } from "@/lib/native";

const TABS = [
  { value: "pending", label: "À valider", match: (s) => s === "pending" },
  { value: "approved", label: "Validés", match: (s) => s === "approved" },
  { value: "inactive", label: "Inactifs", match: (s) => ["suspended", "rejected", "banned"].includes(s) },
  { value: "all", label: "Tous", match: () => true },
];
const fold = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
const STATUS_TEXT = { approved: "text-brand-700", pending: "text-flame-500", suspended: "text-ink-600", rejected: "text-coral-800", banned: "text-coral-800" };

/** Dossier en attente : identité, pièces fournies, décision. */
function PendingCard({ p, busy, onDecide, delay }) {
  const d = domainOf(p.domain, p.domain);
  const docs = Object.values(p.documentsSubmitted || {});
  const provided = docs.filter(Boolean).length;
  const total = docs.length || 4;
  return (
    <Reveal as="article" delay={delay} className="rounded-[2rem] bg-white p-5 shadow-card">
      <Link href={`/admin/prestataire/?id=${p.id}`} onClick={() => tap()} className="pressable flex items-center gap-3.5">
        {p.avatar ? <img src={p.avatar} alt="" className="size-12 shrink-0 rounded-full object-cover" /> : <span className="hero-shell grid size-12 shrink-0 place-items-center rounded-full font-bold text-white" aria-hidden="true">
          {initials(p.user?.fullName || "")}
        </span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[1.05rem] font-bold text-brand-900">{p.user?.fullName || "—"}</span>
          <span className="block truncate text-[0.82rem] text-ink-600">
            {p.metier || d.name}
            {p.user?.commune ? `, ${p.user.commune}` : ""}
          </span>
          <span className="block text-[0.72rem] text-ink-600">Candidature {timeAgo(p.createdAt)}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-ink-900/30" aria-hidden="true" />
      </Link>

      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-paper p-3">
        <FileCheck2 className={`size-5 shrink-0 ${provided === total ? "text-brand-700" : "text-flame-500"}`} aria-hidden="true" />
        <span className="min-w-0 flex-1 text-[0.85rem]">
          <span className="font-semibold text-ink-900">
            {provided} / {total} pièces fournies
          </span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-ink-900/[0.07]">
            <span className="hero-shell block h-full rounded-full" style={{ width: `${(provided / total) * 100}%` }} />
          </span>
        </span>
        {p.user?.phone && (
          <a href={`tel:${p.user.phone}`} className="pressable grid size-10 shrink-0 place-items-center rounded-full bg-white text-brand-700 shadow-card" aria-label={`Appeler ${p.user?.fullName || "le candidat"}`}>
            <Phone className="size-4" aria-hidden="true" />
          </a>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button variant="outline" loading={busy} onClick={() => onDecide(p, "rejected")} className="h-12 text-[0.92rem]" icon={X} iconAnim="">
          Refuser
        </Button>
        <Button variant="solid" loading={busy} onClick={() => onDecide(p, "approved")} className="h-12 text-[0.92rem]" icon={Check} iconAnim="icon-draw">
          Valider
        </Button>
      </div>
    </Reveal>
  );
}

export default function AdminProviders() {
  const { user } = useSession();
  const { data, setData, error, loading } = useLoad(() => api.adminProviders());
  const all = data?.items || [];
  const pendingCount = all.filter((p) => p.status === "pending").length;
  const [picked, setPicked] = useState(null);
  const tab = picked || (pendingCount ? "pending" : "approved");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const current = TABS.find((t) => t.value === tab);
  const needle = fold(query.trim());
  const items = all
    .filter((p) => current.match(p.status))
    .filter((p) => !needle || [p.user?.fullName, p.user?.email, p.user?.phone, p.metier, p.reference, p.user?.commune].some((v) => fold(v).includes(needle)));

  const decide = async (p, status) => {
    if (status === "rejected" && !window.confirm(`Refuser le dossier de ${p.user?.fullName} ?`)) return;
    setBusy(p.id);
    setActionError("");
    setNotice("");
    try {
      await api.setProviderStatus(p.id, status);
      success();
      setData({ items: all.map((x) => (x.id === p.id ? { ...x, status } : x)) });
      setNotice(status === "approved" ? `${p.user?.fullName || "Le prestataire"} est validé : il peut recevoir des missions.` : "Dossier refusé.");
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Hero wide title="Prestataires" subtitle={`${all.length} inscrit${all.length > 1 ? "s" : ""}, ${pendingCount} dossier${pendingCount > 1 ? "s" : ""} à valider`} user={user} />
      <Content wide>
        <div className="flex flex-col gap-4">
          <label className="flex h-12 items-center gap-2.5 rounded-2xl border border-ink-900/[0.08] bg-white px-4 shadow-[0_1px_2px_rgb(19_32_27/0.05)] focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-600/12">
            <Search className="size-5 shrink-0 text-ink-600" aria-hidden="true" />
            <span className="sr-only">Rechercher un prestataire</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nom, métier, téléphone, référence…"
              className="h-full min-w-0 flex-1 bg-transparent text-[0.98rem] outline-none"
            />
          </label>
          <Segmented value={tab} onChange={setPicked} items={TABS.map((t) => ({ value: t.value, label: t.label, count: t.value === "pending" ? pendingCount : undefined }))} />
          <Alert tone="info">{notice}</Alert>
          <Alert>{actionError || error}</Alert>

          {loading ? (
            <Skeleton rows={3} />
          ) : !items.length ? (
            <Reveal className="rounded-[2rem] bg-white px-6 py-9 text-center shadow-card">
              <span className="relative mx-auto grid size-20 place-items-center" aria-hidden="true">
                <span className="absolute inset-0 rounded-full bg-leaf-100" />
                <span className="hero-shell relative grid size-11 place-items-center rounded-full text-white">
                  {tab === "pending" ? <ShieldCheck className="size-5" strokeWidth={2.2} /> : <Users className="size-5" strokeWidth={2.2} />}
                </span>
              </span>
              <h2 className="mt-4 text-[1.1rem] font-bold text-brand-900">{query ? "Aucun résultat" : tab === "pending" ? "Aucun dossier en attente" : "Personne dans cet onglet"}</h2>
              <p className="mx-auto mt-1.5 max-w-xs text-[0.88rem] text-ink-600">
                {query ? "Modifiez la recherche ou changez d’onglet." : "Les nouvelles candidatures apparaîtront dans « À valider »."}
              </p>
            </Reveal>
          ) : tab === "pending" ? (
            <div key={tab} className="grid items-start gap-4 lg:grid-cols-2">
              {items.map((p, i) => (
                <PendingCard key={p.id} p={p} busy={busy === p.id} onDecide={decide} delay={i * 80} />
              ))}
            </div>
          ) : (
            <Reveal key={tab}>
              <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card lg:hidden">
                {items.map((p) => {
                  const d = domainOf(p.domain, p.domain);
                  const st = PROVIDER_STATUS[p.status] || { label: p.status };
                  return (
                    <li key={p.id}>
                      <Link href={`/admin/prestataire/?id=${p.id}`} onClick={() => tap()} className="pressable flex items-center gap-3 px-4 py-3.5">
                        {p.avatar ? <img src={p.avatar} alt="" className="size-10 shrink-0 rounded-full object-cover" /> : <span className="hero-shell grid size-10 shrink-0 place-items-center rounded-full text-[0.8rem] font-bold text-white" aria-hidden="true">
                          {initials(p.user?.fullName || "")}
                        </span>}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.95rem] font-semibold text-brand-900">{p.user?.fullName || "—"}</span>
                          <span className="block truncate text-[0.78rem] text-ink-600">
                            {p.metier || d.name}
                            {p.user?.commune ? `, ${p.user.commune}` : ""}
                            {p.reference ? `, ${p.reference}` : ""}
                          </span>
                        </span>
                        <span className={`shrink-0 text-[0.72rem] font-semibold ${STATUS_TEXT[p.status] || "text-ink-600"}`}>{st.label}</span>
                        <ChevronRight className="size-4 shrink-0 text-ink-900/30" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {/* Bureau : tableau. */}
              <div className="hidden overflow-hidden rounded-2xl border border-ink-900/[0.06] bg-white lg:block">
                <table className="w-full table-fixed text-left text-[0.88rem]">
                  <caption className="sr-only">Prestataires</caption>
                  <thead className="border-b border-ink-900/[0.07] bg-paper/60 text-[0.75rem] font-semibold text-ink-600">
                    <tr>
                      <th scope="col" className="px-4 py-3">Prestataire</th>
                      <th scope="col" className="w-48 px-4 py-3">Métier</th>
                      <th scope="col" className="w-36 px-4 py-3">Commune</th>
                      <th scope="col" className="w-40 px-4 py-3">Téléphone</th>
                      <th scope="col" className="w-32 px-4 py-3">Inscription</th>
                      <th scope="col" className="w-32 px-4 py-3">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-900/[0.05]">
                    {items.map((p) => {
                      const d = domainOf(p.domain, p.domain);
                      const st = PROVIDER_STATUS[p.status] || { label: p.status };
                      return (
                        <tr key={p.id} className="relative transition-colors hover:bg-leaf-50/60">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              {p.avatar ? <img src={p.avatar} alt="" className="size-9 shrink-0 rounded-lg object-cover" /> : <span className="hero-shell grid size-9 shrink-0 place-items-center rounded-lg text-[0.72rem] font-bold text-white" aria-hidden="true">
                                {initials(p.user?.fullName || "")}
                              </span>}
                              <span className="min-w-0">
                                <Link href={`/admin/prestataire/?id=${p.id}`} className="block truncate font-semibold text-ink-900 after:absolute after:inset-0 hover:text-brand-700">
                                  {p.user?.fullName || "—"}
                                </Link>
                                <span className="block truncate text-[0.75rem] text-ink-600">{p.reference || p.user?.email}</span>
                              </span>
                            </div>
                          </td>
                          <td className="truncate px-4 py-3">{p.metier || d.name}</td>
                          <td className="truncate px-4 py-3 text-ink-600">{p.user?.commune || "—"}</td>
                          <td className="truncate px-4 py-3 text-ink-600">{p.user?.phone || "—"}</td>
                          <td className="truncate px-4 py-3 text-ink-600">{p.createdAt ? timeAgo(p.createdAt) : "—"}</td>
                          <td className={`px-4 py-3 text-[0.82rem] font-semibold ${STATUS_TEXT[p.status] || "text-ink-600"}`}>{st.label}</td>
                        </tr>
                      );
                    })}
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
