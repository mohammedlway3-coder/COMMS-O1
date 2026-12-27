import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { SignalingHub } from "../src/index.js";

function makeState() {
  const values = new Map();
  let alarm = null;
  return {
    values,
    storage: {
      async put(key, value) { values.set(key, value); },
      async get(key) { return values.get(key); },
      async delete(key) { values.delete(key); },
      async getAlarm() { return alarm; },
      async setAlarm(value) { alarm = value; },
      async transaction(callback) {
        return callback({
          get: async (key) => values.get(key),
          delete: async (key) => values.delete(key)
        });
      },
      async list({ prefix }) {
        return new Map([...values].filter(([key]) => key.startsWith(prefix)));
      }
    }
  };
}

test("Firebase identity code is verified, hashed, redeemed once, and signed for the same UID", async () => {
  const state = makeState();
  const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" }
  });
  const env = {
    FIREBASE_PROJECT_ID: "rustite-8bfd9",
    FIREBASE_WEB_API_KEY: "test-web-api-key",
    FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      project_id: "rustite-8bfd9",
      client_email: "comms-token-signer@rustite-8bfd9.iam.gserviceaccount.com",
      private_key: privateKey
    })
  };
  const hub = new SignalingHub(state, env);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.match(String(url), /^https:\/\/identitytoolkit\.googleapis\.com\//);
    return Response.json({
      users: [{ localId: "firebase-user-123", emailVerified: true, disabled: false }]
    });
  };

  try {
    const createResponse = await hub.fetch(new Request("https://worker.test/identity/create", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-firebase-id-token",
        "Content-Type": "application/json",
        "CF-Connecting-IP": "192.0.2.10"
      },
      body: JSON.stringify({ componentId: "dev.rustite.comms-o1" })
    }));
    assert.equal(createResponse.status, 200);
    const created = await createResponse.json();
    assert.match(created.code, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(created.componentId, "dev.rustite.comms-o1");
    assert.equal(state.values.size, 1);
    const [storedKey, storedRecord] = [...state.values.entries()][0];
    assert.match(storedKey, /^identity-exchange:[a-f0-9]{64}$/);
    assert.equal(storedRecord.uid, "firebase-user-123");
    assert.equal(storedRecord.componentId, "dev.rustite.comms-o1");
    assert.equal(storedKey.includes(created.code), false);

    const redeemRequest = () => new Request("https://worker.test/identity/redeem", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: created.code, componentId: created.componentId })
    });
    const redeemResponse = await hub.fetch(redeemRequest());
    assert.equal(redeemResponse.status, 200);
    const redeemed = await redeemResponse.json();
    assert.equal(redeemed.uid, "firebase-user-123");

    const [headerPart, payloadPart, signaturePart] = redeemed.customToken.split(".");
    assert.ok(headerPart && payloadPart && signaturePart);
    const tokenPayload = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
    assert.equal(tokenPayload.uid, "firebase-user-123");
    assert.equal(tokenPayload.claims.componentId, "dev.rustite.comms-o1");
    assert.equal(tokenPayload.iss, "comms-token-signer@rustite-8bfd9.iam.gserviceaccount.com");

    const replayResponse = await hub.fetch(redeemRequest());
    assert.equal(replayResponse.status, 401);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("identity endpoints reject missing or incorrect component identity", async () => {
  const state = makeState();
  const hub = new SignalingHub(state, {});
  const response = await hub.fetch(new Request("https://worker.test/identity/redeem", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: "A".repeat(43), componentId: "wrong.component" })
  }));
  assert.equal(response.status, 400);
});
