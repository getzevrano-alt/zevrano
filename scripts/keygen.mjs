#!/usr/bin/env node
import crypto from "node:crypto";
import { domainHash } from "../sdk/crypto-primitives.mjs";

const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
const pubDer = publicKey.export({ type: "spki", format: "der" }).toString("hex");
const privDer = privateKey.export({ type: "pkcs8", format: "der" }).toString("hex");

const vk = {
  protocol: "zevrano-zk-v1",
  curve: "bn254-ed25519-hybrid",
  circuitIds: ["balance_threshold_64", "selective_disclosure_4"],
  verifierKeyId: domainHash("vk", pubDer).slice(0, 18),
  publicKeyHex: pubDer,
  privateKeyFingerprint: domainHash("priv_fp", privDer)
};

console.log(JSON.stringify(vk, null, 2));
