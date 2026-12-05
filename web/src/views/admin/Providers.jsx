"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Search, Users } from "lucide-react";
import { Alert, Badge, Content, Empty, Hero, Segmented, Skeleton } from "@/app-ui/components/ui";
import { api } from "@/app-ui/lib/api";
import { useLoad } from "@/app-ui/lib/useLoad";
import { useSession } from "@/app-ui/lib/session";
import { domainOf, PROVIDER_STATUS, timeAgo } from "@/app-ui/lib/format";
import { tap } from "@/app-ui/lib/native";

const FILTERS = [
  { value: "all", label: "Tous", match: () => true },
  { value: "approved", label: "Validés", match: (s) => s === "approved" },
  { value: "pending", label: "À valider", match: (s) => s === "pending" },
  { value: "inactive", label: "Inactifs", match: (s) => ["suspended", "rejected", "banned"].includes(s) },
];

const norm = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Liste de tous les prestataires (validés, candidats, inactifs), avec recherche — design de l'application. */
export default function AdminProviders() {
  const router = useRouter();
  const { user } = useSession();
  const { data, error, loading } = useLoad(() => api.adminProviders());
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const all = data?.items || [];

  const items = useMemo(() => {
    const f = FILTERS.find((x) => x.value === filter) || FILTERS[0];
    const needle = norm(query.trim());
    return all.filter((p) => {
      if (!f.match(p.status)) return false;
      if (!needle) return true;
      return [p.user?.fullName, p.user?.email, p.user?.phone, p.metier, p.reference, p.user?.commune].some((v) => norm(v).includes(needle));
    });
  }, [all, filter, query]);

  const pending = all.filter((p) => p.status === "pending").length;

  return (
    <>
      <Hero title="Prestataires" subtitle={`${all.length} prestataire${all.length > 1 ? "s" : ""} inscrit${all.length > 1 ? "s" : ""}`} user={user} />
      <Content>
        <div className="flex flex-col gap-3 @3xl:flex-row @3xl:items-center">
          <label className="flex h-12 shrink-0 items-center gap-2.5 @3xl:min-w-0 @3xl:flex-1 rounded-2xl border border-ink-900/10 bg-white px-4 focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/15">
            <Search className="size-5 shrink-0 text-ink-600" aria-hidden="true" />
            <span className="sr-only">Rechercher un prestataire</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nom, métier, téléphone, référence…"
              className="h-full min-w-0 flex-1 bg-transparent text-[1rem] outline-none"
            />
          </label>
          <div className="@3xl:w-[28rem] @3xl:shrink-0">
            <Segmented
              value={filter}
              onChange={setFilter}
              items={FILTERS.map((f) => ({ value: f.value, label: f.label, count: f.value === "pending" ? pending : undefined }))}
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
                <caption className="sr-only">Prestataires inscrits</caption>
                <thead className="border-b border-ink-900/[0.07] text-xs font-bold uppercase tracking-wide text-ink-600">
                  <tr>
                    <th scope="col" className="px-4 py-3">Prestataire</th>
                    <th scope="col" className="hidden w-32 px-4 py-3 @2xl:table-cell">Référence</th>
                    <th scope="col" className="hidden w-36 px-4 py-3 @3xl:table-cell">Téléphone</th>
                    <th scope="col" className="hidden w-28 px-4 py-3 @4xl:table-cell">Inscription</th>
                    <th scope="col" className="w-32 px-4 py-3">Statut</th>
                    <th scope="col" className="w-10 py-3 pr-4"><span className="sr-only">Ouvrir</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-900/[0.06]">
                  {items.map((p) => {
                    const d = domainOf(p.domain, p.domain);
                    const st = PROVIDER_STATUS[p.status] || PROVIDER_STATUS.pending;
                    const href = `/admin/prestataires/${p.id}`;
                    const Icon = d.icon;
                    return (
                      <tr
                        key={p.id}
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
                                {p.user?.fullName || "—"}
                              </Link>
                              <span className="block truncate font-semibold text-brand-700">{p.metier || d.name}</span>
                            </div>
                          </div>
                        </td>
                        <td className="hidden truncate px-4 py-3 font-semibold @2xl:table-cell">{p.reference || "—"}</td>
                        <td className="hidden truncate px-4 py-3 text-ink-600 @3xl:table-cell">{p.user?.phone || "—"}</td>
                        <td className="hidden truncate px-4 py-3 text-ink-600 @4xl:table-cell">{p.createdAt ? timeAgo(p.createdAt) : "—"}</td>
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
            <Empty icon={Users} title={all.length ? "Aucun résultat" : "Aucun prestataire"}>
              {all.length ? "Modifiez la recherche ou le filtre." : "Les prestataires apparaîtront ici dès leur inscription."}
            </Empty>
          )}
        </div>
      </Content>
    </>
  );
}
