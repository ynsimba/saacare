"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Building2, Check, Coins, Database, Download, FileSpreadsheet, LockKeyhole, Mail, Percent, Phone, ShieldAlert, Smartphone } from "lucide-react";
import { Alert, Button, Content, Dot, Hero, Reveal, Skeleton, SoftField } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { setCurrency } from "@/lib/format";
import { success } from "@/lib/native";

const TABLE_LABELS = {
  users: "Utilisateurs",
  provider_profiles: "Profils prestataires",
  orders: "Commandes",
  payments: "Paiements",
  provider_payouts: "Versements",
  provider_reviews: "Avis",
  app_notifications: "Alertes",
  messages: "Messages",
};

/** Télécharge un contenu sous forme de fichier. */
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** CSV lisible par Excel (séparateur « ; », BOM UTF-8). */
function toCsv(rows, columns) {
  const cell = (v) => {
    const s = v == null ? "" : String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return `﻿${[columns.map((c) => c[0]).join(";"), ...rows.map((r) => columns.map((c) => cell(c[1](r))).join(";"))].join("\n")}`;
}
const stamp = () => new Date().toISOString().slice(0, 10);
const csv = (name, rows, columns) => {
  download(name, toCsv(rows, columns), "text/csv;charset=utf-8");
  return name;
};

const NAV = [
  { id: "devise", label: "Devise", icon: Coins },
  { id: "plateforme", label: "Plateforme", icon: Building2 },
  { id: "export", label: "Sauvegarde et export", icon: Download },
  { id: "donnees", label: "Zone sensible", icon: ShieldAlert, superAdmin: true, danger: true },
];

/**
 * Section de réglages : en-tête (pictogramme, titre, aide), contenu, pied séparé
 * (messages à gauche, action à droite sur bureau, pleine largeur sur mobile).
 */
function Section({ id, icon, title, hint, children, footer, danger = false }) {
  return (
    <Reveal
      as="section"
      id={id}
      aria-label={title}
      className={`scroll-mt-6 overflow-hidden rounded-2xl border bg-white ${danger ? "border-coral-800/20" : "border-ink-900/[0.07]"}`}
    >
      <div className={`flex items-start gap-3 border-b px-5 py-4 lg:px-6 ${danger ? "border-coral-800/10 bg-coral-100/40" : "border-ink-900/[0.06]"}`}>
        <Dot icon={icon} size="size-9" tone={danger ? "bg-coral-100 text-coral-800" : "bg-leaf-100 text-brand-700"} />
        <div className="min-w-0">
          <h2 className={`text-[1rem] font-bold ${danger ? "text-coral-800" : "text-brand-900"}`}>{title}</h2>
          {hint && <p className="mt-0.5 max-w-2xl text-[0.82rem] leading-snug text-ink-600">{hint}</p>}
        </div>
      </div>
      <div className="px-5 py-5 lg:px-6">{children}</div>
      {footer && <div className="flex flex-col gap-3 border-t border-ink-900/[0.06] bg-paper/40 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-end lg:px-6">{footer}</div>}
    </Reveal>
  );
}

/** Message de pied de section (succès ou erreur), aligné à gauche du bouton sur bureau. */
function FooterMessage({ msg }) {
  if (!msg.ok && !msg.error) return null;
  return (
    <p role="status" className={`flex items-center gap-1.5 text-[0.84rem] font-medium lg:mr-auto ${msg.error ? "text-coral-800" : "text-brand-700"}`}>
      {msg.error ? <AlertTriangle className="size-4 shrink-0" aria-hidden="true" /> : <Check className="size-4 shrink-0" aria-hidden="true" />}
      {msg.error || msg.ok}
    </p>
  );
}

const SAVE_BTN = "lg:w-auto lg:px-7";

function useSaver(onSaved) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: "", error: "" });
  const save = async (pairs, ok, after) => {
    setBusy(true);
    setMsg({ ok: "", error: "" });
    try {
      const res = await api.saveAdminSettings(pairs);
      after?.();
      success();
      onSaved(res.settings);
      setMsg({ ok, error: "" });
    } catch (err) {
      setMsg({ ok: "", error: err.message });
    } finally {
      setBusy(false);
    }
  };
  return { busy, msg, save };
}

/** Devise d'affichage : les montants restent enregistrés en CDF, seule la présentation change. */
function CurrencySection({ settings, onSaved }) {
  const [code, setCode] = useState(settings.currency === "USD" ? "USD" : "CDF");
  const [rate, setRate] = useState(String(settings.usd_rate || "2800"));
  const { busy, msg, save } = useSaver(onSaved);
  const preview = code === "USD" && Number(rate) > 0 ? `${(45000 / Number(rate)).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} $` : "45 000 CDF";
  const choices = [
    { value: "CDF", symbol: "FC", label: "Franc congolais", sub: "CDF" },
    { value: "USD", symbol: "$", label: "Dollar américain", sub: "USD" },
  ];
  return (
    <Section
      id="devise"
      icon={Coins}
      title="Devise d’affichage"
      hint="S’applique à tous les utilisateurs. Les montants restent enregistrés en francs congolais."
      footer={
        <>
          <FooterMessage msg={msg} />
          <Button
            variant="solid"
            loading={busy}
            disabled={code === "USD" && !(Number(rate) > 0)}
            icon={Check}
            iconAnim="icon-draw"
            className={SAVE_BTN}
            onClick={() =>
              save({ currency: code, usd_rate: rate }, "Devise enregistrée pour toute l’application.", () => {
                setCurrency(code, rate);
                window.dispatchEvent(new CustomEvent("saacare:currency"));
              })
            }
          >
            Enregistrer la devise
          </Button>
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Devise">
          {choices.map((c) => {
            const on = code === c.value;
            return (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setCode(c.value)}
                className={`pressable flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${on ? "border-brand-700 bg-leaf-50 ring-2 ring-brand-700/15" : "border-ink-900/10 bg-white hover:border-brand-600/40"}`}
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-lg text-[0.95rem] font-extrabold ${on ? "hero-shell text-white" : "bg-paper text-ink-600"}`} aria-hidden="true">
                  {c.symbol}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[0.88rem] font-bold text-brand-900">{c.label}</span>
                  <span className="block text-[0.74rem] text-ink-600">{c.sub}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-3">
          {code === "USD" && <SoftField label="Taux : CDF pour 1 $" icon={Coins} type="number" min="1" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />}
          <p className="rounded-xl bg-paper px-3.5 py-3 text-[0.85rem] text-ink-600">
            Aperçu : 45 000 CDF s’affichera <strong className="text-brand-900">{preview}</strong>.
          </p>
        </div>
      </div>
    </Section>
  );
}

function PlatformSection({ settings, onSaved }) {
  const [f, setF] = useState({
    company_name: settings.company_name || "",
    support_email: settings.support_email || "",
    support_phone: settings.support_phone || "",
    mobile_money_number: settings.mobile_money_number || "",
    commission_percent: String(settings.commission_percent ?? ""),
  });
  const { busy, msg, save } = useSaver(onSaved);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <Section
      id="plateforme"
      icon={Building2}
      title="Plateforme"
      hint="Coordonnées affichées aux clients et commission prélevée sur chaque mission."
      footer={
        <>
          <FooterMessage msg={msg} />
          <Button variant="solid" onClick={() => save(f, "Réglages enregistrés.")} loading={busy} icon={Check} iconAnim="icon-draw" className={SAVE_BTN}>
            Enregistrer
          </Button>
        </>
      }
    >
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <SoftField label="Nom de la société" icon={Building2} value={f.company_name} onChange={set("company_name")} />
        <SoftField label="E-mail du support" icon={Mail} type="email" value={f.support_email} onChange={set("support_email")} />
        <SoftField label="Téléphone du support" icon={Phone} type="tel" value={f.support_phone} onChange={set("support_phone")} />
        <SoftField label="Mobile Money (paiements)" icon={Smartphone} type="tel" value={f.mobile_money_number} onChange={set("mobile_money_number")} />
        <SoftField label="Commission SaaCare (%)" icon={Percent} type="number" min="0" max="90" value={f.commission_percent} onChange={set("commission_percent")} />
      </div>
    </Section>
  );
}

/** Sauvegarde complète (JSON) et exports CSV par module. */
function ExportSection({ superAdmin }) {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState({ ok: "", error: "" });
  const run = async (key, fn) => {
    setBusy(key);
    setMsg({ ok: "", error: "" });
    try {
      const name = await fn();
      success();
      setMsg({ ok: `Fichier téléchargé : ${name}`, error: "" });
    } catch (err) {
      setMsg({ ok: "", error: err.message || "Export impossible." });
    } finally {
      setBusy("");
    }
  };

  const exports = [
    {
      key: "orders",
      label: "Commandes",
      fn: async () =>
        csv(`saacare-commandes-${stamp()}.csv`, (await api.adminOrders()).items, [
          ["Référence", (o) => o.reference],
          ["Statut", (o) => o.status],
          ["Service", (o) => o.metier || o.domain],
          ["Client", (o) => o.client?.fullName],
          ["Téléphone client", (o) => o.client?.phone],
          ["Prestataire", (o) => o.provider?.fullName],
          ["Commune", (o) => o.commune],
          ["Date souhaitée", (o) => o.desiredDate],
          ["Prix client (CDF)", (o) => o.amount],
          ["Rémunération (CDF)", (o) => o.providerAmount],
          ["Marge (CDF)", (o) => o.margin],
          ["Créée le", (o) => o.createdAt],
        ]),
    },
    {
      key: "providers",
      label: "Prestataires",
      fn: async () =>
        csv(`saacare-prestataires-${stamp()}.csv`, (await api.adminProviders()).items, [
          ["Référence", (p) => p.reference],
          ["Nom", (p) => p.user?.fullName],
          ["E-mail", (p) => p.user?.email],
          ["Téléphone", (p) => p.user?.phone],
          ["Métier", (p) => p.metier],
          ["Commune", (p) => p.user?.commune],
          ["Statut", (p) => p.status],
          ["Inscription", (p) => p.createdAt],
        ]),
    },
    {
      key: "payouts",
      label: "Versements",
      fn: async () => {
        const lists = await Promise.all(["a_verser", "verse", "annule"].map((s) => api.adminPayouts(s)));
        return csv(`saacare-versements-${stamp()}.csv`, lists.flatMap((l) => l.items || []), [
          ["Référence", (p) => p.reference],
          ["Statut", (p) => p.status],
          ["Prestataire", (p) => p.provider?.fullName],
          ["Commande", (p) => p.orderReference],
          ["Montant brut (CDF)", (p) => p.grossAmount],
          ["Commission (CDF)", (p) => p.commission],
          ["Versé (CDF)", (p) => p.amount],
          ["Réf. transaction", (p) => p.transactionRef],
          ["Créé le", (p) => p.createdAt],
          ["Versé le", (p) => p.paidAt],
        ]);
      },
    },
    ...(superAdmin
      ? [
          {
            key: "users",
            label: "Utilisateurs",
            fn: async () =>
              csv(`saacare-utilisateurs-${stamp()}.csv`, (await api.adminUsers()).items, [
                ["N°", (u) => u.id],
                ["Nom", (u) => u.fullName],
                ["E-mail", (u) => u.email],
                ["Téléphone", (u) => u.phone],
                ["Commune", (u) => u.commune],
                ["Rôle", (u) => u.role],
                ["Super-admin", (u) => (u.isSuperAdmin ? "oui" : "non")],
                ["Créé le", (u) => u.createdAt],
              ]),
          },
        ]
      : []),
  ];

  return (
    <Section
      id="export"
      icon={Download}
      title="Sauvegarde et export"
      hint="Les exports CSV s’ouvrent dans Excel. La sauvegarde complète contient toutes les tables, sans les mots de passe."
      footer={msg.ok || msg.error ? <FooterMessage msg={msg} /> : null}
    >
      <div className="flex flex-col gap-3">
        {superAdmin && (
          <button
            type="button"
            disabled={!!busy}
            onClick={() =>
              run("backup", async () => {
                const data = await api.adminBackup();
                const name = `saacare-sauvegarde-${stamp()}.json`;
                download(name, JSON.stringify(data, null, 2), "application/json");
                return name;
              })
            }
            className="hero-shell pressable flex items-center gap-3 rounded-xl p-4 text-left text-white disabled:opacity-60"
          >
            <Database className="size-6 shrink-0 text-leaf-400" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Sauvegarde complète</span>
              <span className="block text-[0.8rem] text-white/75">Fichier JSON de toutes les tables, à conserver en lieu sûr.</span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-[0.82rem] font-semibold text-brand-800">
              <Download className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">{busy === "backup" ? "Préparation…" : "Télécharger"}</span>
            </span>
          </button>
        )}
        <p className="mt-1 text-[0.78rem] font-semibold text-ink-600">Exports CSV</p>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {exports.map((x) => (
            <button
              key={x.key}
              type="button"
              disabled={!!busy}
              onClick={() => run(x.key, x.fn)}
              className="pressable group flex items-center gap-2.5 rounded-xl border border-ink-900/[0.08] bg-white p-3 text-left transition-colors hover:border-brand-600/40 hover:bg-leaf-50 disabled:opacity-60"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-leaf-100 text-brand-700" aria-hidden="true">
                <FileSpreadsheet className="size-[1.1rem]" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[0.86rem] font-semibold text-brand-900">{x.label}</span>
                <span className="block text-[0.72rem] text-ink-600">{busy === x.key ? "Export…" : "CSV"}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </Section>
  );
}

/** Zone sensible : suppression des données d'exploitation (super-admin, double confirmation côté serveur). */
function PurgeSection() {
  const data = useLoad(() => api.adminData());
  const [phrase, setPhrase] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: "", error: "" });
  const required = data.data?.purgeConfirmation || "SUPPRIMER TOUT";
  const counts = data.data?.counts || {};

  const purge = async () => {
    if (!window.confirm("Dernière vérification : supprimer définitivement toutes les données d’exploitation ? Cette action est irréversible.")) return;
    setBusy(true);
    setMsg({ ok: "", error: "" });
    try {
      await api.adminPurge({ confirmation: phrase, password });
      success();
      setPhrase("");
      setPassword("");
      setMsg({ ok: "Données supprimées.", error: "" });
      await data.reload({ silent: true });
    } catch (err) {
      setMsg({ ok: "", error: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section id="donnees" icon={ShieldAlert} title="Suppression des données" hint="Efface commandes, paiements, versements, avis, alertes et messages. Téléchargez d’abord une sauvegarde." danger>
      {data.loading ? (
        <Skeleton rows={1} />
      ) : (
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.entries(counts).map(([table, n]) => (
            <div key={table} className="rounded-xl bg-paper px-3 py-2.5">
              <p className="truncate text-[0.72rem] text-ink-600">{TABLE_LABELS[table] || table}</p>
              <p className="font-bold tabular-nums">{n}</p>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-3 rounded-xl bg-coral-100/60 p-4">
        <p className="flex items-start gap-2 text-[0.85rem] font-semibold text-coral-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Action irréversible, réservée aux super-administrateurs. Saisissez « {required} » et votre mot de passe.
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          <SoftField label={`Tapez : ${required}`} icon={AlertTriangle} value={phrase} onChange={(e) => setPhrase(e.target.value)} autoComplete="off" />
          <SoftField label="Votre mot de passe" icon={LockKeyhole} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </div>
        <Alert tone="info">{msg.ok}</Alert>
        <Alert>{msg.error || data.error}</Alert>
        <button
          type="button"
          onClick={purge}
          disabled={busy || phrase.trim() !== required || !password}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-coral-800 px-6 text-[0.92rem] font-semibold text-white transition-opacity disabled:opacity-40 lg:self-end"
        >
          <ShieldAlert className="size-4" aria-hidden="true" />
          {busy ? "Suppression…" : "Supprimer toutes les données"}
        </button>
      </div>
    </Section>
  );
}

export default function AdminSettings() {
  const { user } = useSession();
  const superAdmin = Boolean(user?.isSuperAdmin);
  const s = useLoad(() => api.adminSettings());
  const [settings, setSettings] = useState(null);
  useEffect(() => {
    if (s.data?.settings) setSettings(s.data.settings);
  }, [s.data]);

  const nav = NAV.filter((n) => !n.superAdmin || superAdmin);
  const [active, setActive] = useState(nav[0].id);

  // Sommaire : met en valeur la section visible pendant le défilement.
  useEffect(() => {
    if (!settings) return undefined;
    const els = nav.map((n) => document.getElementById(n.id)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [settings, superAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (id) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <Hero title="Paramètres" subtitle="Devise, plateforme, sauvegardes, exports et données." user={user} />
      <Content>
        <Alert>{s.error}</Alert>
        {s.loading || !settings ? (
          <Skeleton rows={4} />
        ) : (
          <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:items-start lg:gap-8">
            {/* Sommaire : puces défilantes sur mobile, colonne fixe sur bureau. */}
            <nav aria-label="Sections des paramètres" className="-mx-5 overflow-x-auto px-5 lg:sticky lg:top-6 lg:mx-0 lg:overflow-visible lg:px-0">
              <ul className="flex gap-2 lg:flex-col lg:gap-0.5">
                {nav.map(({ id, label, icon: Icon, danger }) => {
                  const on = active === id;
                  return (
                    <li key={id} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => go(id)}
                        aria-current={on ? "true" : undefined}
                        className={`flex w-full items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-2 text-[0.84rem] font-semibold transition-colors lg:rounded-xl lg:border-transparent lg:px-3 ${
                          on
                            ? danger
                              ? "border-coral-800/20 bg-coral-100 text-coral-800"
                              : "border-brand-700/20 bg-leaf-100 text-brand-800"
                            : "border-ink-900/[0.08] bg-white text-ink-600 hover:text-ink-900 lg:bg-transparent lg:hover:bg-white"
                        }`}
                      >
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        {label}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>
            <div className="flex min-w-0 flex-col gap-5">
              <CurrencySection settings={settings} onSaved={setSettings} />
              <PlatformSection key={JSON.stringify(settings)} settings={settings} onSaved={setSettings} />
              <ExportSection superAdmin={superAdmin} />
              {superAdmin && <PurgeSection />}
            </div>
          </div>
        )}
      </Content>
    </>
  );
}
