"use client";

import { Navigate } from "@/lib/router";

/** Les tarifs ne sont plus publiés : redirection vers le contact pour un devis. */
export default function Tarifs() {
  return <Navigate to="/contact" replace />;
}
