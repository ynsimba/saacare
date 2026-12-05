"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, BellRing, Check, ChevronRight, ClipboardList, Clock, ExternalLink, HelpCircle, Home, LogOut, MapPin, Phone, Send, Star, UserRound, Users, Volume2, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import Guard from "@/components/Guard";
import { Alert, Button, Content, Dot, Hero, KpiTile, PickerField, Reveal, SoftField, Stars } from "@/components/ui";
import { api, SITE_URL } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { COMMUNES, initials, timeAgo } from "@/lib/format";
import { openExternal, success, tap } from "@/lib/native";
import { PUSH_STATE, disablePush, enablePush, pushStatus, testPush } from "@/lib/push";
import { playChime, setSoundEnabled, soundEnabled } from "@/lib/sound";

function Toggle({ on, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        tap();
        onChange(!on);
      }}
      className={`group relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ease-out after:absolute after:-inset-2 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 ${
        on ? "bg-brand-700" : "bg-ink-900/15"
      }`}
    >
      <span
        aria-hidden="true"
        className={`block size-6 rounded-full bg-white shadow-[0_1px_3px_rgb(19_32_27/0.25),0_1px_1px_rgb(19_32_27/0.08)] transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-active:scale-95 motion-reduce:transition-none ${
          on ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

/** Aide, conditions et déconnexion (sur bureau, la déconnexion est aussi dans la barre latérale). */
function HelpLinks({ onLogout }) {
  return (
    <Reveal as="section" aria-label="Aide et compte">
      <div className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[2rem] bg-white shadow-card lg:rounded-2xl">
        {[
          { label: "Centre d’aide", icon: HelpCircle, url: `${SITE_URL}/aide` },
          { label: "Conditions d’utilisation", icon: ExternalLink, url: `${SITE_URL}/cgu` },
        ].map(({ label, icon, url }) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              tap();
              openExternal(url);
            }}
            className="pressable flex w-full items-center gap-3 p-4 text-left"
          >
            <Dot icon={icon} size="size-10" tone="bg-leaf-100 text-brand-700" />
            <span className="flex-1 font-semibold text-brand-900">{label}</span>
            <ChevronRight className="size-5 text-ink-900/30" aria-hidden="true" />
          </button>
        ))}
        <button type="button" onClick={onLogout} className="pressable flex w-full items-center gap-3 p-4 text-left">
          <Dot icon={LogOut} size="size-10" tone="bg-coral-100 text-coral-800" />
          <span className="flex-1 font-semibold text-coral-800">Se déconnecter</span>
        </button>
      </div>
    </Reveal>
  );
}

function SectionHead({ children }) {
  return <h2 className="mb-3 px-1 text-[1.1rem] font-bold text-brand-900">{children}</h2>;
}

/** Carte d'identité : sombre, avec le métier, la vérification et la note. */
function Identity({ user, pro, reviews, photo, clientStats }) {
  const approved = user.providerStatus === "approved";
  return (
    <Reveal as="section" aria-label="Identité" className="hero-shell relative overflow-hidden rounded-[2rem] p-5 text-white">
      <div className="flex items-center gap-4">
        {photo ? (
          <img src={photo} alt={`Photo de ${user.fullName}`} className="size-16 shrink-0 rounded-full object-cover ring-2 ring-leaf-400/70" />
        ) : (
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-white/15 text-[1.35rem] font-extrabold ring-2 ring-leaf-400/70" aria-hidden="true">
            {initials(user.fullName)}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-[1.2rem] font-bold leading-tight">{user.fullName}</p>
          <p className="truncate text-[0.82rem] text-white/70">{user.email}</p>
        </div>
      </div>
      {pro && (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/15 pt-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-[0.8rem] font-semibold ring-1 ring-white/15">
            {user.providerProfile?.metier || "Prestataire"}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.8rem] font-semibold ${
              approved ? "bg-leaf-500 text-white" : "bg-flame-500 text-white"
            }`}
          >
            {approved ? <BadgeCheck className="size-4" aria-hidden="true" /> : <Clock className="size-4" aria-hidden="true" />}
            {approved ? "Profil vérifié" : "En validation"}
          </span>
          {reviews?.count > 0 && reviews.average != null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-[0.8rem] font-semibold ring-1 ring-white/15">
              <Star className="size-4 fill-sun-400 text-sun-400" aria-hidden="true" />
              {reviews.average.toFixed(1)} ({reviews.count} avis)
            </span>
          )}
        </div>
      )}
      {user.role === "admin" && (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/15 pt-4">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.8rem] font-semibold ${user.isSuperAdmin ? "bg-leaf-500 text-white" : "bg-white/12 ring-1 ring-white/15"}`}>
            <BadgeCheck className="size-4" aria-hidden="true" />
            {user.isSuperAdmin ? "Super-administrateur" : "Équipe SaaCare"}
          </span>
          {user.createdAt && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-[0.8rem] font-semibold ring-1 ring-white/15">
              Depuis {new Date(user.createdAt).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
            </span>
          )}
        </div>
      )}
      {clientStats && (
        <>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-white/15 pt-4">
            {user.commune && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-[0.8rem] font-semibold ring-1 ring-white/15">
                <MapPin className="size-3.5" aria-hidden="true" />
                {user.commune}
              </span>
            )}
            {user.createdAt && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-[0.8rem] font-semibold ring-1 ring-white/15">
                Client depuis {new Date(user.createdAt).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
              </span>
            )}
            {user.emailVerified && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-leaf-500 px-3 py-1.5 text-[0.8rem] font-semibold">
                <BadgeCheck className="size-4" aria-hidden="true" />
                E-mail vérifié
              </span>
            )}
          </div>
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: "En cours", value: clientStats.active },
              { label: "Terminées", value: clientStats.done },
              { label: "À noter", value: clientStats.toReview, hot: clientStats.toReview > 0 },
            ].map((s) => (
              <li key={s.label} className="min-w-0">
                <KpiTile size="sm" tone={s.hot ? "alert" : "glass"} label={s.label} value={s.value ?? "…"} count href="/client/commandes/" />
              </li>
            ))}
          </ul>
        </>
      )}
    </Reveal>
  );
}

/** Avis clients : note moyenne, répartition, derniers commentaires. */
function Reviews({ data }) {
  const count = data.count || 0;
  return (
    <Reveal as="section" aria-label="Mes avis">
      <SectionHead>Mes avis</SectionHead>
      <div className="rounded-[2rem] bg-white p-5 shadow-card">
        <div className="flex items-center gap-5">
          <div className="shrink-0 text-center">
            <p className="text-[2.6rem] font-extrabold leading-none tracking-tight text-brand-900 tabular-nums">{data.average != null ? data.average.toFixed(1) : "–"}</p>
            <div className="mt-1.5">
              <Stars value={Math.round(data.average || 0)} size="size-3.5" />
            </div>
            <p className="mt-1 text-[0.72rem] text-ink-600">{count} avis</p>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {(data.distribution || []).map((r) => (
              <div key={r.star} className="flex items-center gap-2 text-[0.72rem]">
                <span className="w-3 font-semibold text-ink-600">{r.star}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-900/[0.07]">
                  <span className="block h-full rounded-full bg-sun-400" style={{ width: `${count ? (r.count / count) * 100 : 0}%` }} />
                </span>
              </div>
            ))}
          </div>
        </div>
        {data.items?.length ? (
          <ul className="mt-5 flex flex-col gap-3 border-t border-ink-900/[0.07] pt-4">
            {data.items.slice(0, 5).map((r) => (
              <li key={r.id} className="rounded-2xl bg-paper p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-leaf-100 text-[0.72rem] font-bold text-brand-700" aria-hidden="true">
                      {initials(r.authorName || "")}
                    </span>
                    <span className="truncate text-[0.88rem] font-semibold text-brand-900">{r.authorName}</span>
                  </span>
                  <Stars value={r.rating} size="size-3.5" />
                </div>
                {r.body && <p className="mt-2 text-[0.86rem] leading-snug text-ink-900/75">{r.body}</p>}
                {r.createdAt && <p className="mt-1.5 text-[0.7rem] text-ink-600">{timeAgo(r.createdAt)}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-2xl bg-paper p-3.5 text-[0.86rem] text-ink-600">Pas encore d’avis : ils arrivent après vos premières missions.</p>
        )}
      </div>
    </Reveal>
  );
}

/** Réglages des alertes : push (PWA / app native) et son. */
function NotificationSettings({ role }) {
  const [state, setState] = useState(null);
  const [sound, setSound] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ ok: "", error: "" });

  const refresh = () => pushStatus(role).then(setState).catch(() => setState({ supported: false, enabled: false }));
  useEffect(() => {
    setSound(soundEnabled());
    refresh();
    window.addEventListener(PUSH_STATE, refresh);
    return () => window.removeEventListener(PUSH_STATE, refresh);
  }, [role]); // eslint-disable-line react-hooks/exhaustive-deps

  const togglePush = async (on) => {
    setBusy(true);
    setMsg({ ok: "", error: "" });
    try {
      if (on) {
        await enablePush(role);
        success();
        setMsg({ ok: "Notifications activées sur cet appareil.", error: "" });
      } else {
        await disablePush(role);
        setMsg({ ok: "Notifications désactivées sur cet appareil.", error: "" });
      }
    } catch (err) {
      setMsg({ ok: "", error: err.message });
    } finally {
      setBusy(false);
      refresh();
    }
  };

  const test = async () => {
    setBusy(true);
    setMsg({ ok: "", error: "" });
    try {
      await testPush(role);
      setMsg({ ok: "Notification d’essai envoyée.", error: "" });
    } catch (err) {
      setMsg({ ok: "", error: err.message });
    } finally {
      setBusy(false);
    }
  };

  const blocked = state?.permission === "denied";
  const hint = !state
    ? "Vérification…"
    : !state.supported
      ? state.reason || "Indisponible sur cet appareil."
      : !state.configured
        ? "Bientôt disponible : le service de notifications n’est pas encore configuré."
        : blocked
          ? "Bloquées dans les réglages de l’appareil ou du navigateur : autorisez SaaCare pour les recevoir."
          : state.enabled
            ? role === "prestataire"
              ? "Activées : les nouvelles missions arrivent instantanément, même app fermée."
              : "Activées : commandes et paiements arrivent instantanément, même app fermée."
            : "Recevez vos alertes instantanément, même quand l’app est fermée.";

  return (
    <Reveal as="section" aria-label="Notifications">
      <SectionHead>Notifications</SectionHead>
      <div className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[2rem] bg-white shadow-card">
        <div className="flex items-center gap-3 p-4">
          <Dot icon={BellRing} size="size-11" tone={state?.enabled ? "hero-bg text-white" : "bg-leaf-100 text-brand-700"} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-brand-900">Notifications push</p>
            <p className="text-[0.8rem] leading-snug text-ink-600">{hint}</p>
          </div>
          <Toggle
            label="Notifications push"
            on={Boolean(state?.enabled)}
            disabled={busy || !state?.supported || !state?.configured || (blocked && !state?.enabled)}
            onChange={togglePush}
          />
        </div>
        <div className="flex items-center gap-3 p-4">
          <Dot icon={Volume2} size="size-11" tone={sound ? "hero-bg text-white" : "bg-leaf-100 text-brand-700"} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-brand-900">Son des alertes</p>
            <p className="text-[0.8rem] leading-snug text-ink-600">Un carillon quand une alerte arrive, app ouverte.</p>
          </div>
          <Toggle
            label="Son des alertes"
            on={sound}
            onChange={(on) => {
              setSound(on);
              setSoundEnabled(on);
              if (on) playChime({ force: true });
            }}
          />
        </div>
        {state?.enabled && (
          <button type="button" onClick={test} disabled={busy} className="pressable flex w-full items-center gap-3 p-4 text-left disabled:opacity-50">
            <Dot icon={Send} size="size-11" tone="bg-leaf-100 text-brand-700" />
            <span className="flex-1 font-semibold text-brand-700">Envoyer une notification d’essai</span>
            <ChevronRight className="size-5 text-ink-900/30" aria-hidden="true" />
          </button>
        )}
      </div>
      {(msg.ok || msg.error) && (
        <div className="mt-2 flex flex-col gap-2">
          <Alert tone="info">{msg.ok}</Alert>
          <Alert>{msg.error}</Alert>
        </div>
      )}
    </Reveal>
  );
}

function Profile() {
  const { user, setUser, signOut } = useSession();
  const router = useRouter();
  const pro = user.role === "prestataire";
  const reviews = useLoad(() => (pro ? api.proReviews() : Promise.resolve(null)), [pro]);
  const photo = useLoad(() => (pro ? api.proPhoto().catch(() => null) : Promise.resolve(null)), [pro]);
  // Client : petit bilan de ses commandes dans la carte d'identité.
  const isClient = user.role === "client";
  const orders = useLoad(
    () =>
      isClient
        ? Promise.all([api.clientOrders("active"), api.clientOrders("history")]).then(([a, h]) => ({
            active: (a.items || []).length,
            done: (h.items || []).filter((o) => o.status === "terminee").length,
            toReview: (h.items || []).filter((o) => o.canReview).length,
          }))
        : Promise.resolve(null),
    [isClient],
  );
  const [form, setForm] = useState({ fullName: user.fullName || "", phone: user.phone || "", commune: user.commune || "Gombe", address: user.address || "" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ ok: "", error: "" });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    setSaving(true);
    setMsg({ ok: "", error: "" });
    try {
      const res = await api.updateMe(form);
      setUser(res.user ?? { ...user, ...form });
      success();
      setMsg({ ok: "Profil mis à jour.", error: "" });
    } catch (err) {
      setMsg({ ok: "", error: err.message });
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    await signOut();
    router.replace("/login/");
  };

  return (
    <>
      <Hero title="Profil" subtitle={user.role === "admin" ? "Administration SaaCare" : pro ? "Espace prestataire" : "Espace client"} />
      <Content>
        {/* Mobile : une colonne (ordre fixé par order-*). Bureau : identité à gauche, réglages à droite. */}
        <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.3fr)] lg:items-start lg:gap-8">
          <div className="contents lg:sticky lg:top-8 lg:flex lg:flex-col lg:gap-6">
            <div className="order-1 lg:order-none">
              <Identity user={user} pro={pro} reviews={reviews.data} photo={photo.data?.photo} clientStats={isClient ? orders.data || {} : null} />
            </div>
            {user.role === "admin" && (
              <section aria-label="Raccourcis" className="order-2 lg:order-none">
                <SectionHead>Raccourcis</SectionHead>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { href: "/admin/commandes/", label: "Commandes", icon: ClipboardList },
                    { href: "/admin/prestataires/", label: "Prestataires", icon: BadgeCheck },
                    { href: "/admin/versements/", label: "Versements", icon: Wallet },
                    ...(user.isSuperAdmin ? [{ href: "/admin/utilisateurs/", label: "Utilisateurs", icon: Users }] : [{ href: "/admin/avis/", label: "Avis clients", icon: Star }]),
                  ].map(({ href, label, icon }) => (
                    <Link key={href} href={href} onClick={() => tap()} className="pressable flex items-center gap-2.5 rounded-[1.4rem] bg-white p-3.5 shadow-card lg:rounded-2xl">
                      <Dot icon={icon} size="size-9" tone="bg-leaf-100 text-brand-700" />
                      <span className="text-[0.88rem] font-semibold text-brand-900">{label}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}
            <div className="order-6 lg:order-none">
              <HelpLinks onLogout={logout} />
            </div>
          </div>

          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-8">
          <div className="order-3 lg:order-none">
            <NotificationSettings role={user.role} />
          </div>

          <Reveal as="section" aria-label="Mes informations" className="order-4 lg:order-none">
            <SectionHead>Mes informations</SectionHead>
            <div className="flex flex-col gap-3">
              <SoftField label="Nom complet" icon={UserRound} autoComplete="name" value={form.fullName} onChange={set("fullName")} />
              <SoftField label="Téléphone" icon={Phone} type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} />
              <PickerField label="Commune" title="Votre commune" searchPlaceholder="Rechercher une commune" icon={MapPin} value={form.commune} onChange={set("commune")} options={COMMUNES.map((c) => ({ value: c, label: c }))} />
              {!pro && <SoftField label="Adresse" icon={Home} autoComplete="street-address" value={form.address} onChange={set("address")} />}
              <Alert tone="info">{msg.ok}</Alert>
              <Alert>{msg.error}</Alert>
              <Button variant="solid" onClick={save} loading={saving} icon={Check} iconAnim="icon-draw">
                Enregistrer
              </Button>
            </div>
          </Reveal>

          {pro && reviews.data && (
            <div className="order-5 lg:order-none">
              <Reviews data={reviews.data} />
            </div>
          )}
          </div>
        </div>
      </Content>
    </>
  );
}

export default function ProfilePage() {
  return (
    <Guard>
      <Profile />
    </Guard>
  );
}
