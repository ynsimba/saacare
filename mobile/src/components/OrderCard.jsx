import { Ticket, statusText } from "./MissionCard";
import { domainOf, ORDER_STATUS } from "@/lib/format";

/** Carte commande (client et administration), au format « billet » des missions. */
export default function OrderCard({ order, href, person }) {
  const d = domainOf(order.domain, order.domain);
  const st = ORDER_STATUS[order.status] || { label: order.status };
  return (
    <Ticket
      icon={d.icon}
      title={order.metier || d.name}
      date={order.desiredDate}
      place={order.commune}
      person={person ?? (order.provider?.fullName || "Prestataire à venir")}
      status={{ label: st.label, text: statusText(order.status) }}
      amount={order.amount}
      href={href}
    />
  );
}
