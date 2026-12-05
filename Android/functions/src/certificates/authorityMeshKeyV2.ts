import { onCall, HttpsError, CallableRequest } from "firebase-functions/v2/https";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import * as crypto from "crypto";
import { requireUid, resolveVerifiedCallerContext, CERT_ELIGIBLE_ROLE_KEYS } from "./callerRole";
import { AUTHORITY_KEY_PERIOD_MS, AUTHORITY_KEY_OVERLAP_MS, authorityKeyEpoch, validateAuthorityKeyProof, authorityRolloutAllows } from "./authorityMeshKeyPolicy";

const GROUP_KEY_BYTES = 32;

async function assertAuthorityEligible(request: CallableRequest<unknown>): Promise<string> {
  const uid = requireUid(request);
  const caller = await resolveVerifiedCallerContext(request, uid, { requireVerified: true });
  if (!CERT_ELIGIBLE_ROLE_KEYS.has(caller.role)) {
    throw new HttpsError(
      "permission-denied",
      "Only verified admin or fieldteam roles may fetch the authority mesh key."
    );
  }
  return uid;
}

/**
 * Returns the shared authority-mesh group key to a verified admin/fieldteam device.
 *
 * The key lets only authorities decrypt/produce authority-mesh traffic. It is generated lazily as
 * a random 256-bit key on first request and persisted to that epoch's authorityMeshKeys document, so every
 * authority device that calls this derives the *same* key and can interoperate. Civilians never
 * pass the role check and never receive it. The doc is only ever read/written via the Admin SDK
 * here (clients are denied direct read access in firestore.rules).
 *
 * Current and exactly one next epoch are prefetched for offline continuity. Both leases are
 * capped by certificate expiry. Revocation prevents further fetches; a previously issued next
 * key remains usable until its bounded expiry. No legacy key is returned.
 */
export const issueAuthorityMeshKeyV2 = onCall(
  { enforceAppCheck: true },
  async (request) => {
    const uid = await assertAuthorityEligible(request);

    const db = getFirestore();
    const now = Date.now();
    const epoch = authorityKeyEpoch(now);
    const ref = db.doc(`authorityMeshKeys/${epoch.keyId}`);

    return await db.runTransaction(async (tx) => {
      const device = await tx.get(db.doc(`certificates/cert_${uid}`));
      const certificate = device.data() as Record<string, unknown> | undefined;
      try { validateAuthorityKeyProof(uid, request.data, certificate, now); }
      catch { throw new HttpsError("permission-denied", "An active device certificate and a fresh device signature are required."); }
      const rollout = await tx.get(db.doc("securityProtocolRollouts/authority-v2"));
      if (!authorityRolloutAllows(uid, rollout.data())) {
        throw new HttpsError("failed-precondition", "The secure authority protocol is not enabled for this account yet.");
      }
      const certificateExpiry = certificate!.expiresAtMs as number;
      const nextEpoch = authorityKeyEpoch(now + AUTHORITY_KEY_PERIOD_MS);
      const nextRef = db.doc(`authorityMeshKeys/${nextEpoch.keyId}`);
      // Firestore transactions require every read before the first write.
      const snap = await tx.get(ref);
      const nextSnap = certificateExpiry > nextEpoch.notBeforeMs ? await tx.get(nextRef) : null;
      const issue = (window: typeof epoch, target: typeof ref, snapshot: typeof snap) => {
        const existing = snapshot.data() as { keyId?: string; keyBase64?: string } | undefined;
        const keyBase64 = snapshot.exists && existing?.keyId === window.keyId &&
          typeof existing.keyBase64 === "string" && Buffer.from(existing.keyBase64, "base64").length === GROUP_KEY_BYTES
          ? existing.keyBase64 : crypto.randomBytes(GROUP_KEY_BYTES).toString("base64");
        if (keyBase64 !== existing?.keyBase64) {
          tx.set(target, { ...window, keyBase64, createdAt: FieldValue.serverTimestamp() });
        }
        return { ...window, keyBase64,
          expiresAtMs: Math.min(window.expiresAtMs, certificateExpiry),
          receiveUntilMs: Math.min(window.expiresAtMs + AUTHORITY_KEY_OVERLAP_MS, certificateExpiry) };
      };
      const current = issue(epoch, ref, snap);
      // Flat current fields remain compatible with clients predating offline prefetch.
      return { ...current, ...(nextSnap ? { nextLease: issue(nextEpoch, nextRef, nextSnap) } : {}) };
    });
  }
);
