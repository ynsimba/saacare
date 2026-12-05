"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, Check, Flag, MapPin, MessageCircle, Navigation, PartyPopper, Phone, Repeat, Route, X } from "lucide-react";
import { Alert, Badge, Button, Dot, Header, Screen, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useMissionActions } from "@/lib/missions";
import { domainOf, ORDER_STATUS, cdf, initials, longDate } from "@/lib/format";
import { openExternal, success } from "@/lib/native";

/** Partage la position tant qu'un trajet est actif (écran ouvert). */
function useTripSharing(orderId, active) {
  const [gpsError, setGpsError] = useState("");
  const last = useRef(0);
  useEffect(() => {
    if (!active || !navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - last.current < 8000) return;
        last.current = now;
        setGpsError("");
        const c = pos.coords;
        api
          .pushLocation(orderId, {
            latitude: c.latitude,
            longitude: c.longitude,
            accuracy: c.accuracy != null ? Math.min(65535, Math.round(c.accuracy)) : undefined,
            heading: c.heading != null && !Number.isNaN(c.heading) ? c.heading : undefined,
            speed: c.speed != null && c.speed >= 0 ? Math.min(300, c.speed * 3.6) : undefined,
            recordedAt: new Date(pos.timestamp).toISOString(),
          })
          .catch(() => {});
      },
      (err) => setGpsError(err.code === 1 ? "Autorisez la localisation pour que le client suive votre arrivée." : "Signal GPS indisponible."),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [orderId, active]);
  return gpsError;
}

/* Frise du prestataire : de la confirmation à la fin de l'intervention. */
const STEPS = ["Mission confirmée", "En route", "Sur place", "Mission terminée"];
function stepOf(m) {
  if (m.order.status === "terminee") return 4;
  if (m.order.status === "en_cours" || m.trip?.status === "arrive") return 2;
  if (m.trip?.status === "en_route") return 1;
  return 0;
}

function Timeline({ step }) {
  return (
    <section aria-label="Avancement de la mission" className="rounded-[2rem] bg-white p-5 shadow-card">
      <ol className="relative flex flex-col gap-5">
        <span className="absolute bottom-3 left-[0.9rem] top-3 w-0.5 rounded-full bg-ink-900/[0.07]" aria-hidden="true" />
        <span
          className="hero-bg absolute left-[0.9rem] top-3 w-0.5 rounded-full transition-[height] duration-1000"
          style={{ height: `calc((100% - 1.5rem) * ${Math.min(step, 3) / 3})` }}
          aria-hidden="true"
        />
        {STEPS.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={label} className="relative flex items-center gap-3.5" aria-current={current ? "step" : undefined}>
              <span
                className={`relative grid size-[1.95rem] shrink-0 place-items-center rounded-full ${
                  done ? "bg-brand-700 text-white" : current ? "bg-leaf-500 text-white ring-[6px] ring-leaf-500/20" : "border-2 border-ink-900/10 bg-white"
                }`}
              >
                {done && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
                {current && <span className="live-dot size-2.5 rounded-full bg-white text-white" aria-hidden="true" />}
              </span>
              <span className={`text-[0.95rem] ${done || current ? "font-semibold text-ink-900" : "text-ink-900/55"}`}>{label}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function MissionDetail() {
  const id = useSearchParams().get("id");
  const { data, setData, error, loading, reload } = useLoad(() => api.proMission(id), [id]);
  const [busy, setBusy] = useState(false);
  const [tripError, setTripError] = useState("");
  const [notice, setNotice] = useState("");
  const actions = useMissionActions(async (res) => {
    if (res?.message) setNotice(res.message === "Mission terminée." ? "Mission terminée ! Votre versement est programmé." : res.message);
    await reload({ silent: true });
  });

  const m = data?.item ?? data;
  const order = m?.order;
  const tripActive = Boolean(m?.trip?.isActive);
  const gpsError = useTripSharing(order?.id, tripActive);

  if (loading) return <Skeleton rows={4} />;
  if (error || !order) return <Alert>{error || "Mission introuvable."}</Alert>;

  const d = domainOf(order.domain, order.domain);
  const DomainIcon = d.icon;
  const st = m.needsResponse ? { label: "Nouvelle offre" } : ORDER_STATUS[order.status] || { label: order.status };
  const phone = m.client?.phone;
  const dest = m.destination;
  const mapsUrl =
    dest?.latitude != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${dest.latitude},${dest.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([m.address, order.commune, "Kinshasa"].filter(Boolean).join(", "))}`;
  const showTimeline = !m.needsResponse && order.status !== "annulee";
  const canStart = !m.needsResponse && m.trackingAllowed && !tripActive && m.trip?.status !== "arrive" && order.status !== "terminee";
  const hasActions = m.needsResponse || canStart || tripActive || m.canComplete;

  const tripCall = async (fn, msg) => {
    setBusy(true);
    setTripError("");
    try {
      const res = await fn();
      success();
      if (res?.item) setData({ item: res.item });
      else await reload({ silent: true });
      if (msg) setNotice(msg);
    } catch (err) {
      setTripError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {notice && (
        <Alert tone="info">
          <span className="inline-flex items-center gap-2">
            <PartyPopper className="size-4" aria-hidden="true" />
            {notice}
          </span>
        </Alert>
      )}

      {/* Résumé et montant : ce que le prestataire regarde en premier. */}
      <section className="hero-shell relative overflow-hidden rounded-[2rem] p-5 text-white">
        <div className="flex items-center gap-3.5">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/20">
            <DomainIcon className="size-6" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[1.2rem] font-bold leading-tight">{order.metier || d.name}</h2>
            <p className="mt-0.5 text-[0.8rem] font-medium text-white/70">Réf. {order.reference}</p>
          </div>
          <Badge tone={m.needsResponse ? "bg-flame-500 text-white" : "bg-white/15 text-white ring-1 ring-white/25"}>{st.label}</Badge>
        </div>
        <div className="mt-5 border-t border-white/15 pt-4">
          <p className="text-[0.82rem] text-white/75">Vous recevrez</p>
          <p className="mt-1 text-[2rem] font-extrabold leading-none tracking-tight tabular-nums">{m.amount ? cdf(m.amount) : "À fixer par SaaCare"}</p>
          <p className="mt-2 text-[0.75rem] text-leaf-400">Versé par SaaCare une fois la mission terminée.</p>
        </div>
      </section>

      {showTimeline && <Timeline step={stepOf(m)} />}

      {tripActive && (
        <section className="flex items-center gap-3.5 rounded-[2rem] bg-leaf-100 p-5">
          <span className="hero-bg relative grid size-12 shrink-0 place-items-center rounded-full text-white">
            <Navigation className="icon-fly size-5" aria-hidden="true" />
            <span className="live-dot absolute right-0.5 top-0.5 size-2.5 rounded-full bg-flame-500 text-flame-500" aria-hidden="true" />
          </span>
          <p className="text-[0.9rem] leading-snug text-brand-900">
            <strong>Trajet en cours.</strong> Gardez cet écran ouvert : le client suit votre arrivée.
          </p>
        </section>
      )}

      {/* Client */}
      <section aria-label="Client" className="flex items-center gap-3.5 rounded-[2rem] bg-white p-4 pr-5 shadow-card">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-800 font-bold text-white" aria-hidden="true">
          {initials(m.client?.fullName || "Client")}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.75rem] text-ink-600">Client</p>
          <p className="truncate font-bold text-brand-900">{m.client?.fullName || "Client SaaCare"}</p>
        </div>
        {phone && (
          <div className="flex gap-2">
            <button type="button" onClick={() => openExternal(`tel:${phone}`)} className="pressable grid size-11 place-items-center rounded-full bg-brand-700 text-white" aria-label="Appeler le client">
              <Phone className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => openExternal(`https://wa.me/${phone.replace(/[^\d]/g, "")}`)}
              className="pressable grid size-11 place-items-center rounded-full bg-[#25D366] text-white"
              aria-label="Écrire au client sur WhatsApp"
            >
              <MessageCircle className="size-5" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {/* Lieu, date, besoin */}
      <section aria-label="Détails" className="rounded-[2rem] bg-white p-5 shadow-card">
        <dl className="flex flex-col gap-3.5 text-[0.9rem]">
          <div className="flex items-center gap-3">
            <dt className="sr-only">Adresse</dt>
            <Dot icon={MapPin} size="size-9" tone="bg-leaf-100 text-brand-700" />
            <dd className="min-w-0 flex-1 text-ink-900">{[m.address, order.commune].filter(Boolean).join(", ")}</dd>
          </div>
          {m.desiredDate && (
            <div className="flex items-center gap-3">
              <dt className="sr-only">Date</dt>
              <Dot icon={CalendarDays} size="size-9" tone="bg-leaf-100 text-brand-700" />
              <dd className="text-ink-900 first-letter:uppercase">{longDate(m.desiredDate)}</dd>
            </div>
          )}
          {m.frequency && m.frequency !== "ponctuelle" && (
            <div className="flex items-center gap-3">
              <dt className="sr-only">Fréquence</dt>
              <Dot icon={Repeat} size="size-9" tone="bg-leaf-100 text-brand-700" />
              <dd className="text-ink-900 first-letter:uppercase">{m.frequency}</dd>
            </div>
          )}
          {m.need && (
            <div>
              <dt className="sr-only">Besoin du client</dt>
              <dd className="rounded-2xl bg-paper p-3.5 leading-relaxed text-ink-900/80">{m.need}</dd>
            </div>
          )}
        </dl>
        <button
          type="button"
          onClick={() => openExternal(mapsUrl)}
          className="pressable mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-brand-700/20 text-[0.92rem] font-semibold text-brand-700"
        >
          <Route className="size-4" aria-hidden="true" />
          Itinéraire
        </button>
      </section>

      <Alert>{actions.error || tripError || gpsError}</Alert>

      {hasActions && (
        <div className="flex flex-col gap-3">
          {m.needsResponse && (
            <div className="grid grid-cols-[1fr_1.6fr] gap-3">
              <Button variant="outline" loading={actions.busy === order.id} onClick={() => actions.refuse(order.id)} icon={X} iconAnim="">
                Refuser
              </Button>
              <Button variant="solid" loading={actions.busy === order.id} onClick={() => actions.accept(order.id)} icon={Check} iconAnim="icon-draw">
                Accepter
              </Button>
            </div>
          )}
          {canStart && (
            <Button variant="solid" onClick={() => tripCall(() => api.startTrip(order.id), "Bonne route ! Le client est prévenu.")} loading={busy} icon={Navigation} iconAnim="icon-fly">
              Je pars chez le client
            </Button>
          )}
          {tripActive && (
            <Button variant="solid" onClick={() => tripCall(() => api.tripArrived(order.id), "Arrivée enregistrée.")} loading={busy} icon={Check} iconAnim="icon-draw">
              Je suis arrivé
            </Button>
          )}
          {m.canComplete && !tripActive && (
            <Button variant="accent" loading={actions.busy === order.id} onClick={() => actions.complete(order.id)} icon={Flag} iconAnim="icon-wiggle">
              Terminer la mission
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export default function MissionPage() {
  return (
    <>
      <Header back="/pro/missions/" title="Mission" narrow />
      <Screen narrow>
        <Suspense fallback={<Skeleton rows={4} />}>
          <MissionDetail />
        </Suspense>
      </Screen>
    </>
  );
}
