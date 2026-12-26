#!/usr/bin/env node
import { generateBalanceAttestation, verifyBalanceAttestation } from "../sdk/attestation.mjs";

const COUNT = 50;
const usedNullifiers = new Set();
let passed = 0;

for (let i = 0; i < COUNT; i++) {
  const threshold = 10_000 + (i % 5) * 5_000;
  const walletBalance = threshold + 1_000 + i * 250;
  const att = generateBalanceAttestation({ walletBalance, threshold, asset: "USDC", ttlSeconds: 600 });
  const res = verifyBalanceAttestation(att, { expectedThreshold: threshold, expectedAsset: "USDC", usedNullifiers });
  if (res.valid) {
    usedNullifiers.add(att.publicSignals.nullifier);
    passed++;
  }
}

console.log(JSON.stringify({ total: COUNT, verified: passed, uniqueNullifiers: usedNullifiers.size }, null, 2));
if (passed !== COUNT) process.exit(1);
