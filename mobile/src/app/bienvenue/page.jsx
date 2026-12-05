"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BadgeCheck, Bell, Check, House, LockKeyhole, MapPin, Navigation, Star } from "lucide-react";
import { Button } from "@/components/ui";
import { homeFor, useSession } from "@/lib/session";
import { LANGS, getLang, markOnboarded, requestLocation, saveLang } from "@/lib/onboarding";
import { requestPushPermission } from "@/lib/push";
import { success, tap } from "@/lib/native";

/*
 * Direction : chaque écran montre UN objet réel (un tampon, un trajet, un montant, une alerte,
 * un repère) sur un panneau arrondi. Trois fonds qui alternent (orange pâle, vert foncé,
 * vert pâle) ; un seul geste animé par écran.
 */

/* ------------------------------------------------------------------ */
/* Textes (français par défaut, anglais au choix)                       */
/* ------------------------------------------------------------------ */

const T = {
  fr: {
    skip: "Passer",
    next: "Suivant",
    continue: "Continuer",
    later: "Plus tard",
    create: "Créer un compte",
    login: "J’ai déjà un compte",
    steps: "Étapes",
    stepOf: (i, n) => `${i} sur ${n}`,
    lang: { title: "Choisissez votre langue", text: "SaaCare vous accompagne dans la langue de votre choix." },
    verified: {
      title: "Des professionnels vérifiés, chez vous",
      text: "Garde d’enfants, ménage, chauffeur, cours à domicile : chaque profil est contrôlé par SaaCare avant sa première mission.",
      checks: ["Identité", "Références", "Entretien"],
      seal: "PROFIL VÉRIFIÉ ✦ SAACARE ✦",
    },
    tracking: {
      title: "Suivez chaque étape en direct",
      text: "De la confirmation à l’arrivée du prestataire, vous savez toujours où en est votre commande.",
      river: "Fleuve Congo",
      home: "Chez vous",
      eta: "avant l’arrivée chez vous",
    },
    payment: {
      title: "Vous payez une fois satisfait",
      text: "Le prestataire n’est payé qu’après validation de la mission. Vous notez ensuite son travail.",
      mission: "Cours de maths, mission terminée",
      held: "Bloqué jusqu’à votre validation",
      paid: "Versé au prestataire",
    },
    notif: {
      title: "Restez informé au bon moment",
      text: "Confirmation, arrivée du prestataire, fin de mission : recevez l’essentiel sans ouvrir l’app.",
      action: "Activer les notifications",
      now: "maintenant",
      older: "Commande confirmée",
      olderBody: "Grâce M. interviendra jeudi à 9 h.",
      banner: "Votre prestataire est en route",
      bannerBody: "Arrivée estimée dans 12 min.",
      granted: "Notifications activées.",
    },
    loc: {
      title: "Situez facilement votre adresse",
      text: "Votre position aide à indiquer où l’intervention doit avoir lieu. Elle n’est jamais affichée publiquement.",
      action: "Activer la localisation",
      here: "Vous êtes ici",
      granted: "Localisation activée.",
    },
    denied: "Pas de souci : vous pourrez l’activer plus tard dans les réglages du téléphone.",
    unsupported: "Non disponible sur cet appareil : vous pourrez continuer sans.",
  },
  en: {
    skip: "Skip",
    next: "Next",
    continue: "Continue",
    later: "Not now",
    create: "Create an account",
    login: "I already have an account",
    steps: "Steps",
    stepOf: (i, n) => `${i} of ${n}`,
    lang: { title: "Choose your language", text: "SaaCare speaks the language you prefer." },
    verified: {
      title: "Vetted professionals, at your home",
      text: "Childcare, cleaning, drivers, home tutoring: every profile is checked by SaaCare before its first job.",
      checks: ["Identity", "References", "Interview"],
      seal: "VERIFIED PROFILE ✦ SAACARE ✦",
    },
    tracking: {
      title: "Follow every step live",
      text: "From confirmation to your provider’s arrival, you always know where your order stands.",
      river: "Congo River",
      home: "Your home",
      eta: "until arrival at your home",
    },
    payment: {
      title: "Pay only when satisfied",
      text: "Your provider is paid only after you approve the job. Then you rate their work.",
      mission: "Maths lesson, job completed",
      held: "Held until you approve",
      paid: "Paid to provider",
    },
    notif: {
      title: "Stay informed at the right time",
      text: "Confirmation, provider arrival, job completion: get what matters without opening the app.",
      action: "Turn on notifications",
      now: "now",
      older: "Order confirmed",
      olderBody: "Grâce M. will come on Thursday at 9 am.",
      banner: "Your provider is on the way",
      bannerBody: "Estimated arrival in 12 min.",
      granted: "Notifications turned on.",
    },
    loc: {
      title: "Pinpoint your address easily",
      text: "Your location helps indicate where the service should take place. It is never shown publicly.",
      action: "Turn on location",
      here: "You are here",
      granted: "Location turned on.",
    },
    denied: "No problem: you can turn it on later in your phone settings.",
    unsupported: "Not available on this device: you can continue without it.",
  },
};

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ------------------------------------------------------------------ */
/* Cadre et scènes                                                     */
/* ------------------------------------------------------------------ */

/** Panneau de scène : un simple aplat arrondi, de la couleur de l'écran. */
function Panel({ bg, children }) {
  return (
    <div className={`ob-in relative mx-auto h-[clamp(9.5rem,23vh,12.5rem)] w-full max-w-[19rem] overflow-hidden rounded-2xl ring-1 ring-ink-900/[0.06] ${bg}`}>
      {children}
    </div>
  );
}

/* 0. Langue : pas d'illustration, les choix eux-mêmes portent l'écran (voir rendu plus bas). */
const GREETING = { fr: "Bonjour", en: "Hello" };

/* 1. Le tampon « Profil vérifié » s'imprime ; les trois contrôles se cochent. */
function SceneVerified({ t }) {
  return (
    <Panel bg="bg-brand-900">
      <div className="flex h-full items-center justify-between gap-2 px-5">
        <ul className="flex flex-col gap-2.5">
          {t.checks.map((label, i) => (
            <li key={label} className="flex items-center gap-2 text-[0.82rem] font-semibold text-white/90">
              <span className="ob-pop grid size-5 shrink-0 place-items-center rounded-full bg-leaf-500 text-brand-950" style={{ "--d": `${950 + i * 160}ms` }}>
                <Check className="size-3" strokeWidth={3.4} aria-hidden="true" />
              </span>
              {label}
            </li>
          ))}
        </ul>
        <svg className="ob-stamp size-[6.4rem] shrink-0 text-leaf-400" viewBox="0 0 140 140" style={{ "--d": "260ms" }} aria-hidden="true">
          <defs>
            <path id="ob-seal" d="M70 70 m-50 0 a50 50 0 1 1 100 0 a50 50 0 1 1 -100 0" />
          </defs>
          <circle cx="70" cy="70" r="66" fill="none" stroke="currentColor" strokeWidth="3" />
          <circle cx="70" cy="70" r="37" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 4" />
          <text fill="currentColor" fontSize="11.5" fontWeight="800" letterSpacing="2.6">
            <textPath href="#ob-seal" textLength="300" lengthAdjust="spacing">
              {t.seal}
            </textPath>
          </text>
          <BadgeCheck x="48" y="48" width="44" height="44" strokeWidth={1.8} />
        </svg>
      </div>
    </Panel>
  );
}

/* 2. Le trajet du prestataire se trace sur le plan, de Limete jusque chez vous à Gombe. */
const ROUTE = "M236 146 C 214 126, 200 138, 184 112 S 146 90, 120 86 S 86 70, 76 50";

function StreetMap({ river }) {
  return (
    <>
      <path d="M-10 18 C 60 30, 140 4, 310 16" fill="none" stroke="#c9eed4" strokeWidth="16" strokeLinecap="round" />
      <g stroke="rgb(15 107 78 / 0.09)" strokeWidth="5" strokeLinecap="round">
        <path d="M0 70 L300 100" />
        <path d="M0 128 L300 150" />
        <path d="M40 0 L90 170" />
        <path d="M150 0 L176 170" />
        <path d="M240 0 L226 170" />
      </g>
      <text x="200" y="12" fill="#0f6b4e" fillOpacity="0.45" fontSize="7" fontStyle="italic" fontWeight="600">
        {river}
      </text>
    </>
  );
}

function SceneTracking({ t }) {
  const [calm] = useState(reduced);
  return (
    <Panel bg="bg-leaf-100">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 300 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <StreetMap river={t.river} />
        <path d={ROUTE} fill="none" stroke="rgb(15 107 78 / 0.18)" strokeWidth="3" strokeDasharray="2 5" strokeLinecap="round" />
        <path d={ROUTE} fill="none" stroke="#0f6b4e" strokeWidth="3.5" strokeLinecap="round" className="ob-draw" style={{ "--len": 260, "--d": "350ms" }} />
        <circle cx="236" cy="146" r="5" fill="#fff" stroke="#13201b" strokeWidth="2" />
        <text x="236" y="163" fill="#13201b" fontSize="8" fontWeight="700" textAnchor="middle">
          Limete
        </text>
        <g className="ob-pop" style={{ "--d": "1900ms", transformBox: "fill-box", transformOrigin: "center" }}>
          <circle cx="76" cy="40" r="11" fill="#f15a24" />
          <House x="69" y="33" width="14" height="14" color="#fff" strokeWidth={2.4} />
        </g>
        <text x="92" y="38" fill="#13201b" fontSize="8" fontWeight="700">
          {t.home}
        </text>
        <g transform={calm ? "translate(88 62)" : undefined}>
          <circle r="9" fill="#46c46f" fillOpacity="0.25" />
          <circle r="5" fill="#0f6b4e" stroke="#fff" strokeWidth="2" />
          {!calm && (
            <animateMotion dur="2.2s" begin="0s" fill="freeze" path={ROUTE} keyPoints="0;0;0.9" keyTimes="0;0.18;1" calcMode="spline" keySplines="0 0 1 1; 0.3 0 0.2 1" />
          )}
        </g>
      </svg>
      <div className="absolute bottom-3 left-4">
        <p className="text-[1.6rem] font-extrabold leading-none tracking-tight text-brand-900 tabular-nums">12 min</p>
        <p className="mt-0.5 text-[0.72rem] font-semibold text-brand-800/70">{t.eta}</p>
      </div>
    </Panel>
  );
}

/* 3. Le montant reste bloqué, puis bascule « versé » à la validation ; la note suit. */
function ScenePayment({ t }) {
  return (
    <Panel bg="bg-flame-100">
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <p className="text-[0.75rem] font-semibold text-ink-600">{t.mission}</p>
        <p className="mt-1 text-[2rem] font-extrabold leading-none tracking-tight text-brand-950 tabular-nums">45 000 CDF</p>
        <div className="mt-3 grid place-items-center text-[0.75rem]">
          <span className="ob-out col-start-1 row-start-1 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[0.75rem] font-semibold text-ink-900" style={{ "--d": "1300ms" }}>
            <LockKeyhole className="size-4 text-flame-500" aria-hidden="true" />
            {t.held}
          </span>
          <span className="ob-swap col-start-1 row-start-1 inline-flex items-center gap-2 rounded-full bg-brand-700 px-3 py-1.5 text-[0.75rem] font-semibold text-white" style={{ "--d": "1500ms" }}>
            <Check className="size-4" strokeWidth={3} aria-hidden="true" />
            {t.paid}
          </span>
        </div>
        <div className="mt-3 flex gap-1" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <Star key={i} className="ob-pop size-5 fill-flame-500 text-flame-500" style={{ "--d": `${2000 + i * 90}ms` }} />
          ))}
        </div>
      </div>
    </Panel>
  );
}

/* 4. Notifications : une alerte arrive par-dessus la précédente, comme sur l'écran verrouillé. */
function SceneNotif({ t }) {
  const Alert = ({ title, body, className = "", style }) => (
    <div className={`flex items-start gap-2.5 rounded-xl bg-white/95 p-2.5 text-left shadow-[0_18px_34px_-18px_rgb(0_0_0/0.6)] ${className}`} style={style}>
      <img src="/icone-192.png" alt="" className="size-7 shrink-0 rounded-[0.5rem]" />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-2 text-[0.7rem] font-semibold text-ink-600">
          SaaCare <span className="font-medium">{t.now}</span>
        </p>
        <p className="text-[0.78rem] font-bold leading-snug text-ink-900">{title}</p>
        <p className="truncate text-[0.72rem] text-ink-600">{body}</p>
      </div>
    </div>
  );
  return (
    <Panel bg="bg-brand-900">
      <div className="relative flex h-full flex-col justify-center gap-1.5 px-4">
        <div className="ob-in" style={{ "--d": "120ms" }}>
          <Alert title={t.older} body={t.olderBody} className="scale-[0.94] opacity-60" />
        </div>
        <div className="ob-drop">
          <Alert title={t.banner} body={t.bannerBody} />
        </div>
      </div>
    </Panel>
  );
}

/* 5. Localisation : un repère tombe sur le plan, l'onde montre la position. */
function SceneLoc({ t }) {
  return (
    <Panel bg="bg-leaf-100">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 300 170" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <StreetMap river="" />
        <g style={{ transformBox: "fill-box", transformOrigin: "center" }}>
          <circle cx="150" cy="104" r="30" fill="#46c46f" className="ob-ping" />
          <circle cx="150" cy="104" r="30" fill="#46c46f" className="ob-ping" style={{ animationDelay: "1.6s" }} />
        </g>
        <ellipse cx="150" cy="106" rx="9" ry="3" fill="rgb(4 44 34 / 0.25)" />
      </svg>
      <div className="absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-full">
        <div className="ob-pin">
          <MapPin className="size-10 fill-flame-500 text-white drop-shadow-[0_6px_8px_rgb(4_44_34/0.3)]" strokeWidth={1.6} aria-hidden="true" />
        </div>
      </div>
      <div className="ob-in absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white px-3 py-1 text-[0.72rem] font-bold text-brand-900 shadow-[0_10px_20px_-12px_rgb(4_44_34/0.5)]" style={{ "--d": "900ms" }}>
        {t.here}, Gombe
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Parcours                                                            */
/* ------------------------------------------------------------------ */

const STEPS = [
  { id: "lang", Scene: null },
  { id: "verified", Scene: SceneVerified },
  { id: "tracking", Scene: SceneTracking },
  { id: "payment", Scene: ScenePayment },
  { id: "notif", Scene: SceneNotif },
  { id: "loc", Scene: SceneLoc },
];
const LAST = STEPS.length - 1;

export default function Welcome() {
  const { user, ready } = useSession();
  const router = useRouter();
  const railRef = useRef(null);
  const [index, setIndex] = useState(0);
  const [lang, setLang] = useState("fr");
  const [perm, setPerm] = useState({ notif: "idle", loc: "idle" });
  const [asking, setAsking] = useState(false);
  const t = T[lang] || T.fr;
  const step = STEPS[index];

  useEffect(() => {
    if (ready && user) router.replace(homeFor(user));
  }, [ready, user, router]);

  useEffect(() => {
    getLang().then((l) => setLang(T[l] ? l : "fr"));
  }, []);

  const onScroll = () => {
    const el = railRef.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) setIndex(Math.max(0, Math.min(LAST, i)));
  };

  const goTo = (i) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  const pickLang = (code) => {
    tap();
    setLang(code);
    saveLang(code);
  };

  const finish = async (href) => {
    tap();
    await markOnboarded();
    router.replace(href);
  };

  // Demande d'autorisation, puis passage à l'étape suivante (ou fin du parcours).
  const ask = async (kind) => {
    setAsking(true);
    const result = kind === "notif" ? await requestPushPermission() : await requestLocation();
    setAsking(false);
    setPerm((p) => ({ ...p, [kind]: result }));
    if (result === "granted") success();
    if (kind === "notif") setTimeout(() => goTo(index + 1), result === "granted" ? 700 : 1600);
  };
  const later = (kind) => {
    tap();
    setPerm((p) => ({ ...p, [kind]: "later" }));
    if (kind === "notif") goTo(index + 1);
  };

  const copy = (id) => (id === "lang" ? t.lang : t[id]);
  const permNote = (kind) => {
    const s = perm[kind];
    if (s === "granted") return { tone: "ok", text: t[kind].granted };
    if (s === "denied") return { tone: "info", text: t.denied };
    if (s === "unsupported") return { tone: "info", text: t.unsupported };
    return null;
  };

  const locDone = perm.loc !== "idle";

  const renderActions = () => {
    if (step.id === "lang") {
      return (
        <Button variant="solid" icon={ArrowRight} onClick={() => goTo(1)}>
          {t.continue}
        </Button>
      );
    }
    if (step.id === "notif") {
      return (
        <div className="flex flex-col items-center gap-2">
          <Button variant="solid" icon={Bell} iconAnim="icon-wiggle" loading={asking} onClick={() => ask("notif")} disabled={perm.notif !== "idle" && perm.notif !== "later"}>
            {t.notif.action}
          </Button>
          <button type="button" onClick={() => later("notif")} className="px-3 py-2 text-[0.95rem] font-semibold text-ink-600">
            {t.later}
          </button>
        </div>
      );
    }
    if (step.id === "loc" && !locDone) {
      return (
        <div className="flex flex-col items-center gap-2">
          <Button variant="solid" icon={Navigation} iconAnim="icon-fly" loading={asking} onClick={() => ask("loc")}>
            {t.loc.action}
          </Button>
          <button type="button" onClick={() => later("loc")} className="px-3 py-2 text-[0.95rem] font-semibold text-ink-600">
            {t.later}
          </button>
        </div>
      );
    }
    if (step.id === "loc" && locDone) {
      return (
        <div className="flex flex-col items-center gap-2">
          <Button variant="solid" icon={ArrowRight} onClick={() => finish("/inscription/")}>
            {t.create}
          </Button>
          <Link
            href="/login/"
            onClick={async (e) => {
              e.preventDefault();
              await finish("/login/");
            }}
            className="px-3 py-2 text-[0.95rem] font-semibold text-brand-700"
          >
            {t.login}
          </Link>
        </div>
      );
    }
    return (
      <Button variant="solid" icon={ArrowRight} onClick={() => goTo(index + 1)}>
        {t.next}
      </Button>
    );
  };

  const showSkip = ["verified", "tracking", "payment"].includes(step.id);

  return (
    <div className="auth-light relative flex h-dvh min-h-[36rem] flex-col overflow-hidden bg-[#f7f9f6] text-ink-900" lang={lang}>
      <div className="pt-safe relative mx-auto flex h-[3.75rem] w-full max-w-md items-center justify-between px-6">
        <span className="flex items-center gap-2">
          <img src="/logo-mark.png" alt="" width={364} height={257} className="h-6 w-auto" />
          <span className="text-[1.1rem] font-extrabold tracking-tight text-brand-800">SaaCare</span>
        </span>
        {showSkip && (
          <button type="button" onClick={() => goTo(4)} className="pressable h-9 rounded-xl border border-ink-900/[0.08] bg-white px-3.5 text-[0.85rem] font-semibold text-ink-600 transition-colors hover:text-brand-700">
            {t.skip}
          </button>
        )}
      </div>

      <div
        ref={railRef}
        onScroll={onScroll}
        className="scrollbar-none relative mx-auto flex min-h-0 w-full max-w-md flex-1 snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
        aria-roledescription="carrousel"
        aria-label="SaaCare"
      >
        {STEPS.map(({ id, Scene }, i) => {
          const c = copy(id);
          const note = id === "notif" || id === "loc" ? permNote(id) : null;
          return (
            <section
              key={id}
              className="flex w-full shrink-0 snap-center snap-always flex-col justify-center overflow-y-auto px-6"
              aria-roledescription={lang === "en" ? "step" : "étape"}
              aria-label={t.stepOf(i + 1, STEPS.length)}
              aria-hidden={i !== index}
            >
              {Scene && <div className="pt-4">{i === index && <Scene t={c} />}</div>}
              {i === index && (
                <div className={Scene ? "pt-7" : ""}>
                  <h1 className="ob-text text-balance text-[1.6rem] font-bold leading-[1.15] tracking-tight text-brand-950" style={{ "--d": "120ms" }}>
                    {c.title}
                  </h1>
                  <p className="ob-text mt-2.5 text-[0.95rem] leading-relaxed text-ink-600" style={{ "--d": "200ms" }}>
                    {c.text}
                  </p>

                  {id === "lang" && (
                    <div className="mt-8 flex flex-col gap-3" role="radiogroup" aria-label={t.lang.title}>
                      {LANGS.map((l, k) => {
                        const on = l.code === lang;
                        return (
                          <button
                            key={l.code}
                            type="button"
                            role="radio"
                            aria-checked={on}
                            onClick={() => pickLang(l.code)}
                            className={`ob-text pressable relative flex items-end justify-between overflow-hidden rounded-2xl border px-5 pb-4 pt-5 text-left transition-[background-color,border-color,box-shadow] duration-300 ${
                              on ? "border-brand-700 bg-leaf-50 ring-2 ring-brand-700/15" : "border-ink-900/[0.08] bg-white hover:border-brand-600/40"
                            }`}
                            style={{ "--d": `${260 + k * 90}ms` }}
                          >
                            <span>
                              <span className="block text-[2rem] font-extrabold leading-none tracking-tight text-brand-900" lang={l.code}>
                                {GREETING[l.code]}
                              </span>
                              <span className={`mt-2 block text-[0.88rem] font-semibold ${on ? "text-brand-700" : "text-ink-600"}`}>{l.label}</span>
                            </span>
                            <span
                              className={`grid size-8 shrink-0 place-items-center rounded-lg transition-colors ${on ? "hero-shell text-white" : "border-2 border-ink-900/15"}`}
                              aria-hidden="true"
                            >
                              {on && <Check className="size-4" strokeWidth={3} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {note && (
                    <p
                      className={`ob-text mt-4 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-[0.85rem] font-medium ${
                        note.tone === "ok" ? "bg-leaf-100 text-brand-800" : "bg-flame-100 text-ink-900"
                      }`}
                      role="status"
                    >
                      {note.tone === "ok" && <Check className="mt-0.5 size-4 shrink-0" strokeWidth={3} aria-hidden="true" />}
                      {note.text}
                    </p>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div className="pb-safe relative mx-auto w-full max-w-md px-6 pb-6 pt-4">
        <div className="mb-5 flex items-center gap-2" role="tablist" aria-label={t.steps}>
          {STEPS.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={t.stepOf(i + 1, STEPS.length)}
              onClick={() => goTo(i)}
              className={`h-2 rounded-full transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${i === index ? "w-8 bg-flame-500" : "w-2 bg-ink-900/15"}`}
            />
          ))}
        </div>
        {renderActions()}
      </div>
    </div>
  );
}
