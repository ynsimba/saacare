"use client";

import { useEffect, useState } from "react";
import { Briefcase, CalendarDays, CheckCircle2, Clock, Wallet, XCircle } from "lucide-react";
import { Alert, Badge, Button, Card, Content, Empty, Field, Hero, Segmented, Sheet, Skeleton, StatCard } from "@/components/ui";
import { useSession } from "@/lib/session";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { PAYOUT_STATUS, cdf, shortDate } from "@/lib/format";
import { success } from "@/lib/native";

const ICONS = { a_verser: Clock, verse: CheckCircle2, annule: XCircle };
const METHODS = [
  { value: "mobile_money", label: "Mobile Money" },
  { value: "bank", label: "Virement bancaire" },
  { value: "cash", label: "Espèces (bureau SaaCare)" },
];

export default function Gains() {
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(() => api.proGains());
  const [tab, setTab] = useState("all");
  const [sheet, setSheet] = useState(false);
  const [account, setAccount] = useState({ payoutMethod: "mobile_money", payoutAccount: "" });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (data) setAccount({ payoutMethod: data.payoutMethod || "mobile_money", payoutAccount: data.payoutAccount || "" });
  }, [data]);

  const s = data?.summary;
  const items = (data?.items || []).filter((p) => tab === "all" || p.status === tab);

  const save = async () => {
    setSaving(true);
    setSaveError("");
    try {
      await api.updateProProfile({ payoutMethod: account.payoutMethod, payoutAccount: account.payoutAccount.trim() || null });
      success();
      setSheet(false);
      await reload({ silent: true });
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const methodLabel = METHODS.find((m) => m.value === data?.payoutMethod)?.label || "Mobile Money";

  return (
    <>
      <Hero title="Mes gains" subtitle="Suivez vos versements SaaCare." user={user}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StatCard icon={Wallet} label="À recevoir" value={s ? cdf(s.pending) : "…"} />
          <StatCard icon={CheckCircle2} label="Total reçu" value={s ? cdf(s.total) : "…"} />
          <div className="hidden lg:contents">
            <StatCard icon={CalendarDays} label="Ce mois" value={s ? cdf(s.month) : "…"} />
            <StatCard icon={Briefcase} label="Missions" value={s?.completedMissions ?? "…"} />
          </div>
        </div>
      </Hero>

      <Content>
        <Card onClick={() => setSheet(true)} className="mb-5 flex items-center gap-3 transition-shadow hover:shadow-lg">
          <span className="grid size-11 place-items-center rounded-2xl bg-leaf-100 text-brand-700">
            <Wallet className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-ink-600">Versé sur</span>
            <span className="block truncate font-bold">{data?.payoutAccount ? `${methodLabel} · ${data.payoutAccount}` : "Ajouter mon compte de paiement"}</span>
          </span>
          <span className="text-sm font-bold text-brand-700">Modifier</span>
        </Card>

        <Segmented
          value={tab}
          onChange={setTab}
          items={[
            { value: "all", label: "Tout" },
            { value: "a_verser", label: "À recevoir", count: s?.pendingCount },
            { value: "verse", label: "Reçus" },
          ]}
        />

        <div className="mt-5 flex flex-col gap-3">
          <Alert>{error}</Alert>
          {loading ? (
            <Skeleton rows={3} />
          ) : items.length ? (
            items.map((p) => {
              const st = PAYOUT_STATUS[p.status] || PAYOUT_STATUS.a_verser;
              const Icon = ICONS[p.status] || Clock;
              return (
                <Card key={p.id} className="flex items-center gap-3.5 lg:gap-6 lg:px-5">
                  <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${st.tone}`}>
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold">{p.orderLabel || "Versement"}</p>
                    <p className="truncate text-sm text-ink-600">
                      {p.orderReference ? `${p.orderReference} · ` : ""}
                      {p.status === "verse" && p.paidAt ? `reçu le ${shortDate(p.paidAt)}` : `le ${shortDate(p.createdAt)}`}
                      <span className="lg:hidden">{p.commission ? ` · commission ${cdf(p.commission)}` : ""}</span>
                    </p>
                  </div>
                  {/* Grand écran : détail du calcul en colonnes */}
                  <dl className="hidden shrink-0 grid-cols-2 gap-8 text-right lg:grid">
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-600">Montant convenu</dt>
                      <dd className="font-bold">{cdf(p.grossAmount ?? p.amount + (p.commission || 0))}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-600">Commission</dt>
                      <dd className="font-bold text-ink-600">− {cdf(p.commission || 0)}</dd>
                    </div>
                  </dl>
                  <div className="flex shrink-0 flex-col items-end gap-1 lg:w-36">
                    <span className="text-lg font-extrabold text-brand-700">{cdf(p.amount)}</span>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                </Card>
              );
            })
          ) : (
            <Empty icon={Wallet} title="Aucun versement">
              Terminez une mission : son versement (montant moins la commission SaaCare) apparaîtra ici.
            </Empty>
          )}
        </div>
      </Content>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Où recevoir vos paiements">
        <div className="flex flex-col gap-4">
          <Field label="Méthode" as="select" value={account.payoutMethod} onChange={(e) => setAccount((a) => ({ ...a, payoutMethod: e.target.value }))} options={METHODS} />
          <Field
            label={account.payoutMethod === "bank" ? "IBAN / n° de compte" : account.payoutMethod === "cash" ? "Précision (facultatif)" : "Numéro Mobile Money"}
            type={account.payoutMethod === "mobile_money" ? "tel" : "text"}
            placeholder={account.payoutMethod === "mobile_money" ? "+243 …" : ""}
            value={account.payoutAccount}
            onChange={(e) => setAccount((a) => ({ ...a, payoutAccount: e.target.value }))}
          />
          <Alert>{saveError}</Alert>
          <Button onClick={save} loading={saving}>
            Enregistrer
          </Button>
        </div>
      </Sheet>
    </>
  );
}
