"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, Briefcase, CheckCheck, ChevronRight, ClipboardList, Inbox, ShieldCheck, Star, Wallet } from "lucide-react";
import Guard from "@/components/Guard";
import { Alert, Content, Hero, Reveal, Segmented, Skeleton } from "@/components/ui";
import { notificationsFor } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { timeAgo, appLink } from "@/lib/format";
import { tap } from "@/lib/native";

const TYPES = {
  mission_offer: { icon: Briefcase, tone: "bg-flame-100 text-flame-500" },
  mission: { icon: Briefcase, tone: "bg-leaf-100 text-brand-700" },
  order: { icon: ClipboardList, tone: "bg-leaf-100 text-brand-700" },
  payout: { icon: Wallet, tone: "bg-leaf-100 text-brand-700" },
  payment: { icon: Wallet, tone: "bg-leaf-100 text-brand-700" },
  review: { icon: Star, tone: "bg-[#fdf6dc] text-[#9a7300]" },
  review_request: { icon: Star, tone: "bg-[#fdf6dc] text-[#9a7300]" },
  account: { icon: ShieldCheck, tone: "bg-leaf-100 text-brand-700" },
  provider: { icon: ShieldCheck, tone: "bg-leaf-100 text-brand-700" },
  lead: { icon: Inbox, tone: "bg-leaf-100 text-brand-700" },
};
const DEFAULT_TYPE = { icon: Bell, tone: "bg-leaf-100 text-brand-700" };

/** Anciennes alertes : retire les emojis et convertit les étoiles en note. */
function cleanTitle(title = "") {
  return title
    .replace(/(★+)/g, (m) => `${m.length}/5`)
    .replace(/\p{Extended_Pictographic}️?/gu, "")
    .trim();
}

function dayGroup(iso) {
  const d = new Date(iso);
  const today = new Date();
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(today) - start(d)) / 86400000);
  if (diff <= 0) return "Aujourd’hui";
  if (diff === 1) return "Hier";
  if (diff < 7) return "Cette semaine";
  return "Plus tôt";
}

/** Une alerte : pastille du type, titre, extrait et ancienneté. Non lue = point orange et titre appuyé. */
function NotificationRow({ n, to, onOpen }) {
  const t = TYPES[n.type] || DEFAULT_TYPE;
  const Icon = t.icon;
  const unread = !n.readAt;
  const body = (
    <>
      <span className={`relative grid size-11 shrink-0 place-items-center rounded-full lg:size-9 ${t.tone}`}>
        <Icon className="size-5 lg:size-4" strokeWidth={2.1} aria-hidden="true" />
        {unread && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-white bg-flame-500" aria-hidden="true" />}
      </span>
      {/* Mobile : titre puis extrait. Bureau : une ligne, titre | extrait | ancienneté. */}
      <span className="min-w-0 flex-1 lg:flex lg:items-center lg:gap-6">
        <span className="flex items-start justify-between gap-3 lg:w-[32%] lg:shrink-0">
          <span className={`min-w-0 text-[0.93rem] leading-snug lg:truncate ${unread ? "font-bold text-brand-900" : "font-semibold text-ink-900/70"}`}>
            {unread && <span className="sr-only">Non lue : </span>}
            {cleanTitle(n.title)}
          </span>
          <span className="shrink-0 pt-0.5 text-[0.72rem] text-ink-600 lg:hidden">{timeAgo(n.createdAt)}</span>
        </span>
        {n.body && <span className="mt-0.5 line-clamp-2 block text-[0.84rem] leading-snug text-ink-600 lg:mt-0 lg:line-clamp-1 lg:min-w-0 lg:flex-1">{n.body}</span>}
        <span className="hidden w-24 shrink-0 text-right text-[0.78rem] text-ink-600 lg:block">{timeAgo(n.createdAt)}</span>
      </span>
      {to && <ChevronRight className="mt-3 size-4 shrink-0 text-ink-900/30 lg:mt-0" aria-hidden="true" />}
    </>
  );
  const cls = `flex w-full items-start gap-3 px-4 py-4 text-left lg:items-center lg:px-5 lg:py-3 lg:transition-colors lg:hover:bg-leaf-50/60 ${unread ? "bg-white" : "bg-white/60"}`;
  return to ? (
    <button
      type="button"
      onClick={() => {
        tap();
        onOpen();
      }}
      className={`pressable ${cls}`}
    >
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function List() {
  const { user } = useSession();
  const router = useRouter();
  const pro = user.role === "prestataire";
  const feed = notificationsFor(user.role);
  const { data, error, loading, reload } = useLoad(() => feed.list());
  const [filter, setFilter] = useState("all");
  const [marking, setMarking] = useState(false);
  const all = data?.items || [];
  const unreadCount = data?.unread ?? all.filter((n) => !n.readAt).length;
  const items = filter === "unread" ? all.filter((n) => !n.readAt) : all;

  const groups = [];
  for (const n of items) {
    const g = dayGroup(n.createdAt);
    const last = groups.at(-1);
    if (last?.label === g) last.items.push(n);
    else groups.push({ label: g, items: [n] });
  }

  const readAll = async () => {
    tap();
    setMarking(true);
    try {
      await feed.readAll();
      await reload({ silent: true });
    } catch {
      /* ignore */
    } finally {
      setMarking(false);
    }
  };

  const emptyText =
    filter === "unread"
      ? "Vous avez consulté toutes vos alertes."
      : `Vous serez prévenu ici de chaque étape de vos ${pro ? "missions et paiements" : user.role === "admin" ? "commandes, candidatures et versements" : "commandes"}.`;

  return (
    <>
      <Hero title="Alertes" subtitle={unreadCount > 0 ? `${unreadCount} non lue${unreadCount > 1 ? "s" : ""}` : "Vous êtes à jour."} user={user} />
      <Content>
        <div className="flex flex-col gap-5">
          {/* Bureau : onglets et bande « non lues » sur une seule ligne. */}
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <div className="lg:w-80 lg:shrink-0">
            <Segmented
              value={filter}
              onChange={setFilter}
              items={[
                { value: "all", label: "Toutes" },
                { value: "unread", label: "Non lues", count: unreadCount },
              ]}
            />
          </div>
          {unreadCount > 0 && (
            <div className="-mt-1 flex items-center justify-between gap-3 rounded-2xl bg-leaf-100 py-2 pl-4 pr-2 lg:mt-0 lg:gap-5">
              <span className="flex items-center gap-2 text-[0.84rem] font-semibold text-brand-800">
                <span className="size-2 rounded-full bg-flame-500" aria-hidden="true" />
                {unreadCount} alerte{unreadCount > 1 ? "s" : ""} non lue{unreadCount > 1 ? "s" : ""}
              </span>
              <button
                type="button"
                onClick={readAll}
                disabled={marking}
                className="pressable inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[0.8rem] font-semibold text-brand-700 shadow-card disabled:opacity-50"
              >
                <CheckCheck className="size-4" aria-hidden="true" />
                Tout marquer lu
              </button>
            </div>
          )}
          </div>
          <Alert>{error}</Alert>

          {loading ? (
            <Skeleton rows={4} />
          ) : items.length ? (
            <div key={filter} className="flex flex-col gap-6">
              {groups.map((g, gi) => (
                <Reveal as="section" key={g.label} delay={gi * 80} aria-label={g.label}>
                  <h2 className="mb-2 px-1 text-[0.9rem] font-bold text-brand-900">{g.label}</h2>
                  <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] shadow-card lg:rounded-2xl lg:border lg:border-ink-900/[0.06] lg:shadow-none">
                    {g.items.map((n) => {
                      const to = appLink(n.link, user.role);
                      return (
                        <li key={n.id}>
                          <NotificationRow n={n} to={to} onOpen={() => router.push(to)} />
                        </li>
                      );
                    })}
                  </ul>
                </Reveal>
              ))}
            </div>
          ) : (
            <Reveal className="rounded-[2rem] bg-white px-6 py-9 text-center shadow-card">
              <span className="relative mx-auto grid size-20 place-items-center" aria-hidden="true">
                <span className="absolute inset-0 rounded-full bg-leaf-100" />
                <span className="hero-bg relative grid size-11 place-items-center rounded-full text-white">
                  {filter === "unread" ? <CheckCheck className="size-5" strokeWidth={2.2} /> : <BellRing className="icon-wiggle size-5" strokeWidth={2.2} />}
                </span>
              </span>
              <h2 className="mt-4 text-[1.1rem] font-bold text-brand-900">{filter === "unread" ? "Tout est lu" : "Aucune alerte"}</h2>
              <p className="mx-auto mt-1.5 max-w-xs text-[0.88rem] text-ink-600">{emptyText}</p>
            </Reveal>
          )}
        </div>
      </Content>
    </>
  );
}

export default function Notifications() {
  return (
    <Guard>
      <List />
    </Guard>
  );
}
