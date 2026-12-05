/** Décor d'angle des cartes (copie de mobile/src/components/MissionCard.jsx). */
export function CornerSwoosh() {
  return (
    <svg className="pointer-events-none absolute -bottom-px -right-px h-14 w-28" viewBox="0 0 112 56" aria-hidden="true">
      <path d="M112 6 C 92 36, 58 52, 18 56 L112 56 Z" fill="#e3f5e9" />
      <path d="M112 22 C 98 40, 76 52, 52 56 L112 56 Z" fill="#c9eed4" />
    </svg>
  );
}
