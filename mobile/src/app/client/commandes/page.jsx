"use client";

import { useState } from "react";
import { ClipboardList } from "lucide-react";
import Link from "next/link";
import { Alert, Content, Empty, Hero, Segmented, Skeleton } from "@/components/ui";
import { useSession } from "@/lib/session";
import OrderCard from "@/components/OrderCard";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";

export default function Orders() {
  const { user } = useSession();
  const [tab, setTab] = useState("active");
  const active = useLoad(() => api.clientOrders("active"));
  const history = useLoad(() => api.clientOrders("history"));
  const current = tab === "active" ? active : history;
  const items = current.data?.items || [];
  const toReview = (history.data?.items || []).filter((o) => o.canReview).length;

  return (
    <>
      <Hero title="Mes commandes" subtitle="Suivez vos services en cours et votre historique." user={user} />
      <Content>
        <Segmented
          value={tab}
          onChange={setTab}
          items={[
            { value: "active", label: "En cours", count: active.data?.items?.length },
            { value: "history", label: "Historique", count: toReview },
          ]}
        />
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {current.error && <div className="lg:col-span-2"><Alert>{current.error}</Alert></div>}
          {current.loading ? (
            <Skeleton rows={3} />
          ) : items.length ? (
            items.map((o) => <OrderCard key={o.id} order={o} href={`/client/commande/?id=${o.id}`} />)
          ) : (
            <Empty
              icon={ClipboardList}
              title={tab === "active" ? "Rien en cours" : "Pas encore d’historique"}
              action={
                <Link href="/client/commander/" className="btn-primary pressable rounded-2xl px-5 py-3 text-sm font-bold text-white">
                  Commander un service
                </Link>
              }
            >
              {tab === "active" ? "Vos commandes en cours apparaîtront ici." : "Vos commandes terminées ou annulées s’afficheront ici."}
            </Empty>
          )}
        </div>
      </Content>
    </>
  );
}
