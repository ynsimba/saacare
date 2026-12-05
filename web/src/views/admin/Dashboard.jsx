"use client";

import Link from "next/link";
import {
  AlarmClock,
  ArrowRight,
  Banknote,
  CalendarClock,
  ClipboardCheck,
  Clock3,
  History,
  Inbox,
  LayoutDashboard,
  MapPinned,
  Percent,
  Timer,
  Truck,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { Alert, Content, Empty, Hero, Skeleton } from "@/app-ui/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/app-ui/lib/useLoad";
import { useSession } from "@/app-ui/lib/session";
import { cdf, domainOf, timeAgo } from "@/app-ui/lib/format";
import { STAGE_TONE } from "@/views/admin/Recruitment";

const LABEL = "text-[0.7rem] font-bold uppercase tracking-[0.07em] text-ink-600";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";
}

const today = () =>
  new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const weekLabel = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

const when = (iso) =>
  new Date(iso).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Indicateur chiffré : la valeur domine, le libellé et le contexte restent discrets. */
function Stat({ icon: Icon, label, value, hint, href, alert = false }) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className={`flex min-w-0 items-center gap-2 text-[0.8rem] font-bold ${alert ? "text-coral-800" : "text-ink-600"}`}>
          <Icon className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span className="truncate">{label}</span>
        </span>
        {href && <ArrowRight className="size-4 shrink-0 text-ink-900/25 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />}
      </span>
      <span className={`mt-3 block text-[2rem] font-extrabold leading-none tracking-tight tabular-nums ${alert ? "text-coral-800" : "text-brand-800"}`}>
        {value}
      </span>
      {hint && <span className="mt-1.5 block truncate text-xs text-ink-600">{hint}</span>}
    </>
  );
  const cls = "group block min-w-0 rounded-[1.4rem] bg-white p-4 shadow-card";
  return href ? (
    <Link href={href} className={`${cls} app-pressable hover:bg-leaf-50`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Panel({ icon: Icon, title, href, linkLabel = "Tout voir", children, className = "" }) {
  return (
    <section className={`min-w-0 rounded-[1.4rem] bg-white p-4 shadow-card sm:p-5 ${className}`}>
      <header className="mb-4 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-leaf-100 text-brand-700">
          <Icon className="size-[1.1rem]" aria-hidden="true" />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-[1.02rem] font-extrabold tracking-tight">{title}</h2>
        {href && (
          <Link href={href} className="shrink-0 text-sm font-bold text-brand-700 hover:underline">
            {linkLabel}
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

/** Entonnoir du recrutement : une barre horizontale par étape, longueur proportionnelle au plus grand effectif. */
function Funnel({ steps }) {
  const max = Math.max(1, ...steps.map((s) => s.count));
  return (
    <ol className="flex flex-col gap-2.5">
      {steps.map((s, i) => (
        <li key={s.key}>
          <Link
            href={`/admin/recrutement?stage=${s.key}`}
            className="group grid grid-cols-[1.4rem_minmax(0,11rem)_1fr_2rem] items-center gap-3 rounded-lg py-0.5 hover:bg-leaf-50"
            title={`${s.label} : ${s.count} dossier${s.count > 1 ? "s" : ""}`}
          >
            <span className="text-xs font-bold tabular-nums text-ink-600">{i + 1}</span>
            <span className="truncate text-sm font-semibold">{s.label}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-[#F1F2EF]">
              <span
                className="block h-full rounded-full bg-brand-700 transition-[width] duration-500 group-hover:bg-brand-800"
                style={{ width: s.count ? `${Math.max(4, (s.count / max) * 100)}%` : "0%" }}
              />
            </span>
            <span className="text-right text-sm font-extrabold tabular-nums">{s.count}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Candidatures reçues par semaine : colonnes fines, valeur au survol et sur la dernière semaine. */
function WeeklyBars({ weeks }) {
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const total = weeks.reduce((n, w) => n + w.count, 0);
  const last = weeks.length - 1;
  return (
    <div>
      <p className="text-sm text-ink-600">
        <span className="text-[1.6rem] font-extrabold tabular-nums text-ink-900">{total}</span> candidature{total > 1 ? "s" : ""} sur 8 semaines
      </p>
      <div className="mt-6 flex h-40 items-end gap-2" role="img" aria-label={`Candidatures par semaine : ${weeks.map((w) => `${weekLabel(w.week)} ${w.count}`).join(", ")}`}>
        {weeks.map((w, i) => (
          <div key={w.week} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end">
            <span
              className={`pointer-events-none absolute inset-x-0 -top-1 text-center text-xs font-bold tabular-nums ${
                i === last ? "" : "opacity-0 group-hover:opacity-100"
              }`}
              style={{ bottom: `calc(${(w.count / max) * 100}% + 0.25rem)`, top: "auto" }}
            >
              {w.count}
            </span>
            <span
              className={`block w-full rounded-t-[4px] ${i === last ? "bg-brand-700" : "bg-brand-700/35 group-hover:bg-brand-700/60"}`}
              style={{ height: w.count ? `${Math.max(4, (w.count / max) * 100)}%` : "2px" }}
              title={`Semaine du ${weekLabel(w.week)} : ${w.count}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 border-t border-ink-900/[0.08] pt-2">
        {weeks.map((w, i) => (
          <span key={w.week} className={`min-w-0 flex-1 truncate text-center text-[0.68rem] ${i === last ? "font-bold text-ink-900" : "text-ink-600"}`}>
            {weekLabel(w.week)}
          </span>
        ))}
      </div>
    </div>
  );
}

function RowLink({ href, title, subtitle, aside }) {
  return (
    <li>
      <Link href={href} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-brand-700/[0.04]">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{title}</span>
          {subtitle && <span className="block truncate text-xs text-ink-600">{subtitle}</span>}
        </span>
        {aside}
      </Link>
    </li>
  );
}

function Quiet({ children }) {
  return <p className="rounded-xl bg-[#F4F5F3] px-3 py-3 text-sm text-ink-600">{children}</p>;
}

function RecruitmentSection({ data }) {
  const k = data.kpis;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        <Stat icon={Inbox} label="Dossiers en cours" value={k.active} hint={`${k.available} prestataire${k.available > 1 ? "s" : ""} disponible${k.available > 1 ? "s" : ""}`} href="/admin/recrutement" />
        <Stat icon={UserPlus} label="Nouvelles (30 j)" value={k.new30} hint="Candidatures reçues" href="/admin/recrutement?stage=all&since=30" />
        <Stat
          icon={AlarmClock}
          label="À relancer"
          value={k.stale}
          hint={`Sans avancée depuis ${k.staleDays} j`}
          href="/admin/recrutement?stale=1"
          alert={k.stale > 0}
        />
        <Stat icon={CalendarClock} label="Entretiens (7 j)" value={k.interviews7} hint="Planifiés" />
      </div>

      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Panel icon={ClipboardCheck} title="Entonnoir de recrutement" href="/admin/recrutement">
          <Funnel steps={data.funnel} />
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-ink-900/[0.07] pt-4">
            <div>
              <p className={`flex items-center gap-1.5 ${LABEL}`}>
                <Percent className="size-3.5" aria-hidden="true" /> Taux d’admission
              </p>
              <p className="mt-1 text-xl font-extrabold tabular-nums">{k.conversion == null ? "—" : `${k.conversion} %`}</p>
            </div>
            <div>
              <p className={`flex items-center gap-1.5 ${LABEL}`}>
                <Timer className="size-3.5" aria-hidden="true" /> Délai moyen d’activation
              </p>
              <p className="mt-1 text-xl font-extrabold tabular-nums">{k.avgDaysToActivation == null ? "—" : `${k.avgDaysToActivation} j`}</p>
            </div>
          </div>
        </Panel>
        <Panel icon={UserPlus} title="Candidatures reçues">
          <WeeklyBars weeks={data.weekly} />
        </Panel>
      </div>

      <div className="grid gap-4 @3xl:grid-cols-2">
        <Panel icon={CalendarClock} title="Prochains entretiens">
          {data.interviews.length ? (
            <ul className="flex flex-col">
              {data.interviews.map((i) => (
                <RowLink
                  key={i.id}
                  href={`/admin/recrutement/${i.applicationId}`}
                  title={i.candidate}
                  subtitle={[i.mode === "visio" ? "Visio" : i.mode === "telephone" ? "Téléphone" : "Sur place", i.interviewer].filter(Boolean).join(" · ")}
                  aside={<span className="shrink-0 rounded-full bg-leaf-100 px-2.5 py-0.5 text-xs font-bold text-brand-700">{when(i.scheduledAt)}</span>}
                />
              ))}
            </ul>
          ) : (
            <Quiet>Aucun entretien planifié dans les 7 prochains jours.</Quiet>
          )}
        </Panel>
        <Panel icon={AlarmClock} title="Dossiers à relancer" href="/admin/recrutement?stale=1">
          {data.stale.length ? (
            <ul className="flex flex-col">
              {data.stale.map((a) => (
                <RowLink
                  key={a.id}
                  href={`/admin/recrutement/${a.id}`}
                  title={a.candidate}
                  subtitle={[a.stageLabel, a.metier].filter(Boolean).join(" · ")}
                  aside={
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${STAGE_TONE[a.stage] || "bg-[#F4F5F3]"}`}>
                      {a.days != null ? `${a.days} j` : "—"}
                    </span>
                  }
                />
              ))}
            </ul>
          ) : (
            <Quiet>Tous les dossiers avancent : rien à relancer.</Quiet>
          )}
        </Panel>
      </div>
    </>
  );
}

function ProvidersPanel({ data }) {
  const max = Math.max(1, ...data.byDomain.map((d) => d.count));
  return (
    <Panel icon={Users} title="Réseau de prestataires" href="/admin/prestataires">
      <dl className="grid grid-cols-3 gap-2.5">
        {[
          ["Validés", data.approved, "text-brand-800"],
          ["À valider", data.pending, "text-flame-500"],
          ["Suspendus", data.suspended, "text-ink-900"],
        ].map(([label, value, tone]) => (
          <div key={label} className="rounded-2xl bg-[#F4F5F3] p-3">
            <dt className={LABEL}>{label}</dt>
            <dd className={`mt-1 text-2xl font-extrabold tabular-nums ${tone}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className={`mb-2.5 mt-5 flex items-center gap-1.5 ${LABEL}`}>
        <MapPinned className="size-3.5" aria-hidden="true" /> Prestataires validés par pôle
      </p>
      {data.byDomain.length ? (
        <ul className="flex flex-col gap-2">
          {data.byDomain.map((d) => {
            const { name, icon: Icon } = domainOf(d.domain, d.domain);
            return (
              <li key={d.domain} className="grid grid-cols-[1.25rem_6.5rem_1fr_2rem] items-center gap-2.5" title={`${name} : ${d.count}`}>
                <Icon className="size-4 text-brand-700" aria-hidden="true" />
                <span className="truncate text-sm font-semibold">{name}</span>
                <span className="h-2 overflow-hidden rounded-full bg-[#F1F2EF]">
                  <span className="block h-full rounded-full bg-brand-700" style={{ width: `${Math.max(4, (d.count / max) * 100)}%` }} />
                </span>
                <span className="text-right text-sm font-extrabold tabular-nums">{d.count}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <Quiet>Aucun prestataire validé pour l’instant.</Quiet>
      )}
    </Panel>
  );
}

function ActivityPanel({ items }) {
  return (
    <Panel icon={History} title="Activité récente" href="/admin/journal" linkLabel="Journal">
      {items.length ? (
        <ol className="relative flex flex-col gap-3.5 before:absolute before:bottom-2 before:left-[0.3rem] before:top-2 before:w-px before:bg-ink-900/10">
          {items.map((e) => (
            <li key={e.id} className="relative flex gap-3 pl-0">
              <span className="relative z-10 mt-1.5 size-2.5 shrink-0 rounded-full bg-brand-700 ring-4 ring-white" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-snug">{e.summary || e.action}</span>
                <span className="block text-xs text-ink-600">
                  {e.actor?.fullName || "Système"} · {timeAgo(e.createdAt)}
                </span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <Quiet>Aucune action enregistrée pour le moment.</Quiet>
      )}
    </Panel>
  );
}

function OperationsPanel({ ops, fin }) {
  return (
    <Panel icon={Truck} title="Exploitation">
      <dl className="grid grid-cols-2 gap-x-5 gap-y-4">
        {ops && (
          <>
            <div>
              <dt className={LABEL}>Commandes ouvertes</dt>
              <dd className="mt-1 text-xl font-extrabold tabular-nums">{ops.open}</dd>
            </div>
            <div>
              <dt className={LABEL}>À affecter</dt>
              <dd className={`mt-1 text-xl font-extrabold tabular-nums ${ops.toAssign ? "text-coral-800" : ""}`}>{ops.toAssign}</dd>
            </div>
            <div>
              <dt className={LABEL}>Prestataires en route</dt>
              <dd className="mt-1 text-xl font-extrabold tabular-nums">{ops.live}</dd>
            </div>
            <div>
              <dt className={LABEL}>Nouvelles demandes</dt>
              <dd className="mt-1 text-xl font-extrabold tabular-nums">{ops.leads}</dd>
            </div>
          </>
        )}
        {fin && (
          <>
            <div>
              <dt className={`flex items-center gap-1.5 ${LABEL}`}>
                <Banknote className="size-3.5" aria-hidden="true" /> Encaissé (30 j)
              </dt>
              <dd className="mt-1 text-xl font-extrabold tabular-nums">{cdf(fin.revenue30)}</dd>
            </div>
            <div>
              <dt className={`flex items-center gap-1.5 ${LABEL}`}>
                <Wallet className="size-3.5" aria-hidden="true" /> À verser
              </dt>
              <dd className="mt-1 text-xl font-extrabold tabular-nums">{cdf(fin.payoutsDue)}</dd>
              <dd className="text-xs text-ink-600">
                {fin.payoutsDueCount} versement{fin.payoutsDueCount > 1 ? "s" : ""} · {fin.pendingPayments} paiement{fin.pendingPayments > 1 ? "s" : ""} à confirmer
              </dd>
            </div>
          </>
        )}
      </dl>
    </Panel>
  );
}

/** Tableau de bord du back-office : vue d'ensemble composée selon les permissions de l'agent. */
export default function AdminDashboard() {
  const { user } = useSession();
  const { data, error, loading } = useLoad(() => api.adminOverview(), []);
  const first = (user?.fullName || "").split(" ")[0];
  const empty = data && !data.recruitment && !data.providers && !data.operations && !data.finance && !data.activity;

  return (
    <>
      <Hero title={`${greeting()}${first ? `, ${first}` : ""}`} subtitle={`Vue d’ensemble · ${today()}`} user={user} />
      <Content>
        <Alert>{error}</Alert>
        {loading ? (
          <Skeleton rows={5} />
        ) : empty ? (
          <Empty icon={LayoutDashboard} title="Aucun indicateur disponible">
            Votre profil ne donne accès à aucun module suivi par le tableau de bord.
          </Empty>
        ) : data ? (
          <div className="@container flex flex-col gap-4">
            {data.recruitment && <RecruitmentSection data={data.recruitment} />}
            {(data.providers || data.activity || data.operations || data.finance) && (
              <div className="grid gap-4 @4xl:grid-cols-2 @4xl:items-start">
                {(data.providers || data.operations || data.finance) && (
                  <div className="flex min-w-0 flex-col gap-4">
                    {data.providers && <ProvidersPanel data={data.providers} />}
                    {(data.operations || data.finance) && <OperationsPanel ops={data.operations} fin={data.finance} />}
                  </div>
                )}
                {data.activity && <ActivityPanel items={data.activity} />}
              </div>
            )}
            <p className="flex items-center gap-1.5 text-xs text-ink-600">
              <Clock3 className="size-3.5" aria-hidden="true" /> Données au {new Date(data.generatedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
              <UserCheck className="ml-2 size-3.5" aria-hidden="true" /> Blocs affichés selon vos accès
            </p>
          </div>
        ) : null}
      </Content>
    </>
  );
}
