// Encrypts private values for the site. Run locally; never commit the input file or the password.
// Usage: TRAVEL_SITE_PASSWORD=... node tools/encrypt.mjs <path-to-private.json> <out.json>
import { readFileSync, writeFileSync } from "node:fs";
const { subtle } = globalThis.crypto;
const ITER = 310000;
const [, , inPath, outPath] = process.argv;
const pw = process.env.TRAVEL_SITE_PASSWORD;
if (!pw) { console.error("TRAVEL_SITE_PASSWORD is not set"); process.exit(1); }
if (!inPath || !outPath) { console.error("usage: node tools/encrypt.mjs <in.json> <out.json>"); process.exit(1); }
const data = JSON.parse(readFileSync(inPath, "utf8"));
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
const key = await subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const ct = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(data))));
const b64 = (u) => Buffer.from(u).toString("base64");
writeFileSync(outPath, JSON.stringify({ v: 1, kdf: "PBKDF2-SHA256", iterations: ITER, salt: b64(salt), iv: b64(iv), ct: b64(ct) }) + "\n");
console.log("wrote " + outPath + " (" + Object.keys(data).length + " values)");
