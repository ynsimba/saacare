"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, FileCheck2, FolderOpen, Mail, MapPin, Phone, ShieldCheck, X } from "lucide-react";
import { Alert, Badge, Button, Content, Empty, Hero, IconTile, Skeleton } from "@/components/ui";
import { CornerSwoosh } from "@/components/MissionCard";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { domainOf, PROVIDER_STATUS, timeAgo } from "@/lib/format";
import { success, tap } from "@/lib/native";

export default function PendingProviders() {
  const router = useRouter();
  const { user } = useSession();
  const { data, setData, error, loading } = useLoad(() => api.adminPendingProviders());
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState("");
  const items = data?.items || [];

  const openDossier = (id) => router.push(`/admin/prestataire/?id=${id}`);

  const decide = async (p, status) => {
    if (status === "rejected" && !window.confirm(`Refuser le dossier de ${p.user?.fullName} ?`)) return;
    setBusy(p.id);
    setActionError("");
    try {
      await api.setProviderStatus(p.id, status);
      success();
      setData({ items: items.filter((x) => x.id !== p.id) });
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Hero title="Validation" subtitle={`${items.length} dossier${items.length > 1 ? "s" : ""} en attente`} user={user} />
      <Content>
        <Alert>{actionError || error}</Alert>
        {loading ? (
          <Skeleton rows={3} />
        ) : items.length ? (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {items.map((p) => {
              const d = domainOf(p.domain, p.domain);
              const docs = Object.values(p.documentsSubmitted || {});
              const st = PROVIDER_STATUS[p.status] || PROVIDER_STATUS.pending;
              return (
                <article key={p.id} className="relative overflow-hidden rounded-[1.6rem] bg-white p-4 shadow-card lg:p-5">
                  <CornerSwoosh />
                  <div className="relative flex items-center gap-4">
                    <IconTile icon={d.icon} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate text-[1.15rem] font-extrabold tracking-tight">{p.user?.fullName}</h3>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </div>
                      <p className="mt-0.5 truncate text-[0.95rem] font-semibold text-brand-700">{p.metier || d.name}</p>
                      <p className="mt-0.5 text-sm text-ink-600">Candidature {timeAgo(p.createdAt)}</p>
                    </div>
                  </div>
                  <div className="relative mt-4 flex flex-col gap-2 rounded-2xl bg-[#F4F5F3] p-4 text-sm">
                    {p.user?.phone && (
                      <a href={`tel:${p.user.phone}`} className="flex items-center gap-2 font-semibold text-brand-700">
                        <Phone className="size-4" aria-hidden="true" /> {p.user.phone}
                      </a>
                    )}
                    {p.user?.email && (
                      <span className="flex items-center gap-2 truncate">
                        <Mail className="size-4 shrink-0 text-ink-600" aria-hidden="true" /> {p.user.email}
                      </span>
                    )}
                    <span className="flex items-center gap-2">
                      <MapPin className="size-4 shrink-0 text-ink-600" aria-hidden="true" />
                      {[p.user?.commune, ...(p.zones || [])].filter(Boolean).join(" · ") || "—"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        tap();
                        openDossier(p.id);
                      }}
                      className="pressable -mx-1 flex items-center gap-2 rounded-xl px-1 py-1 text-left font-semibold text-brand-700"
                      aria-label={`Consulter le dossier de ${p.user?.fullName || "ce prestataire"}, ${docs.filter(Boolean).length} pièces fournies sur ${docs.length || 4}`}
                    >
                      <FileCheck2 className="size-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        {docs.filter(Boolean).length} / {docs.length || 4} pièces fournies
                      </span>
                      <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="relative mt-4 flex flex-col gap-3">
                    <Button variant="soft" onClick={() => openDossier(p.id)}>
                      <FolderOpen className="size-5" aria-hidden="true" /> Consulter le dossier
                    </Button>
                    <div className="grid grid-cols-2 gap-3">
                      <Button variant="outline" loading={busy === p.id} onClick={() => decide(p, "rejected")}>
                        <X className="size-5" aria-hidden="true" /> Refuser
                      </Button>
                      <Button loading={busy === p.id} onClick={() => decide(p, "approved")}>
                        <Check className="size-5" aria-hidden="true" /> Valider
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <Empty icon={ShieldCheck} title="Aucun dossier en attente">
            Les nouvelles candidatures de prestataires apparaîtront ici.
          </Empty>
        )}
      </Content>
    </>
  );
}
