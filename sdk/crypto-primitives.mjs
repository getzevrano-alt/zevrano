import crypto from "node:crypto";

/**
 * Domain-separated SHA-256 hash returning 0x-prefixed 32-byte hex.
 */
export function domainHash(domain, ...parts) {
  const h = crypto.createHash("sha256");
  h.update(`zevrano:${domain}:`);
  for (const p of parts) {
    h.update(typeof p === "string" ? p : JSON.stringify(p));
    h.update("|");
  }
  return "0x" + h.digest("hex");
}

/**
 * Creates a hiding commitment over a private numeric balance and 256-bit salt.
 */
export function commitBalance(balance, saltHex) {
  if (BigInt(balance) < 0n) throw new Error("Balance cannot be negative");
  const salt = saltHex || "0x" + crypto.randomBytes(32).toString("hex");
  const commitment = domainHash("balance_commitment", String(balance), salt);
  return { commitment, salt };
}

/**
 * Derives a deterministic nullifier bound to secret key + epoch/app scope.
 */
export function deriveNullifier(secretKey, scopeId) {
  return domainHash("nullifier", secretKey, scopeId);
}

/**
 * Builds a binary Merkle tree over key-value financial attributes and returns root + proofs.
 */
export function buildAttributeTree(attributes) {
  const entries = Object.entries(attributes).map(([k, v]) => ({
    key: k,
    value: v,
    leaf: domainHash("attr_leaf", k, String(v))
  }));
  if (entries.length === 0) throw new Error("At least one attribute is required");

  // Pad to power of two
  const size = 1 << Math.ceil(Math.log2(Math.max(2, entries.length)));
  const leaves = entries.map((e) => e.leaf);
  while (leaves.length < size) {
    leaves.push(domainHash("attr_pad", String(leaves.length)));
  }

  const levels = [leaves];
  while (levels[levels.length - 1].length > 1) {
    const cur = levels[levels.length - 1];
    const next = [];
    for (let i = 0; i < cur.length; i += 2) {
      next.push(domainHash("merkle_node", cur[i], cur[i + 1]));
    }
    levels.push(next);
  }

  const root = levels[levels.length - 1][0];

  function getProof(index) {
    const path = [];
    let idx = index;
    for (let lvl = 0; lvl < levels.length - 1; lvl++) {
      const isRight = idx % 2 === 1;
      const siblingIdx = isRight ? idx - 1 : idx + 1;
      path.push({ sibling: levels[lvl][siblingIdx], position: isRight ? "left" : "right" });
      idx = Math.floor(idx / 2);
    }
    return path;
  }

  return { root, entries, getProof };
}

/**
 * Verifies a Merkle inclusion proof for a single disclosed attribute.
 */
export function verifyAttributeProof(root, key, value, proof) {
  let cur = domainHash("attr_leaf", key, String(value));
  for (const step of proof) {
    cur =
      step.position === "left"
        ? domainHash("merkle_node", step.sibling, cur)
        : domainHash("merkle_node", cur, step.sibling);
  }
  return cur === root;
}
