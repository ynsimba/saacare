"use client";

/**
 * Couche de compatibilité react-router → Next.js App Router.
 *
 * Les pages et composants hérités de la version Vite importent leurs
 * primitives de navigation depuis ce module : `Link`, `NavLink`,
 * `useNavigate`, `useLocation`, `useParams`, `useSearchParams`,
 * `Navigate`, `Outlet` et `useOutletContext` gardent leur API d'origine.
 */
import { createContext, forwardRef, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import NextLink from "next/link";
import {
  useParams as useNextParams,
  usePathname,
  useRouter,
  useSearchParams as useNextSearchParams,
} from "next/navigation";

/* État de navigation (équivalent de `location.state`) -------------------- */

const STATE_KEY = "saacare.navState";

function stashState(to, state) {
  if (state === undefined) return;
  try {
    sessionStorage.setItem(STATE_KEY, JSON.stringify({ to: hrefOf(to), state }));
  } catch {
    /* stockage indisponible */
  }
}

function readState(pathname) {
  try {
    const raw = sessionStorage.getItem(STATE_KEY);
    if (!raw) return null;
    const { to, state } = JSON.parse(raw);
    return to?.split(/[?#]/)[0] === pathname ? state : null;
  } catch {
    return null;
  }
}

function hrefOf(to) {
  if (typeof to === "string") return to;
  if (to && typeof to === "object") return `${to.pathname || ""}${to.search || ""}${to.hash || ""}`;
  return "/";
}

/* Hooks ------------------------------------------------------------------- */

export function useNavigate() {
  const router = useRouter();
  return useMemo(
    () =>
      function navigate(to, options = {}) {
        if (typeof to === "number") {
          if (to < 0) router.back();
          else router.forward();
          return;
        }
        stashState(to, options.state);
        const href = hrefOf(to);
        if (options.replace) router.replace(href, { scroll: options.preventScrollReset ? false : true });
        else router.push(href, { scroll: options.preventScrollReset ? false : true });
      },
    [router],
  );
}

const noopSubscribe = () => () => {};

export function useLocation() {
  const pathname = usePathname() || "/";
  // Pas de useSearchParams ici : il forcerait un rendu 100 % client de chaque page
  // (export statique impossible). La query est lue côté navigateur, "" au rendu serveur.
  const search = useSyncExternalStore(noopSubscribe, () => window.location.search, () => "");
  const hash = typeof window !== "undefined" ? window.location.hash : "";
  const state = typeof window !== "undefined" ? readState(pathname) : null;
  return useMemo(() => ({ pathname, search, hash, state, key: `${pathname}${search}` }), [pathname, search, hash, state]);
}

export function useParams() {
  return useNextParams() || {};
}

export function useSearchParams() {
  const params = useNextSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const current = useMemo(() => new URLSearchParams(params?.toString() || ""), [params]);
  const setSearchParams = (next, options = {}) => {
    const value = typeof next === "function" ? next(new URLSearchParams(current)) : next;
    const qs = new URLSearchParams(value).toString();
    const href = `${pathname}${qs ? `?${qs}` : ""}`;
    if (options.replace) router.replace(href, { scroll: false });
    else router.push(href, { scroll: false });
  };
  return [current, setSearchParams];
}

/* Composants -------------------------------------------------------------- */

export const Link = forwardRef(function Link({ to, href, replace, state, onClick, prefetch, ...rest }, ref) {
  const target = hrefOf(to ?? href);
  return (
    <NextLink
      ref={ref}
      href={target}
      replace={replace}
      prefetch={prefetch}
      onClick={(e) => {
        stashState(target, state);
        onClick?.(e);
      }}
      {...rest}
    />
  );
});

function isActivePath(pathname, to, end) {
  const target = hrefOf(to).split(/[?#]/)[0];
  if (end || target === "/") return pathname === target;
  return pathname === target || pathname.startsWith(`${target}/`);
}

export const NavLink = forwardRef(function NavLink({ to, end, className, style, children, ...rest }, ref) {
  const pathname = usePathname() || "/";
  const isActive = isActivePath(pathname, to, end);
  const resolve = (v) => (typeof v === "function" ? v({ isActive, isPending: false }) : v);
  return (
    <Link
      ref={ref}
      to={to}
      aria-current={isActive ? "page" : undefined}
      className={resolve(className)}
      style={resolve(style)}
      {...rest}
    >
      {typeof children === "function" ? children({ isActive, isPending: false }) : children}
    </Link>
  );
});

export function Navigate({ to, replace = false, state }) {
  const navigate = useNavigate();
  useEffect(() => {
    navigate(to, { replace, state });
  }, [navigate, to, replace, state]);
  return null;
}

/* Outlet : les layouts Next reçoivent `children`, transmis via contexte. ---- */

const OutletChildrenContext = createContext(null);
const OutletDataContext = createContext(undefined);

/** À placer dans un layout Next pour que `<Outlet />` rende la page courante. */
export function OutletProvider({ children, content }) {
  return <OutletChildrenContext.Provider value={content}>{children}</OutletChildrenContext.Provider>;
}

export function Outlet({ context }) {
  const content = useContext(OutletChildrenContext);
  return <OutletDataContext.Provider value={context}>{content}</OutletDataContext.Provider>;
}

export function useOutletContext() {
  return useContext(OutletDataContext);
}

/* Inutilisés sous Next mais exportés pour la compatibilité des imports. */
export function BrowserRouter({ children }) {
  return children;
}
