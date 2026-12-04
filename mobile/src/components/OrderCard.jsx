import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge, IconTile } from "./ui";
import { CornerSwoosh, Meta } from "./MissionCard";
import { domainOf, ORDER_STATUS } from "@/lib/format";
import { tap } from "@/lib/native";

/** Carte commande (client et administration), même gabarit que les missions. */
export default function OrderCard({ order, href, person }) {
  const d = domainOf(order.domain, order.domain);
  const st = ORDER_STATUS[order.status] || { label: order.status, tone: "bg-ink-900/[0.07]" };
  return (
    <Link href={href} onClick={() => tap()} className="pressable relative block overflow-hidden rounded-[1.6rem] bg-white p-4 shadow-card lg:p-5">
      <CornerSwoosh />
      <div className="relative flex items-center gap-4">
        <IconTile icon={d.icon} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-[1.15rem] font-extrabold tracking-tight">{order.metier || d.name}</h3>
            <Badge tone={st.tone}>{st.label}</Badge>
          </div>
          <Meta commune={order.commune} date={order.desiredDate} person={person ?? (order.provider?.fullName || "Prestataire à venir")} amount={order.amount} />
        </div>
        <ChevronRight className="size-5 shrink-0 text-ink-900/35" aria-hidden="true" />
      </div>
    </Link>
  );
}
