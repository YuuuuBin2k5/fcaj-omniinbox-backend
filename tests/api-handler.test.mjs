import test from "node:test";
import assert from "node:assert/strict";
import { createHandler as createHandlerWithRealOriginGuard, resolveAgentId } from "../functions/omni-api-handler/index.mjs";

// Business unit tests assume a verified origin.
// Real Origin Guard behavior is tested separately.
const createHandler = (deps = {}) =>
  createHandlerWithRealOriginGuard({
    ...deps,
    verifyOrigin: deps.verifyOrigin ?? (async () => null),
  });

const AUTH_CONTEXT = {
  authorizer: { claims: { email: "agent.minh@omniinbox.local" } },
};

test("resolveAgentId prefers email when Cognito generates a UUID cognito:username", () => {
  assert.equal(
    resolveAgentId({
      "cognito:username": "550e8400-e29b-41d4-a716-446655440000",
      email: "agent.minh@omniinbox.local",
    }),
    "agent.minh@omniinbox.local"
  );
  assert.equal(
    resolveAgentId({
      "cognito:username": "agent.lan@omniinbox.local",
      email: "agent.lan@omniinbox.local",
    }),
    "agent.lan@omniinbox.local"
  );
});

test("GET /conversations queries gsi-all-by-time, strips gsi1pk, and returns nextToken=null at end", async () => {
  const queries = [];
  const handler = createHandler({
    ddbClient: {
      async send(cmd) {
        if (cmd.constructor.name === "QueryCommand") {
          queries.push(cmd.input);
          return {
            Items: [
              {
                conversationId: "CONV#telegram#678901234",
                gsi1pk: "CONV",
                channel: "telegram",
                status: "OPEN",
              },
            ],
            LastEvaluatedKey: undefined,
          };
        }
        return {};
      },
    },
  });

  const res = await handler({
    httpMethod: "GET",
    resource: "/conversations",
    requestContext: AUTH_CONTEXT,
    queryStringParameters: { channel: "Telegram", status: "OPEN", limit: "25" },
  });

  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(queries[0].IndexName, "gsi-all-by-time");
  assert.equal(queries[0].ScanIndexForward, false);
  assert.equal(queries[0].Limit, 25);
  assert.equal(body.nextToken, null);
  assert.equal(body.conversations[0].gsi1pk, undefined);
  assert.equal(body.conversations[0].version, 0);
});

test("GET /conversations/{conversationId}/messages decodes %23 and reverses newest-first order", async () => {
  const queries = [];
  const handler = createHandler({
    ddbClient: {
      async send(cmd) {
        queries.push(cmd.input);
        return {
          Items: [
            { messageId: "MSG#2#b", content: "second" },
            { messageId: "MSG#1#a", content: "first" },
          ],
          LastEvaluatedKey: { conversationId: "CONV#telegram#1", messageId: "MSG#1#a" },
        };
      },
    },
  });

  const res = await handler({
    httpMethod: "GET",
    resource: "/conversations/{conversationId}/messages",
    requestContext: AUTH_CONTEXT,
    pathParameters: { conversationId: "CONV%23telegram%231" },
  });

  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(queries[0].ExpressionAttributeValues[":cid"], "CONV#telegram#1");
  assert.equal(body.conversationId, "CONV#telegram#1");
  assert.deepEqual(
    body.messages.map((m) => m.messageId),
    ["MSG#1#a", "MSG#2#b"]
  );
  assert.ok(typeof body.nextToken === "string" && body.nextToken.length > 0);
});

test("PATCH /conversations/{id} returns 409 with current conversation (without gsi1pk) on conflict", async () => {
  const handler = createHandler({
    ddbClient: {
      async send(cmd) {
        if (cmd.constructor.name === "UpdateCommand") {
          const err = new Error("Condition failed");
          err.name = "ConditionalCheckFailedException";
          throw err;
        }
        if (cmd.constructor.name === "GetCommand") {
          return {
            Item: {
              conversationId: "CONV#shopee#u1",
              gsi1pk: "CONV",
              assignedAgent: "agent.lan@omniinbox.local",
              status: "IN_PROGRESS",
            },
          };
        }
        return {};
      },
    },
  });

  const res = await handler({
    httpMethod: "PATCH",
    resource: "/conversations/{conversationId}",
    requestContext: AUTH_CONTEXT,
    pathParameters: { conversationId: "CONV%23shopee%23u1" },
    body: JSON.stringify({
      assignedAgent: "agent.minh@omniinbox.local",
      expectedAssignedAgent: "unassigned",
      expectedVersion: 0,
    }),
  });

  assert.equal(res.statusCode, 409);
  const body = JSON.parse(res.body);
  assert.equal(body.conversation.assignedAgent, "agent.lan@omniinbox.local");
  assert.equal(body.conversation.gsi1pk, undefined);
});

test("PATCH validates bad payload and broadcasts CONVERSATION_UPDATED on success", async () => {
  const broadcasts = [];
  const handler = createHandler({
    env: { WS_ENDPOINT: "https://ws.example.com/prod" },
    ddbClient: {
      async send(cmd) {
        if (cmd.constructor.name === "UpdateCommand") {
          return {
            Attributes: {
              conversationId: "CONV#shopee#u1",
              gsi1pk: "CONV",
              status: "RESOLVED",
              version: cmd.input.ExpressionAttributeValues[":nextVersion"],
              assignedAgent: "agent.minh@omniinbox.local",
            },
          };
        }
        if (cmd.constructor.name === "ScanCommand") {
          return { Items: [{ connectionId: "c1" }] };
        }
        return {};
      },
    },
    createWsClient: () => ({
      async send(cmd) {
        broadcasts.push(JSON.parse(Buffer.from(cmd.input.Data).toString("utf8")));
      },
    }),
  });

  const bad = await handler({
    httpMethod: "PATCH",
    resource: "/conversations/{conversationId}",
    requestContext: AUTH_CONTEXT,
    pathParameters: { conversationId: "CONV#shopee#u1" },
    body: JSON.stringify({ status: "BOGUS" }),
  });
  assert.equal(bad.statusCode, 400);

  const ok = await handler({
    httpMethod: "PATCH",
    resource: "/conversations/{conversationId}",
    requestContext: AUTH_CONTEXT,
    pathParameters: { conversationId: "CONV#shopee#u1" },
    body: JSON.stringify({ status: "RESOLVED", expectedVersion: 0 }),
  });
  assert.equal(ok.statusCode, 200);
  assert.equal(broadcasts.length, 1);
  assert.equal(broadcasts[0].event, "CONVERSATION_UPDATED");
  assert.equal(broadcasts[0].conversation.gsi1pk, undefined);
  assert.equal(broadcasts[0].conversation.version, 1);
  assert.equal(JSON.parse(ok.body).conversation.version, 1);
});

test("POST /ws-ticket writes 60s one-time WSTICKET# with UUID-safe agent claim", async () => {
  const puts = [];
  const handler = createHandler({
    now: () => 1732264200000,
    randomUUID: () => "11111111-2222-3333-4444-555555555555",
    ddbClient: {
      async send(cmd) {
        puts.push(cmd.input);
        return {};
      },
    },
  });

  const res = await handler({
    httpMethod: "POST",
    resource: "/ws-ticket",
    requestContext: {
      authorizer: {
        claims: {
          "cognito:username": "550e8400-e29b-41d4-a716-446655440000",
          email: "agent.minh@omniinbox.local",
        },
      },
    },
  });

  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(body.ticket, "11111111-2222-3333-4444-555555555555");
  assert.equal(body.expiresAt, 1732264260000);
  assert.equal(puts[0].Item.messageKey, "WSTICKET#11111111-2222-3333-4444-555555555555");
  assert.equal(puts[0].Item.agent, "agent.minh@omniinbox.local");
  assert.equal(puts[0].Item.clientType, "portal");

  const simRes = await handler({
    httpMethod: "POST",
    resource: "/ws-ticket",
    body: JSON.stringify({ clientType: "simulator" }),
    requestContext: { authorizer: { claims: { email: "agent.minh@omniinbox.local" } } },
  });
  assert.equal(simRes.statusCode, 200);
  assert.equal(puts[1].Item.clientType, "simulator");
});

test("malformed percent encoding in conversationId returns 400 instead of 500", async () => {
  const handler = createHandler({ ddbClient: { async send() { return {}; } } });
  const res = await handler({
    httpMethod: "GET",
    resource: "/conversations/{conversationId}/messages",
    requestContext: AUTH_CONTEXT,
    pathParameters: { conversationId: "CONV%E0%A4%A" },
  });
  assert.equal(res.statusCode, 400);
});

test("PATCH enforces expectedLastMessageAt guard and CONVERSATION_UPDATED skips simulator connections", async () => {
  const sentConnections = [];
  const handler = createHandler({
    env: { WS_ENDPOINT: "https://ws.example.com/prod" },
    ddbClient: {
      async send(cmd) {
        if (cmd.constructor.name === "UpdateCommand") {
          if (cmd.input.ConditionExpression.includes("lastMessageAt = :expectedLma")) {
            const err = new Error("Stale");
            err.name = "ConditionalCheckFailedException";
            throw err;
          }
          return { Attributes: { conversationId: "CONV#telegram#1", status: "IN_PROGRESS", unreadCount: 0, version: cmd.input.ExpressionAttributeValues[":nextVersion"] } };
        }
        if (cmd.constructor.name === "GetCommand") {
          return {
            Item: {
              conversationId: "CONV#telegram#1",
              lastMessageAt: "2026-11-27T10:00:05.000Z",
              unreadCount: 1,
            },
          };
        }
        if (cmd.constructor.name === "ScanCommand") {
          return {
            Items: [
              { connectionId: "conn-portal", clientType: "portal" },
              { connectionId: "conn-sim", clientType: "simulator" },
            ],
          };
        }
        return {};
      },
    },
    createWsClient: () => ({
      async send(cmd) {
        sentConnections.push(cmd.input.ConnectionId);
      },
    }),
  });

  const stale = await handler({
    httpMethod: "PATCH",
    resource: "/conversations/{conversationId}",
    requestContext: AUTH_CONTEXT,
    pathParameters: { conversationId: "CONV%23telegram%231" },
    body: JSON.stringify({ unreadCount: 0, expectedLastMessageAt: "2026-11-27T10:00:00.000Z", expectedVersion: 0 }),
  });
  assert.equal(stale.statusCode, 409);

  const ok = await handler({
    httpMethod: "PATCH",
    resource: "/conversations/{conversationId}",
    requestContext: AUTH_CONTEXT,
    pathParameters: { conversationId: "CONV%23telegram%231" },
    body: JSON.stringify({ status: "IN_PROGRESS", expectedVersion: 0 }),
  });
  assert.equal(ok.statusCode, 200);
  assert.deepEqual(sentConnections, ["conn-portal"]);
});

test("filtered GET /conversations paginates bounded pages across empty FilterExpression slices", async () => {
  let page = 0;
  const handler = createHandler({
    ddbClient: {
      async send() {
        page += 1;
        if (page === 1) {
          return { Items: [], LastEvaluatedKey: { conversationId: "c-page-1" } };
        }
        return {
          Items: [{ conversationId: "CONV#telegram#2", gsi1pk: "CONV", channel: "telegram" }],
          LastEvaluatedKey: undefined,
        };
      },
    },
  });

  const res = await handler({
    httpMethod: "GET",
    resource: "/conversations",
    requestContext: AUTH_CONTEXT,
    queryStringParameters: { channel: "telegram", limit: "10" },
  });
  assert.equal(res.statusCode, 200);
  const body = JSON.parse(res.body);
  assert.equal(page, 2);
  assert.equal(body.conversations.length, 1);
  assert.equal(body.nextToken, null);
});

test("enforces 401 when JWT claims are missing across routes while allowing OPTIONS", async () => {
  const handler = createHandler({ ddbClient: { async send() { return {}; } } });

  const opt = await handler({ httpMethod: "OPTIONS" });
  assert.equal(opt.statusCode, 200);

  for (const evt of [
    { httpMethod: "GET", resource: "/conversations" },
    { httpMethod: "GET", resource: "/conversations/{conversationId}/messages", pathParameters: { conversationId: "CONV%23telegram%231" } },
    { httpMethod: "PATCH", resource: "/conversations/{conversationId}", pathParameters: { conversationId: "CONV%23telegram%231" }, body: JSON.stringify({ status: "OPEN" }) },
    { httpMethod: "POST", resource: "/ws-ticket" },
  ]) {
    const res = await handler(evt);
    assert.equal(res.statusCode, 401);
  }
});

test("supports HTTP v2 routeKey, base64 body, >50-char assignedAgent, and skips expired WS ttl", async () => {
  const sentConnections = [];
  const longEmail = "customer.support.senior.teamlead.ap.southeast.one@enterprise-omniinbox.example.com";
  const nowMs = 1732264250000;
  const nowSec = Math.floor(nowMs / 1000);

  const handler = createHandler({
    env: { WS_ENDPOINT: "https://ws.example.com/prod" },
    now: () => nowMs,
    ddbClient: {
      async send(cmd) {
        if (cmd.constructor.name === "UpdateCommand") {
          return {
            Attributes: {
              conversationId: "CONV#telegram#1",
              assignedAgent: longEmail,
              status: "IN_PROGRESS",
              version: cmd.input.ExpressionAttributeValues[":nextVersion"],
            },
          };
        }
        if (cmd.constructor.name === "ScanCommand") {
          return {
            Items: [
              { connectionId: "conn-expired", clientType: "portal", ttl: nowSec - 10 },
              { connectionId: "conn-active", clientType: "portal", ttl: nowSec + 600 },
              { connectionId: "conn-no-ttl", clientType: "portal" },
            ],
          };
        }
        return {};
      },
    },
    createWsClient: () => ({
      async send(cmd) {
        sentConnections.push(cmd.input.ConnectionId);
      },
    }),
  });

  const payload = JSON.stringify({ assignedAgent: longEmail, status: "IN_PROGRESS", expectedAssignedAgent: "unassigned", expectedVersion: 0 });
  const res = await handler({
    routeKey: "PATCH /conversations/{conversationId}",
    requestContext: {
      http: { method: "PATCH" },
      authorizer: { jwt: { claims: { username: "agent.support@omniinbox.local" } } },
    },
    pathParameters: { conversationId: "CONV%23telegram%231" },
    isBase64Encoded: true,
    body: Buffer.from(payload, "utf8").toString("base64"),
  });

  assert.equal(res.statusCode, 200);
  assert.equal(JSON.parse(res.body).conversation.assignedAgent, longEmail);
  assert.deepEqual(sentConnections, ["conn-active", "conn-no-ttl"]);
});
