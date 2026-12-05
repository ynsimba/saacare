"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Ban, CalendarDays, Check, MapPin, MessageCircle, Navigation, PartyPopper, Phone, Send, Sparkles, Star } from "lucide-react";
import { Alert, Badge, Button, Dot, Field, Header, Screen, Sheet, Skeleton, Stars } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { domainOf, ORDER_STATUS, cdf, initials, longDate, timeAgo } from "@/lib/format";
import { openExternal, success, tap } from "@/lib/native";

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
  const DomainIcon = d.icon;
  // Commande proposée à un prestataire choisi : on attend sa réponse (étape 2 en cours).
  const waiting = order.status === "proposee" && Boolean(order.provider);
  const st = waiting ? { label: "En attente" } : ORDER_STATUS[order.status] || { label: order.status };
  const step = waiting ? 1 : stepIndex(order.status);
  const steps = STEPS.map((s, i) => (i === 1 && waiting ? { ...s, label: "Réponse du prestataire" } : s));
  const stepHint = waiting
    ? `${order.provider.fullName || "Le prestataire"} a reçu votre demande. Vous êtes prévenu dès qu’il l’accepte.`
    : ["Nous étudions votre demande et sélectionnons un profil vérifié.", "Votre prestataire est confirmé pour l’intervention.", "L’intervention est en cours.", "La mission est terminée. Merci de votre confiance."][step];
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

      {/* Résumé : service, référence, statut et montant. */}
      <section className="hero-shell relative overflow-hidden rounded-[2rem] p-5 text-white">
        <div className="flex items-center gap-3.5">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/20">
            <DomainIcon className="size-6" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[1.2rem] font-bold leading-tight">{order.metier || d.name}</h2>
            <p className="mt-0.5 text-[0.8rem] font-medium text-white/70">Réf. {order.reference}</p>
          </div>
          <Badge tone={order.status === "annulee" ? "bg-coral-100 text-coral-800" : "bg-white/15 text-white ring-1 ring-white/25"}>{st.label}</Badge>
        </div>
        <div className="mt-5 border-t border-white/15 pt-4">
          <p className="text-[0.82rem] text-white/75">Montant de la prestation</p>
          <p className={`mt-1 text-[2rem] font-extrabold leading-none tracking-tight tabular-nums ${order.status === "annulee" ? "text-white/50 line-through" : ""}`}>
            {order.amount ? cdf(order.amount) : "Sur devis"}
          </p>
          {!order.amount && <p className="mt-2 text-[0.75rem] text-leaf-200">SaaCare vous communique le prix avant l’intervention.</p>}
        </div>
      </section>

      {/* Suivi : frise verticale, l'étape en cours pulse. */}
      {order.status !== "annulee" && (
        <section aria-label="Suivi de la commande" className="rounded-[2rem] bg-white p-5 shadow-card">
          <ol className="relative flex flex-col gap-5">
            <span className="absolute bottom-3 left-[0.9rem] top-3 w-0.5 rounded-full bg-ink-900/[0.07]" aria-hidden="true" />
            <span
              className="hero-bg absolute left-[0.9rem] top-3 w-0.5 rounded-full transition-[height] duration-1000"
              style={{ height: `calc((100% - 1.5rem) * ${(order.status === "terminee" ? 3 : step) / (STEPS.length - 1)})` }}
              aria-hidden="true"
            />
            {steps.map((s, i) => {
              const done = i < step || order.status === "terminee";
              const current = i === step && !done;
              return (
                <li key={s.key} className="relative flex items-center gap-3.5" aria-current={current ? "step" : undefined}>
                  <span
                    className={`relative grid size-[1.95rem] shrink-0 place-items-center rounded-full ${
                      done ? "bg-brand-700 text-white" : current ? "bg-leaf-500 text-white ring-[6px] ring-leaf-500/20" : "border-2 border-ink-900/10 bg-white"
                    }`}
                  >
                    {done && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
                    {current && <span className="live-dot size-2.5 rounded-full bg-white text-white" aria-hidden="true" />}
                  </span>
                  <span className={`text-[0.95rem] ${done || current ? "font-semibold text-ink-900" : "text-ink-900/55"}`}>{s.label}</span>
                  {i === 3 && order.completedAt && <span className="ml-auto text-xs text-ink-600">{timeAgo(order.completedAt)}</span>}
                </li>
              );
            })}
          </ol>
          <p className="mt-5 rounded-2xl bg-paper p-3 text-[0.85rem] leading-snug text-ink-600">{stepHint}</p>
        </section>
      )}

      {trip?.status === "en_route" && (
        <section className="flex items-center gap-3.5 rounded-[2rem] bg-leaf-100 p-5">
          <span className="hero-shell relative grid size-12 shrink-0 place-items-center rounded-full text-white">
            <Navigation className="icon-fly size-5" aria-hidden="true" />
            <span className="absolute right-0.5 top-0.5 size-2.5 rounded-full bg-flame-500" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-bold text-brand-900">Votre prestataire est en route</p>
            <p className="text-sm text-brand-800/80">
              {trip.route?.etaSeconds != null ? `Arrivée estimée dans ~${Math.max(1, Math.round(trip.route.etaSeconds / 60))} min` : "Position mise à jour en direct"}
              {trip.route?.distanceMeters != null ? `, ${(trip.route.distanceMeters / 1000).toFixed(1)} km` : ""}
            </p>
          </div>
        </section>
      )}
      {trip?.status === "arrive" && order.status !== "terminee" && <Alert tone="info">Votre prestataire est arrivé à l’adresse indiquée.</Alert>}

      {/* Prestataire */}
      <h2 className="-mb-1 mt-2 px-1 text-[1.05rem] font-bold text-brand-900">Votre prestataire</h2>
      <section aria-label="Prestataire" className="rounded-[2rem] bg-white p-4 pr-5 shadow-card">
        <div className="flex items-center gap-3.5">
        {order.provider ? (
          <>
            {order.provider.photo ? <img src={order.provider.photo} alt="" className="size-12 shrink-0 rounded-full object-cover" /> : <span className="hero-shell grid size-12 shrink-0 place-items-center rounded-full font-bold text-white">{initials(order.provider.fullName || "")}</span>}
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold text-ink-900">{order.provider.fullName}</p>
              <p className="flex items-center gap-1 text-sm text-ink-600">
                <span className="truncate">{order.provider.metier}</span>
                {order.provider.rating > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-ink-900">
                    <Star className="ml-1 size-3.5 fill-sun-400 text-sun-400" aria-hidden="true" />
                    {Number(order.provider.rating).toFixed(1)}
                  </span>
                )}
              </p>
            </div>
            {phone && (
              <div className="flex shrink-0 gap-2">
                <button type="button" onClick={() => openExternal(`tel:${phone}`)} className="group btn-primary pressable grid size-11 place-items-center rounded-full text-white" aria-label="Appeler">
                  <Phone className="icon-wiggle size-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => openExternal(`https://wa.me/${phone.replace(/[^\d]/g, "")}`)}
                  className="pressable grid size-11 place-items-center rounded-full bg-[#25D366] text-white"
                  aria-label="WhatsApp"
                >
                  <MessageCircle className="size-5" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-leaf-100 text-brand-700">
              <Sparkles className="icon-beat size-5" aria-hidden="true" />
            </span>
            <p className="min-w-0 text-[0.9rem] leading-snug">
              <span className="block font-semibold text-ink-900">SaaCare sélectionne votre prestataire</span>
              <span className="block text-ink-600">Vous serez prévenu dès qu’un profil vérifié est confirmé.</span>
            </p>
          </>
        )}
        </div>
        {order.provider && (
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-ink-900/[0.06] pt-3">
            <span className={`inline-flex items-center gap-1.5 text-[0.78rem] font-semibold ${waiting ? "text-flame-500" : "text-brand-700"}`}>
              <span className={`size-2 rounded-full ${waiting ? "bg-flame-500" : "bg-leaf-500"}`} aria-hidden="true" />
              {waiting ? "En attente de sa réponse" : phone ? "Joignable directement" : "Confirmé"}
            </span>
            <Link href={`/client/prestataire/?id=${order.provider.id}`} onClick={() => tap()} className="text-[0.82rem] font-semibold text-brand-700">
              Voir sa fiche
            </Link>
          </div>
        )}
      </section>

      {/* Détails de la demande */}
      <h2 className="-mb-1 mt-2 px-1 text-[1.05rem] font-bold text-brand-900">Votre demande</h2>
      <section aria-label="Détails" className="rounded-[2rem] bg-white p-5 shadow-card">
        <dl className="flex flex-col gap-3.5 text-[0.9rem]">
          <div className="flex items-center gap-3">
            <dt className="sr-only">Lieu</dt>
            <Dot icon={MapPin} size="size-9" tone="bg-leaf-100 text-brand-700" />
            <dd className="min-w-0 text-ink-900">{[order.address, order.commune].filter(Boolean).join(", ")}</dd>
          </div>
          {order.desiredDate && (
            <div className="flex items-center gap-3">
              <dt className="sr-only">Date</dt>
              <Dot icon={CalendarDays} size="size-9" tone="bg-leaf-100 text-brand-700" />
              <dd className="text-ink-900 first-letter:uppercase">{longDate(order.desiredDate)}</dd>
            </div>
          )}
          <div>
            <dt className="sr-only">Besoin</dt>
            <dd className="rounded-2xl bg-paper p-3.5 leading-relaxed text-ink-900/80">{order.need}</dd>
          </div>
        </dl>
      </section>

      {order.review && (
        <section aria-label="Votre avis" className="rounded-[2rem] bg-white p-5 shadow-card">
          <h2 className="mb-2 font-bold text-brand-900">Votre avis</h2>
          <Stars value={order.review.rating} />
          {order.review.body && <p className="mt-2 text-sm text-ink-600">{order.review.body}</p>}
        </section>
      )}

      <Alert>{actionError && !reviewOpen ? actionError : ""}</Alert>
      {order.canReview && (
        <Button variant="solid" onClick={() => setReviewOpen(true)} icon={Star} iconAnim="icon-wiggle">
          Noter le prestataire
        </Button>
      )}
      {order.canCancel && (
        <Button variant="outline" className="!border-coral-800/20 !text-coral-800" onClick={cancel} loading={busy} icon={Ban} iconAnim="">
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
          <Button variant="solid" onClick={sendReview} loading={busy} icon={Send} iconAnim="icon-fly">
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
