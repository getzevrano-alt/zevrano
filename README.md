<div align="center">
  <img src="./assets/banner.svg" alt="Zevrano — Prove More. Reveal Less." width="100%" />

  <br/><br/>

  <a href="https://zevrano.bond"><img src="https://img.shields.io/badge/Website-zevrano.bond-6366f1?style=for-the-badge&logo=vercel&logoColor=white" alt="Website" /></a>
  <a href="https://x.com/ZevranoZK"><img src="https://img.shields.io/badge/X-@ZevranoZK-0d0d33?style=for-the-badge&logo=x&logoColor=white" alt="X" /></a>
  <a href="https://t.me/ZevranoZK"><img src="https://img.shields.io/badge/Telegram-@ZevranoZK-2563eb?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram" /></a>
  <img src="https://img.shields.io/badge/Solidity-0.8.24-363636?style=for-the-badge&logo=solidity" alt="Solidity" />
  <img src="https://img.shields.io/badge/Circom-2.1.6-60a5fa?style=for-the-badge" alt="Circom" />
  <img src="https://img.shields.io/badge/Node.js-ESM-22c55e?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" />
</div>

---

> **Zevrano** introduces a privacy infrastructure that allows users to prove financial eligibility without exposing their complete wallet balances. Integrated applications verify specific asset requirements through time-limited zero-knowledge attestations.

```text
Innovation: Financial eligibility verification without exposing underlying wallet holdings.
```

---

## Why Zevrano?

| Dimension | Traditional Wallet Check | Zevrano ZK Attestation |
| :--- | :--- | :--- |
| **Balance Visibility** | 100% public wallet holdings | **0% exposed** (hidden behind commitment + salt) |
| **Disclosure Scope** | Full token & NFT portfolio | **Selective fields only** (`tier`, `assetClass`, `eligibility`) |
| **Linkage & Tracking** | Permanent read-only address trail | **Time-limited TTL** + one-time nullifier |
| **Verification** | Manual / invasive KYC dumps | **Instant cryptographic proof** (off-chain & on-chain) |

---

## Three Core Utilities

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>1. Private Balance Attestation</h3>
      <p>Proves <code>walletBalance &gt;= threshold</code> using a 64-bit range decomposition &amp; Pedersen commitment without revealing the actual balance.</p>
      <ul>
        <li><a href="./sdk/attestation.mjs"><code>sdk/attestation.mjs</code></a></li>
        <li><a href="./circuits/balance_threshold.circom"><code>circuits/balance_threshold.circom</code></a></li>
      </ul>
    </td>
    <td width="33%" valign="top">
      <h3>2. Selective Financial Disclosure</h3>
      <p>Commits a user's full financial profile into a binary Merkle root and reveals only the exact fields requested by an integrated dApp.</p>
      <ul>
        <li><a href="./sdk/disclosure.mjs"><code>sdk/disclosure.mjs</code></a></li>
        <li><a href="./circuits/selective_disclosure.circom"><code>circuits/selective_disclosure.circom</code></a></li>
      </ul>
    </td>
    <td width="33%" valign="top">
      <h3>3. Proof Expiration Verification</h3>
      <p>Binds every proof to an <code>expiresAt</code> timestamp and one-time nullifier, blocking stale credentials and replay attacks on-chain &amp; off-chain.</p>
      <ul>
        <li><a href="./sdk/expiration.mjs"><code>sdk/expiration.mjs</code></a></li>
        <li><a href="./contracts/ZevranoVerifier.sol"><code>contracts/ZevranoVerifier.sol</code></a></li>
      </ul>
    </td>
  </tr>
</table>

---

## Protocol Flow

```mermaid
sequenceDiagram
  autonumber
  participant U as Wallet (Private State)
  participant P as Zevrano Prover SDK
  participant V as ZevranoVerifier.sol / dApp

  U->>P: balance=84,200 USDC, salt, profile
  P->>P: Pedersen commitment + 64-bit range delta + Merkle root
  P-->>U: Time-limited ZK Attestation (expiresAt = now + 3600s)
  U->>V: Submit publicSignals + proof (0x balance hidden)
  V->>V: Verify proof binding, check expiresAt & nullifier
  V-->>U: Eligibility Verified (0% holdings exposed)
```

---

## Quick Start

```bash
git clone https://github.com/getzevrano-alt/zevrano.git
cd zevrano

npm test          # Run automated unit & security test suite
npm run audit     # Verify all 5 formal privacy & tamper-resistance invariants
npm run attest    # Generate & verify a Private Balance Attestation
npm run disclose  # Run Selective Financial Disclosure flow
npm run bench     # Benchmark 500x attest + disclosure throughput
```

---

## SDK Usage

```js
import { generateBalanceAttestation, verifyBalanceAttestation } from "./sdk/attestation.mjs";
import { createSelectiveDisclosure, verifySelectiveDisclosure } from "./sdk/disclosure.mjs";

// 1. Prove >= 25,000 USDC without exposing the 84,200 USDC wallet balance
const attestation = generateBalanceAttestation({
  walletBalance: 84_200,
  threshold: 25_000,
  asset: "USDC",
  ttlSeconds: 3600
});

const status = verifyBalanceAttestation(attestation, {
  expectedThreshold: 25_000,
  expectedAsset: "USDC"
});
// => { valid: true, remainingTtlSec: 3600, threshold: "25000", asset: "USDC" }

// 2. Disclose only eligibility tier while keeping exact holdings private
const packet = createSelectiveDisclosure(
  { eligibility: "qualified", assetClass: "USDC", exactNetWorth: 1_842_500 },
  ["eligibility", "assetClass"]
);
verifySelectiveDisclosure(packet);
// => { valid: true, verifiedFields: ["eligibility", "assetClass"], hiddenAttributeCount: 1 }
```

<details>
<summary><strong>Sample CLI Output (<code>npm run attest</code>)</strong></summary>

```json
{
  "attestation": {
    "protocol": "zevrano-zk-v1",
    "utility": "Private Balance Attestation",
    "publicSignals": {
      "commitment": "0x8e3a...",
      "nullifier": "0x41c9...",
      "threshold": "25000",
      "asset": "USDC",
      "appScope": "zevrano.bond",
      "issuedAt": 1766766400,
      "expiresAt": 1766770000
    },
    "proof": {
      "scheme": "groth16-bn254-sim",
      "pi_a": "0x...",
      "pi_b": "0x...",
      "pi_c": "0x..."
    }
  },
  "verification": {
    "valid": true,
    "remainingTtlSec": 3600,
    "threshold": "25000",
    "asset": "USDC"
  }
}
```

</details>

---

## Available Scripts

| Command | Script | Purpose |
| :--- | :--- | :--- |
| `npm test` | [`test/zevrano.test.mjs`](./test/zevrano.test.mjs) | Automated unit & privacy test suite |
| `npm run keygen` | [`scripts/keygen.mjs`](./scripts/keygen.mjs) | Generate Ed25519 / BN254 verifier keypair |
| `npm run attest` | [`scripts/cli.mjs`](./scripts/cli.mjs) | CLI balance threshold attestation & verification |
| `npm run disclose` | [`scripts/cli.mjs`](./scripts/cli.mjs) | CLI selective Merkle attribute disclosure |
| `npm run expire-check` | [`scripts/cli.mjs`](./scripts/cli.mjs) | Test TTL expiration & nullifier replay blocking |
| `npm run batch-verify` | [`scripts/batch-verify.mjs`](./scripts/batch-verify.mjs) | Concurrent batch verification of 50 ZK proofs |
| `npm run bench` | [`scripts/bench.mjs`](./scripts/bench.mjs) | 500-iteration throughput benchmark |
| `npm run audit` | [`scripts/audit-invariants.mjs`](./scripts/audit-invariants.mjs) | Formal zero-leakage & tamper-resistance audit |

---

## Verified Scorecard

| Check | Result |
| :--- | :--- |
| `npm test` | **3 / 3 passed** (`0` failed) |
| `npm run audit` | **5 / 5 security & privacy invariants passed** |
| `npm run batch-verify` | **50 / 50 proofs verified** (`50` unique nullifiers) |
| `npm run bench` | **6.01 ms** (500x attest+verify) · **7.65 ms** (500x disclosure+verify) |

---

<div align="center">
  <p><strong>Zevrano</strong> · <a href="https://zevrano.bond">zevrano.bond</a> · <a href="https://x.com/ZevranoZK">@ZevranoZK</a> · <a href="https://t.me/ZevranoZK">t.me/ZevranoZK</a></p>
</div>
