"use client";

import { Bell, CalendarDays, Wallet } from "lucide-react";
import { Alert, Content, Hero, SectionTitle, Skeleton, StatCard } from "@/components/ui";
import MissionCard from "@/components/MissionCard";
import PendingApproval from "@/components/PendingApproval";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { useMissionActions } from "@/lib/missions";
import { cdf, firstName } from "@/lib/format";

function Placeholder({ children }) {
  return <p className="rounded-[1.6rem] bg-white p-5 text-[0.95rem] text-ink-600 shadow-card">{children}</p>;
}

export default function ProHome() {
  const { user } = useSession();
  const approved = user?.providerStatus === "approved";
  const missions = useLoad(() => (approved ? api.proMissions() : Promise.resolve({ items: [] })), [approved]);
  const gains = useLoad(() => api.proGains());
  const actions = useMissionActions(() => missions.reload({ silent: true }));

  const items = missions.data?.items || [];
  const offers = items.filter((m) => m.needsResponse);
  const upcoming = items.filter((m) => !m.needsResponse && !["terminee", "annulee"].includes(m.order.status));
  const s = gains.data?.summary;

  return (
    <>
      <Hero title={`Bonjour ${firstName(user?.fullName)}`} subtitle={user?.providerProfile?.metier || "Espace prestataire"} user={user}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
          <StatCard icon={Wallet} label="À recevoir" value={s ? cdf(s.pending) : "…"} href="/pro/gains/" />
          <StatCard icon={Bell} label="Nouvelles offres" value={missions.loading ? "…" : offers.length} href="/pro/missions/" />
          {/* Grand écran : un indicateur de plus pour occuper toute la largeur */}
          <div className="hidden lg:contents">
            <StatCard icon={CalendarDays} label="Missions à venir" value={missions.loading ? "…" : upcoming.length} href="/pro/missions/" />
          </div>
        </div>
      </Hero>

      <Content>
        {!approved ? (
          <PendingApproval status={user?.providerStatus} />
        ) : (
          <>
            <Alert>{actions.error || missions.error}</Alert>
            <div className="flex flex-col gap-8">
              <section>
                <SectionTitle icon={Bell} iconClass="text-flame-500" title="Nouvelles offres" count={offers.length} href="/pro/missions/" />
                {missions.loading ? (
                  <Skeleton rows={1} />
                ) : offers.length ? (
                  <div className="flex flex-col gap-4">
                    {offers.map((m) => (
                      <MissionCard key={m.order.id} mission={m} actions={actions} />
                    ))}
                  </div>
                ) : (
                  <Placeholder>Aucune nouvelle offre. Vous serez notifié dès qu’un client vous choisit.</Placeholder>
                )}
              </section>

              <section>
                <SectionTitle icon={CalendarDays} title="Missions à venir" href="/pro/missions/" />
                {missions.loading ? (
                  <Skeleton rows={2} />
                ) : upcoming.length ? (
                  <div className="flex flex-col gap-4">
                    {upcoming.slice(0, 4).map((m) => (
                      <MissionCard key={m.order.id} mission={m} />
                    ))}
                  </div>
                ) : (
                  <Placeholder>Pas de mission programmée.</Placeholder>
                )}
              </section>
            </div>
          </>
        )}
      </Content>
    </>
  );
}
