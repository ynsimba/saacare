"use client";

import { useEffect, useState } from "react";
import { BellRing, ChevronRight, ExternalLink, HelpCircle, LogOut, ShieldCheck, Star, Volume2 } from "lucide-react";
import { useRouter } from "next/navigation";
import Guard from "@/components/Guard";
import { Alert, Button, Card, Content, Field, Hero, Stars } from "@/components/ui";
import { api, SITE_URL } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { COMMUNES, initials } from "@/lib/format";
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
            ? "Activées : missions, commandes et paiements arrivent instantanément, même app fermée."
            : "Recevez vos alertes instantanément, même quand l’app est fermée.";

  return (
    <section className="mt-6">
      <h2 className="mb-3 text-lg font-extrabold">Notifications</h2>
      <Card className="flex flex-col divide-y divide-ink-900/[0.06] !p-0">
        <div className="flex items-center gap-3 p-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-leaf-100 text-brand-700">
            <BellRing className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">Notifications push</p>
            <p className="text-sm text-ink-600">{hint}</p>
          </div>
          <Toggle
            label="Notifications push"
            on={Boolean(state?.enabled)}
            disabled={busy || !state?.supported || !state?.configured || (blocked && !state?.enabled)}
            onChange={togglePush}
          />
        </div>
        <div className="flex items-center gap-3 p-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-leaf-100 text-brand-700">
            <Volume2 className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">Son des alertes</p>
            <p className="text-sm text-ink-600">Un carillon quand une alerte arrive, app ouverte.</p>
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
      </Card>
      {state?.enabled && (
        <Button variant="ghost" className="mt-2" onClick={test} loading={busy}>
          Envoyer une notification d’essai
        </Button>
      )}
      <div className="mt-2 flex flex-col gap-2">
        <Alert tone="info">{msg.ok}</Alert>
        <Alert>{msg.error}</Alert>
      </div>
    </section>
  );
}

function Profile() {
  const { user, setUser, signOut } = useSession();
  const router = useRouter();
  const pro = user.role === "prestataire";
  const reviews = useLoad(() => (pro ? api.proReviews() : Promise.resolve(null)), [pro]);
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
      <Content className="lg:max-w-3xl">
        <Card className="flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-full border-2 border-leaf-500/70 bg-brand-950 text-xl font-extrabold text-white">{initials(user.fullName)}</span>
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold">{user.fullName}</p>
            <p className="truncate text-sm text-ink-900/55">{user.email}</p>
            {pro && (
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-teal-700">
                <ShieldCheck className="size-3.5" aria-hidden="true" /> {user.providerProfile?.metier || "Prestataire"} · {user.providerStatus === "approved" ? "Vérifié" : "En validation"}
              </p>
            )}
          </div>
        </Card>

        {pro && reviews.data && (
          <section className="mt-6">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold">
              <Star className="size-5 fill-sun-400 text-sun-400" aria-hidden="true" /> Mes avis
            </h2>
            <Card>
              <div className="flex items-center gap-4">
                <p className="text-4xl font-extrabold">{reviews.data.average != null ? reviews.data.average.toFixed(1) : "—"}</p>
                <div className="flex-1">
                  {(reviews.data.distribution || []).map((r) => (
                    <div key={r.star} className="flex items-center gap-2 text-xs">
                      <span className="w-3 font-bold">{r.star}</span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-900/8">
                        <span className="block h-full rounded-full bg-sun-400" style={{ width: `${reviews.data.count ? (r.count / reviews.data.count) * 100 : 0}%` }} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <ul className="mt-4 flex flex-col gap-3">
                {(reviews.data.items || []).slice(0, 5).map((r) => (
                  <li key={r.id} className="border-t border-ink-900/8 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{r.authorName}</span>
                      <Stars value={r.rating} size="size-3.5" />
                    </div>
                    {r.body && <p className="mt-1 text-sm text-ink-900/65">{r.body}</p>}
                  </li>
                ))}
                {!reviews.data.items?.length && <li className="text-sm text-ink-900/55">Pas encore d’avis : ils arrivent après vos premières missions.</li>}
              </ul>
            </Card>
          </section>
        )}

        <NotificationSettings role={user.role} />

        <section className="mt-6 flex flex-col gap-4">
          <h2 className="text-lg font-extrabold">Mes informations</h2>
          <Field label="Nom complet" value={form.fullName} onChange={set("fullName")} />
          <Field label="Téléphone" type="tel" value={form.phone} onChange={set("phone")} />
          <Field label="Commune" as="select" value={form.commune} onChange={set("commune")} options={COMMUNES.map((c) => ({ value: c, label: c }))} />
          {!pro && <Field label="Adresse" value={form.address} onChange={set("address")} />}
          <Alert tone="info">{msg.ok}</Alert>
          <Alert>{msg.error}</Alert>
          <Button variant="soft" onClick={save} loading={saving}>
            Enregistrer
          </Button>
        </section>

        <section className="mt-6 flex flex-col gap-2">
          {[
            { label: "Centre d’aide", icon: HelpCircle, url: `${SITE_URL}/aide` },
            { label: "Conditions d’utilisation", icon: ExternalLink, url: `${SITE_URL}/cgu` },
          ].map(({ label, icon: Icon, url }) => (
            <Card key={label} onClick={() => openExternal(url)} className="flex items-center gap-3">
              <Icon className="size-5 text-ink-900/50" aria-hidden="true" />
              <span className="flex-1 font-semibold">{label}</span>
              <ChevronRight className="size-4 text-ink-900/30" aria-hidden="true" />
            </Card>
          ))}
          <Button variant="danger" className="mt-3 lg:hidden" onClick={logout}>
            <LogOut className="size-4" aria-hidden="true" /> Se déconnecter
          </Button>
        </section>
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
