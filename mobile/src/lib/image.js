/**
 * Recadre une photo en carré centré et la réduit (JPEG), pour une photo de profil légère
 * (quelques dizaines de Ko) affichée dans la vitrine et l'application.
 */
export async function squarePhoto(file, size = 480, quality = 0.85) {
  if (!/^image\/(jpeg|png|webp)$/.test(file?.type || "")) throw new Error("Choisissez une image JPEG, PNG ou WebP.");
  if (file.size > 15 * 1024 * 1024) throw new Error("L’image dépasse 15 Mo.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image illisible."));
      el.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const out = Math.min(size, side);
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, out, out);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}
