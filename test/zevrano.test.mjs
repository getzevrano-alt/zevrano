import test from "node:test";
import assert from "node:assert/strict";
import { generateBalanceAttestation, verifyBalanceAttestation } from "../sdk/attestation.mjs";
import { createSelectiveDisclosure, verifySelectiveDisclosure } from "../sdk/disclosure.mjs";
import { ProofExpirationRegistry } from "../sdk/expiration.mjs";

test("Private Balance Attestation verifies eligibility without exposing balance", () => {
  const att = generateBalanceAttestation({ walletBalance: 120_000, threshold: 25_000, asset: "USDC", ttlSeconds: 600 });
  assert.equal(JSON.stringify(att).includes("120000"), false);
  const res = verifyBalanceAttestation(att, { expectedThreshold: 25_000, expectedAsset: "USDC" });
  assert.equal(res.valid, true);
});

test("Selective Financial Disclosure verifies disclosed attributes and hides rest", () => {
  const packet = createSelectiveDisclosure(
    { tier: "institutional", assetClass: "USDC", exactNetWorth: 4_500_000 },
    ["tier", "assetClass"]
  );
  assert.equal(packet.hiddenAttributeCount, 1);
  assert.equal(JSON.stringify(packet).includes("4500000"), false);
  const res = verifySelectiveDisclosure(packet);
  assert.equal(res.valid, true);
  assert.deepEqual(res.verifiedFields, ["tier", "assetClass"]);
});

test("Proof Expiration Registry enforces TTL and blocks replays", () => {
  const reg = new ProofExpirationRegistry();
  const now = 1_760_000_000;
  const p = reg.issueTimedProof({ subjectId: "zk-user", eligibilityRule: ">=25k", ttlSeconds: 30, nowSec: now });
  assert.equal(reg.verifyAndConsume(p, now + 5).valid, true);
  assert.equal(reg.verifyAndConsume(p, now + 6).status, "REPLAY_BLOCKED");

  const p2 = reg.issueTimedProof({ subjectId: "zk-user-2", eligibilityRule: ">=25k", ttlSeconds: 30, nowSec: now });
  assert.equal(reg.verifyAndConsume(p2, now + 31).status, "EXPIRED");
});
