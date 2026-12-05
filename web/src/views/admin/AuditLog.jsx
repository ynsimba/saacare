"use client";

import { useState } from "react";
import { History, Lock } from "lucide-react";
import { Alert, Button, Content, Empty, Hero, Segmented, Skeleton } from "@/app-ui/components/ui";
import { api } from "@/lib/api";
import { useAccess } from "@/app-ui/lib/access";
import { useLoad } from "@/app-ui/lib/useLoad";
import { useSession } from "@/app-ui/lib/session";

const FILTERS = [
  { value: "", label: "Tout" },
  { value: "recruitment", label: "Recrutement" },
  { value: "access", label: "Accès" },
  { value: "user", label: "Comptes" },
  { value: "session", label: "Sessions" },
];

const dateTime = (iso) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Journal d'activité : qui a fait quoi, quand et d'où (actions sensibles du back-office). */
export default function AdminAuditLog() {
  const { user } = useSession();
  const { can, ready } = useAccess();
  const allowed = can("audit.view");
  const [action, setAction] = useState("");
  const [more, setMore] = useState([]);
  const [next, setNext] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const { data, error, loading } = useLoad(async () => {
    if (!allowed) return null;
    const res = await api.adminAuditLog({ action });
    setMore([]);
    setNext(res.next);
    return res;
  }, [allowed, action]);

  if (ready && !allowed) {
    return (
      <>
        <Hero title="Journal" user={user} />
        <Content>
          <Empty icon={Lock} title="Accès réservé">
            Votre profil ne donne pas accès au journal d’activité.
          </Empty>
        </Content>
      </>
    );
  }

  const items = [...(data?.items || []), ...more];
  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await api.adminAuditLog({ action, before: next });
      setMore((m) => [...m, ...res.items]);
      setNext(res.next);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <>
      <Hero title="Journal d’activité" subtitle="Actions sensibles de l’équipe, conservées pour contrôle." user={user} />
      <Content>
        <div className="@3xl:max-w-2xl">
          <Segmented value={action} onChange={setAction} items={FILTERS} />
        </div>
        <div className="mt-5">
          <Alert>{error}</Alert>
          {loading || !ready ? (
            <Skeleton rows={4} />
          ) : items.length ? (
            <>
              <div className="overflow-hidden rounded-[1.4rem] bg-white shadow-card">
                <table className="w-full table-fixed text-left text-sm">
                  <caption className="sr-only">Journal d’activité</caption>
                  <thead className="border-b border-ink-900/[0.07] text-xs font-bold uppercase tracking-wide text-ink-600">
                    <tr>
                      <th scope="col" className="w-40 px-4 py-3">Date</th>
                      <th scope="col" className="px-4 py-3">Action</th>
                      <th scope="col" className="hidden w-44 px-4 py-3 @2xl:table-cell">Par</th>
                      <th scope="col" className="hidden w-36 px-4 py-3 @4xl:table-cell">Adresse IP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-900/[0.06]">
                    {items.map((e) => (
                      <tr key={e.id}>
                        <td className="px-4 py-3 align-top text-ink-600">{dateTime(e.createdAt)}</td>
                        <td className="px-4 py-3 align-top">
                          <p className="font-semibold">{e.summary || e.action}</p>
                          <p className="text-xs text-ink-600 @2xl:hidden">{e.actor?.fullName || "Système"}</p>
                        </td>
                        <td className="hidden truncate px-4 py-3 align-top @2xl:table-cell">{e.actor?.fullName || "Système"}</td>
                        <td className="hidden truncate px-4 py-3 align-top text-ink-600 @4xl:table-cell">{e.ipAddress || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {next && (
                <Button variant="outline" className="mt-4" loading={loadingMore} onClick={loadMore}>
                  Afficher plus
                </Button>
              )}
            </>
          ) : (
            <Empty icon={History} title="Aucune activité">
              Les validations, refus, changements d’accès et fermetures de sessions apparaîtront ici.
            </Empty>
          )}
        </div>
      </Content>
    </>
  );
}
