"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, ClipboardList, Search } from "lucide-react";
import { Alert, Badge, Content, Empty, Hero, Segmented, Skeleton } from "@/app-ui/components/ui";
import { api } from "@/app-ui/lib/api";
import { useLoad } from "@/app-ui/lib/useLoad";
import { useSession } from "@/app-ui/lib/session";
import { cdf, domainOf, ORDER_STATUS, shortDate, timeAgo } from "@/app-ui/lib/format";
import { tap } from "@/app-ui/lib/native";

/* Onglets de suivi : ce qui demande une action d'abord. */
const TABS = [
  { value: "assign", label: "À assigner", match: (s) => s === "nouvelle" },
  { value: "waiting", label: "En attente", match: (s) => s === "proposee" },
  { value: "active", label: "En cours", match: (s) => ["confirmee", "programmee", "en_cours"].includes(s) },
  { value: "closed", label: "Clôturées", match: (s) => ["terminee", "annulee"].includes(s) },
];

const norm = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Commandes des clients : à assigner, en attente du prestataire, en cours, clôturées. */
export default function AdminOrders() {
  const router = useRouter();
  const { user } = useSession();
  const { data, error, loading } = useLoad(() => api.adminOrders());
  const [tab, setTab] = useState("assign");
  const [query, setQuery] = useState("");
  const all = data?.items || [];

  const items = useMemo(() => {
    const t = TABS.find((x) => x.value === tab) || TABS[0];
    const needle = norm(query.trim());
    return all.filter((o) => {
      if (!t.match(o.status)) return false;
      if (!needle) return true;
      return [o.reference, o.metier, o.domain, o.commune, o.client?.fullName, o.client?.phone, o.provider?.fullName].some((v) => norm(v).includes(needle));
    });
  }, [all, tab, query]);

  const count = (value) => all.filter((o) => TABS.find((t) => t.value === value).match(o.status)).length;

  return (
    <>
      <Hero title="Commandes" subtitle={`${all.length} commande${all.length > 1 ? "s" : ""} au total, ${count("assign")} à assigner`} user={user} />
      <Content>
        <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-center">
          <label className="flex h-12 shrink-0 items-center gap-2.5 rounded-2xl border border-ink-900/10 bg-white px-4 focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/15 @3xl:min-w-0 @3xl:flex-1">
            <Search className="size-5 shrink-0 text-ink-600" aria-hidden="true" />
            <span className="sr-only">Rechercher une commande</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Référence, client, prestataire, commune…"
              className="h-full min-w-0 flex-1 bg-transparent text-[1rem] outline-none"
            />
          </label>
          <div className="@3xl:w-[34rem] @3xl:shrink-0">
            <Segmented
              value={tab}
              onChange={setTab}
              items={TABS.map((t) => ({ value: t.value, label: t.label, count: t.value === "assign" || t.value === "waiting" ? count(t.value) : undefined }))}
            />
          </div>
        </div>

        <div className="mt-5">
          <Alert>{error}</Alert>
          {loading ? (
            <Skeleton rows={4} />
          ) : items.length ? (
            <div className="overflow-hidden rounded-[1.4rem] bg-white shadow-card">
              <table className="w-full table-fixed text-left text-sm">
                <caption className="sr-only">Commandes</caption>
                <thead className="border-b border-ink-900/[0.07] text-xs font-bold uppercase tracking-wide text-ink-600">
                  <tr>
                    <th scope="col" className="px-4 py-3">Commande</th>
                    <th scope="col" className="hidden w-44 px-4 py-3 @2xl:table-cell">Client</th>
                    <th scope="col" className="hidden w-44 px-4 py-3 @3xl:table-cell">Prestataire</th>
                    <th scope="col" className="hidden w-28 px-4 py-3 @4xl:table-cell">Date</th>
                    <th scope="col" className="hidden w-28 px-4 py-3 text-right @3xl:table-cell">Montant</th>
                    <th scope="col" className="w-32 px-4 py-3">Statut</th>
                    <th scope="col" className="w-10 py-3 pr-4">
                      <span className="sr-only">Ouvrir</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-900/[0.06]">
                  {items.map((o) => {
                    const d = domainOf(o.domain, o.domain);
                    const st = o.status === "proposee" ? { label: "Attend le prestataire", tone: "bg-flame-100 text-flame-500" } : ORDER_STATUS[o.status] || { label: o.status };
                    const href = `/admin/commandes/${o.id}`;
                    const Icon = d.icon;
                    return (
                      <tr
                        key={o.id}
                        onClick={() => {
                          tap();
                          router.push(href);
                        }}
                        className="cursor-pointer transition-colors hover:bg-leaf-50"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-leaf-100 text-brand-700" aria-hidden="true">
                              <Icon className="size-5" strokeWidth={1.9} />
                            </span>
                            <div className="min-w-0">
                              <Link
                                href={href}
                                onClick={(e) => e.stopPropagation()}
                                className="block truncate text-[0.98rem] font-extrabold tracking-tight outline-none focus-visible:underline"
                              >
                                {o.metier || d.name}
                              </Link>
                              <span className="block truncate text-ink-600">
                                {o.reference}
                                {o.commune ? `, ${o.commune}` : ""}
                                {o.createdAt ? `, ${timeAgo(o.createdAt)}` : ""}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="hidden truncate px-4 py-3 font-semibold @2xl:table-cell">{o.client?.fullName || "—"}</td>
                        <td className="hidden truncate px-4 py-3 @3xl:table-cell">
                          {o.provider?.fullName ? <span className="font-semibold">{o.provider.fullName}</span> : <span className="text-flame-500">À assigner</span>}
                        </td>
                        <td className="hidden truncate px-4 py-3 text-ink-600 @4xl:table-cell">{o.desiredDate ? shortDate(o.desiredDate) : "—"}</td>
                        <td className="hidden truncate px-4 py-3 text-right font-semibold tabular-nums @3xl:table-cell">{o.amount ? cdf(o.amount) : "Sur devis"}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge tone={st.tone}>{st.label}</Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <ChevronRight className="ml-auto size-5 text-ink-600" aria-hidden="true" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={ClipboardList} title={query ? "Aucun résultat" : "Rien dans cet onglet"}>
              {query ? "Modifiez la recherche ou changez d’onglet." : "Les commandes apparaîtront ici dès qu’un client en passe une."}
            </Empty>
          )}
        </div>
      </Content>
    </>
  );
}
