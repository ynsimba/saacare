import Guard from "@/components/Guard";

export default function ClientLayout({ children }) {
  return <Guard role="client">{children}</Guard>;
}
