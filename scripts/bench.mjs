#!/usr/bin/env node
import { generateBalanceAttestation, verifyBalanceAttestation } from "../sdk/attestation.mjs";
import { createSelectiveDisclosure, verifySelectiveDisclosure } from "../sdk/disclosure.mjs";

const ITER = 500;
const t0 = performance.now();
for (let i = 0; i < ITER; i++) {
  const att = generateBalanceAttestation({ walletBalance: 100_000 + i, threshold: 25_000, ttlSeconds: 3600 });
  verifyBalanceAttestation(att, { expectedThreshold: 25_000 });
}
const t1 = performance.now();

const profile = { eligibility: "qualified", assetClass: "USDC", tier: "pro", exactBalance: 999999, address: "SolanaZK" };
const t2 = performance.now();
for (let i = 0; i < ITER; i++) {
  const pkt = createSelectiveDisclosure(profile, ["eligibility", "tier"]);
  verifySelectiveDisclosure(pkt);
}
const t3 = performance.now();

console.log(
  JSON.stringify(
    {
      iterations: ITER,
      attestAndVerifyMs: Number((t1 - t0).toFixed(2)),
      disclosureAndVerifyMs: Number((t3 - t2).toFixed(2))
    },
    null,
    2
  )
);
