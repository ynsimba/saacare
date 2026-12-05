import { v2 as cloudinary } from "cloudinary";

/**
 * Stockage des images et documents sur Cloudinary.
 *
 * Configuration (variables d'environnement) :
 *  - CLOUDINARY_URL : cloudinary://<api_key>:<api_secret>@<cloud_name> (secret, jamais côté client) ;
 *  - CLOUDINARY_UPLOAD_PRESET : préréglage d'envoi appliqué aux fichiers (facultatif) ;
 *  - CLOUDINARY_FOLDER : dossier racine (par défaut « saacare »).
 *
 * Les pièces des candidatures (identité, CV…) sont privées : type « authenticated », lisibles
 * uniquement par le serveur via une URL signée de courte durée. Sans CLOUDINARY_URL, les fichiers
 * restent enregistrés en base (data URL), comme avant.
 */

const env = (k) => (process.env[k] || "").trim();
const SIGNED_URL_TTL = 300; // secondes

let configured = null;
export function cloudinaryEnabled() {
  if (configured !== null) return configured;
  configured = /^cloudinary:\/\/[^:]+:[^@]+@.+/.test(env("CLOUDINARY_URL"));
  if (configured) cloudinary.config({ secure: true }); // lit CLOUDINARY_URL
  return configured;
}

const folder = (...parts) => [env("CLOUDINARY_FOLDER") || "saacare", ...parts].join("/");

/**
 * Envoie un fichier (data URL) sur Cloudinary en privé.
 * Renvoie la référence à stocker en base : { name, mime, storage, publicId, resourceType, format, bytes }.
 */
export async function uploadPrivateFile(file, { path, name }) {
  const options = {
    folder: folder(path),
    public_id: name,
    type: "authenticated",
    resource_type: "auto",
    overwrite: true,
    unique_filename: false,
    use_filename: false,
  };
  const preset = env("CLOUDINARY_UPLOAD_PRESET");
  if (preset) options.upload_preset = preset;
  const res = await cloudinary.uploader.upload(file.dataUrl, options);
  return {
    name: file.name,
    mime: file.mime,
    storage: "cloudinary",
    publicId: res.public_id,
    resourceType: res.resource_type,
    format: res.format || (file.mime === "application/pdf" ? "pdf" : ""),
    bytes: res.bytes,
  };
}

/**
 * Envoie les pièces d'une candidature. En cas d'échec Cloudinary, la pièce reste en base :
 * une candidature ne doit jamais être perdue à cause du stockage.
 */
export async function storeApplicationDocuments(documents, userId) {
  if (!cloudinaryEnabled() || !documents) return documents;
  const entries = await Promise.all(
    Object.entries(documents).map(async ([key, file]) => {
      if (!file?.dataUrl) return [key, file];
      try {
        return [key, await uploadPrivateFile(file, { path: `candidatures/${userId}`, name: key })];
      } catch (err) {
        console.warn(`[cloudinary] envoi « ${key} » (utilisateur #${userId}) : ${err?.message || err?.error?.message || err}`);
        return [key, file];
      }
    }),
  );
  return Object.fromEntries(entries);
}

/** Vrai si la pièce est présente (en base ou sur Cloudinary). */
export const hasDocument = (doc) => Boolean(doc && (doc.publicId || (typeof doc.dataUrl === "string" && doc.dataUrl.trim())));

/** URL signée, valable quelques minutes, d'un fichier privé. */
export function signedFileUrl(doc) {
  if (!doc?.publicId || !cloudinaryEnabled()) return null;
  return cloudinary.utils.private_download_url(doc.publicId, doc.format || "", {
    resource_type: doc.resourceType || "image",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + SIGNED_URL_TTL,
  });
}

const SAFE_MIMES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

/**
 * Pièce prête pour le back-office : { name, mime, dataUrl }. Les fichiers Cloudinary sont relus par le
 * serveur et renvoyés en data URL, format attendu par le back-office et l'application.
 */
export async function resolveDocument(doc, key) {
  if (!hasDocument(doc)) return null;
  const name = String(doc.name ?? key);
  const mime = String(doc.mime ?? "application/octet-stream");
  if (!doc.publicId) return { name, mime, dataUrl: String(doc.dataUrl) };
  const url = signedFileUrl(doc);
  if (!url) return { name, mime, dataUrl: "", unavailable: true };
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const type = SAFE_MIMES.includes(mime) ? mime : "application/octet-stream";
    return { name, mime, dataUrl: `data:${type};base64,${buf.toString("base64")}` };
  } catch (err) {
    console.warn(`[cloudinary] lecture « ${doc.publicId} » : ${err?.message || err}`);
    return { name, mime, dataUrl: "", unavailable: true };
  }
}

/** Supprime les pièces Cloudinary d'une candidature (suppression de compte). Ne lève jamais. */
export async function deleteApplicationDocuments(documents) {
  if (!cloudinaryEnabled() || !documents || typeof documents !== "object") return;
  await Promise.allSettled(
    Object.values(documents)
      .filter((d) => d?.publicId)
      .map((d) => cloudinary.uploader.destroy(d.publicId, { type: "authenticated", resource_type: d.resourceType || "image", invalidate: true })),
  );
}
