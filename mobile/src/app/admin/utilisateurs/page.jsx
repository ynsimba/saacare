"use client";

import { useState } from "react";
import { Briefcase, Check, ChevronRight, KeyRound, LockKeyhole, Mail, MapPin, Pencil, Phone, Plus, Search, ShieldCheck, Trash2, UserRound, Users } from "lucide-react";
import { Alert, Button, Content, Hero, PickerField, Reveal, Sheet, Skeleton, SoftField } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { COMMUNES, initials, timeAgo } from "@/lib/format";
import { success, tap } from "@/lib/native";

const ROLES = [
  { value: "client", label: "Client" },
  { value: "prestataire", label: "Prestataire" },
  { value: "admin", label: "Équipe SaaCare" },
];
const ROLE_LABEL = { client: "Client", prestataire: "Prestataire", admin: "Équipe" };
const ROLE_TONE = { client: "bg-leaf-100 text-brand-700", prestataire: "bg-flame-100 text-flame-500", admin: "bg-brand-800 text-white" };
const TAB_ICON = { all: Users, client: UserRound, prestataire: Briefcase, admin: ShieldCheck };
const TABS = [
  { value: "all", label: "Tous", match: () => true },
  { value: "client", label: "Clients", match: (u) => u.role === "client" },
  { value: "prestataire", label: "Prestataires", match: (u) => u.role === "prestataire" },
  { value: "admin", label: "Équipe", match: (u) => u.role === "admin" },
];
const fold = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function RoleBadge({ u }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.72rem] font-semibold ${ROLE_TONE[u.role] || "bg-paper text-ink-600"}`}>
      {u.isSuperAdmin && <ShieldCheck className="size-3.5" aria-hidden="true" />}
      {u.isSuperAdmin ? "Super-admin" : ROLE_LABEL[u.role] || u.role}
    </span>
  );
}

function Toggle({ on, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => {
        tap();
        onChange(!on);
      }}
      className="flex w-full items-center justify-between gap-3 rounded-2xl border border-ink-900/[0.08] bg-white px-4 py-3.5 text-left"
    >
      <span className="text-[0.92rem] font-semibold text-ink-900">{label}</span>
      <span className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors ${on ? "bg-brand-700" : "bg-ink-900/15"}`} aria-hidden="true">
        <span className={`block size-6 rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}

/** Création d'un compte : le mot de passe initial est communiqué à la personne par l'équipe. */
function CreateForm({ onDone }) {
  const [f, setF] = useState({ fullName: "", email: "", password: "", role: "client", isSuperAdmin: false, phone: "", commune: "Gombe" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api.createAdminUser({ ...f, phone: f.phone.trim() || undefined, commune: f.commune || undefined, isSuperAdmin: f.role === "admin" && f.isSuperAdmin });
      success();
      onDone(res.item, `Compte créé pour ${res.item.fullName}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-3">
      <SoftField label="Nom complet" icon={UserRound} value={f.fullName} onChange={set("fullName")} autoComplete="off" />
      <SoftField label="E-mail" icon={Mail} type="email" value={f.email} onChange={set("email")} autoComplete="off" />
      <SoftField label="Mot de passe initial (8 caractères min.)" icon={LockKeyhole} type="text" value={f.password} onChange={set("password")} autoComplete="new-password" />
      <PickerField label="Rôle" title="Rôle du compte" icon={KeyRound} value={f.role} onChange={set("role")} options={ROLES} />
      {f.role === "admin" && <Toggle on={f.isSuperAdmin} onChange={(v) => setF((x) => ({ ...x, isSuperAdmin: v }))} label="Super-administrateur (tous les droits)" />}
      <SoftField label="Téléphone (facultatif)" icon={Phone} type="tel" value={f.phone} onChange={set("phone")} />
      <PickerField label="Commune" title="Commune" searchPlaceholder="Rechercher une commune" icon={MapPin} value={f.commune} onChange={set("commune")} options={COMMUNES.map((c) => ({ value: c, label: c }))} />
      {f.role === "prestataire" && <p className="px-1 text-[0.78rem] text-ink-600">Un dossier prestataire « en attente » est créé : il reste à le valider dans Prestataires.</p>}
      <Alert>{error}</Alert>
      <Button variant="solid" onClick={submit} loading={busy} disabled={!f.fullName.trim() || !f.email.trim() || f.password.length < 8} icon={Plus} iconAnim="">
        Créer le compte
      </Button>
    </div>
  );
}

/** Modification d'un compte existant : nom, téléphone, rôle, super-admin ; suppression. */
function EditForm({ u, me, onDone, onDeleted }) {
  const [f, setF] = useState({ fullName: u.fullName || "", phone: u.phone || "", role: u.role, isSuperAdmin: u.isSuperAdmin });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const self = u.id === me?.id;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const save = async () => {
    setBusy("save");
    setError("");
    try {
      const res = await api.updateAdminUser(u.id, { fullName: f.fullName.trim(), phone: f.phone.trim() || null, role: f.role, isSuperAdmin: f.role === "admin" && f.isSuperAdmin });
      success();
      onDone(res.item, "Compte mis à jour.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const remove = async () => {
    if (!window.confirm(`Supprimer définitivement le compte de ${u.fullName} ? Ses commandes, missions et documents seront supprimés. Cette action est irréversible.`)) return;
    setBusy("delete");
    setError("");
    try {
      await api.deleteAdminUser(u.id);
      success();
      onDeleted(u, `Compte de ${u.fullName} supprimé.`);
    } catch (err) {
      setError(err.message);
      setBusy("");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 rounded-2xl bg-paper p-3">
        <span className="hero-shell grid size-11 shrink-0 place-items-center rounded-full font-bold text-white" aria-hidden="true">
          {initials(u.fullName || "")}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold text-brand-900">{u.email}</span>
          <span className="block text-[0.75rem] text-ink-600">
            Compte n° {u.id}
            {u.createdAt ? `, créé ${timeAgo(u.createdAt)}` : ""}
          </span>
        </span>
        <RoleBadge u={u} />
      </div>
      <SoftField label="Nom complet" icon={UserRound} value={f.fullName} onChange={set("fullName")} />
      <SoftField label="Téléphone" icon={Phone} type="tel" value={f.phone} onChange={set("phone")} />
      <PickerField label="Rôle" title="Rôle du compte" icon={KeyRound} value={f.role} onChange={set("role")} options={ROLES} />
      {f.role === "admin" && <Toggle on={f.isSuperAdmin} onChange={(v) => setF((x) => ({ ...x, isSuperAdmin: v }))} label="Super-administrateur (tous les droits)" />}
      {f.role !== u.role && <p className="px-1 text-[0.78rem] text-flame-500">Changer le rôle modifie les écrans et les droits de cette personne{u.role === "admin" ? " et ferme ses sessions ouvertes" : ""}.</p>}
      <Alert>{error}</Alert>
      <Button variant="solid" onClick={save} loading={busy === "save"} disabled={!!busy || !f.fullName.trim()} icon={Check} iconAnim="icon-draw">
        Enregistrer
      </Button>
      {!self && (
        <button
          type="button"
          onClick={remove}
          disabled={!!busy}
          className="pressable flex h-12 items-center justify-center gap-2 rounded-full border-2 border-coral-800/20 text-[0.9rem] font-semibold text-coral-800 disabled:opacity-50"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          {busy === "delete" ? "Suppression…" : "Supprimer le compte"}
        </button>
      )}
    </div>
  );
}

export default function AdminUsers() {
  const { user } = useSession();
  const allowed = Boolean(user?.isSuperAdmin);
  const { data, setData, error, loading } = useLoad(() => (allowed ? api.adminUsers() : Promise.resolve({ items: [] })), [allowed]);
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState(null); // "new" | compte
  const [notice, setNotice] = useState("");
  const all = data?.items || [];
  const current = TABS.find((t) => t.value === tab);
  const needle = fold(query.trim());
  const items = all.filter((u) => current.match(u)).filter((u) => !needle || [u.fullName, u.email, u.phone, u.commune, String(u.id)].some((v) => fold(v).includes(needle)));
  const count = (v) => all.filter(TABS.find((t) => t.value === v).match).length;

  const upsert = (item, message) => {
    setData({ items: all.some((u) => u.id === item.id) ? all.map((u) => (u.id === item.id ? item : u)) : [item, ...all] });
    setNotice(message);
    setSheet(null);
  };
  const removed = (item, message) => {
    setData({ items: all.filter((u) => u.id !== item.id) });
    setNotice(message);
    setSheet(null);
  };

  // Suppression directe depuis le tableau (même confirmation que dans la fiche).
  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const removeUser = async (u) => {
    if (!window.confirm(`Supprimer définitivement le compte de ${u.fullName} ? Ses commandes, missions et documents seront supprimés. Cette action est irréversible.`)) return;
    setDeleting(u.id);
    setDeleteError("");
    try {
      await api.deleteAdminUser(u.id);
      success();
      removed(u, `Compte de ${u.fullName} supprimé.`);
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(null);
    }
  };

  if (!allowed) {
    return (
      <>
        <Hero wide title="Utilisateurs" subtitle="Gestion des comptes" user={user} />
        <Content wide>
          <p className="rounded-2xl border border-ink-900/[0.07] bg-white p-6 text-center text-[0.92rem] text-ink-600">Ce module est réservé aux super-administrateurs.</p>
        </Content>
      </>
    );
  }

  return (
    <>
      <Hero wide title="Utilisateurs" subtitle="Comptes clients, prestataires et équipe SaaCare." user={user} />
      <Content wide>
        <div className="flex flex-col gap-4">
          {/* Compteurs par rôle, qui servent aussi de filtres. */}
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3" role="tablist" aria-label="Filtrer par rôle">
            {TABS.map((t) => {
              const on = tab === t.value;
              const Icon = TAB_ICON[t.value];
              return (
                <button
                  key={t.value}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => {
                    tap();
                    setTab(t.value);
                  }}
                  className={`pressable flex items-center gap-3 rounded-xl border p-3 text-left transition-colors lg:p-4 ${
                    on ? "border-brand-700 bg-leaf-50 ring-2 ring-brand-700/15" : "border-ink-900/[0.07] bg-white hover:border-brand-600/40"
                  }`}
                >
                  <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${on ? "hero-shell text-white" : "bg-paper text-ink-600"}`} aria-hidden="true">
                    <Icon className="size-[1.1rem]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[1.25rem] font-extrabold leading-none tabular-nums text-brand-900">{count(t.value)}</span>
                    <span className="mt-1 block truncate text-[0.78rem] font-medium text-ink-600">{t.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Recherche et création sur une ligne (bouton réduit à l'icône sur petit écran). */}
          <div className="flex items-center gap-2.5">
            <label className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-ink-900/[0.08] bg-white px-3.5 focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-600/12">
              <Search className="size-[1.1rem] shrink-0 text-ink-600" aria-hidden="true" />
              <span className="sr-only">Rechercher un compte</span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, e-mail, téléphone, n° de compte…" className="h-full min-w-0 flex-1 bg-transparent text-[0.92rem] outline-none" />
            </label>
            <button
              type="button"
              onClick={() => {
                tap();
                setSheet("new");
              }}
              className="btn-primary pressable inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-3.5 text-[0.9rem] font-semibold text-white sm:px-5"
              aria-label="Nouvel utilisateur"
            >
              <Plus className="size-5" strokeWidth={2.4} aria-hidden="true" />
              <span className="hidden sm:inline">Nouvel utilisateur</span>
            </button>
          </div>
          {!loading && (
            <p className="-mt-1 px-1 text-[0.8rem] text-ink-600" aria-live="polite">
              {items.length} {items.length > 1 ? "comptes" : "compte"}
              {query ? ` pour « ${query.trim()} »` : ""}
              {tab !== "all" ? ` (${current.label.toLowerCase()})` : ""}
            </p>
          )}
          <Alert tone="info">{notice}</Alert>
          <Alert>{deleteError || error}</Alert>

          {loading ? (
            <Skeleton rows={4} />
          ) : !items.length ? (
            <Reveal className="rounded-2xl border border-ink-900/[0.07] bg-white px-6 py-9 text-center">
              <span className="relative mx-auto grid size-20 place-items-center" aria-hidden="true">
                <span className="absolute inset-0 rounded-full bg-leaf-100" />
                <span className="hero-shell relative grid size-11 place-items-center rounded-full text-white">
                  <Users className="size-5" strokeWidth={2.2} />
                </span>
              </span>
              <h2 className="mt-4 text-[1.1rem] font-bold text-brand-900">Aucun compte</h2>
              <p className="mx-auto mt-1.5 max-w-xs text-[0.88rem] text-ink-600">{query ? "Modifiez la recherche ou changez d’onglet." : "Personne dans cette catégorie."}</p>
            </Reveal>
          ) : (
            <Reveal key={tab}>
              {/* Mobile : lignes. */}
              <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-2xl border border-ink-900/[0.07] bg-white lg:hidden">
                {items.map((u) => (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => {
                        tap();
                        setSheet(u);
                      }}
                      className="pressable flex w-full items-center gap-3 px-4 py-3 text-left"
                    >
                      <span className="hero-shell grid size-10 shrink-0 place-items-center rounded-xl text-[0.8rem] font-bold text-white" aria-hidden="true">
                        {initials(u.fullName || "")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-[0.93rem] font-semibold text-brand-900">
                            {u.fullName}
                            {u.id === user?.id ? <span className="ml-1 text-[0.74rem] font-normal text-ink-600">(vous)</span> : null}
                          </span>
                        </span>
                        <span className="block truncate text-[0.76rem] text-ink-600">{u.email}</span>
                        <span className="mt-1 flex items-center gap-2">
                          <RoleBadge u={u} />
                          {u.phone && <span className="truncate text-[0.74rem] text-ink-600">{u.phone}</span>}
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-ink-900/30" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>

              {/* Bureau : tableau. */}
              <div className="hidden overflow-hidden rounded-2xl border border-ink-900/[0.06] bg-white lg:block">
                <table className="w-full table-fixed text-left text-[0.88rem]">
                  <caption className="sr-only">Comptes utilisateurs</caption>
                  <thead className="border-b border-ink-900/[0.07] bg-paper/60 text-[0.75rem] font-semibold text-ink-600">
                    <tr>
                      <th scope="col" className="w-[28%] px-4 py-3">Nom</th>
                      <th scope="col" className="w-[30%] px-4 py-3">E-mail</th>
                      <th scope="col" className="w-[15%] px-4 py-3">Téléphone</th>
                      <th scope="col" className="w-[12%] px-4 py-3">Rôle</th>
                      <th scope="col" className="w-[15%] px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-900/[0.05]">
                    {items.map((u) => {
                      const self = u.id === user?.id;
                      return (
                        <tr key={u.id} className="transition-colors hover:bg-leaf-50/60">
                          <td className="px-4 py-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="hero-shell grid size-9 shrink-0 place-items-center rounded-lg text-[0.72rem] font-bold text-white" aria-hidden="true">
                                {initials(u.fullName || "")}
                              </span>
                              <span className="min-w-0 truncate font-semibold text-ink-900">
                                {u.fullName}
                                {self ? <span className="ml-1.5 text-[0.75rem] font-normal text-ink-600">(vous)</span> : null}
                              </span>
                            </div>
                          </td>
                          <td className="truncate px-4 py-3 text-ink-600" title={u.email}>
                            {u.email}
                          </td>
                          <td className="truncate px-4 py-3 text-ink-600">{u.phone || "—"}</td>
                          <td className="px-4 py-3">
                            <RoleBadge u={u} />
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSheet(u)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink-900/10 bg-white px-2.5 text-[0.8rem] font-semibold text-ink-900 transition-colors hover:border-brand-600/40 hover:text-brand-700"
                                aria-label={`Modifier le compte de ${u.fullName}`}
                              >
                                <Pencil className="size-3.5" aria-hidden="true" />
                                Modifier
                              </button>
                              {!self && (
                                <button
                                  type="button"
                                  onClick={() => removeUser(u)}
                                  disabled={deleting === u.id}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-coral-800/15 bg-white px-2.5 text-[0.8rem] font-semibold text-coral-800 transition-colors hover:bg-coral-100 disabled:opacity-50"
                                  aria-label={`Supprimer le compte de ${u.fullName}`}
                                >
                                  <Trash2 className="size-3.5" aria-hidden="true" />
                                  {deleting === u.id ? "…" : "Supprimer"}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Reveal>
          )}
        </div>
      </Content>

      <Sheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === "new" ? "Nouvel utilisateur" : "Modifier le compte"}>
        {sheet === "new" ? <CreateForm onDone={upsert} /> : sheet ? <EditForm key={sheet.id} u={sheet} me={user} onDone={upsert} onDeleted={removed} /> : null}
      </Sheet>
    </>
  );
}
