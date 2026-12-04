import Guard from "@/components/Guard";

export default function ProLayout({ children }) {
  return <Guard role="prestataire">{children}</Guard>;
}
