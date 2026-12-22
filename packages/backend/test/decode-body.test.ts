import assert from "node:assert/strict";
import test from "node:test";
import Fastify from "fastify";
import { decodeBody } from "../src/lib/decode-body.js";

const TEXT = "/dav/server.php/files/personal/%2e%2e/%2e%2e//%2e%2e/data/settings.xml è <b>";

function buildApp() {
  const app = Fastify();
  app.post(
    "/",
    {
      preValidation: decodeBody,
      schema: { body: { type: "object", required: ["text"], properties: { text: { type: "string", maxLength: 100 } } } },
    },
    async (request) => request.body,
  );
  return app;
}

const encode = (value: string) => ({ encoded: Buffer.from(value).toString("base64url") });

test("decodeBody restores the original body", async () => {
  const res = await buildApp().inject({ method: "POST", url: "/", payload: encode(JSON.stringify({ text: TEXT })) });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { text: TEXT });
});

test("decodeBody leaves plain JSON bodies unchanged", async () => {
  const res = await buildApp().inject({ method: "POST", url: "/", payload: { text: TEXT } });
  assert.deepEqual(res.json(), { text: TEXT });
});

test("decoded bodies are still validated against the schema", async () => {
  const res = await buildApp().inject({ method: "POST", url: "/", payload: encode(JSON.stringify({ text: "x".repeat(101) })) });
  assert.equal(res.statusCode, 400);
});

test("an invalid encoded body is rejected", async () => {
  const res = await buildApp().inject({ method: "POST", url: "/", payload: encode("not json") });
  assert.equal(res.statusCode, 400);
});
