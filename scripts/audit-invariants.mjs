#!/usr/bin/env node
import assert from "node:assert/strict";
import { generateBalanceAttestation, verifyBalanceAttestation } from "../sdk/attestation.mjs";
import { createSelectiveDisclosure, verifySelectiveDisclosure } from "../sdk/disclosure.mjs";
import { ProofExpirationRegistry } from "../sdk/expiration.mjs";

// Invariant 1: Private balance is never serialized in attestation output
const secretBalance = 731942;
const att = generateBalanceAttestation({ walletBalance: secretBalance, threshold: 25000, ttlSeconds: 120 });
assert.equal(JSON.stringify(att).includes(String(secretBalance)), false, "Private balance leaked into attestation");

// Invariant 2: Balance below threshold cannot produce a valid proof
assert.throws(() => generateBalanceAttestation({ walletBalance: 1000, threshold: 25000 }));

// Invariant 3: Selective disclosure hides unrequested attributes
const pkt = createSelectiveDisclosure({ eligibility: "yes", secretHoldings: 999111, wallet: "priv" }, ["eligibility"]);
assert.equal(JSON.stringify(pkt).includes("999111"), false, "Hidden attribute leaked");
assert.equal(verifySelectiveDisclosure(pkt).valid, true);

// Invariant 4: Expiration & Nullifier replay protection
const reg = new ProofExpirationRegistry();
const now = 1_760_000_000;
const p = reg.issueTimedProof({ subjectId: "s1", eligibilityRule: "r1", ttlSeconds: 60, nowSec: now });
assert.equal(reg.verifyAndConsume(p, now + 10).valid, true);
assert.equal(reg.verifyAndConsume(p, now + 11).status, "REPLAY_BLOCKED");

const expired = reg.issueTimedProof({ subjectId: "s2", eligibilityRule: "r1", ttlSeconds: 60, nowSec: now });
assert.equal(reg.verifyAndConsume(expired, now + 61).status, "EXPIRED");

// Invariant 5: Tampered proof fails verification
const tampered = structuredClone(att);
tampered.publicSignals.threshold = "1000000";
assert.equal(verifyBalanceAttestation(tampered).valid, false);

console.log("All 5 Zevrano security & privacy invariants passed.");
