/** Approved avatar rules: JPEG or PNG only, at most 10 MB decoded, stored as a Base64 data URL. */
export const AVATAR_MAX_BYTES = 10 * 1024 * 1024;
/** Upper bound for the data-URL string: Base64 overhead (4/3) plus the `data:image/jpeg;base64,` prefix. */
export const AVATAR_MAX_DATA_URL_LENGTH = Math.ceil(AVATAR_MAX_BYTES / 3) * 4 + 32;
/** JSON body limit for /api/profile routes, large enough for one maximum-size avatar. */
export const PROFILE_JSON_BODY_LIMIT = '14mb';

const DATA_URL = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff]);

export type AvatarCheck = { ok: true } | { ok: false; status: 413 | 422; message: string };

/** Validates the declared type, the Base64 payload, the real file signature and the decoded size. */
export function checkAvatarDataUrl(value: string): AvatarCheck {
  const match = DATA_URL.exec(value);
  if (!match) {
    return { ok: false, status: 422, message: 'Avatar must be a JPEG or PNG image encoded as a Base64 data URL.' };
  }
  const [, type, base64] = match;
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length === 0) return { ok: false, status: 422, message: 'Avatar image is empty.' };
  if (bytes.length > AVATAR_MAX_BYTES) return { ok: false, status: 413, message: 'Avatar image must be 10 MB or smaller.' };
  const signature = type === 'png' ? PNG_SIGNATURE : JPEG_SIGNATURE;
  if (!bytes.subarray(0, signature.length).equals(signature)) {
    return { ok: false, status: 422, message: 'Avatar file content does not match a JPEG or PNG image.' };
  }
  return { ok: true };
}
