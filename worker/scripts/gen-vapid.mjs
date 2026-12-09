// Prints a new VAPID key pair for the push sender. Run it on your own computer:
//   node worker/scripts/gen-vapid.mjs
// Nothing is written to disk and nothing is sent anywhere. Copy the values into the places the README names
// (Worker secrets and a GitHub Actions variable). The private key must never be committed (the gate's secret scan checks).
import { randomBytes, webcrypto } from "node:crypto";

const b64u = (bytes) => Buffer.from(bytes).toString("base64url");

const pair = await webcrypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const publicKey = b64u(new Uint8Array(await webcrypto.subtle.exportKey("raw", pair.publicKey)));
const privateKey = (await webcrypto.subtle.exportKey("jwk", pair.privateKey)).d;

console.log("Public key (not secret). Used for the Worker secret VAPID_PUBLIC_KEY and the app build variable VITE_VAPID_PUBLIC_KEY:");
console.log(publicKey);
console.log("");
console.log("Private key (SECRET). Used only for the Worker secret VAPID_PRIVATE_KEY. Do not paste it anywhere else:");
console.log(privateKey);
console.log("");
console.log("Owner token (SECRET). Worker secret OWNER_TOKEN, and the same code pasted into Pact, Settings, Reminders, Setup code:");
console.log(randomBytes(32).toString("base64url"));
