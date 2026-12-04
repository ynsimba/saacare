import { prisma } from "./db.js";
import { dateOnly, iso, num } from "./util.js";

const envInt = (key, fallback) => {
  const n = Number(process.env[key]);
  return Number.isFinite(n) && process.env[key] !== "" ? n : fallback;
};

/** Seuils du suivi GPS (mêmes valeurs par défaut que l'ancienne API). */
export const TRACKING = {
  trackableStatuses: ["confirmee", "programmee", "en_cours"],
  statusOnArrival: "en_cours",
  minInterval: envInt("TRACKING_MIN_INTERVAL", 8),
  minDistance: envInt("TRACKING_MIN_DISTANCE", 25),
  maxAccuracy: envInt("TRACKING_MAX_ACCURACY", 250),
  staleAfter: envInt("TRACKING_STALE_AFTER", 60),
  maxPoints: envInt("TRACKING_MAX_POINTS", 120),
  route: {
    refreshInterval: envInt("TRACKING_ROUTE_REFRESH", 45),
    refreshDistance: envInt("TRACKING_ROUTE_DISTANCE", 300),
    fallbackSpeedKmh: envInt("TRACKING_FALLBACK_SPEED", 18),
    timeoutMs: envInt("TRACKING_ROUTE_TIMEOUT", 6) * 1000,
  },
};

export const TRIP = { EN_ROUTE: "en_route", ARRIVE: "arrive", ANNULE: "annule" };

/* Géométrie -------------------------------------------------------------- */

export function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6_371_000;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const ROAD_FACTOR = 1.35;

function estimateRoute(fromLat, fromLng, toLat, toLng) {
  const distance = distanceMeters(fromLat, fromLng, toLat, toLng) * ROAD_FACTOR;
  const speed = Math.max(1, TRACKING.route.fallbackSpeedKmh) / 3.6;
  return { distanceMeters: Math.round(distance), etaSeconds: Math.round(distance / speed), source: "estimation" };
}

async function googleRoute(key, fromLat, fromLng, toLat, toLng) {
  try {
    const res = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST",
      signal: AbortSignal.timeout(TRACKING.route.timeoutMs),
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "routes.duration,routes.distanceMeters",
      },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: fromLat, longitude: fromLng } } },
        destination: { location: { latLng: { latitude: toLat, longitude: toLng } } },
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_AWARE",
        languageCode: "fr-FR",
        units: "METRIC",
      }),
    });
    if (!res.ok) return null;
    const route = (await res.json())?.routes?.[0];
    if (!route) return null;
    return {
      distanceMeters: Number(route.distanceMeters || 0),
      etaSeconds: Number(String(route.duration || "0s").replace(/s$/, "")),
      source: "google",
    };
  } catch {
    return null;
  }
}

/**
 * Recalcule l'itinéraire si nécessaire (intervalle ou déplacement suffisant)
 * et renvoie les champs à enregistrer sur le trajet, ou `{}`.
 */
export async function refreshRoute(trip, destLat, destLng) {
  const lat = num(trip.lastLatitude);
  const lng = num(trip.lastLongitude);
  if (lat === null || lng === null || destLat === null || destLng === null) return {};

  const fromLat = num(trip.routeFromLatitude);
  const fromLng = num(trip.routeFromLongitude);
  const computedAt = trip.routeComputedAt ? new Date(trip.routeComputedAt).getTime() : 0;
  const due =
    !computedAt ||
    fromLat === null ||
    (Date.now() - computedAt) / 1000 >= TRACKING.route.refreshInterval ||
    distanceMeters(fromLat, fromLng, lat, lng) >= TRACKING.route.refreshDistance;
  if (!due) return {};

  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  const route = (key && (await googleRoute(key, lat, lng, destLat, destLng))) || estimateRoute(lat, lng, destLat, destLng);
  return {
    distanceMeters: route.distanceMeters,
    etaSeconds: route.etaSeconds,
    routeSource: route.source,
    routeFromLatitude: lat,
    routeFromLongitude: lng,
    routeComputedAt: new Date(),
  };
}

/* Sérialisation ----------------------------------------------------------- */

const hasPosition = (t) => t.lastLatitude !== null && t.lastLongitude !== null;
const ageSeconds = (d) => (d ? Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 1000)) : null);

export function isTripStale(trip) {
  if (!trip.lastPositionAt) return true;
  return ageSeconds(trip.lastPositionAt) > TRACKING.staleAfter;
}

export function serializeDestination(order) {
  const latitude = num(order.latitude);
  const longitude = num(order.longitude);
  return {
    address: order.address ?? "",
    commune: order.commune,
    latitude,
    longitude,
    isGeolocated: latitude !== null && longitude !== null,
  };
}

export function serializeTrip(trip) {
  if (!trip) return null;
  const active = trip.status === TRIP.EN_ROUTE;
  return {
    id: trip.id,
    status: trip.status,
    isActive: active,
    isStale: active && isTripStale(trip),
    startedAt: iso(trip.startedAt),
    arrivedAt: iso(trip.arrivedAt),
    endedAt: iso(trip.endedAt),
    position: hasPosition(trip)
      ? {
          latitude: num(trip.lastLatitude),
          longitude: num(trip.lastLongitude),
          accuracy: trip.lastAccuracy,
          heading: trip.lastHeading,
          speed: num(trip.lastSpeed),
          recordedAt: iso(trip.lastPositionAt),
          ageSeconds: ageSeconds(trip.lastPositionAt),
        }
      : null,
    route:
      trip.distanceMeters !== null && trip.distanceMeters !== undefined
        ? {
            distanceMeters: trip.distanceMeters,
            etaSeconds: trip.etaSeconds,
            source: trip.routeSource,
            computedAt: iso(trip.routeComputedAt),
          }
        : null,
    pointsCount: trip.pointsCount,
  };
}

/** `order` doit inclure `providerProfile.user`. */
export async function trackingPayload(order, trip, withPath = true) {
  const p = order.providerProfile;
  const payload = {
    order: {
      id: order.id,
      reference: order.reference,
      status: order.status,
      domain: order.domain,
      metier: order.metier,
      commune: order.commune,
    },
    destination: serializeDestination(order),
    trip: serializeTrip(trip),
    provider: p ? { id: p.id, metier: p.metier, fullName: p.user?.fullName ?? null, phone: p.user?.phone ?? null } : null,
    serverTime: new Date().toISOString(),
  };
  if (withPath && trip) {
    const points = await prisma.orderTripPoint.findMany({
      where: { orderTripId: trip.id },
      orderBy: { recordedAt: "asc" },
      select: { latitude: true, longitude: true, recordedAt: true },
    });
    payload.path = points.map((pt) => ({
      latitude: num(pt.latitude),
      longitude: num(pt.longitude),
      recordedAt: iso(pt.recordedAt),
    }));
  }
  return payload;
}

export const activeTrip = (orderId) =>
  prisma.orderTrip.findFirst({ where: { orderId, status: TRIP.EN_ROUTE }, orderBy: { id: "desc" } });

export const lastTrip = (orderId) => prisma.orderTrip.findFirst({ where: { orderId }, orderBy: { id: "desc" } });

export function isTrackable(order) {
  return order.providerProfileId !== null && TRACKING.trackableStatuses.includes(order.status);
}

export { dateOnly };
