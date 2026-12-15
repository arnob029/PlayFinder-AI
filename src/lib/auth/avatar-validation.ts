export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_BUCKET = "profile-avatars";

export function avatarExtension(type: string, bytes: Uint8Array): "jpg" | "png" | "webp" | null {
  if (!bytes.length || bytes.length > AVATAR_MAX_BYTES) return null;
  if (type === "image/jpeg" && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpg";
  if (type === "image/png" && [137,80,78,71,13,10,26,10].every((value,index) => bytes[index] === value)) return "png";
  if (type === "image/webp" && String.fromCharCode(...bytes.slice(0,4)) === "RIFF" && String.fromCharCode(...bytes.slice(8,12)) === "WEBP") return "webp";
  return null;
}

export function isOwnedAvatar(path: unknown, userId: string): path is string {
  return typeof path === "string" && /^[0-9a-f-]{36}$/.test(userId) &&
    new RegExp(`^${userId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(path);
}
