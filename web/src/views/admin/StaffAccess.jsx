"use client";

import { useEffect, useState } from "react";
import { LogOut, ShieldCheck } from "lucide-react";
import { Alert, Button, Field } from "@/app-ui/components/ui";
import { api } from "@/lib/api";
import { timeAgo } from "@/app-ui/lib/format";
import { success } from "@/app-ui/lib/native";

const BRANCH_LABEL = { "kids-care": "Kids Care", wale: "Walé", home: "Home Service", driver: "Driver" };
const DEPARTMENTS = ["", "Direction", "Ressources humaines", "Commercial", "Opérations", "Comptabilité", "Qualité", "Saa Academy", "Conformité", "Support client"];

/**
 * Profils internes d'un membre de l'équipe (RBAC) et sessions ouvertes d'un compte.
 * Les profils ne s'appliquent qu'aux comptes « admin » non super-admin.
 */
export default function StaffAccess({ user, self }) {
  const staffMember = user.role === "admin" && !user.isSuperAdmin;
  const [catalog, setCatalog] = useState(null);
  const [state, setState] = useState(null);
  const [roles, setRoles] = useState([]);
  const [staff, setStaff] = useState({ department: "", jobTitle: "", branch: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  useEffect(() => {
    let live = true;
    setState(null);
    setError("");
    setSaved("");
    Promise.all([staffMember ? api.adminRoles() : Promise.resolve(null), api.adminUserAccess(user.id)])
      .then(([c, a]) => {
        if (!live) return;
        setCatalog(c);
        setState(a);
        setRoles(a.roles.map((r) => ({ key: r.key, scope: r.scope })));
        setStaff(a.staff);
      })
      .catch((err) => live && setError(err.message));
    return () => {
      live = false;
    };
  }, [user.id, staffMember]);

  const has = (key) => roles.some((r) => r.key === key);
  const toggle = (role) =>
    setRoles(has(role.key) ? roles.filter((r) => r.key !== role.key) : [...roles, { key: role.key, scope: role.scoped ? catalog.branches[0] : "" }]);
  const setScope = (key, scope) => setRoles(roles.map((r) => (r.key === key ? { ...r, scope } : r)));

  const run = async (fn, message) => {
    setBusy(true);
    setError("");
    setSaved("");
    try {
      await fn();
      setSaved(message);
      success();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      const res = await api.updateAdminUserAccess(user.id, { roles, staff });
      setState(res);
      setRoles(res.roles.map((r) => ({ key: r.key, scope: r.scope })));
    }, "Profils enregistrés.");

  const revoke = () => {
    if (!window.confirm(`Fermer toutes les sessions de ${user.fullName} ? La personne devra se reconnecter sur chaque appareil.`)) return;
    run(async () => {
      const res = await api.revokeAdminUserSessions(user.id);
      setState((s) => ({ ...s, sessions: res.sessions }));
    }, "Sessions fermées.");
  };

  if (!state) return error ? <Alert>{error}</Alert> : <p className="text-sm text-ink-600">Chargement des accès…</p>;

  return (
    <div className="flex flex-col gap-4">
      {staffMember && catalog && (
        <section className="rounded-2xl bg-white p-4 shadow-card">
          <h3 className="flex items-center gap-2 text-base font-extrabold">
            <ShieldCheck className="size-5 text-brand-700" aria-hidden="true" /> Profils SaaCare Management
          </h3>
          <p className="mt-1 text-xs text-ink-600">Chaque profil n’ouvre que les modules dont la personne a besoin.</p>
          <ul className="mt-3 flex flex-col gap-2">
            {catalog.roles
              .filter((r) => r.key !== "super_admin")
              .map((r) => {
                const checked = has(r.key);
                return (
                  <li key={r.key} className={`rounded-xl border px-3 py-2.5 ${checked ? "border-brand-700/40 bg-leaf-50" : "border-ink-900/10"}`}>
                    <label className="flex cursor-pointer items-start gap-3">
                      <input type="checkbox" className="mt-1 size-4 accent-[#01433d]" checked={checked} onChange={() => toggle(r)} disabled={self || busy} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold">{r.name}</span>
                        <span className="block text-xs text-ink-600">{r.description}</span>
                      </span>
                    </label>
                    {checked && r.scoped && (
                      <select
                        className="mt-2 h-10 w-full rounded-xl border border-ink-900/10 bg-white px-3 text-sm"
                        value={roles.find((x) => x.key === r.key)?.scope || ""}
                        onChange={(e) => setScope(r.key, e.target.value)}
                        aria-label={`Branche du profil ${r.name}`}
                      >
                        {catalog.branches.map((b) => (
                          <option key={b} value={b}>
                            Branche {BRANCH_LABEL[b] || b}
                          </option>
                        ))}
                      </select>
                    )}
                  </li>
                );
              })}
          </ul>
          <div className="mt-4 grid gap-3">
            <Field
              as="select"
              label="Service"
              value={staff.department}
              onChange={(e) => setStaff({ ...staff, department: e.target.value })}
              options={DEPARTMENTS.map((d) => ({ value: d, label: d || "—" }))}
            />
            <Field label="Fonction" value={staff.jobTitle} maxLength={120} onChange={(e) => setStaff({ ...staff, jobTitle: e.target.value })} />
          </div>
          {!roles.length && <p className="mt-3 text-xs font-semibold text-coral-800">Sans profil, ce membre n’a accès à aucun module.</p>}
          <Button className="mt-4" loading={busy} onClick={save} disabled={self}>
            Enregistrer les profils
          </Button>
        </section>
      )}
      {user.role === "admin" && user.isSuperAdmin && (
        <p className="rounded-2xl bg-leaf-100 px-4 py-3 text-sm font-semibold text-brand-800">Super-administrateur : accès complet à tous les modules.</p>
      )}

      <section className="rounded-2xl bg-white p-4 shadow-card">
        <h3 className="text-base font-extrabold">Sessions ouvertes</h3>
        {state.sessions.length ? (
          <ul className="mt-2 divide-y divide-ink-900/[0.06] text-sm">
            {state.sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2">
                <span className="font-semibold">{s.device}</span>
                <span className="text-xs text-ink-600">{s.lastUsedAt ? `active ${timeAgo(s.lastUsedAt)}` : `ouverte ${timeAgo(s.createdAt)}`}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ink-600">Aucune session ouverte.</p>
        )}
        {state.sessions.length > 0 && !self && (
          <Button variant="outline" className="mt-3" loading={busy} onClick={revoke}>
            <LogOut className="size-5" aria-hidden="true" /> Fermer toutes les sessions
          </Button>
        )}
      </section>

      <Alert>{error}</Alert>
      <Alert tone="success">{saved}</Alert>
    </div>
  );
}
