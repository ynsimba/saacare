"use client";

import { useState } from "react";
import { ClipboardList } from "lucide-react";
import { Alert, Content, Empty, Hero, Segmented, Skeleton } from "@/components/ui";
import OrderCard from "@/components/OrderCard";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";

const TABS = [
  { value: "assign", label: "À assigner", match: (s) => s === "nouvelle" || s === "proposee" },
  { value: "active", label: "En cours", match: (s) => ["confirmee", "programmee", "en_cours"].includes(s) },
  { value: "closed", label: "Clôturées", match: (s) => ["terminee", "annulee"].includes(s) },
];

export default function AdminOrders() {
  const { user } = useSession();
  const [tab, setTab] = useState("assign");
  const { data, error, loading } = useLoad(() => api.adminOrders());
  const all = data?.items || [];
  const current = TABS.find((t) => t.value === tab);
  const items = all.filter((o) => current.match(o.status));

  return (
    <>
      <Hero title="Commandes" subtitle={`${all.length} commande${all.length > 1 ? "s" : ""} au total`} user={user} />
      <Content>
        <Segmented
          value={tab}
          onChange={setTab}
          items={TABS.map((t) => ({ value: t.value, label: t.label, count: t.value === "assign" ? all.filter((o) => t.match(o.status)).length : undefined }))}
        />
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {error && (
            <div className="lg:col-span-2">
              <Alert>{error}</Alert>
            </div>
          )}
          {loading ? (
            <Skeleton rows={3} />
          ) : items.length ? (
            items.map((o) => <OrderCard key={o.id} order={o} href={`/admin/commande/?id=${o.id}`} person={o.client?.fullName || "Client"} />)
          ) : (
            <div className="lg:col-span-2">
              <Empty icon={ClipboardList} title="Aucune commande">
                Rien dans cette catégorie pour le moment.
              </Empty>
            </div>
          )}
        </div>
      </Content>
    </>
  );
}
