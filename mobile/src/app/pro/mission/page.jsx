"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, Check, Flag, MapPin, MessageCircle, Navigation, Phone, Wallet, X } from "lucide-react";
import { Alert, Badge, Button, Card, Header, Screen, Skeleton, IconTile } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useMissionActions } from "@/lib/missions";
import { domainOf, ORDER_STATUS, cdf, longDate } from "@/lib/format";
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
  const st = m.needsResponse ? { label: "Nouvelle offre", tone: "bg-gold-500 text-white" } : ORDER_STATUS[order.status] || { label: order.status };
  const phone = m.client?.phone;
  const dest = m.destination;
  const mapsUrl =
    dest?.latitude != null
      ? `https://www.google.com/maps/dir/?api=1&destination=${dest.latitude},${dest.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([m.address, order.commune, "Kinshasa"].filter(Boolean).join(", "))}`;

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
      <Alert tone="info">{notice}</Alert>
      <Card className="flex items-center gap-3">
        <IconTile icon={d.icon} />
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs font-bold text-ink-900/45">{order.reference}</p>
          <p className="truncate text-lg font-extrabold">{order.metier || d.name}</p>
          <Badge tone={st.tone}>{st.label}</Badge>
        </div>
      </Card>

      <Card className="flex items-center justify-between bg-teal-800 text-white">
        <span className="flex items-center gap-2 text-sm font-semibold text-white/75">
          <Wallet className="size-4" aria-hidden="true" /> Montant de la mission
        </span>
        <span className="text-xl font-extrabold">{m.amount ? cdf(m.amount) : "À fixer par SaaCare"}</span>
      </Card>

      <Card>
        <p className="mb-3 text-sm font-bold uppercase tracking-wide text-ink-900/45">Client</p>
        <div className="flex items-center justify-between gap-3">
          <p className="font-bold">{m.client?.fullName || "Client SaaCare"}</p>
          {phone && (
            <div className="flex gap-2">
              <button type="button" onClick={() => openExternal(`tel:${phone}`)} className="pressable grid size-11 place-items-center rounded-full bg-teal-800 text-white" aria-label="Appeler le client">
                <Phone className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => openExternal(`https://wa.me/${phone.replace(/[^\d]/g, "")}`)}
                className="pressable grid size-11 place-items-center rounded-full bg-[#25D366] text-white"
                aria-label="WhatsApp"
              >
                <MessageCircle className="size-5" />
              </button>
            </div>
          )}
        </div>
        <dl className="mt-4 flex flex-col gap-3 text-sm">
          <div className="flex items-start gap-3">
            <dt className="sr-only">Adresse</dt>
            <MapPin className="mt-0.5 size-4 shrink-0 text-ink-900/40" aria-hidden="true" />
            <dd className="flex-1">{[m.address, order.commune].filter(Boolean).join(", ")}</dd>
            <button type="button" onClick={() => openExternal(mapsUrl)} className="text-sm font-bold text-teal-700">
              Itinéraire
            </button>
          </div>
          {m.desiredDate && (
            <div className="flex gap-3">
              <dt className="sr-only">Date</dt>
              <CalendarDays className="size-4 shrink-0 text-ink-900/40" aria-hidden="true" />
              <dd className="first-letter:uppercase">{longDate(m.desiredDate)}</dd>
            </div>
          )}
          <div className="rounded-2xl bg-paper p-3 text-ink-900/75">{m.need}</div>
        </dl>
      </Card>

      {tripActive && (
        <Card className="flex items-center gap-3 bg-teal-50">
          <span className="relative grid size-11 place-items-center rounded-full bg-teal-800 text-white">
            <Navigation className="size-5" aria-hidden="true" />
            <span className="absolute right-0 top-0 size-3 animate-ping rounded-full bg-gold-500" aria-hidden="true" />
          </span>
          <p className="text-sm text-teal-900">
            <strong>Trajet en cours.</strong> Gardez cet écran ouvert : le client suit votre arrivée.
          </p>
        </Card>
      )}

      <Alert>{actions.error || tripError || gpsError}</Alert>

      <div className="flex flex-col gap-3">
        {m.needsResponse && (
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <Button variant="ghost" loading={actions.busy === order.id} onClick={() => actions.refuse(order.id)}>
              <X className="size-4" aria-hidden="true" /> Refuser
            </Button>
            <Button loading={actions.busy === order.id} onClick={() => actions.accept(order.id)}>
              <Check className="size-4" aria-hidden="true" /> Accepter la course
            </Button>
          </div>
        )}
        {!m.needsResponse && m.trackingAllowed && !tripActive && m.trip?.status !== "arrive" && order.status !== "terminee" && (
          <Button onClick={() => tripCall(() => api.startTrip(order.id), "Bonne route ! Le client est prévenu.")} loading={busy}>
            <Navigation className="size-4" aria-hidden="true" /> Je pars chez le client
          </Button>
        )}
        {tripActive && (
          <Button onClick={() => tripCall(() => api.tripArrived(order.id), "Arrivée enregistrée.")} loading={busy}>
            <Check className="size-4" aria-hidden="true" /> Je suis arrivé
          </Button>
        )}
        {m.canComplete && !tripActive && (
          <Button variant="accent" loading={actions.busy === order.id} onClick={() => actions.complete(order.id)}>
            <Flag className="size-4" aria-hidden="true" /> Terminer la mission
          </Button>
        )}
      </div>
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
