import crypto from "node:crypto";
import { deriveNullifier, domainHash } from "./crypto-primitives.mjs";

/**
 * Utility #3: Proof Expiration Verification
 * Manages time-limited attestations and one-time nullifier revocation registries.
 */
export class ProofExpirationRegistry {
  constructor() {
    this.spentNullifiers = new Set();
    this.revokedIds = new Set();
  }

  issueTimedProof({ subjectId, eligibilityRule, ttlSeconds = 300, nowSec = Math.floor(Date.now() / 1000) }) {
    if (ttlSeconds <= 0) throw new Error("TTL must be > 0");
    const secret = "0x" + crypto.randomBytes(16).toString("hex");
    const expiresAt = nowSec + ttlSeconds;
    const nullifier = deriveNullifier(secret, `${subjectId}:${expiresAt}`);
    const proofId = domainHash("timed_proof", subjectId, eligibilityRule, nullifier, String(expiresAt));
    return { proofId, nullifier, eligibilityRule, issuedAt: nowSec, expiresAt };
  }

  verifyAndConsume(timedProof, nowSec = Math.floor(Date.now() / 1000)) {
    if (this.revokedIds.has(timedProof.proofId)) {
      return { valid: false, status: "REVOKED", reason: "Proof was explicitly revoked" };
    }
    if (nowSec > timedProof.expiresAt) {
      return { valid: false, status: "EXPIRED", reason: `Expired ${nowSec - timedProof.expiresAt}s ago` };
    }
    if (this.spentNullifiers.has(timedProof.nullifier)) {
      return { valid: false, status: "REPLAY_BLOCKED", reason: "Nullifier already consumed" };
    }
    this.spentNullifiers.add(timedProof.nullifier);
    return { valid: true, status: "VERIFIED", remainingTtlSec: timedProof.expiresAt - nowSec };
  }

  revoke(proofId) {
    this.revokedIds.add(proofId);
  }
}
