"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Briefcase, CheckCheck, ChevronRight, ClipboardList, Inbox, ShieldCheck, Star, Wallet } from "lucide-react";
import Guard from "@/components/Guard";
import { Alert, Card, Content, Empty, Hero, Segmented, Skeleton } from "@/components/ui";
import { notificationsFor } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { timeAgo, appLink } from "@/lib/format";

/** Traduit les liens du site web vers les écrans de l'application. */

const TYPES = {
  mission_offer: { icon: Briefcase, tone: "bg-flame-100 text-flame-500" },
  mission: { icon: Briefcase, tone: "bg-leaf-100 text-brand-700" },
  order: { icon: ClipboardList, tone: "bg-leaf-100 text-brand-700" },
  payout: { icon: Wallet, tone: "bg-leaf-100 text-brand-700" },
  payment: { icon: Wallet, tone: "bg-leaf-100 text-brand-700" },
  review: { icon: Star, tone: "bg-[#fdf6dc] text-[#b98a00]" },
  review_request: { icon: Star, tone: "bg-[#fdf6dc] text-[#b98a00]" },
  account: { icon: ShieldCheck, tone: "bg-leaf-100 text-brand-700" },
  provider: { icon: ShieldCheck, tone: "bg-leaf-100 text-brand-700" },
  lead: { icon: Inbox, tone: "bg-leaf-100 text-brand-700" },
};
const DEFAULT_TYPE = { icon: Bell, tone: "bg-leaf-100 text-brand-700" };

/** Anciennes alertes : retire les emojis et convertit les étoiles en note. */
function cleanTitle(title = "") {
  return title
    .replace(/(★+)/g, (m) => `${m.length}/5`)
    .replace(/\p{Extended_Pictographic}\uFE0F?/gu, "")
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

function NotificationItem({ n, to, onOpen }) {
  const t = TYPES[n.type] || DEFAULT_TYPE;
  const Icon = t.icon;
  const unread = !n.readAt;
  return (
    <Card
      onClick={to ? onOpen : undefined}
      className={`flex h-full items-start gap-3.5 transition-shadow hover:shadow-lg ${unread ? "" : "bg-white/70 shadow-none ring-1 ring-ink-900/[0.06]"}`}
    >
      <span className={`relative grid size-12 shrink-0 place-items-center rounded-2xl ${t.tone}`}>
        <Icon className="size-5.5" strokeWidth={2} aria-hidden="true" />
        {unread && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-white bg-flame-500" aria-label="Non lue" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-3">
          <span className={`min-w-0 leading-snug ${unread ? "font-extrabold" : "font-bold text-ink-900/80"}`}>{cleanTitle(n.title)}</span>
          <span className="shrink-0 pt-0.5 text-xs font-medium text-ink-600">{timeAgo(n.createdAt)}</span>
        </span>
        {n.body && <span className="mt-1 line-clamp-2 block text-sm leading-relaxed text-ink-600">{n.body}</span>}
      </span>
      {to && <ChevronRight className="mt-3.5 size-4 shrink-0 text-ink-900/30" aria-hidden="true" />}
    </Card>
  );
}

function List() {
  const { user } = useSession();
  const router = useRouter();
  const pro = user.role === "prestataire";
  const feed = notificationsFor(user.role);
  const { data, error, loading, reload } = useLoad(() => feed.list());
  const [filter, setFilter] = useState("all");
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
    try {
      await feed.readAll();
      await reload({ silent: true });
    } catch {
      /* ignore */
    }
  };

  return (
    <>
      <Hero title="Alertes" subtitle={unreadCount > 0 ? `${unreadCount} non lue${unreadCount > 1 ? "s" : ""}` : "Vous êtes à jour."} user={user} />
      <Content>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="w-full sm:w-72">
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
            <button
              type="button"
              onClick={readAll}
              className="pressable ml-auto inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-700 shadow-card hover:bg-leaf-50"
            >
              <CheckCheck className="size-4" aria-hidden="true" /> Tout marquer comme lu
            </button>
          )}
        </div>
        <Alert>{error}</Alert>
        {loading ? (
          <Skeleton rows={4} />
        ) : items.length ? (
          <div className="flex flex-col gap-7">
            {groups.map((g) => (
              <section key={g.label}>
                <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-ink-600">{g.label}</h2>
                <ul className="flex flex-col gap-3">
                  {g.items.map((n) => {
                    const to = appLink(n.link, user.role);
                    return (
                      <li key={n.id}>
                        <NotificationItem n={n} to={to} onOpen={() => router.push(to)} />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <Empty icon={Bell} title={filter === "unread" ? "Tout est lu" : "Aucune alerte"}>
            {filter === "unread"
              ? "Vous avez consulté toutes vos alertes."
              : `Vous serez prévenu ici de chaque étape de vos ${pro ? "missions et paiements" : user.role === "admin" ? "commandes, candidatures et versements" : "commandes"}.`}
          </Empty>
        )}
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
