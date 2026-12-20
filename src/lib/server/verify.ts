import { createRemoteJWKSet, jwtVerify } from "jose";

// Verifikasi Firebase ID token tanpa service account:
// cukup cek tanda tangan dengan kunci publik Google + issuer/audience project.
const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

export class AuthError extends Error {}

export async function verifyRequest(req: Request): Promise<{ uid: string }> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) throw new AuthError("NEXT_PUBLIC_FIREBASE_PROJECT_ID belum diisi");

  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) throw new AuthError("Token tidak ada");

  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });
    if (!payload.sub) throw new AuthError("Token tanpa uid");
    return { uid: payload.sub };
  } catch {
    throw new AuthError("Token tidak valid atau kedaluwarsa");
  }
}
