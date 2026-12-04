"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Ban, CalendarDays, CheckCircle2, MapPin, MessageCircle, Navigation, PartyPopper, Phone, Star } from "lucide-react";
import { Alert, Badge, Button, Card, Field, Header, Screen, Sheet, Skeleton, Stars, IconTile } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { domainOf, ORDER_STATUS, cdf, initials, longDate, timeAgo } from "@/lib/format";
import { openExternal, success } from "@/lib/native";

const STEPS = [
  { key: "created", label: "Commande envoyée" },
  { key: "assigned", label: "Prestataire confirmé" },
  { key: "started", label: "Intervention en cours" },
  { key: "done", label: "Mission terminée" },
];

function stepIndex(status) {
  if (status === "terminee") return 3;
  if (status === "en_cours") return 2;
  if (["confirmee", "programmee"].includes(status)) return 1;
  return 0;
}

function OrderDetail() {
  const params = useSearchParams();
  const id = params.get("id");
  const isNew = params.get("new") === "1";
  const { data, setData, error, loading, reload } = useLoad(() => api.clientOrder(id), [id]);
  const [tracking, setTracking] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState(isNew ? "Commande envoyée ! Nous vous prévenons dès qu’un prestataire la confirme." : "");

  const order = data?.item;

  // Suivi du trajet en direct tant que le prestataire est en route.
  useEffect(() => {
    if (!order || !["confirmee", "programmee", "en_cours"].includes(order.status)) return;
    let stop = false;
    const pull = async () => {
      try {
        const res = await api.orderTracking(order.id);
        if (!stop) setTracking(res);
      } catch {
        /* suivi indisponible */
      }
    };
    pull();
    const t = setInterval(pull, 8000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [order?.id, order?.status]);

  if (loading) return <Skeleton rows={4} />;
  if (error || !order) return <Alert>{error || "Commande introuvable."}</Alert>;

  const d = domainOf(order.domain, order.domain);
  const st = ORDER_STATUS[order.status] || { label: order.status };
  const step = stepIndex(order.status);
  const trip = tracking?.trip || order.trip;
  const phone = order.provider?.phone;

  const cancel = async () => {
    if (!window.confirm("Annuler cette commande ?")) return;
    setBusy(true);
    setActionError("");
    try {
      const res = await api.cancelOrder(order.id);
      setData({ item: res.item ?? { ...order, status: "annulee", canCancel: false } });
      setNotice("Commande annulée.");
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sendReview = async () => {
    setBusy(true);
    setActionError("");
    try {
      await api.reviewOrder(order.id, { rating, body: body.trim() || undefined });
      success();
      setReviewOpen(false);
      setNotice("Merci ! Votre avis aide toute la communauté SaaCare.");
      await reload({ silent: true });
    } catch (err) {
      setActionError(err.message);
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

      <Card className="flex items-center gap-3">
        <IconTile icon={d.icon} />
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs font-bold text-ink-900/45">{order.reference}</p>
          <p className="truncate text-lg font-extrabold">{order.metier || d.name}</p>
          <Badge tone={st.tone}>{st.label}</Badge>
        </div>
      </Card>

      {order.status !== "annulee" && (
        <Card>
          <ol className="flex flex-col gap-3">
            {STEPS.map((s, i) => (
              <li key={s.key} className="flex items-center gap-3">
                <span className={`grid size-7 place-items-center rounded-full text-xs font-bold ${i <= step ? "bg-teal-800 text-white" : "bg-ink-900/8 text-ink-900/40"}`}>
                  {i < step || order.status === "terminee" ? <CheckCircle2 className="size-4" aria-hidden="true" /> : i + 1}
                </span>
                <span className={`text-sm ${i <= step ? "font-bold" : "text-ink-900/45"}`}>{s.label}</span>
                {i === 3 && order.completedAt && <span className="ml-auto text-xs text-ink-900/45">{timeAgo(order.completedAt)}</span>}
              </li>
            ))}
          </ol>
        </Card>
      )}

      {trip?.status === "en_route" && (
        <Card className="flex items-center gap-3 bg-teal-800 text-white">
          <span className="relative grid size-11 place-items-center rounded-full bg-white/15">
            <Navigation className="size-5" aria-hidden="true" />
            <span className="absolute right-0 top-0 size-3 animate-ping rounded-full bg-gold-500" aria-hidden="true" />
          </span>
          <div>
            <p className="font-bold">Votre prestataire est en route</p>
            <p className="text-sm text-white/70">
              {trip.route?.etaSeconds != null ? `Arrivée estimée dans ~${Math.max(1, Math.round(trip.route.etaSeconds / 60))} min` : "Position mise à jour en direct"}
              {trip.route?.distanceMeters != null ? ` · ${(trip.route.distanceMeters / 1000).toFixed(1)} km` : ""}
            </p>
          </div>
        </Card>
      )}
      {trip?.status === "arrive" && order.status !== "terminee" && <Alert tone="info">Votre prestataire est arrivé à l’adresse indiquée.</Alert>}

      <Card>
        <p className="mb-3 text-sm font-bold uppercase tracking-wide text-ink-900/45">Prestataire</p>
        {order.provider ? (
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-full bg-teal-50 font-bold text-teal-800">{initials(order.provider.fullName || "")}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{order.provider.fullName}</p>
              <p className="flex items-center gap-1 text-sm text-ink-900/55">
                {order.provider.metier}
                {order.provider.rating > 0 && (
                  <>
                    {" · "}
                    <Star className="size-3.5 fill-gold-500 text-gold-500" aria-hidden="true" /> {Number(order.provider.rating).toFixed(1)}
                  </>
                )}
              </p>
            </div>
            {phone && (
              <div className="flex gap-2">
                <button type="button" onClick={() => openExternal(`tel:${phone}`)} className="pressable grid size-11 place-items-center rounded-full bg-teal-800 text-white" aria-label="Appeler">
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
        ) : (
          <p className="text-sm text-ink-900/55">Nous recherchons le meilleur prestataire disponible pour vous.</p>
        )}
      </Card>

      <Card>
        <dl className="flex flex-col gap-3 text-sm">
          <div className="flex gap-3">
            <dt className="sr-only">Lieu</dt>
            <MapPin className="size-4 shrink-0 text-ink-900/40" aria-hidden="true" />
            <dd>{[order.address, order.commune].filter(Boolean).join(", ")}</dd>
          </div>
          {order.desiredDate && (
            <div className="flex gap-3">
              <dt className="sr-only">Date</dt>
              <CalendarDays className="size-4 shrink-0 text-ink-900/40" aria-hidden="true" />
              <dd className="first-letter:uppercase">{longDate(order.desiredDate)}</dd>
            </div>
          )}
          <div className="rounded-2xl bg-paper p-3 text-ink-900/75">{order.need}</div>
          <div className="flex items-center justify-between border-t border-ink-900/8 pt-3">
            <dt className="font-semibold">Montant</dt>
            <dd className="text-lg font-extrabold">{order.amount ? cdf(order.amount) : "Sur devis"}</dd>
          </div>
        </dl>
      </Card>

      {order.review && (
        <Card>
          <p className="mb-2 text-sm font-bold uppercase tracking-wide text-ink-900/45">Votre avis</p>
          <Stars value={order.review.rating} />
          {order.review.body && <p className="mt-2 text-sm text-ink-900/70">{order.review.body}</p>}
        </Card>
      )}

      <Alert>{actionError && !reviewOpen ? actionError : ""}</Alert>
      {order.canReview && (
        <Button variant="accent" onClick={() => setReviewOpen(true)}>
          <Star className="size-5" aria-hidden="true" />
          Noter le prestataire
        </Button>
      )}
      {order.canCancel && (
        <Button variant="danger" onClick={cancel} loading={busy}>
          <Ban className="size-4" aria-hidden="true" />
          Annuler la commande
        </Button>
      )}

      <Sheet open={reviewOpen} onClose={() => setReviewOpen(false)} title={`Comment s’est passée la mission ?`}>
        <div className="flex flex-col items-center gap-4">
          <p className="text-sm text-ink-900/60">Votre note pour {order.provider?.fullName || "le prestataire"}</p>
          <Stars value={rating} onChange={setRating} size="size-9" />
          <Field
            className="w-full"
            label="Un mot sur la prestation (facultatif)"
            as="textarea"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Ponctualité, qualité du travail, amabilité…"
          />
          <Alert>{actionError}</Alert>
          <Button variant="accent" onClick={sendReview} loading={busy}>
            Publier mon avis
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

export default function OrderPage() {
  return (
    <>
      <Header back="/client/commandes/" title="Ma commande" narrow />
      <Screen narrow>
        <Suspense fallback={<Skeleton rows={4} />}>
          <OrderDetail />
        </Suspense>
      </Screen>
    </>
  );
}
