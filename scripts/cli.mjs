#!/usr/bin/env node
import { generateBalanceAttestation, verifyBalanceAttestation } from "../sdk/attestation.mjs";
import { createSelectiveDisclosure, verifySelectiveDisclosure } from "../sdk/disclosure.mjs";
import { ProofExpirationRegistry } from "../sdk/expiration.mjs";

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const cur = argv[i];
    if (cur.startsWith("--")) {
      const k = cur.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        args[k] = next;
        i++;
      } else {
        args[k] = true;
      }
    } else {
      args._.push(cur);
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const cmd = args._[0] || "attest";

if (cmd === "attest") {
  const balance = Number(args.balance ?? 84200);
  const threshold = Number(args.threshold ?? 25000);
  const asset = String(args.asset || "USDC");
  const ttl = Number(args.ttl ?? 3600);
  const att = generateBalanceAttestation({ walletBalance: balance, threshold, asset, ttlSeconds: ttl });
  const check = verifyBalanceAttestation(att, { expectedThreshold: threshold, expectedAsset: asset });
  console.log(JSON.stringify({ attestation: att, verification: check }, null, 2));
} else if (cmd === "disclose") {
  const profile = {
    eligibility: "qualified",
    assetClass: "stablecoin-usdc",
    tier: String(args.tier || "institutional"),
    exactBalanceUsd: 1842500,
    walletAddress: "7xKpZevrano9mQzPrivateHoldings",
    solvencyRatio: "4.2x"
  };
  const fields = String(args.fields || "eligibility,assetClass").split(",").map((s) => s.trim()).filter(Boolean);
  const packet = createSelectiveDisclosure(profile, fields);
  const check = verifySelectiveDisclosure(packet);
  console.log(JSON.stringify({ packet, verification: check }, null, 2));
} else if (cmd === "expire") {
  const reg = new ProofExpirationRegistry();
  const ttl = Number(args.ttl ?? 5);
  const now = 1_760_000_000;
  const proof = reg.issueTimedProof({ subjectId: "wallet:zk-01", eligibilityRule: "balance>=25000", ttlSeconds: ttl, nowSec: now });
  const beforeExpiry = reg.verifyAndConsume(proof, now + 1);
  const replay = reg.verifyAndConsume(proof, now + 2);
  const afterExpiry = reg.verifyAndConsume(
    reg.issueTimedProof({ subjectId: "wallet:zk-02", eligibilityRule: "balance>=25000", ttlSeconds: ttl, nowSec: now }),
    now + ttl + 10
  );
  console.log(JSON.stringify({ beforeExpiry, replay, afterExpiry }, null, 2));
} else {
  console.error(`Unknown command: ${cmd}. Use: attest | disclose | expire`);
  process.exit(1);
}
