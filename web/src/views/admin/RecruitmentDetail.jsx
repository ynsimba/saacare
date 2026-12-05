"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowRight, CalendarPlus, Check, FolderOpen, GraduationCap, History, RotateCcw, ShieldCheck, UserRound, Users, X } from "lucide-react";
import { Alert, Badge, Button, Card, Field, Header, IconTile, Screen, Sheet, Skeleton } from "@/app-ui/components/ui";
import { api } from "@/lib/api";
import { domainOf, timeAgo } from "@/app-ui/lib/format";
import { success } from "@/app-ui/lib/native";
import { STAGE_TONE } from "./Recruitment";

const CHECKS = [
  ["identity", "Identité"],
  ["references", "Références"],
  ["background", "Antécédents"],
  ["documents", "Pièces du dossier"],
];
const CHECK_OPTIONS = [
  { value: "pending", label: "À vérifier" },
  { value: "passed", label: "Conforme" },
  { value: "failed", label: "Non conforme" },
];
const CHECK_TONE = { pending: "bg-ink-900/[0.07] text-ink-900", passed: "bg-leaf-100 text-brand-700", failed: "bg-coral-100 text-coral-800" };
const ACADEMY = [
  { value: "", label: "Non inscrit" },
  { value: "enrolled", label: "Inscrit" },
  { value: "in_progress", label: "En formation" },
  { value: "passed", label: "Formation validée" },
  { value: "failed", label: "Formation non validée" },
];
const MODES = [
  { value: "sur_place", label: "Sur place" },
  { value: "telephone", label: "Téléphone" },
  { value: "visio", label: "Visioconférence" },
];
const INTERVIEW_STATUS = { planned: "Planifié", done: "Réalisé", cancelled: "Annulé", no_show: "Absent" };
const RECOMMENDATIONS = [
  { value: "", label: "—" },
  { value: "favorable", label: "Favorable" },
  { value: "reserve", label: "Réservé" },
  { value: "defavorable", label: "Défavorable" },
];

const dateTime = (iso) =>
  iso ? new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
/** Valeur pour <input type="datetime-local"> à partir d'une date (heure locale du navigateur). */
const localInput = (d) => {
  const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return x.toISOString().slice(0, 16);
};

function Panel({ icon: Icon, title, children, aside }) {
  return (
    <section className="rounded-[1.6rem] bg-white p-5 shadow-card">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-[1.15rem] font-extrabold tracking-tight">
          <Icon className="size-5 text-brand-700" strokeWidth={2} aria-hidden="true" /> {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Frise des 8 étapes : faites, en cours, à venir. */
function Stepper({ stages, stage }) {
  const index = stages.findIndex((s) => s.key === stage);
  return (
    <ol className="grid gap-2 @3xl:grid-cols-8" aria-label="Étapes du recrutement">
      {stages.map((s, i) => {
        const state = stage === "rejected" ? "todo" : i < index ? "done" : i === index ? "current" : "todo";
        return (
          <li
            key={s.key}
            aria-current={state === "current" ? "step" : undefined}
            className={`flex items-center gap-2.5 rounded-2xl px-3 py-2.5 @3xl:flex-col @3xl:items-start @3xl:gap-2 ${
              state === "current" ? "bg-brand-800 text-white" : state === "done" ? "bg-leaf-100 text-brand-800" : "bg-white text-ink-600 shadow-card"
            }`}
          >
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${
                state === "current" ? "bg-white text-brand-800" : state === "done" ? "bg-brand-700 text-white" : "bg-ink-900/[0.07]"
              }`}
            >
              {state === "done" ? <Check className="size-4" aria-hidden="true" /> : i + 1}
            </span>
            <span className="text-[0.8rem] font-bold leading-tight">{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Application() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [team, setTeam] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [interview, setInterview] = useState(null); // null | "new" | objet entretien
  const [screening, setScreening] = useState({ screeningScore: "", screeningNotes: "" });
  const [kyc, setKyc] = useState(null);
  const [academy, setAcademy] = useState(null);

  const sync = (res) => {
    setData((d) => ({ ...d, ...res }));
    const a = res.item;
    setScreening({ screeningScore: a.screeningScore ?? "", screeningNotes: a.screeningNotes });
    setKyc({
      identity: a.kyc?.identity || "pending",
      references: a.kyc?.references || "pending",
      background: a.kyc?.background || "pending",
      documents: a.kyc?.documents || "pending",
      notes: a.kyc?.notes || "",
    });
    setAcademy({ academyStatus: a.academyStatus, academyScore: a.academyScore ?? "", academyNotes: a.academyNotes });
  };

  useEffect(() => {
    let live = true;
    Promise.all([api.recruitmentApplication(id), api.recruitmentTeam().catch(() => ({ items: [] }))])
      .then(([res, t]) => {
        if (!live) return;
        sync(res);
        setTeam(t.items);
      })
      .catch((err) => live && setError(err.message));
    return () => {
      live = false;
    };
  }, [id]);

  const run = async (key, fn) => {
    setBusy(key);
    setError("");
    try {
      const res = await fn();
      if (res?.item) sync(res);
      success();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy("");
    }
  };

  if (!data) return error ? <Alert>{error}</Alert> : <Skeleton rows={4} />;
  const { item: a, can, stages = [] } = data;
  const domain = domainOf(a.provider?.domain, a.provider?.domain);
  const num = (v) => (v === "" || v == null ? null : Number(v));

  return (
    <div className="@container flex flex-col gap-5">
      <Card className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <IconTile icon={domain.icon} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="truncate text-[1.2rem] font-extrabold tracking-tight">{a.candidate.fullName}</h2>
              <Badge tone={STAGE_TONE[a.stage]}>{a.stageLabel}</Badge>
            </div>
            <p className="mt-0.5 truncate font-semibold text-brand-700">{a.provider?.metier || domain.name}</p>
            <p className="mt-0.5 text-sm text-ink-600">
              {[a.candidate.phone, a.candidate.email, a.candidate.commune].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-sm text-ink-600">
          <span>Candidature {timeAgo(a.createdAt)}</span>
          <span aria-hidden="true">·</span>
          <span>Étape en cours depuis {timeAgo(a.stageChangedAt).replace("il y a ", "")}</span>
        </div>
        {a.provider && (
          <Link
            href={`/admin/prestataires/${a.provider.id}`}
            className="app-pressable inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-leaf-100 px-4 font-bold text-brand-700"
          >
            <FolderOpen className="size-5" aria-hidden="true" /> Dossier complet et pièces jointes
          </Link>
        )}
      </Card>

      <Stepper stages={stages} stage={a.stage} />

      <Alert>{error}</Alert>

      {/* Décision ---------------------------------------------------------- */}
      {a.stage === "rejected" ? (
        <Panel icon={X} title="Candidature non retenue">
          <p className="whitespace-pre-wrap text-sm">{a.rejectedReason || "—"}</p>
          <p className="mt-2 text-xs text-ink-600">{dateTime(a.rejectedAt)}</p>
          {can.canReopen && (
            <Button variant="outline" className="mt-4" loading={busy === "reopen"} onClick={() => run("reopen", () => api.reopenRecruitment(a.id))}>
              <RotateCcw className="size-5" aria-hidden="true" /> Rouvrir la candidature
            </Button>
          )}
        </Panel>
      ) : can.next ? (
        <Panel icon={ArrowRight} title={`Étape suivante : ${can.nextLabel}`}>
          {can.blocker && <p className="mb-3 rounded-2xl bg-sun-400/20 px-4 py-3 text-sm font-semibold">{can.blocker}</p>}
          {can.canAdvance ? (
            <>
              <Field as="textarea" label="Commentaire (facultatif)" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
              <div className="mt-4 grid gap-3 @xl:grid-cols-2">
                {can.canReject ? (
                  <Button variant="outline" disabled={!!busy} onClick={() => setRejecting(true)}>
                    <X className="size-5" aria-hidden="true" /> Ne pas retenir
                  </Button>
                ) : (
                  <span />
                )}
                <Button
                  loading={busy === "advance"}
                  disabled={!!busy || Boolean(can.blocker)}
                  onClick={async () => {
                    const msg =
                      can.next === "activation"
                        ? `Valider le dossier et activer le compte prestataire de ${a.candidate.fullName} ? La personne sera prévenue et pourra recevoir des missions.`
                        : null;
                    if (msg && !window.confirm(msg)) return;
                    if (await run("advance", () => api.advanceRecruitment(a.id, note || undefined))) setNote("");
                  }}
                >
                  {can.next === "activation" ? "Valider et activer" : `Passer à « ${can.nextLabel} »`}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm text-ink-600">Votre profil ne permet pas de faire passer ce dossier à cette étape.</p>
          )}
          {!can.canAdvance && can.canReject && (
            <Button variant="outline" className="mt-4" disabled={!!busy} onClick={() => setRejecting(true)}>
              <X className="size-5" aria-hidden="true" /> Ne pas retenir
            </Button>
          )}
        </Panel>
      ) : (
        <Panel icon={Check} title="Prestataire disponible pour les missions">
          <p className="text-sm text-ink-600">
            Activé le {dateTime(a.activatedAt)}
            {a.approvedBy ? ` par ${a.approvedBy.fullName}` : ""}. Disponible depuis le {dateTime(a.availableAt)}.
          </p>
        </Panel>
      )}

      <div className="grid items-start gap-5 @4xl:grid-cols-2">
        {/* Présélection -------------------------------------------------- */}
        <Panel icon={UserRound} title="Présélection RH">
          <div className="flex flex-col gap-3">
            <Field
              as="select"
              label="Responsable du dossier"
              value={a.owner?.id ?? ""}
              disabled={!can.canManage || !!busy}
              onChange={(e) => run("owner", () => api.updateRecruitmentApplication(a.id, { ownerId: e.target.value ? Number(e.target.value) : null }))}
              options={[{ value: "", label: "Non attribué" }, ...team.map((t) => ({ value: t.id, label: t.fullName }))]}
            />
            <Field
              label="Note de présélection (sur 100)"
              type="number"
              min={0}
              max={100}
              value={screening.screeningScore}
              disabled={!can.canManage}
              onChange={(e) => setScreening({ ...screening, screeningScore: e.target.value })}
            />
            <Field
              as="textarea"
              label="Observations"
              value={screening.screeningNotes}
              disabled={!can.canManage}
              maxLength={5000}
              onChange={(e) => setScreening({ ...screening, screeningNotes: e.target.value })}
            />
            {can.canManage && (
              <Button
                variant="soft"
                loading={busy === "screening"}
                onClick={() =>
                  run("screening", () =>
                    api.updateRecruitmentApplication(a.id, { screeningScore: num(screening.screeningScore), screeningNotes: screening.screeningNotes }),
                  )
                }
              >
                Enregistrer
              </Button>
            )}
          </div>
        </Panel>

        {/* Entretiens ---------------------------------------------------- */}
        <Panel
          icon={Users}
          title="Entretiens"
          aside={
            can.canManage && (
              <button type="button" onClick={() => setInterview("new")} className="flex items-center gap-1.5 text-sm font-bold text-brand-700">
                <CalendarPlus className="size-4" aria-hidden="true" /> Planifier
              </button>
            )
          }
        >
          {a.interviews.length ? (
            <ul className="flex flex-col gap-2.5">
              {a.interviews.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    disabled={!can.canManage}
                    onClick={() => setInterview(i)}
                    className="w-full rounded-2xl border border-ink-900/10 px-4 py-3 text-left enabled:hover:bg-leaf-50"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-bold">{dateTime(i.scheduledAt)}</span>
                      <Badge tone={i.status === "done" ? "bg-leaf-100 text-brand-700" : "bg-ink-900/[0.07] text-ink-900"}>{INTERVIEW_STATUS[i.status]}</Badge>
                    </span>
                    <span className="mt-1 block text-sm text-ink-600">
                      {MODES.find((m) => m.value === i.mode)?.label}
                      {i.location ? ` · ${i.location}` : ""}
                      {i.interviewer ? ` · ${i.interviewer.fullName}` : ""}
                      {i.recommendation ? ` · avis ${RECOMMENDATIONS.find((r) => r.value === i.recommendation)?.label.toLowerCase()}` : ""}
                      {i.score != null ? ` · ${i.score}/100` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-600">Aucun entretien planifié.</p>
          )}
        </Panel>

        {/* KYC ----------------------------------------------------------- */}
        <Panel
          icon={ShieldCheck}
          title="Vérification KYC"
          aside={<Badge tone={CHECK_TONE[a.kyc?.status || "pending"]}>{CHECK_OPTIONS.find((o) => o.value === (a.kyc?.status || "pending"))?.label}</Badge>}
        >
          {kyc && (
            <div className="flex flex-col gap-3">
              <div className="grid gap-3 @xl:grid-cols-2">
                {CHECKS.map(([key, label]) => (
                  <Field
                    key={key}
                    as="select"
                    label={label}
                    value={kyc[key]}
                    disabled={!can.canKyc}
                    onChange={(e) => setKyc({ ...kyc, [key]: e.target.value })}
                    options={CHECK_OPTIONS}
                  />
                ))}
              </div>
              <Field as="textarea" label="Notes de conformité" value={kyc.notes} disabled={!can.canKyc} maxLength={5000} onChange={(e) => setKyc({ ...kyc, notes: e.target.value })} />
              {a.kyc?.verifiedBy && <p className="text-xs text-ink-600">Vérifié par {a.kyc.verifiedBy.fullName}, le {dateTime(a.kyc.verifiedAt)}.</p>}
              {can.canKyc && (
                <Button variant="soft" loading={busy === "kyc"} onClick={() => run("kyc", () => api.updateRecruitmentKyc(a.id, kyc))}>
                  Enregistrer la vérification
                </Button>
              )}
            </div>
          )}
        </Panel>

        {/* Saa Academy --------------------------------------------------- */}
        <Panel icon={GraduationCap} title="Formation Saa Academy">
          {academy && (
            <div className="flex flex-col gap-3">
              <div className="grid gap-3 @xl:grid-cols-2">
                <Field
                  as="select"
                  label="Statut"
                  value={academy.academyStatus}
                  disabled={!can.canAcademy}
                  onChange={(e) => setAcademy({ ...academy, academyStatus: e.target.value })}
                  options={ACADEMY}
                />
                <Field
                  label="Évaluation (sur 100)"
                  type="number"
                  min={0}
                  max={100}
                  value={academy.academyScore}
                  disabled={!can.canAcademy}
                  onChange={(e) => setAcademy({ ...academy, academyScore: e.target.value })}
                />
              </div>
              <Field
                as="textarea"
                label="Observations du formateur"
                value={academy.academyNotes}
                disabled={!can.canAcademy}
                maxLength={5000}
                onChange={(e) => setAcademy({ ...academy, academyNotes: e.target.value })}
              />
              {can.canAcademy && (
                <Button
                  variant="soft"
                  loading={busy === "academy"}
                  onClick={() => run("academy", () => api.updateRecruitmentAcademy(a.id, { ...academy, academyScore: num(academy.academyScore) }))}
                >
                  Enregistrer la formation
                </Button>
              )}
            </div>
          )}
        </Panel>
      </div>

      {/* Historique -------------------------------------------------------- */}
      <Panel icon={History} title="Historique">
        <ol className="flex flex-col gap-3">
          {a.events.map((e) => (
            <li key={e.id} className="flex gap-3">
              <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-brand-700" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-bold">
                  {e.type === "stage" || e.type === "reopened" || e.type === "rejected"
                    ? `${e.fromLabel ? `${e.fromLabel} → ` : ""}${e.toLabel}`
                    : e.note}
                </p>
                {(e.type === "stage" || e.type === "reopened" || e.type === "rejected") && e.note && (
                  <p className="whitespace-pre-wrap text-sm text-ink-600">{e.note}</p>
                )}
                <p className="text-xs text-ink-600">
                  {dateTime(e.createdAt)}
                  {e.actor ? ` · ${e.actor.fullName}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Panel>

      {/* Refus ------------------------------------------------------------- */}
      <Sheet open={rejecting} onClose={() => setRejecting(false)} title="Ne pas retenir la candidature">
        <form
          className="flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run("reject", () => api.rejectRecruitment(a.id, reason))) {
              setRejecting(false);
              setReason("");
            }
          }}
        >
          <Field as="textarea" label="Motif (interne)" required minLength={3} maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
          <p className="text-xs text-ink-600">Le candidat est prévenu sans voir le motif.</p>
          <Button type="submit" variant="danger" loading={busy === "reject"}>
            Confirmer le refus
          </Button>
        </form>
      </Sheet>

      {/* Entretien --------------------------------------------------------- */}
      <InterviewSheet
        value={interview}
        team={team}
        busy={busy === "interview"}
        onClose={() => setInterview(null)}
        onSave={async (body) => {
          const ok = await run("interview", () =>
            interview === "new" ? api.createRecruitmentInterview(a.id, body) : api.updateRecruitmentInterview(a.id, interview.id, body),
          );
          if (ok) setInterview(null);
        }}
      />
    </div>
  );
}

function InterviewSheet({ value, team, busy, onClose, onSave }) {
  const [form, setForm] = useState(null);
  useEffect(() => {
    if (!value) return setForm(null);
    const base = new Date(Date.now() + 24 * 3600 * 1000);
    base.setMinutes(0, 0, 0);
    setForm(
      value === "new"
        ? { scheduledAt: localInput(base), mode: "sur_place", location: "", interviewerId: "", status: "planned", recommendation: "", score: "", notes: "" }
        : {
            scheduledAt: localInput(new Date(value.scheduledAt)),
            mode: value.mode,
            location: value.location,
            interviewerId: value.interviewer?.id ?? "",
            status: value.status,
            recommendation: value.recommendation,
            score: value.score ?? "",
            notes: value.notes,
          },
    );
  }, [value]);
  if (!form) return null;
  const isNew = value === "new";
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <Sheet open onClose={onClose} title={isNew ? "Planifier un entretien" : "Entretien"}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const body = {
            scheduledAt: new Date(form.scheduledAt).toISOString(),
            mode: form.mode,
            location: form.location,
            interviewerId: form.interviewerId ? Number(form.interviewerId) : null,
            notes: form.notes,
          };
          if (!isNew) Object.assign(body, { status: form.status, recommendation: form.recommendation, score: form.score === "" ? null : Number(form.score) });
          onSave(body);
        }}
      >
        <Field label="Date et heure" type="datetime-local" required value={form.scheduledAt} onChange={set("scheduledAt")} />
        <Field as="select" label="Mode" value={form.mode} onChange={set("mode")} options={MODES} />
        <Field label="Lieu ou lien" value={form.location} maxLength={255} onChange={set("location")} />
        <Field
          as="select"
          label="Recruteur"
          value={form.interviewerId}
          onChange={set("interviewerId")}
          options={[{ value: "", label: isNew ? "Moi" : "—" }, ...team.map((t) => ({ value: t.id, label: t.fullName }))]}
        />
        {!isNew && (
          <>
            <Field
              as="select"
              label="Statut"
              value={form.status}
              onChange={set("status")}
              options={Object.entries(INTERVIEW_STATUS).map(([value, label]) => ({ value, label }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <Field as="select" label="Avis" value={form.recommendation} onChange={set("recommendation")} options={RECOMMENDATIONS} />
              <Field label="Note (sur 100)" type="number" min={0} max={100} value={form.score} onChange={set("score")} />
            </div>
          </>
        )}
        <Field as="textarea" label="Compte rendu" value={form.notes} maxLength={5000} onChange={set("notes")} />
        {isNew && <p className="text-xs text-ink-600">Le candidat est prévenu de la date et du lieu.</p>}
        <Button type="submit" loading={busy}>
          {isNew ? "Planifier" : "Enregistrer"}
        </Button>
      </form>
    </Sheet>
  );
}

export default function AdminRecruitmentDetail() {
  return (
    <>
      <Header back="/admin/recrutement" title="Candidature" subtitle="Suivi du recrutement, de la candidature à la première mission." />
      <Screen>
        <Suspense fallback={<Skeleton rows={4} />}>
          <Application />
        </Suspense>
      </Screen>
    </>
  );
}
