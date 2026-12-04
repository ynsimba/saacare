"use client";

import { useState } from "react";
import { Eye, EyeOff, Star } from "lucide-react";
import { Alert, Badge, Button, Card, Content, Empty, Hero, Skeleton, Stars } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { timeAgo } from "@/lib/format";
import { success } from "@/lib/native";

export default function AdminReviews() {
  const { user } = useSession();
  const { data, setData, error, loading } = useLoad(() => api.adminReviews());
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState("");
  const items = data?.items || [];

  const toggle = async (r) => {
    const status = r.status === "published" ? "hidden" : "published";
    setBusy(r.id);
    setActionError("");
    try {
      await api.patchAdminReview(r.id, status);
      success();
      setData({ items: items.map((x) => (x.id === r.id ? { ...x, status } : x)) });
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Hero title="Avis clients" subtitle="Modérez les avis publiés sur les prestataires." user={user} />
      <Content>
        <Alert>{actionError || error}</Alert>
        {loading ? (
          <Skeleton rows={3} />
        ) : items.length ? (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {items.map((r) => (
              <Card key={r.id} className={`flex flex-col gap-3 ${r.status === "hidden" ? "opacity-70" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-extrabold">{r.provider?.fullName || "Prestataire"}</p>
                    <p className="truncate text-sm text-ink-600">
                      par {r.authorName} · {r.orderReference || "—"} · {timeAgo(r.createdAt)}
                    </p>
                  </div>
                  <Badge tone={r.status === "published" ? undefined : "bg-ink-900/[0.07] text-ink-900"}>{r.status === "published" ? "Publié" : "Masqué"}</Badge>
                </div>
                <Stars value={r.rating} />
                {r.body && <p className="rounded-2xl bg-[#F4F5F3] p-3 text-[0.95rem] text-ink-900/80">{r.body}</p>}
                <Button variant={r.status === "published" ? "outline" : "soft"} loading={busy === r.id} onClick={() => toggle(r)}>
                  {r.status === "published" ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
                  {r.status === "published" ? "Masquer" : "Publier"}
                </Button>
              </Card>
            ))}
          </div>
        ) : (
          <Empty icon={Star} title="Aucun avis">
            Les avis des clients apparaîtront ici après les missions terminées.
          </Empty>
        )}
      </Content>
    </>
  );
}
