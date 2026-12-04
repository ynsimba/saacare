"use client";

import Link from "next/link";
import { ArrowRight, ClipboardList, LayoutGrid, ShieldCheck, Star, Timer } from "lucide-react";
import { Alert, Card, Content, Hero, IconTile, SectionTitle, Skeleton, StatCard } from "@/components/ui";
import OrderCard from "@/components/OrderCard";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { domainOf, firstName } from "@/lib/format";
import { tap } from "@/lib/native";

export default function ClientHome() {
  const { user } = useSession();
  const catalog = useLoad(() => api.catalog());
  const active = useLoad(() => api.clientOrders("active"));
  const history = useLoad(() => api.clientOrders("history"));
  const activeItems = active.data?.items || [];
  const toReview = (history.data?.items || []).filter((o) => o.canReview);
  const domains = (catalog.data?.items || []).filter((d) => d.slug !== "academy");

  return (
    <>
      <Hero title={`Bonjour ${firstName(user?.fullName)}`} subtitle="De quoi avez-vous besoin aujourd’hui ?" user={user}>
        <div className="grid grid-cols-2 gap-3 lg:max-w-2xl lg:gap-4">
          <StatCard icon={Timer} label="En cours" value={active.loading ? "…" : activeItems.length} extra={activeItems.length > 1 ? "commandes" : "commande"} href="/client/commandes/" />
          <StatCard
            icon={Star}
            label="À noter"
            value={history.loading ? "…" : toReview.length}
            extra={toReview.length > 1 ? "missions" : "mission"}
            href={toReview.length ? `/client/commande/?id=${toReview[0].id}` : "/client/commandes/"}
          />
        </div>
      </Hero>

      <Content>
        {/* Actions rapides : côte à côte sur grand écran */}
        <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
          <Link
            href="/client/commander/"
            onClick={() => tap("MEDIUM")}
            className={`btn-primary pressable flex items-center justify-between gap-4 rounded-[1.6rem] px-5 py-5 text-white transition-[filter] hover:brightness-110 ${
              toReview.length ? "" : "lg:col-span-2"
            }`}
          >
            <span className="min-w-0">
              <span className="block text-[1.15rem] font-extrabold">Commander un service</span>
              <span className="block text-sm text-white/75">Un pro vérifié chez vous, rapidement.</span>
            </span>
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/15">
              <ArrowRight className="size-5" aria-hidden="true" />
            </span>
          </Link>

          {toReview.length > 0 && (
            <Card href={`/client/commande/?id=${toReview[0].id}`} className="flex items-center gap-4 transition-shadow hover:shadow-lg">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-flame-100 text-flame-500">
                <Star className="size-6 fill-current" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 font-extrabold leading-snug">Notez {toReview[0].provider?.fullName || "votre prestataire"}</span>
                <span className="block truncate text-sm text-ink-600">
                  {toReview.length > 1 ? `${toReview.length} missions attendent votre avis` : `Mission ${toReview[0].metier || ""} terminée`}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-flame-500 px-3.5 py-1.5 text-sm font-bold text-white">Noter</span>
            </Card>
          )}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
          {/* Commandes en cours : en premier, c'est ce que le client vient vérifier */}
          <section>
            <SectionTitle icon={ClipboardList} title="En cours" count={activeItems.length} href={activeItems.length ? "/client/commandes/" : undefined} />
            <Alert>{active.error}</Alert>
            {active.loading ? (
              <Skeleton rows={2} />
            ) : activeItems.length ? (
              <div className="flex flex-col gap-3 lg:gap-4">
                {activeItems.slice(0, 3).map((o) => (
                  <OrderCard key={o.id} order={o} href={`/client/commande/?id=${o.id}`} />
                ))}
                {activeItems.length > 3 && (
                  <Link href="/client/commandes/" className="pressable rounded-2xl py-3 text-center text-sm font-bold text-brand-700 hover:bg-leaf-50">
                    {activeItems.length - 3 > 1 ? `Voir les ${activeItems.length - 3} autres commandes` : "Voir l’autre commande"}
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-4 rounded-[1.6rem] border-2 border-dashed border-ink-900/10 bg-white/60 p-5">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-leaf-100 text-brand-700">
                  <ClipboardList className="size-6" aria-hidden="true" />
                </span>
                <p className="text-[0.95rem] text-ink-600">Aucune commande en cours. Choisissez un service pour commencer.</p>
              </div>
            )}
          </section>

          {/* Services + réassurance : colonne latérale fixe sur grand écran */}
          <aside className="flex flex-col gap-6 lg:sticky lg:top-8">
            <section>
              <SectionTitle icon={LayoutGrid} title="Nos services" />
              {catalog.loading ? (
                <Skeleton rows={2} />
              ) : (
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                  {domains.map((d) => {
                    const meta = domainOf(d.slug, d.name);
                    return (
                      <Link
                        key={d.slug}
                        href={`/client/commander/?domain=${d.slug}`}
                        onClick={() => tap()}
                        className="pressable group flex flex-col items-center gap-2 rounded-[1.4rem] bg-white px-1.5 py-3.5 text-center shadow-card transition hover:-translate-y-0.5 hover:shadow-lg"
                      >
                        <span className="transition-transform group-hover:scale-105">
                          <IconTile icon={meta.icon} />
                        </span>
                        <span className="w-full truncate text-[0.85rem] font-bold leading-tight sm:text-sm">{meta.name}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="flex items-start gap-3 rounded-[1.6rem] bg-leaf-100 p-4">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-700" aria-hidden="true" />
              <p className="text-sm leading-relaxed text-brand-900">
                Tous nos prestataires sont vérifiés (identité, références, entretien). Le paiement n’est libéré qu’après votre validation.
              </p>
            </div>
          </aside>
        </div>
      </Content>
    </>
  );
}
