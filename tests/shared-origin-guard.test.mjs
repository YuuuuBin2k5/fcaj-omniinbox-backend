import test from "node:test";
import assert from "node:assert/strict";
import { createOriginGuard } from "../shared/security/origin-guard.mjs";
import { createOriginGuard as api } from "../functions/omni-api-handler/origin-guard.mjs";
import { createOriginGuard as ingest } from "../functions/omni-webhook-ingest/origin-guard.mjs";
import { createOriginGuard as outbound } from "../functions/omni-outbound-sender/origin-guard.mjs";
import { createHandler } from "../functions/omni-outbound-sender/index.mjs";

test("core adapters resolve the same factory with separate caches", async () => {
  for (const factory of [api, ingest, outbound]) assert.equal(factory, createOriginGuard);
  const make = (factory, value) => factory({
    parameterName: "/test/origin",
    ssm: { send: async () => ({ Parameter: { Value: value } }) },
  });
  const event = { headers: { "X-Omni-Origin-Verify": "first" } };
  assert.equal(await make(api, "first")(event), null);
  assert.equal(await make(outbound, "second")(event), 403);
});

test("outbound verifies origin before preflight, auth and external calls without leaking lookup errors", async t => {
  const marker = "synthetic-lookup-marker";
  const logs = ["log", "warn", "error", "info", "debug"].map(level => t.mock.method(console, level, () => {}));
  const unexpected = t.mock.fn(async () => { throw new Error("Unexpected side effect"); });
  const origin = "https://example.invalid";
  const make = (parameter, send) => createHandler({
    env: { ORIGIN_VERIFY_PARAM: parameter, ALLOWED_ORIGIN: origin },
    ssmClient: { send }, ddbClient: { send: unexpected }, fetch: unexpected, createWsClient: unexpected,
  });
  const handler = make("/test/origin", async () => ({ Parameter: { Value: marker } }));
  const options = { httpMethod: "OPTIONS", headers: { "x-omni-origin-verify": marker } };
  const post = { ...options, httpMethod: "POST" };
  const failed = make("/test/origin", async () => { throw new Error(marker); });
  const responses = await Promise.all([
    handler({ httpMethod: "OPTIONS" }),
    handler({ ...post, headers: { "x-omni-origin-verify": "wrong" } }),
    make("  ", unexpected)(post),
    failed(post),
  ]);
  assert.deepEqual(responses.map(r => r.statusCode), [403, 403, 503, 503]);
  for (const response of responses) {
    assert.equal(response.headers["Cache-Control"], "no-store");
    assert.equal(response.headers["Access-Control-Allow-Origin"], origin);
    assert.ok(!JSON.stringify(response).includes(marker));
  }
  assert.equal((await handler(options)).statusCode, 200);
  assert.equal((await handler(post)).statusCode, 401);
  assert.equal(unexpected.mock.callCount(), 0);
  for (const log of logs) assert.equal(log.mock.callCount(), 0);
});
