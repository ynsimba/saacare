import SpaceShell from "@/components/layout/SpaceShell";

export const metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }) {
  return <SpaceShell roles={["prestataire"]}>{children}</SpaceShell>;
}
