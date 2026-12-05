import { CallableRequest, HttpsError } from "firebase-functions/v2/https";
import { getFirestore, Firestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { resolveAgencyMessagingPanelId } from "../messaging/agencyMembership";

/**
 * True when the caller signed in anonymously (no real account). Anonymous callers are allowed to
 * use QR-only messaging (publish their own key, look up a key by explicit UID, send/receive), but
 * NOT phone/username directory discovery — otherwise free, unlimited anonymous UIDs would defeat
 * the per-UID scan throttle and enable phone-number enumeration.
 */
export function isAnonymousCaller(request: CallableRequest<unknown>): boolean {
  const token = request.auth?.token as Record<string, unknown> | undefined;
  // A verified phone number upgrades the account to "real" even when the session
  // began anonymously: the server-side Twilio OTP flow attaches the number via the
  // Admin SDK, which leaves the session's sign_in_provider as "anonymous" but puts
  // the phone into the ID token (phone_number claim + firebase.identities.phone).
  if (typeof token?.phone_number === "string" && token.phone_number.length > 0) {
    return false;
  }
  const firebase = token?.firebase as
    | { sign_in_provider?: unknown; identities?: Record<string, unknown> }
    | undefined;
  const phoneIdentities = firebase?.identities?.["phone"];
  if (Array.isArray(phoneIdentities) && phoneIdentities.length > 0) {
    return false;
  }
  return firebase?.sign_in_provider === "anonymous";
}

/**
 * Rejects anonymous callers from a directory-discovery path. Discovery by phone/username is a
 * "find friends" feature reserved for real (e.g. phone-verified) accounts; QR key exchange stays
 * open to everyone and is the private, enumeration-proof path.
 */
export function requireNonAnonymous(request: CallableRequest<unknown>): void {
  if (isAnonymousCaller(request)) {
    throw new HttpsError(
      "permission-denied",
      "Directory discovery requires a full account. Add contacts by QR instead."
    );
  }
}

/**
 * Returns the authenticated caller's UID or throws an HttpsError.
 */
export function requireUid(request: CallableRequest<unknown>): string {
  const auth = request.auth;
  if (!auth) {
    throw new HttpsError("unauthenticated", "Authentication is required.");
  }
  const uid = auth.uid?.trim();
  if (!uid) {
    throw new HttpsError("failed-precondition", "Authenticated user ID missing.");
  }
  if (uid === "8blrCEoszTWBVWb3lA1TnbSn7aJ3") {
    throw new HttpsError("permission-denied", "Demo accounts are read-only.");
  }
  return uid;
}

/**
 * Normalises a role value: lower-cased with hyphens/underscores stripped so that
 * "field-team", "field_team" and "fieldteam" all collapse to "fieldteam". Mirrors
 * the web client's `normalizeRoleValue` in lib/dashboard-access.ts.
 */
export function normalizeRoleKey(role: unknown): string {
  if (typeof role !== "string") {
    return "";
  }
  return role.trim().toLowerCase().replace(/[-_]/g, "");
}

/**
 * Resolves the caller's normalised role key.
 *
 * Roles in Crisis Connect are authoritatively stored in Firestore `users/{uid}.role`
 * — the web `useAuth()` hook and the Firestore security rules both read from there.
 * Custom Firebase Auth claims (`auth.token.role`) are NOT consistently provisioned in
 * this project, so we prefer a claim when one is present (it is the stronger signal)
 * but otherwise fall back to the Firestore user document. This keeps backend
 * authorisation consistent with what the rest of the app sees.
 */
export async function resolveCallerRoleKey(
  request: CallableRequest<unknown>,
  uid: string,
  database: Firestore = getFirestore()
): Promise<string> {
  const tokenRole = (request.auth?.token as Record<string, unknown> | undefined)?.role;
  const fromToken = normalizeRoleKey(tokenRole);
  if (fromToken) {
    return fromToken;
  }
  try {
    const snap = await database.doc(`users/${uid}`).get();
    const data = snap.data() as { role?: unknown } | undefined;
    return normalizeRoleKey(data?.role);
  } catch (error) {
    console.warn("Failed to resolve caller role from Firestore", error);
    return "";
  }
}

/** Roles allowed to manage (list-all / revoke-others) certificates. */
export const MANAGER_ROLE_KEYS = new Set(["admin", "authority"]);

/** Roles eligible to hold a rescue role certificate (request challenge / issuance). */
export const CERT_ELIGIBLE_ROLE_KEYS = new Set(["admin", "fieldteam"]);

function readTruthyFlag(value: unknown): boolean {
  return (
    value === true ||
    value === 1 ||
    (typeof value === "string" &&
      ["true", "1", "yes", "on", "enabled"].includes(value.trim().toLowerCase()))
  );
}

function isAccountDisabledInProfile(data: Record<string, unknown>): boolean {
  if (readTruthyFlag(data.disabled) || readTruthyFlag(data.removed)) {
    return true;
  }
  const status = typeof data.status === "string" ? data.status.trim().toLowerCase() : "";
  return status === "disabled" || status === "removed" || status === "suspended";
}

export interface VerifiedCallerContext {
  role: string;
  agencySlug: string | null;
  isPlatformAdmin: boolean;
  verified: boolean;
}

/**
 * Resolves the caller's role and agency from live Firebase Auth + Firestore state so a disabled,
 * removed, demoted, or unverified account cannot continue obtaining keys or certificates using a
 * still-unexpired ID token.
 */
export async function resolveVerifiedCallerContext(
  request: CallableRequest<unknown>,
  uid: string,
  options: { requireVerified?: boolean } = {},
  database: Firestore = getFirestore()
): Promise<VerifiedCallerContext> {
  // 1. Check live Firebase Auth disabled state (catches accounts disabled after token issuance).
  try {
    const authUser = await getAuth().getUser(uid);
    if (authUser.disabled) {
      throw new HttpsError("permission-denied", "Account is disabled.");
    }
  } catch (error) {
    if (error instanceof HttpsError) throw error;
    const code = (error as { code?: string } | undefined)?.code;
    if (code === "auth/user-not-found") {
      throw new HttpsError("permission-denied", "Account no longer exists.");
    }
    throw new HttpsError("unavailable", "Unable to verify account status.");
  }

  // 2. Read authoritative Firestore profile so role revocation/demotion takes effect immediately.
  const snap = await database.doc(`users/${uid}`).get();
  if (!snap.exists) {
    throw new HttpsError("permission-denied", "User profile not found.");
  }
  const data = (snap.data() ?? {}) as Record<string, unknown>;
  if (isAccountDisabledInProfile(data)) {
    throw new HttpsError("permission-denied", "Account is disabled or removed.");
  }

  const verified = readTruthyFlag(data.verified);
  const isPlatformAdmin =
    readTruthyFlag(data.platformAdmin) ||
    readTruthyFlag(data.globalDashboardAccess) ||
    readTruthyFlag(data.superAdmin);

  const profileRole = normalizeRoleKey(data.role);
  const tokenRole = normalizeRoleKey(
    (request.auth?.token as Record<string, unknown> | undefined)?.role
  );
  const role = profileRole || tokenRole;

  if (options.requireVerified && !verified) {
    throw new HttpsError(
      "permission-denied",
      "Account must be verified before issuing keys or certificates."
    );
  }

  const agencySlug = resolveAgencyMessagingPanelId(data);
  return { role, agencySlug, isPlatformAdmin, verified };
}
