import { Hourglass } from "lucide-react";
import { Empty } from "./ui";

export default function PendingApproval({ status }) {
  const text =
    status === "rejected"
      ? "Votre dossier n’a pas été retenu. Contactez le support SaaCare pour en savoir plus."
      : status === "suspended" || status === "banned"
        ? "Votre compte prestataire est désactivé. Contactez le support SaaCare."
        : "Notre équipe vérifie votre dossier (identité, références, entretien). Vous recevrez une notification dès sa validation.";
  return (
    <Empty icon={Hourglass} title={status === "pending" || !status ? "Dossier en cours de validation" : "Compte inactif"}>
      {text}
    </Empty>
  );
}
