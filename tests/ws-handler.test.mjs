import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createHandler, toMillis } from "../functions/omni-ws-handler/index.mjs";

const ticket = randomUUID();
const authEvent = {
  type: "REQUEST",
  methodArn: "arn:aws:execute-api:ap-southeast-2:123456789012:example/prod/$connect",
  requestContext: { routeKey: "$connect", eventType: "CONNECT", connectionId: "c1" },
  queryStringParameters: { ticket },
};

test("WS authorizer rejects malformed requests before any DynamoDB access", async () => {
  const handler = createHandler({ ddbClient: { send: () => assert.fail("unexpected DynamoDB access") } });
  for (const invalid of [
    { queryStringParameters: null },
    { queryStringParameters: { ticket: "bad" } },
    { multiValueQueryStringParameters: { ticket: [ticket, ticket] } },
    { requestContext: { routeKey: "$default" } },
    { methodArn: authEvent.methodArn.replace("$connect", "$default") },
  ]) {
    await assert.rejects(handler({ ...authEvent, ...invalid }), { message: "Unauthorized" });
  }
});

test("WS authorizer checks expiry without consuming a ticket or writing a connection", async () => {
  const now = 1732264200000;
  for (const Item of [undefined, {}, { expiresAt: now }, { expiresAt: now - 1 }]) {
    const handler = createHandler({
      now: () => now,
      ddbClient: {
        async send(cmd) {
          assert.equal(cmd.constructor.name, "GetCommand");
          return { Item };
        },
      },
    });
    await assert.rejects(handler(authEvent), { message: "Unauthorized" });
  }
});

test("WS authorizer fails closed when DynamoDB is unavailable", async () => {
  const failure = new Error("unavailable");
  const handler = createHandler({ ddbClient: { send: () => Promise.reject(failure) } });
  await assert.rejects(handler(authEvent), failure);
});

test("a ticket expiring during the conditional delete cannot create a connection", async () => {
  let clock = 1732264200000;
  const handler = createHandler({
    now: () => clock,
    ddbClient: {
      async send(cmd) {
        assert.equal(cmd.constructor.name, "DeleteCommand");
        clock += 10;
        return { Attributes: { expiresAt: clock } };
      },
    },
  });
  const { requestContext, queryStringParameters } = authEvent;
  assert.equal((await handler({ requestContext, queryStringParameters })).statusCode, 401);
});

test("two authorized handshakes racing for one ticket create only one connection", async () => {
  const now = 1732264200000;
  let record = { expiresAt: now + 60000, clientType: "simulator", agent: "test-agent" };
  const connections = [];
  const ddbClient = {
    async send(cmd) {
      const input = cmd.input;
      if (input.TableName === "OmniWSConnections") {
        connections.push(input.Item);
        return {};
      }
      assert.equal(input.TableName, "OmniIdempotency");
      assert.equal(input.Key.messageKey, "WSTICKET#" + ticket);
      if (cmd.constructor.name === "GetCommand") {
        assert.equal(input.ConsistentRead, true);
        assert.equal(input.ProjectionExpression, "expiresAt");
        return { Item: record && { expiresAt: record.expiresAt } };
      }
      assert.equal(cmd.constructor.name, "DeleteCommand");
      assert.equal(input.ConditionExpression, "attribute_exists(messageKey)");
      if (!record) throw Object.assign(new Error(), { name: "ConditionalCheckFailedException" });
      const Attributes = record;
      record = undefined;
      return { Attributes };
    },
  };
  const handler = createHandler({ now: () => now, ddbClient });
  const { queryStringParameters, requestContext, methodArn } = authEvent;
  const requests = ["c1", "c2"].map((connectionId) => ({
    queryStringParameters,
    requestContext: { ...requestContext, connectionId },
  }));
  for (const request of requests) {
    const result = await handler({ ...authEvent, ...request });
    assert.deepEqual(result.policyDocument.Statement, [
      { Effect: "Allow", Action: "execute-api:Invoke", Resource: methodArn },
    ]);
    assert.ok(result.principalId);
    assert.ok(!JSON.stringify(result).includes(ticket));
  }
  assert.equal(connections.length, 0);
  const responses = await Promise.all(requests.map(handler));
  assert.deepEqual(responses.map((r) => r.statusCode).sort((a, b) => a - b), [200, 401]);
  assert.equal(connections.length, 1);
  assert.equal(connections[0].clientType, "simulator");
  await assert.rejects(handler(authEvent), { message: "Unauthorized" });
});

test("toMillis normalizes both epoch seconds and milliseconds", () => {
  assert.equal(toMillis(1732264260), 1732264260000);
  assert.equal(toMillis(1732264260000), 1732264260000);
  assert.equal(toMillis("invalid"), 0);
});

test("$connect rejects missing, already-used, or expired ticket with 401", async () => {
  const condErr = Object.assign(new Error("Missing"), { name: "ConditionalCheckFailedException" });

  const hUsed = createHandler({
    now: () => 1732264200000,
    ddbClient: {
      async send() {
        throw condErr;
      },
    },
  });

  const missing = await hUsed({ requestContext: { routeKey: "$connect", connectionId: "c1" } });
  assert.equal(missing.statusCode, 401);

  const used = await hUsed({
    requestContext: { routeKey: "$connect", connectionId: "c1" },
    queryStringParameters: { ticket: "used-ticket" },
  });
  assert.equal(used.statusCode, 401);

  const hExpired = createHandler({
    now: () => 1732264265000,
    ddbClient: {
      async send() {
        return { Attributes: { agent: "agent.minh", expiresAt: 1732264260000 } };
      },
    },
  });
  const expired = await hExpired({
    requestContext: { routeKey: "$connect", connectionId: "c1" },
    queryStringParameters: { ticket: "expired-ticket" },
  });
  assert.equal(expired.statusCode, 401);
});

test("$connect stores connection with 3h TTL, $disconnect deletes it, $default replies PONG", async () => {
  const ops = [];
  const handler = createHandler({
    now: () => 1732264200000,
    ddbClient: {
      async send(cmd) {
        ops.push({ type: cmd.constructor.name, input: cmd.input });
        if (cmd.constructor.name === "DeleteCommand" && cmd.input.TableName === "OmniIdempotency") {
          return {
            Attributes: {
              agent: "agent.minh@omniinbox.local",
              expiresAt: 1732264260000,
            },
          };
        }
        return {};
      },
    },
  });

  const connect = await handler({
    requestContext: { routeKey: "$connect", connectionId: "conn-abc" },
    queryStringParameters: { ticket: "good-ticket" },
  });
  assert.equal(connect.statusCode, 200);
  assert.equal(ops[0].input.Key.messageKey, "WSTICKET#good-ticket");
  assert.equal(ops[1].input.Item.connectionId, "conn-abc");
  assert.equal(ops[1].input.Item.agent, "agent.minh@omniinbox.local");
  assert.equal(ops[1].input.Item.ttl, Math.floor(1732264200000 / 1000) + 10800);

  const ping = await handler({
    requestContext: { routeKey: "$default", connectionId: "conn-abc" },
    body: '{"action":"ping"}',
  });
  assert.equal(ping.statusCode, 200);
  assert.equal(JSON.parse(ping.body).event, "PONG");

  const disconnect = await handler({
    requestContext: { routeKey: "$disconnect", connectionId: "conn-abc" },
  });
  assert.equal(disconnect.statusCode, 200);
  assert.equal(ops[2].input.Key.connectionId, "conn-abc");
});

test("$connect defaults clientType to portal and preserves simulator scope", async () => {
  const ops = [];
  const handler = createHandler({
    now: () => 1732264200000,
    ddbClient: {
      async send(cmd) {
        ops.push(cmd.input);
        if (cmd.constructor.name === "DeleteCommand") {
          return {
            Attributes: {
              agent: "agent.minh@omniinbox.local",
              clientType: "simulator",
              expiresAt: 1732264260000,
            },
          };
        }
        return {};
      },
    },
  });

  const res = await handler({
    requestContext: { routeKey: "$connect", connectionId: "conn-sim-1" },
    queryStringParameters: { ticket: "sim-ticket" },
  });
  assert.equal(res.statusCode, 200);
  assert.equal(ops[1].Item.clientType, "simulator");

  const missingConn = await handler({
    requestContext: { routeKey: "$connect" },
    queryStringParameters: { ticket: "sim-ticket" },
  });
  assert.equal(missingConn.statusCode, 400);
});
