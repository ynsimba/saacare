"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Lock, Search, Trash2, UserPlus, Users } from "lucide-react";
import { Alert, Badge, Button, Content, Empty, Field, Hero, Segmented, Sheet, Skeleton } from "@/app-ui/components/ui";
import { api } from "@/app-ui/lib/api";
import { useLoad } from "@/app-ui/lib/useLoad";
import { useSession } from "@/app-ui/lib/session";
import { initials, timeAgo } from "@/app-ui/lib/format";
import { success, tap } from "@/app-ui/lib/native";
import StaffAccess from "./StaffAccess";

const ROLES = [
  { value: "client", label: "Client" },
  { value: "prestataire", label: "Prestataire" },
  { value: "admin", label: "Admin" },
];
const ROLE_TONE = {
  client: "bg-ink-900/[0.07] text-ink-900",
  prestataire: "bg-leaf-100 text-brand-700",
  admin: "bg-flame-100 text-flame-500",
};
const FILTERS = [{ value: "all", label: "Tous" }, ...ROLES.map((r) => ({ value: r.value, label: `${r.label}s` }))];
const EMPTY_FORM = { fullName: "", email: "", password: "", role: "client", phone: "" };

const norm = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
const roleLabel = (u) => (u.isSuperAdmin ? "Super-admin" : ROLES.find((r) => r.value === u.role)?.label || u.role);

/** Gestion des comptes de l'application (réservée aux super-admins, comme l'API) — design de l'application. */
export default function AdminUsers() {
  const { user } = useSession();
  const allowed = Boolean(user?.isSuperAdmin);
  const { data, setData, error, loading } = useLoad(() => (allowed ? api.adminUsers() : Promise.resolve({ items: [] })), [allowed]);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const all = data?.items || [];

  const items = useMemo(() => {
    const needle = norm(query.trim());
    return all.filter(
      (u) => (filter === "all" || u.role === filter) && (!needle || [u.fullName, u.email, u.phone, u.commune].some((v) => norm(v).includes(needle))),
    );
  }, [all, filter, query]);

  const replace = (item) => setData({ items: all.map((u) => (u.id === item.id ? item : u)) });

  const run = async (fn) => {
    setBusy(true);
    setActionError("");
    try {
      await fn();
      success();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const changeRole = (u, role) =>
    run(async () => {
      const { item } = await api.updateAdminUser(u.id, { role });
      replace(item);
      setSelected(item);
    });

  const toggleSuper = (u) =>
    run(async () => {
      const { item } = await api.updateAdminUser(u.id, { isSuperAdmin: !u.isSuperAdmin });
      replace(item);
      setSelected(item);
    });

  const remove = (u) => {
    if (!window.confirm(`Supprimer définitivement le compte de ${u.fullName} (${u.email}) ? Cette action est irréversible.`)) return;
    run(async () => {
      await api.deleteAdminUser(u.id);
      setData({ items: all.filter((x) => x.id !== u.id) });
      setSelected(null);
    });
  };

  const create = (e) => {
    e.preventDefault();
    run(async () => {
      const { item } = await api.createAdminUser({ ...form, phone: form.phone || undefined });
      setData({ items: [item, ...all] });
      setForm(EMPTY_FORM);
      setCreating(false);
    });
  };

  if (!allowed) {
    return (
      <>
        <Hero title="Équipe et comptes" user={user} />
        <Content>
          <Empty icon={Lock} title="Accès réservé">
            La gestion des comptes est réservée aux super-administrateurs.
          </Empty>
        </Content>
      </>
    );
  }

  return (
    <>
      <Hero title="Équipe et comptes" subtitle={`${all.length} compte${all.length > 1 ? "s" : ""}`} user={user} />
      <Content>
        <div className="flex flex-col gap-3 @xl:flex-row @xl:items-center">
          <label className="flex h-12 shrink-0 items-center gap-2.5 @xl:min-w-0 @xl:flex-1 rounded-2xl border border-ink-900/10 bg-white px-4 focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/15">
            <Search className="size-5 shrink-0 text-ink-600" aria-hidden="true" />
            <span className="sr-only">Rechercher un utilisateur</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nom, e-mail, téléphone…"
              className="h-full min-w-0 flex-1 bg-transparent text-[1rem] outline-none"
            />
          </label>
          <Button
            block={false}
            className="shrink-0 @xl:h-12 @xl:w-auto"
            onClick={() => {
              setActionError("");
              setCreating(true);
            }}
          >
            <UserPlus className="size-5" aria-hidden="true" /> Nouveau compte
          </Button>
        </div>
        <div className="mt-3">
          <Segmented value={filter} onChange={setFilter} items={FILTERS} />
        </div>

        <div className="mt-5">
          <Alert>{error || (!selected && !creating ? actionError : "")}</Alert>
          {loading ? (
            <Skeleton rows={4} />
          ) : items.length ? (
            <div className="overflow-hidden rounded-[1.4rem] bg-white shadow-card">
              <table className="w-full table-fixed text-left text-sm">
                <caption className="sr-only">Comptes de l'application</caption>
                <thead className="border-b border-ink-900/[0.07] text-xs font-bold uppercase tracking-wide text-ink-600">
                  <tr>
                    <th scope="col" className="px-4 py-3">Utilisateur</th>
                    <th scope="col" className="hidden w-[26%] px-4 py-3 @2xl:table-cell">E-mail</th>
                    <th scope="col" className="hidden w-32 px-4 py-3 @4xl:table-cell">Téléphone</th>
                    <th scope="col" className="w-36 px-4 py-3">Rôle</th>
                    <th scope="col" className="hidden w-28 px-4 py-3 @3xl:table-cell">Inscription</th>
                    <th scope="col" className="w-10 py-3 pr-4"><span className="sr-only">Ouvrir</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-900/[0.06]">
                  {items.map((u) => {
                    const open = () => {
                      tap();
                      setActionError("");
                      setSelected(u);
                    };
                    return (
                      <tr key={u.id} onClick={open} className="cursor-pointer transition-colors hover:bg-leaf-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-leaf-100 text-xs font-extrabold text-brand-700">
                              {initials(u.fullName)}
                            </span>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  open();
                                }}
                                className="block max-w-full truncate text-left text-[0.98rem] font-extrabold tracking-tight outline-none focus-visible:underline"
                              >
                                {u.fullName}
                                {u.id === user.id && <span className="ml-1.5 text-xs font-semibold text-ink-600">(vous)</span>}
                              </button>
                              <span className="block truncate text-ink-600 @2xl:hidden">{u.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="hidden truncate px-4 py-3 text-ink-600 @2xl:table-cell">{u.email}</td>
                        <td className="hidden truncate px-4 py-3 text-ink-600 @4xl:table-cell">{u.phone || "—"}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge tone={ROLE_TONE[u.role]}>{roleLabel(u)}</Badge>
                        </td>
                        <td className="hidden truncate px-4 py-3 text-ink-600 @3xl:table-cell">{u.createdAt ? timeAgo(u.createdAt) : "—"}</td>
                        <td className="py-3 pr-4">
                          <ChevronRight className="ml-auto size-5 text-ink-600" aria-hidden="true" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={Users} title="Aucun compte">
              {all.length ? "Modifiez la recherche ou le filtre." : "Aucun utilisateur pour le moment."}
            </Empty>
          )}
        </div>
      </Content>

      <Sheet open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.fullName || ""}>
        {selected && (
          <div className="flex flex-col gap-4">
            <dl className="grid gap-2 rounded-2xl bg-[#F4F5F3] p-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-600">E-mail</dt>
                <dd className="truncate font-semibold">{selected.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-600">Téléphone</dt>
                <dd className="font-semibold">{selected.phone || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-600">Commune</dt>
                <dd className="font-semibold">{selected.commune || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-600">Inscription</dt>
                <dd className="font-semibold">{selected.createdAt ? timeAgo(selected.createdAt) : "—"}</dd>
              </div>
            </dl>
            <Alert>{actionError}</Alert>
            {selected.id === user.id ? (
              <p className="text-sm text-ink-600">C’est votre compte : son rôle et sa suppression ne sont pas modifiables ici.</p>
            ) : (
              <>
                <Field
                  as="select"
                  label="Rôle"
                  value={selected.role}
                  disabled={busy}
                  onChange={(e) => changeRole(selected, e.target.value)}
                  options={ROLES}
                />
                {selected.role === "admin" && (
                  <Button variant="soft" loading={busy} onClick={() => toggleSuper(selected)}>
                    {selected.isSuperAdmin ? "Retirer les droits super-admin" : "Donner les droits super-admin"}
                  </Button>
                )}
                <Button variant="danger" loading={busy} onClick={() => remove(selected)}>
                  <Trash2 className="size-5" aria-hidden="true" /> Supprimer le compte
                </Button>
              </>
            )}
            <StaffAccess key={`${selected.id}-${selected.role}-${selected.isSuperAdmin}`} user={selected} self={selected.id === user.id} />
          </div>
        )}
      </Sheet>

      <Sheet open={creating} onClose={() => setCreating(false)} title="Nouveau compte">
        <form onSubmit={create} className="flex flex-col gap-4">
          <Field label="Nom complet" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} autoComplete="off" />
          <Field label="E-mail" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="off" />
          <Field label="Téléphone (facultatif)" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Field
            label="Mot de passe provisoire"
            type="password"
            required
            minLength={8}
            hint="8 caractères minimum. Communiquez-le à la personne, qui pourra le changer."
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            autoComplete="new-password"
          />
          <Field as="select" label="Rôle" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} options={ROLES} />
          <Alert>{actionError}</Alert>
          <Button type="submit" loading={busy}>
            <UserPlus className="size-5" aria-hidden="true" /> Créer le compte
          </Button>
        </form>
      </Sheet>
    </>
  );
}
