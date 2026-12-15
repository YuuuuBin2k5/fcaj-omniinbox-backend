import test from "node:test";
import assert from "node:assert/strict";
import { createHandler } from "../functions/omni-message-normalizer/index.mjs";

// Stateful, intentionally small test double for only the commands used by the handler.
// It models all-or-nothing writes; it is NOT a DynamoDB expression interpreter.
const T0 = Date.parse("2026-12-14T09:00:00.000Z");
const key = "webchat#atomic-demo#ext-1";
const cid = "CONV#webchat#atomic-demo";
const condError = () => Object.assign(new Error("conditional failure"), { name: "ConditionalCheckFailedException" });
const cancelled = (codes) => Object.assign(new Error("transaction cancelled"), {
  name: "TransactionCanceledException", CancellationReasons: codes.map(Code => ({ Code })),
});
const clone = value => value == null ? value : structuredClone(value);
const mid = (ms) => `MSG#${String(ms).padStart(13, "0")}#ext-1`;
function event(ms = T0, id = "record-a", overrides = {}) {
  return { Records: [{ messageId: id, attributes: { ApproximateReceiveCount: "1" }, body: JSON.stringify({
    channel: "webchat", receivedAt: new Date(ms).toISOString(),
    payload: { customerId: "atomic-demo", externalMessageId: "ext-1", text: "test message", ...overrides },
  }) }] };
}
function statefulDdb() {
  const db = { idem: new Map(), conv: new Map(), messages: new Map(), transactions: [], updates: [], puts: [],
    loseReply: false, abortBefore: false, beforeTxn: null, connections: [], scanError: false };
  const msgKey = (id, m) => JSON.stringify([id, m]);
  db.addMessage = (message) => db.messages.set(msgKey(message.conversationId, message.messageId), clone(message));
  db.client = { async send(cmd) {
    const input = cmd.input;
    const v = input.ExpressionAttributeValues || {};
    switch (cmd.constructor.name) {
      case "PutCommand": {
        db.puts.push(clone(input));
        const previous = db.idem.get(input.Item.messageKey);
        const oldTakeover = input.ConditionExpression.includes(" OR ") && previous?.state === "PROCESSING" && previous.lockedAt < v[":staleBefore"];
        if (previous && !oldTakeover) throw condError();
        db.idem.set(input.Item.messageKey, clone(input.Item));
        return {};
      }
      case "GetCommand": {
        assert.equal(input.ConsistentRead, true);
        let item;
        if (input.TableName === "OmniIdempotency") item = db.idem.get(input.Key.messageKey);
        else if (input.TableName === "OmniConversations") item = db.conv.get(input.Key.conversationId);
        else if (input.TableName === "OmniMessages") item = db.messages.get(msgKey(input.Key.conversationId, input.Key.messageId));
        else throw new Error("unexpected get table");
        return { Item: clone(item) };
      }
      case "UpdateCommand": {
        db.updates.push(clone(input));
        const old = db.idem.get(input.Key.messageKey);
        assert.equal(input.TableName, "OmniIdempotency");
        if (v[":done"]) {
          // Model the old implementation's separate, unconditional DONE write.
          db.idem.set(input.Key.messageKey, { ...old, state: v[":done"], doneAt: v[":now"] });
        } else {
          assert.match(input.ConditionExpression, /ownerToken = :previousOwner/);
          assert.match(input.ConditionExpression, /lockedAt < :staleBefore/);
          assert.match(input.ConditionExpression, /canonicalMessageId = :canonicalId/);
          assert.match(input.ConditionExpression, /canonicalCreatedAtMs = :canonicalMs/);
          if (old?.state !== "PROCESSING" || old.lockedAt !== v[":previousLock"] || old.lockedAt >= v[":staleBefore"] ||
              old.ownerToken !== v[":previousOwner"] || old.canonicalMessageId !== v[":canonicalId"] || old.canonicalCreatedAtMs !== v[":canonicalMs"]) throw condError();
          db.idem.set(input.Key.messageKey, { ...old, ownerToken: v[":owner"], lockedAt: v[":now"], ttl: v[":ttl"] });
        }
        return {};
      }
      case "TransactWriteCommand": {
        const tx = input.TransactItems;
        db.transactions.push(clone(input));
        if (db.beforeTxn) await db.beforeTxn(input);
        if (db.abortBefore) { db.abortBefore = false; throw new Error("simulated pre-commit failure"); }
        const m = tx[0].Put.Item;
        const c = tx[1].Update;
        const cv = c.ExpressionAttributeValues;
        const existing = db.conv.get(c.Key.conversationId);
        const reasons = [db.messages.has(msgKey(m.conversationId, m.messageId)) ? "ConditionalCheckFailed" : "None", "None"];
        assert.match(tx[0].Put.ConditionExpression, /attribute_not_exists\(messageId\)/);
        for (const [field, attr] of [["status", "#st"], ["lastMessageAt", "lastMessageAt"], ["lastMessageId", "lastMessageId"]]) {
          const token = `:previous${field}`;
          if (Object.hasOwn(cv, token)) {
            assert.ok(c.ConditionExpression.includes(`${attr} = ${token}`));
            if (existing?.[field] !== cv[token]) reasons[1] = "ConditionalCheckFailed";
          } else {
            assert.ok(c.ConditionExpression.includes(`attribute_not_exists(${attr})`));
            if (existing?.[field] !== undefined) reasons[1] = "ConditionalCheckFailed";
          }
        }
        const expectExisting = c.ConditionExpression.includes("attribute_exists(conversationId)");
        const expectMissing = c.ConditionExpression.includes("attribute_not_exists(conversationId)");
        assert.notEqual(expectExisting, expectMissing);
        if (expectExisting !== Boolean(existing)) reasons[1] = "ConditionalCheckFailed";
        assert.equal(c.ExpressionAttributeNames["#ver"], "version");
        assert.match(c.UpdateExpression, /#ver = :nextVersion/);
        if (Object.hasOwn(cv, ":expectedVersion")) {
          assert.match(c.ConditionExpression, /#ver = :expectedVersion/);
          assert.equal(cv[":nextVersion"], cv[":expectedVersion"] + 1);
          if (existing?.version !== cv[":expectedVersion"]) reasons[1] = "ConditionalCheckFailed";
        } else {
          assert.match(c.ConditionExpression, /attribute_not_exists\(#ver\)/);
          assert.equal(cv[":nextVersion"], 1);
          if (existing?.version !== undefined) reasons[1] = "ConditionalCheckFailed";
        }
        let idemUpdate, iv, idem;
        if (tx.length === 3) {
          idemUpdate = tx[2].Update; iv = idemUpdate.ExpressionAttributeValues;
          assert.equal(idemUpdate.TableName, "OmniIdempotency");
          assert.match(idemUpdate.ConditionExpression, /#s = :processing/);
          assert.match(idemUpdate.ConditionExpression, /ownerToken = :owner/);
          assert.match(idemUpdate.ConditionExpression, /canonicalMessageId = :canonicalId/);
          assert.match(idemUpdate.ConditionExpression, /canonicalCreatedAtMs = :canonicalMs/);
          idem = db.idem.get(idemUpdate.Key.messageKey);
          reasons.push(idem?.state === iv[":processing"] && idem?.ownerToken === iv[":owner"] &&
            idem?.canonicalMessageId === iv[":canonicalId"] && idem?.canonicalCreatedAtMs === iv[":canonicalMs"] ? "None" : "ConditionalCheckFailed");
        }
        if (reasons.some(x => x !== "None")) throw cancelled(reasons);
        // Commit synchronously after checking all conditions, including ownership.
        db.addMessage(m);
        db.conv.set(c.Key.conversationId, { ...existing, conversationId: c.Key.conversationId, status: cv[":st"],
          assignedAgent: existing?.assignedAgent ?? "unassigned", unreadCount: (existing?.unreadCount ?? 0) + 1,
          version: cv[":nextVersion"],
          ...(Object.hasOwn(cv, ":lm") ? { lastMessage: cv[":lm"], lastMessageAt: cv[":lma"], lastMessageId: cv[":lid"] } : {}),
        });
        if (idemUpdate) db.idem.set(idemUpdate.Key.messageKey, { ...idem, state: iv[":done"], doneAt: iv[":now"] });
        if (db.loseReply) { db.loseReply = false; throw new Error("simulated commit response lost"); }
        return {};
      }
      case "ScanCommand": if (db.scanError) throw new Error("test scan failure"); return { Items: db.connections };
      case "DeleteCommand": return {};
      default: throw new Error(`unsupported mock command ${cmd.constructor.name}`);
    }
  }};
  return db;
}
const ok = { batchItemFailures: [] };
const failed = id => ({ batchItemFailures: [{ itemIdentifier: id }] });
function assertOnce(db, ms = T0) {
  assert.equal(db.messages.size, 1, "same external ID must not create a second message");
  assert.equal(db.conv.get(cid)?.unreadCount, 1, "unread must increase once");
  assert.equal(db.conv.get(cid)?.version, 1, "version must increase once");
  assert.equal([...db.messages.values()][0].messageId, mid(ms));
  assert.equal([...db.messages.values()][0].createdAt, new Date(ms).toISOString());
  assert.equal(db.idem.get(key)?.state, "DONE");
}

test("HN18-B02: committed message + lost response + new envelope does not duplicate", async () => {
  const db = statefulDdb(); let clock = T0;
  const handler = createHandler({ env: {}, ddbClient: db.client, now: () => clock });
  db.loseReply = true;
  assert.deepEqual(await handler(event()), failed("record-a"));
  const stateAfterLoss = db.idem.get(key)?.state;
  // A different envelope arrives after the 20s lock has expired.
  clock += 30_000;
  assert.deepEqual(await handler(event(clock, "record-b")), ok);
  assertOnce(db);
  assert.equal(stateAfterLoss, "DONE", "DONE and data must commit together even if the response is lost");
});

test("HN18-B01/B03/B05: pre-commit failure is atomic; stale takeover preserves canonical identity", async () => {
  const db = statefulDdb(); let clock = T0;
  const h = createHandler({ env: {}, ddbClient: db.client, now: () => clock });
  db.abortBefore = true;
  assert.deepEqual(await h(event()), failed("record-a"));
  const old = clone(db.idem.get(key));
  assert.equal(old.state, "PROCESSING");
  assert.equal(old.canonicalMessageId, mid(T0));
  assert.equal(db.messages.size, 0); assert.equal(db.conv.size, 0);
  // A fresh lease cannot be taken over, even by a different envelope.
  clock += 19_999;
  assert.deepEqual(await h(event(clock, "fresh")), failed("fresh"));
  assert.deepEqual(db.idem.get(key), old);
  clock += 1;
  assert.deepEqual(await h(event(clock, "boundary")), failed("boundary"));
  clock += 1;
  assert.deepEqual(await h(event(clock, "takeover")), ok);
  assertOnce(db);
  assert.notEqual(db.idem.get(key).ownerToken, old.ownerToken);
  assert.equal(db.idem.get(key).canonicalMessageId, old.canonicalMessageId);
  assert.equal(db.updates.length, 1);
  assert.equal(db.transactions.at(-1).TransactItems.length, 3);
});

test("HN18-B06: stale worker cannot commit after another worker takes ownership", async () => {
  const db = statefulDdb(); let clock = T0;
  const a = createHandler({ env: {}, ddbClient: db.client, now: () => clock });
  const b = createHandler({ env: {}, ddbClient: db.client, now: () => clock });
  let reached, resumeA, reachedB, resumeB;
  const aAtTxn = new Promise(resolve => { reached = resolve; });
  const aGate = new Promise(resolve => { resumeA = resolve; });
  const bAtTxn = new Promise(resolve => { reachedB = resolve; });
  const bGate = new Promise(resolve => { resumeB = resolve; });
  let calls = 0;
  db.beforeTxn = async () => {
    const call = ++calls;
    if (call === 1) { reached(); await aGate; }
    if (call === 2) { reachedB(); await bGate; }
  };
  const pendingA = a(event());
  await aAtTxn;
  clock += 30_000;
  const pendingB = b(event(clock, "worker-b"));
  await bAtTxn;
  resumeA();
  assert.deepEqual(await pendingA, failed("record-a"));
  assert.equal(db.messages.size, 0); assert.equal(db.conv.size, 0);
  resumeB();
  assert.deepEqual(await pendingB, ok);
  assertOnce(db);
});

test("HN18-B07: concurrent conversation status change is retried, not treated as duplicate", async () => {
  const db = statefulDdb();
  db.conv.set(cid, { conversationId: cid, status: "OPEN", unreadCount: 0, assignedAgent: "agent-a" });
  db.beforeTxn = () => { db.beforeTxn = null; db.conv.get(cid).status = "IN_PROGRESS"; };
  const h = createHandler({ env: {}, ddbClient: db.client, now: () => T0 });
  assert.deepEqual(await h(event()), ok);
  assert.equal(db.transactions.length, 2); assertOnce(db);
  assert.equal(db.conv.get(cid).status, "IN_PROGRESS");
  assert.equal(db.conv.get(cid).assignedAgent, "agent-a");
  assert.equal(db.transactions[0].TransactItems[0].Put.Item.messageId, db.transactions[1].TransactItems[0].Put.Item.messageId);
});

test("HN18-B09: legacy DONE skips; legacy stale PROCESSING is not guessed or overwritten", async () => {
  const db = statefulDdb();
  const h = createHandler({ env: {}, ddbClient: db.client, now: () => T0 });
  db.idem.set(key, { messageKey: key, state: "DONE", ttl: 123 });
  assert.deepEqual(await h(event()), ok);
  assert.equal(db.transactions.length, 0);
  const legacy = { messageKey: key, state: "PROCESSING", lockedAt: T0 - 30_000, ttl: 123 };
  db.idem.set(key, clone(legacy));
  assert.deepEqual(await h(event()), failed("record-a"));
  assert.deepEqual(db.idem.get(key), legacy);
  assert.equal(db.transactions.length, 0); assert.equal(db.updates.length, 0);
});

test("HN18-B09: existing message collision without matching DONE is not acknowledged", async () => {
  const db = statefulDdb();
  db.addMessage({ conversationId: cid, messageId: mid(T0), channelMessageId: "ext-1", channel: "webchat", direction: "INBOUND", createdAt: new Date(T0).toISOString() });
  const h = createHandler({ env: {}, ddbClient: db.client, now: () => T0 });
  assert.deepEqual(await h(event()), failed("record-a"));
  assert.equal(db.messages.size, 1); assert.equal(db.conv.size, 0);
  assert.equal(db.idem.get(key).state, "PROCESSING");
});

test("HN18-B08: WebSocket scan failure cannot undo atomic commit or cause replay duplication", async () => {
  const db = statefulDdb(); db.scanError = true;
  const h = createHandler({ env: { WS_ENDPOINT: "https://example.invalid" }, ddbClient: db.client,
    now: () => T0, createWsClient: () => ({ async send() { throw new Error("should not run"); } }) });
  assert.deepEqual(await h(event()), ok);
  assert.deepEqual(await h(event(T0 + 60_000, "replay")), ok);
  assertOnce(db);
});

test("HN18-B10/HN13: mixed batch logs only record metadata and preserves failure IDs", async () => {
  const db = statefulDdb(); const logs = []; const originalLog = console.log; const originalError = console.error;
  const h = createHandler({ env: {}, ddbClient: db.client, now: () => T0 });
  let result;
  try {
    console.log = (...args) => logs.push(args.join(" "));
    console.error = (...args) => logs.push(args.join(" "));
    result = await h({ Records: [event().Records[0], { messageId: "bad", body: '{"secret":"DO_NOT_LOG_PAYLOAD",' }, event(T0 + 1000, "third", { externalMessageId: "ext-2" }).Records[0]] }, { awsRequestId: "invocation-123" });
  } finally { console.log = originalLog; console.error = originalError; }
  assert.deepEqual(result, failed("bad"));
  assert.equal(db.messages.size, 2); assert.equal(db.conv.get(cid).unreadCount, 2);
  assert.equal(db.conv.get(cid).version, 2);
  assert.ok(logs.some(line => line.includes("[NORMALIZER_FAILURE] record=bad reason=INVALID_JSON")));
  assert.ok(!logs.join("\n").includes("DO_NOT_LOG_PAYLOAD"));
  assert.ok(!logs.join("\n").includes("test message"));
  const structured = logs.filter(line => line.startsWith("{")).map(JSON.parse);
  assert.ok(structured.every(entry => entry.requestId === "invocation-123"));
  assert.equal(structured.filter(entry => entry.event === "NORMALIZER_RECORD_START").length, 3);
  assert.equal(structured.filter(entry => entry.event === "NORMALIZER_RECORD_SUCCESS").length, 2);
  assert.equal(structured.filter(entry => entry.event === "NORMALIZER_RECORD_FAILED").length, 1);
  assert.equal(structured.at(-1).failed, 1);
  assert.equal(structured.find(entry => entry.recordId === "record-a").receiveCount, 1);
});

test("non-Telegram message without a stable ID fails instead of deriving one from receivedAt", async () => {
  const db = statefulDdb(); const h = createHandler({ env: {}, ddbClient: db.client, now: () => T0 });
  assert.deepEqual(await h(event(T0, "missing", { externalMessageId: "" })), failed("missing"));
  assert.deepEqual(await h(event(T0, "missing-customer", { customerId: "" })), failed("missing-customer"));
  assert.equal(db.puts.length, 0); assert.equal(db.messages.size, 0);
});
