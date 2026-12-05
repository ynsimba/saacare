"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, ClipboardList, Search } from "lucide-react";
import { Alert, Content, Dot, Hero, Reveal, Segmented, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { cdf, domainOf, ORDER_STATUS, shortDate, timeAgo } from "@/lib/format";
import { tap } from "@/lib/native";

/* Ce qui demande une action d'abord. */
const TABS = [
  { value: "assign", label: "À assigner", match: (s) => s === "nouvelle" },
  { value: "waiting", label: "En attente", match: (s) => s === "proposee" },
  { value: "active", label: "En cours", match: (s) => ["confirmee", "programmee", "en_cours"].includes(s) },
  { value: "closed", label: "Clôturées", match: (s) => ["terminee", "annulee"].includes(s) },
];
const fold = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function statusOf(o) {
  if (o.status === "proposee") return { label: "Attend le prestataire", text: "text-flame-500" };
  if (o.status === "nouvelle") return { label: "À assigner", text: "text-flame-500" };
  if (o.status === "annulee") return { label: "Annulée", text: "text-coral-800" };
  return { label: ORDER_STATUS[o.status]?.label || o.status, text: "text-brand-700" };
}

export default function AdminOrders() {
  const { user } = useSession();
  const [tab, setTab] = useState("assign");
  const [query, setQuery] = useState("");
  const { data, error, loading } = useLoad(() => api.adminOrders());
  const all = data?.items || [];
  const current = TABS.find((t) => t.value === tab);
  const needle = fold(query.trim());
  const items = all
    .filter((o) => current.match(o.status))
    .filter((o) => !needle || [o.reference, o.metier, o.commune, o.client?.fullName, o.provider?.fullName].some((v) => fold(v).includes(needle)));
  const count = (value) => all.filter((o) => TABS.find((t) => t.value === value).match(o.status)).length;

  return (
    <>
      <Hero wide title="Commandes" subtitle={`${all.length} au total, ${count("assign")} à assigner, ${count("waiting")} en attente`} user={user} />
      <Content wide>
        <div className="flex flex-col gap-4">
          <label className="flex h-12 items-center gap-2.5 rounded-2xl border border-ink-900/[0.08] bg-white px-4 shadow-[0_1px_2px_rgb(19_32_27/0.05)] focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-600/12">
            <Search className="size-5 shrink-0 text-ink-600" aria-hidden="true" />
            <span className="sr-only">Rechercher une commande</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Référence, client, prestataire…"
              className="h-full min-w-0 flex-1 bg-transparent text-[0.98rem] outline-none"
            />
          </label>
          <Segmented
            value={tab}
            onChange={setTab}
            items={TABS.map((t) => ({ value: t.value, label: t.label, count: t.value === "assign" || t.value === "waiting" ? count(t.value) : undefined }))}
          />
          <Alert>{error}</Alert>

          {loading ? (
            <Skeleton rows={3} />
          ) : items.length ? (
            <Reveal key={tab}>
              <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card lg:hidden">
                {items.map((o) => {
                  const d = domainOf(o.domain, o.domain);
                  const st = statusOf(o);
                  return (
                    <li key={o.id}>
                      <Link href={`/admin/commande/?id=${o.id}`} onClick={() => tap()} className="pressable flex items-center gap-3 px-4 py-3.5">
                        <Dot icon={d.icon} size="size-10" tone={["nouvelle", "proposee"].includes(o.status) ? "bg-flame-100 text-flame-500" : "bg-leaf-100 text-brand-700"} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.95rem] font-semibold text-brand-900">{o.metier || d.name}</span>
                          <span className="block truncate text-[0.78rem] text-ink-600">
                            {o.client?.fullName || "Client"}
                            {o.provider?.fullName ? ` → ${o.provider.fullName}` : ""}
                          </span>
                          <span className="block truncate text-[0.72rem] text-ink-600">
                            {o.reference}
                            {o.desiredDate ? `, le ${shortDate(o.desiredDate)}` : ""}
                            {o.createdAt ? `, reçue ${timeAgo(o.createdAt)}` : ""}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-[0.88rem] font-bold text-brand-900 tabular-nums">{o.amount ? cdf(o.amount) : "Sur devis"}</span>
                          <span className={`block text-[0.7rem] font-semibold ${st.text}`}>{st.label}</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-ink-900/30" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {/* Bureau : tableau. */}
              <div className="hidden overflow-hidden rounded-2xl border border-ink-900/[0.06] bg-white lg:block">
                <table className="w-full table-fixed text-left text-[0.88rem]">
                  <caption className="sr-only">Commandes</caption>
                  <thead className="border-b border-ink-900/[0.07] bg-paper/60 text-[0.75rem] font-semibold text-ink-600">
                    <tr>
                      <th scope="col" className="px-4 py-3">Commande</th>
                      <th scope="col" className="w-44 px-4 py-3">Client</th>
                      <th scope="col" className="w-44 px-4 py-3">Prestataire</th>
                      <th scope="col" className="w-32 px-4 py-3">Date souhaitée</th>
                      <th scope="col" className="w-32 px-4 py-3 text-right">Montant</th>
                      <th scope="col" className="w-44 px-4 py-3">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-900/[0.05]">
                    {items.map((o) => {
                      const d = domainOf(o.domain, o.domain);
                      const st = statusOf(o);
                      const Icon = d.icon;
                      return (
                        <tr key={o.id} className="relative transition-colors hover:bg-leaf-50/60">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${["nouvelle", "proposee"].includes(o.status) ? "bg-flame-100 text-flame-500" : "bg-leaf-100 text-brand-700"}`} aria-hidden="true">
                                <Icon className="size-4" />
                              </span>
                              <span className="min-w-0">
                                <Link href={`/admin/commande/?id=${o.id}`} className="block truncate font-semibold text-ink-900 after:absolute after:inset-0 hover:text-brand-700">
                                  {o.metier || d.name}
                                </Link>
                                <span className="block truncate text-[0.75rem] text-ink-600">
                                  {o.reference}
                                  {o.createdAt ? `, ${timeAgo(o.createdAt)}` : ""}
                                </span>
                              </span>
                            </div>
                          </td>
                          <td className="truncate px-4 py-3 text-ink-900">{o.client?.fullName || "—"}</td>
                          <td className="truncate px-4 py-3">{o.provider?.fullName || <span className="text-flame-500">À assigner</span>}</td>
                          <td className="px-4 py-3 text-ink-600">{o.desiredDate ? shortDate(o.desiredDate) : "—"}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">{o.amount ? cdf(o.amount) : "Sur devis"}</td>
                          <td className={`px-4 py-3 text-[0.82rem] font-semibold ${st.text}`}>{st.label}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Reveal>
          ) : (
            <Reveal className="rounded-[2rem] bg-white px-6 py-9 text-center shadow-card">
              <span className="relative mx-auto grid size-20 place-items-center" aria-hidden="true">
                <span className="absolute inset-0 rounded-full bg-leaf-100" />
                <span className="hero-shell relative grid size-11 place-items-center rounded-full text-white">
                  <ClipboardList className="size-5" strokeWidth={2.2} />
                </span>
              </span>
              <h2 className="mt-4 text-[1.1rem] font-bold text-brand-900">{query ? "Aucun résultat" : "Rien dans cet onglet"}</h2>
              <p className="mx-auto mt-1.5 max-w-xs text-[0.88rem] text-ink-600">
                {query ? "Modifiez la recherche ou changez d’onglet." : "Les commandes apparaîtront ici dès qu’un client en passe une."}
              </p>
            </Reveal>
          )}
        </div>
      </Content>
    </>
  );
}
