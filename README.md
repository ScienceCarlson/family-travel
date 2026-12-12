# Carlson family travel

Static site: perks and rewards, the Hawaii itinerary (Mar 12–21, 2027) and an East Coast road trip planner.

Private values (rewards numbers, corporate codes, confirmations) are not in this repo in plain text. They live only in `private.enc.json`, encrypted with AES-256-GCM using a key derived from a password with PBKDF2-SHA256 (310,000 iterations, random salt). The page decrypts them in the browser with Web Crypto after you enter the password.

To rebuild the encrypted file (on a machine that has the plaintext JSON, which is never committed):

```
TRAVEL_SITE_PASSWORD=... node tools/encrypt.mjs /path/to/private.json private.enc.json
```
