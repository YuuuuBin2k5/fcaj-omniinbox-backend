import test from "node:test";
import assert from "node:assert/strict";

import {
  createOriginGuard as createIngestGuard,
} from "../functions/omni-webhook-ingest/origin-guard.mjs";

import {
  createOriginGuard as createApiGuard,
} from "../functions/omni-api-handler/origin-guard.mjs";

import {
  createHandler as createIngestHandler,
} from "../functions/omni-webhook-ingest/index.mjs";

import {
  createHandler as createApiHandler,
} from "../functions/omni-api-handler/index.mjs";

const HEADER = "x-omni-origin-verify";
const SECRET = "unit-test-only-secret";
const PARAMETER = "/unit-test/origin";
const ALLOWED_ORIGIN = "https://example.invalid";

const eventWithOrigin = (value = SECRET) => ({
  headers: { [HEADER]: value },
});

for (const [name, createGuard] of [
  ["ingest", createIngestGuard],
  ["api", createApiGuard],
]) {
  test(`${name}: header validation, secret and cache`, async () => {
    let reads = 0;
    let time = 1000;

    const guard = createGuard({
      parameterName: PARAMETER,
      now: () => time,
      ssm: {
        async send(command) {
          reads++;
          assert.equal(command.input.Name, PARAMETER);
          assert.equal(command.input.WithDecryption, true);
          return { Parameter: { Value: SECRET } };
        },
      },
    });

    assert.equal(await guard({}), 403);
    assert.equal(await guard(eventWithOrigin("")), 403);
    assert.equal(await guard(eventWithOrigin("a,b")), 403);

    assert.equal(await guard({
      multiValueHeaders: {
        [HEADER]: [SECRET, SECRET],
      },
    }), 403);

    assert.equal(reads, 0);

    assert.equal(await guard(eventWithOrigin("wrong")), 403);
    assert.equal(await guard(eventWithOrigin()), null);

    assert.equal(await guard({
      headers: { "X-Omni-Origin-Verify": SECRET },
    }), null);

    assert.equal(await guard({
      headers: { [HEADER]: "wrong" },
      multiValueHeaders: { [HEADER]: [SECRET] },
    }), null);

    assert.equal(reads, 1);

    time += 59_999;

    assert.equal(await guard(eventWithOrigin()), null);
    assert.equal(reads, 1);

    time += 1;

    assert.equal(await guard(eventWithOrigin()), null);
    assert.equal(reads, 2);
  });

  test(`${name}: fail closed when SSM is unavailable`, async () => {
    const failedGuard = createGuard({
      parameterName: PARAMETER,
      ssm: {
        async send() {
          throw new Error("Mock SSM unavailable");
        },
      },
    });

    assert.equal(await failedGuard(eventWithOrigin()), 503);

    const missingParameterGuard = createGuard({
      ssm: {
        async send() {
          assert.fail("SSM must not be called");
        },
      },
    });

    assert.equal(
      await missingParameterGuard(eventWithOrigin()),
      503
    );

    const emptySecretGuard = createGuard({
      parameterName: PARAMETER,
      ssm: {
        async send() {
          return { Parameter: { Value: "" } };
        },
      },
    });

    assert.equal(await emptySecretGuard(eventWithOrigin()), 503);
  });
}

for (const [name, createHandler] of [
  ["ingest", createIngestHandler],
  ["api", createApiHandler],
]) {
  test(`${name}: handler rejects invalid origin before business logic`, async () => {
    let businessCalls = 0;

    const businessClient = {
      async send() {
        businessCalls++;
        throw new Error("Business operation must not run");
      },
    };

    const handler = createHandler({
      env: {
        ORIGIN_VERIFY_PARAM: PARAMETER,
        ALLOWED_ORIGIN,
        ALLOW_SIMULATOR: "false",
        REQUIRE_SIMULATOR_AUTH: "true",
      },
      ssmClient: {
        async send() {
          return { Parameter: { Value: SECRET } };
        },
      },
      sqsClient: businessClient,
      ddbClient: businessClient,
    });

    const base = {
      httpMethod: name === "ingest" ? "POST" : "GET",
      resource: name === "ingest"
        ? "/webhook/{channel}"
        : "/conversations",
      pathParameters: { channel: "telegram" },
      body: "{}",
    };

    for (const headers of [{}, { [HEADER]: "wrong" }]) {
      const response = await handler({ ...base, headers });

      assert.equal(response.statusCode, 403);
      assert.equal(response.headers["Cache-Control"], "no-store");
      assert.equal(
        response.headers["Access-Control-Allow-Origin"],
        ALLOWED_ORIGIN
      );
    }

    assert.equal(businessCalls, 0);
  });

  test(`${name}: valid origin preserves downstream security`, async () => {
    const businessClient = {
      async send() {
        assert.fail("Business operation must not run");
      },
    };

    const handler = createHandler({
      env: {
        ORIGIN_VERIFY_PARAM: PARAMETER,
        ALLOWED_ORIGIN,
        ALLOW_SIMULATOR: "false",
        REQUIRE_SIMULATOR_AUTH: "true",
      },
      ssmClient: {
        async send() {
          return { Parameter: { Value: SECRET } };
        },
      },
      sqsClient: businessClient,
      ddbClient: businessClient,
    });

    const event = {
      ...eventWithOrigin(),
      httpMethod: name === "ingest" ? "POST" : "GET",
      resource: name === "ingest"
        ? "/simulator/webhook/{channel}"
        : "/conversations",
      pathParameters: { channel: "webchat" },
      requestContext: {},
      body: "{}",
    };

    const response = await handler(event);

    assert.equal(
      response.statusCode,
      name === "ingest" ? 403 : 401
    );

    const preflight = await handler({
      ...event,
      httpMethod: "OPTIONS",
    });

    assert.equal(preflight.statusCode, 200);
    assert.equal(preflight.headers["Cache-Control"], "no-store");
  });
}