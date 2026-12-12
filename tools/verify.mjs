// Decrypt test: TRAVEL_SITE_PASSWORD=... node tools/verify.mjs <enc.json> — prints only key count, never values or password.
import { readFileSync } from "node:fs";
const { subtle } = globalThis.crypto;
const e = JSON.parse(readFileSync(process.argv[2], "utf8"));
const u = (s) => new Uint8Array(Buffer.from(s, "base64"));
const base = await subtle.importKey("raw", new TextEncoder().encode(process.env.TRAVEL_SITE_PASSWORD || ""), "PBKDF2", false, ["deriveKey"]);
const key = await subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: u(e.salt), iterations: e.iterations }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
try {
  const pt = await subtle.decrypt({ name: "AES-GCM", iv: u(e.iv) }, key, u(e.ct));
  const obj = JSON.parse(new TextDecoder().decode(pt));
  console.log("DECRYPT_OK keys=" + Object.keys(obj).length);
} catch { console.log("DECRYPT_FAIL"); process.exit(1); }
