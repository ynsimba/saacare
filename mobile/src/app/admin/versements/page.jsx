"use client";

import { useState } from "react";
import { CheckCircle2, Clock, Percent, Wallet, XCircle } from "lucide-react";
import { Alert, Badge, Button, Card, Content, Empty, Field, Hero, Segmented, Sheet, Skeleton, StatCard } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { PAYOUT_STATUS, cdf, shortDate } from "@/lib/format";
import { success } from "@/lib/native";

const ICONS = { a_verser: Clock, verse: CheckCircle2, annule: XCircle };
const METHOD = { mobile_money: "Mobile Money", bank: "Virement", cash: "Espèces" };

export default function AdminPayouts() {
  const { user } = useSession();
  const [tab, setTab] = useState("a_verser");
  const { data, error, loading, reload } = useLoad(() => api.adminPayouts(tab), [tab]);
  const [target, setTarget] = useState(null);
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [sheetError, setSheetError] = useState("");
  const s = data?.summary;
  const items = data?.items || [];

  const markPaid = async () => {
    setBusy(true);
    setSheetError("");
    try {
      await api.patchAdminPayout(target.id, { status: "verse", ...(ref.trim() ? { transactionRef: ref.trim() } : {}) });
      success();
      setTarget(null);
      setRef("");
      await reload({ silent: true });
    } catch (err) {
      setSheetError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Hero title="Versements" subtitle="Paiements dus aux prestataires." user={user}>
        <div className="grid grid-cols-2 gap-3 lg:max-w-4xl lg:grid-cols-3 lg:gap-4">
          <StatCard icon={Wallet} label="À verser" value={s ? cdf(s.dueAmount) : "…"} extra={s ? `(${s.dueCount})` : ""} />
          <StatCard icon={CheckCircle2} label="Déjà versé" value={s ? cdf(s.paidAmount) : "…"} />
          <div className="hidden lg:block">
            <StatCard icon={Percent} label="Commission" value={s ? cdf(s.commissionEarned) : "…"} extra={s ? `${s.commissionPercent} %` : ""} />
          </div>
        </div>
      </Hero>

      <Content>
        <Segmented
          value={tab}
          onChange={setTab}
          items={[
            { value: "a_verser", label: "À verser", count: s?.dueCount },
            { value: "verse", label: "Versés" },
            { value: "annule", label: "Annulés" },
          ]}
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
            items.map((p) => {
              const st = PAYOUT_STATUS[p.status] || PAYOUT_STATUS.a_verser;
              const Icon = ICONS[p.status] || Clock;
              return (
                <Card key={p.id} className="flex flex-col gap-3">
                  <div className="flex items-center gap-4">
                    <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${st.tone}`}>
                      <Icon className="size-6" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[1.05rem] font-extrabold">{p.provider?.fullName || "Prestataire"}</p>
                      <p className="truncate text-sm text-ink-600">
                        {p.orderLabel || "Versement"} {p.orderReference ? `· ${p.orderReference}` : ""} · {shortDate(p.paidAt || p.createdAt)}
                      </p>
                      <p className="truncate text-sm font-semibold">
                        {METHOD[p.provider?.payoutMethod] || METHOD[p.method] || "—"}
                        {p.provider?.payoutAccount ? ` · ${p.provider.payoutAccount}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-lg font-extrabold text-brand-700">{cdf(p.amount)}</span>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                  </div>
                  {p.status === "a_verser" && (
                    <Button
                      variant="soft"
                      onClick={() => {
                        setTarget(p);
                        setRef("");
                        setSheetError("");
                      }}
                    >
                      <CheckCircle2 className="size-5" aria-hidden="true" /> Marquer comme versé
                    </Button>
                  )}
                  {p.status === "verse" && p.transactionRef && <p className="text-xs text-ink-600">Réf. transaction : {p.transactionRef}</p>}
                </Card>
              );
            })
          ) : (
            <div className="lg:col-span-2">
              <Empty icon={Wallet} title="Aucun versement">
                Rien dans cette catégorie.
              </Empty>
            </div>
          )}
        </div>
      </Content>

      <Sheet open={!!target} onClose={() => setTarget(null)} title="Confirmer le versement">
        {target && (
          <div className="flex flex-col gap-4">
            <p className="text-[0.95rem] text-ink-600">
              {cdf(target.amount)} à {target.provider?.fullName} ({METHOD[target.provider?.payoutMethod] || "—"}
              {target.provider?.payoutAccount ? ` · ${target.provider.payoutAccount}` : ""}). Le prestataire sera notifié.
            </p>
            <Field label="Référence de transaction (facultatif)" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="ex. MP2412…" />
            <Alert>{sheetError}</Alert>
            <Button onClick={markPaid} loading={busy}>
              Confirmer le versement
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}
