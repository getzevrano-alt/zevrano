import { buildAttributeTree, verifyAttributeProof } from "./crypto-primitives.mjs";

/**
 * Utility #2: Selective Financial Disclosure
 * Commits all wallet attributes into a Merkle root and discloses ONLY requested fields.
 */
export function createSelectiveDisclosure(fullProfile, discloseFields = []) {
  const tree = buildAttributeTree(fullProfile);
  const disclosed = {};

  for (const field of discloseFields) {
    const idx = tree.entries.findIndex((e) => e.key === field);
    if (idx === -1) throw new Error(`Unknown profile attribute: ${field}`);
    disclosed[field] = {
      value: tree.entries[idx].value,
      merkleProof: tree.getProof(idx)
    };
  }

  return {
    protocol: "zevrano-zk-v1",
    utility: "Selective Financial Disclosure",
    merkleRoot: tree.root,
    hiddenAttributeCount: tree.entries.length - Object.keys(disclosed).length,
    disclosed
  };
}

/**
 * Verifies every disclosed attribute against the committed Merkle root.
 */
export function verifySelectiveDisclosure(packet) {
  if (!packet?.merkleRoot || !packet?.disclosed) {
    return { valid: false, reason: "Invalid disclosure packet" };
  }
  const verifiedFields = [];
  for (const [key, entry] of Object.entries(packet.disclosed)) {
    const ok = verifyAttributeProof(packet.merkleRoot, key, entry.value, entry.merkleProof);
    if (!ok) {
      return { valid: false, reason: `Merkle proof failed for field "${key}"` };
    }
    verifiedFields.push(key);
  }
  return { valid: true, verifiedFields, hiddenAttributeCount: packet.hiddenAttributeCount };
}
