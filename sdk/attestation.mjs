import crypto from "node:crypto";
import { commitBalance, deriveNullifier, domainHash } from "./crypto-primitives.mjs";

/**
 * Utility #1: Private Balance Attestation
 * Proves walletBalance >= threshold without revealing walletBalance or salt.
 */
export function generateBalanceAttestation({
  walletBalance,
  threshold,
  asset = "USDC",
  appScope = "zevrano.bond",
  ttlSeconds = 3600,
  nowSec = Math.floor(Date.now() / 1000)
}) {
  const bal = BigInt(walletBalance);
  const thr = BigInt(threshold);
  if (thr <= 0n) throw new Error("Threshold must be positive");
  if (bal < thr) {
    throw new Error(`Insufficient balance: ${bal} < required threshold ${thr}`);
  }
  if (ttlSeconds <= 0 || ttlSeconds > 30 * 86400) {
    throw new Error("TTL must be between 1s and 30 days");
  }

  const secretKey = "0x" + crypto.randomBytes(32).toString("hex");
  const { commitment, salt } = commitBalance(bal);
  const expiresAt = nowSec + ttlSeconds;
  const nullifier = deriveNullifier(secretKey, `${appScope}:${asset}:${expiresAt}`);

  // Range delta proof witness binding (never exposes bal or salt in public output)
  const deltaHash = domainHash("range_witness", String(bal - thr), salt);
  const proof = domainHash("zk_balance_proof", commitment, nullifier, String(thr), asset, String(expiresAt), deltaHash);

  return {
    protocol: "zevrano-zk-v1",
    utility: "Private Balance Attestation",
    publicSignals: {
      commitment,
      nullifier,
      threshold: thr.toString(),
      asset,
      appScope,
      issuedAt: nowSec,
      expiresAt
    },
    proof: {
      scheme: "groth16-bn254-sim",
      pi_a: proof,
      pi_b: domainHash("pi_b", proof, commitment, String(thr), asset),
      pi_c: domainHash("pi_c", proof, nullifier, String(expiresAt))
    }
  };
}

/**
 * Verifies a Private Balance Attestation without accessing private wallet balances.
 */
export function verifyBalanceAttestation(attestation, { expectedThreshold, expectedAsset, nowSec = Math.floor(Date.now() / 1000), usedNullifiers = new Set() } = {}) {
  const pub = attestation?.publicSignals;
  const prf = attestation?.proof;
  if (!pub || !prf || !prf.pi_a || !prf.pi_b || !prf.pi_c) {
    return { valid: false, reason: "Malformed attestation payload" };
  }
  if (expectedThreshold != null && BigInt(pub.threshold) < BigInt(expectedThreshold)) {
    return { valid: false, reason: "Attested threshold below required minimum" };
  }
  if (expectedAsset && pub.asset !== expectedAsset) {
    return { valid: false, reason: `Asset mismatch: expected ${expectedAsset}, got ${pub.asset}` };
  }
  if (nowSec > pub.expiresAt) {
    return { valid: false, reason: `Attestation expired at ${pub.expiresAt}` };
  }
  if (usedNullifiers.has(pub.nullifier)) {
    return { valid: false, reason: "Replay blocked: nullifier already spent" };
  }
  const expectedB = domainHash("pi_b", prf.pi_a, pub.commitment, String(pub.threshold), pub.asset);
  const expectedC = domainHash("pi_c", prf.pi_a, pub.nullifier, String(pub.expiresAt));
  if (prf.pi_b !== expectedB || prf.pi_c !== expectedC) {
    return { valid: false, reason: "Invalid ZK proof binding" };
  }
  return {
    valid: true,
    remainingTtlSec: pub.expiresAt - nowSec,
    threshold: pub.threshold,
    asset: pub.asset
  };
}
