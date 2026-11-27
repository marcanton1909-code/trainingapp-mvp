import { verifyWithJwks } from "hono/jwt";

const GOOGLE_JWKS = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUER = /^(https:\/\/)?accounts\.google\.com$/;

export async function verifyGoogleIdentity(token: string, clientId: string, nonce: string) {
  try {
    const claims = await verifyWithJwks(token, {
      jwks_uri: GOOGLE_JWKS,
      allowedAlgorithms: ["RS256"],
      verification: { iss: GOOGLE_ISSUER, aud: clientId },
    });
    const { sub, email, email_verified, iat, exp } = claims;

    if (
      claims.aud !== clientId ||
      (claims.azp !== undefined && claims.azp !== clientId) ||
      claims.nonce !== nonce ||
      typeof sub !== "string" || !sub || sub.length > 255 ||
      email_verified !== true || typeof email !== "string" || !/^[^\s@]+@[^\s@]+$/.test(email) || email.length > 254 ||
      typeof iat !== "number" || !Number.isSafeInteger(iat) ||
      typeof exp !== "number" || !Number.isSafeInteger(exp) ||
      exp <= iat || exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return { subject: sub, email, name: typeof claims.name === "string" ? claims.name : null };
  } catch {
    return null;
  }
}
