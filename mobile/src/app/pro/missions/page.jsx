"use client";

import { useState } from "react";
import { Briefcase } from "lucide-react";
import { Alert, Content, Empty, Hero, Segmented, Skeleton } from "@/components/ui";
import { useMissionActions } from "@/lib/missions";
import MissionCard from "@/components/MissionCard";
import PendingApproval from "@/components/PendingApproval";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";

export default function ProMissions() {
  const { user } = useSession();
  const approved = user?.providerStatus === "approved";
  const [tab, setTab] = useState("current");
  const { data, error, loading, reload } = useLoad(() => (approved ? api.proMissions() : Promise.resolve({ items: [] })), [approved]);
  const items = data?.items || [];
  const current = items.filter((m) => !["terminee", "annulee"].includes(m.order.status));
  const done = items.filter((m) => m.order.status === "terminee");
  // Offres à traiter en premier, puis les missions programmées.
  const list = tab === "current" ? [...current].sort((a, b) => Number(b.needsResponse) - Number(a.needsResponse)) : done;
  const actions = useMissionActions(() => reload({ silent: true }));

  return (
    <>
      <Hero title="Mes missions" subtitle="Offres, missions programmées et historique." user={user} />
      <Content>
        {!approved ? (
          <PendingApproval status={user?.providerStatus} />
        ) : (
          <>
            <Segmented
              value={tab}
              onChange={setTab}
              items={[
                { value: "current", label: "En cours", count: current.filter((m) => m.needsResponse).length },
                { value: "done", label: "Terminées" },
              ]}
            />
            <div className="mt-5 flex flex-col gap-4">
              <Alert>{actions.error || error}</Alert>
              {loading ? (
                <Skeleton rows={3} />
              ) : list.length ? (
                list.map((m) => <MissionCard key={m.order.id} mission={m} actions={m.needsResponse ? actions : undefined} />)
              ) : (
                <Empty icon={Briefcase} title={tab === "current" ? "Aucune mission en cours" : "Aucune mission terminée"}>
                  Les courses acceptées apparaissent ici.
                </Empty>
              )}
            </div>
          </>
        )}
      </Content>
    </>
  );
}
