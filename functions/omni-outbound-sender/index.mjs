import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  TransactWriteCommand,
  ScanCommand,
  DeleteCommand,
} from "@aws-sdk/lib-dynamodb";
import { SSMClient, GetParameterCommand } from "@aws-sdk/client-ssm";
import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand,
} from "@aws-sdk/client-apigatewaymanagementapi";
import { createOriginGuard } from "./origin-guard.mjs";

const MAX_CONTENT = 4000;
const TOKEN_CACHE_TTL_MS = 5 * 60 * 1000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getClaims(event = {}) {
  return (
    event.requestContext?.authorizer?.claims ||
    event.requestContext?.authorizer?.jwt?.claims ||
    {}
  );
}

// Ưu tiên email khi Cognito sinh cognito:username dạng UUID (đăng nhập bằng email)
export function resolveAgentId(claims = {}) {
  const username = claims["cognito:username"];
  const email = claims.email;
  if (username && !UUID_RE.test(username)) return username;
  return email || username || claims.username || claims.sub || null;
}

const publicConversation = (item) => {
  if (!item) return item;
  const { gsi1pk, lastMessageId, ...rest } = item;
  return { ...rest, version: item.version ?? 0 };
};

function versionOf(conv) {
  if (conv.version === undefined) return 0;
  if (!Number.isSafeInteger(conv.version) || conv.version < 1 || conv.version >= Number.MAX_SAFE_INTEGER) {
    throw new Error("Invalid conversation version");
  }
  return conv.version;
}
const versionCondition = version => version === 0 ? "attribute_not_exists(#ver)" : "#ver = :prevVersion";

export function createHandler(deps = {}) {
  const env = deps.env || process.env;
  const ddb =
    deps.ddbClient ||
    DynamoDBDocumentClient.from(new DynamoDBClient({}), {
      marshallOptions: { removeUndefinedValues: true },
    });
  const ssm = deps.ssmClient || new SSMClient({});
  const fetchImpl = deps.fetch || globalThis.fetch;
  const now = deps.now || Date.now;
  const verifyOrigin = deps.verifyOrigin || createOriginGuard({
    ssm,
    parameterName: env.ORIGIN_VERIFY_PARAM?.trim(),
    now,
  });
  const uuid = deps.randomUUID || randomUUID;
  const createWsClient =
    deps.createWsClient ||
    ((endpoint) => new ApiGatewayManagementApiClient({ endpoint }));

  const CONV_TABLE = env.CONVERSATIONS_TABLE || "OmniConversations";
  const MSG_TABLE = env.MESSAGES_TABLE || "OmniMessages";
  const CONN_TABLE = env.WS_CONNECTIONS_TABLE || "OmniWSConnections";
  const WS_ENDPOINT = env.WS_ENDPOINT || "";
  const SSM_PATH = env.TELEGRAM_TOKEN_SSM_PATH || "/omniinbox/prod/telegram_bot_token";
  const ALLOWED_ORIGIN = (env.ALLOWED_ORIGIN || "*").trim().replace(/\/+$/, "") || "*";

  const corsHeaders = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Allow-Methods": "POST,OPTIONS",
  };

  const respond = (statusCode, obj) => ({
    statusCode,
    headers: corsHeaders,
    body: JSON.stringify(obj),
  });

  let cachedTelegramToken = null;
  let cachedTokenAt = 0;
  let wsClient = null;

  async function getTelegramToken(forceRefresh = false) {
    const nowMs = now();
    if (!forceRefresh && cachedTelegramToken && nowMs - cachedTokenAt < TOKEN_CACHE_TTL_MS) {
      return { token: cachedTelegramToken, fromCache: true };
    }
    const res = await ssm.send(new GetParameterCommand({ Name: SSM_PATH, WithDecryption: true }));
    cachedTelegramToken = res.Parameter?.Value || "";
    cachedTokenAt = nowMs;
    return { token: cachedTelegramToken, fromCache: false };
  }

  async function broadcastToAgents(payload) {
    if (!WS_ENDPOINT) return;
    try {
      wsClient ??= createWsClient(WS_ENDPOINT);
      const isTelegram = payload?.message?.channel === "telegram";
      const nowSec = Math.floor(now() / 1000);
      const connections = [];
      let lastKey;
      do {
        const res = await ddb.send(
          new ScanCommand({ TableName: CONN_TABLE, ExclusiveStartKey: lastKey })
        );
        for (const item of res.Items || []) {
          // Không đẩy tin outbound Telegram thật xuống kết nối WebSocket của Simulator
          if (isTelegram && item.clientType === "simulator") continue;
          // Bỏ qua kết nối đã quá hạn TTL vì DynamoDB có thể xóa chậm
          if (Number.isFinite(item.ttl) && item.ttl <= nowSec) continue;
          connections.push(item);
        }
        lastKey = res.LastEvaluatedKey;
      } while (lastKey);

      const data = Buffer.from(JSON.stringify(payload));
      await Promise.allSettled(
        connections.map(async ({ connectionId }) => {
          try {
            await wsClient.send(
              new PostToConnectionCommand({ ConnectionId: connectionId, Data: data })
            );
          } catch (err) {
            if (
              err.name === "GoneException" ||
              err.statusCode === 410 ||
              err.$metadata?.httpStatusCode === 410
            ) {
              await ddb.send(new DeleteCommand({ TableName: CONN_TABLE, Key: { connectionId } }));
            } else {
              console.warn(`Broadcast to ${connectionId} failed:`, err.message);
            }
          }
        })
      );
    } catch (err) {
      console.warn("[BROADCAST_FAILED]", err.message);
    }
  }

  async function sendViaTelegram(recipientId, content) {
    try {
      let tokenInfo = await getTelegramToken(false);
      if (!tokenInfo.token) return { ok: false, errorDetail: "Telegram token not configured" };

      let res = await fetchImpl(`https://api.telegram.org/bot${tokenInfo.token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: recipientId, text: content }),
        signal: AbortSignal.timeout(8000),
      });
      let data = await res.json();

      if (data.ok !== true && data.error_code === 401 && tokenInfo.fromCache) {
        tokenInfo = await getTelegramToken(true);
        if (!tokenInfo.token) return { ok: false, errorDetail: "Telegram token not configured" };
        res = await fetchImpl(`https://api.telegram.org/bot${tokenInfo.token}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: recipientId, text: content }),
          signal: AbortSignal.timeout(8000),
        });
        data = await res.json();
      }

      if (data.ok !== true) {
        const confirmed =
          data.ok === false &&
          Number.isInteger(data.error_code) &&
          data.error_code >= 400 &&
          data.error_code < 500;
        return {
          ok: false,
          uncertain: !confirmed,
          errorDetail: confirmed ? data.description || "Telegram API error" : "Telegram delivery unconfirmed",
        };
      }
      return { ok: true };
    } catch (err) {
      // Không trả message/URL lỗi gốc vì có thể làm lộ Telegram bot token
      return { ok: false, uncertain: true, errorDetail: `Telegram delivery unconfirmed (${err.name})` };
    }
  }

  return async (event = {}) => {
    const originStatus = await verifyOrigin(event);
    if (originStatus !== null) {
      const response = respond(originStatus, {
        error: originStatus === 403 ? "Forbidden" : "Service unavailable",
      });
      response.headers = { ...response.headers, "Cache-Control": "no-store" };
      return response;
    }
    const method = (event.httpMethod || event.requestContext?.http?.method || "").toUpperCase();
    if (method === "OPTIONS") return { statusCode: 200, headers: corsHeaders, body: "" };

    try {
      const agentId = resolveAgentId(getClaims(event));
      if (!agentId) return respond(401, { error: "Unauthorized" });

      const rawBody = event.isBase64Encoded
        ? Buffer.from(event.body || "", "base64").toString("utf8")
        : event.body || "";
      let body;
      try {
        body = rawBody ? JSON.parse(rawBody) : {};
      } catch {
        return respond(400, { error: "Invalid JSON" });
      }
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        return respond(400, { error: "Invalid JSON" });
      }

      const { conversationId, retryOfMessageId, requestId } = body;
      if (
        requestId !== undefined &&
        (typeof requestId !== "string" || !/^\d{13}-/.test(requestId) || !UUID_RE.test(requestId.slice(14)))
      ) {
        return respond(400, { error: "Invalid requestId" });
      }
      if (typeof conversationId !== "string" || !conversationId.startsWith("CONV#")) {
        return respond(400, { error: "Invalid conversationId" });
      }
      let content = typeof body.content === "string" ? body.content.trim() : "";
      if (!retryOfMessageId && !content) return respond(400, { error: "Missing content" });
      if (content.length > MAX_CONTENT) {
        return respond(400, { error: `Content exceeds ${MAX_CONTENT} chars` });
      }

      let { Item: conv } = await ddb.send(
        new GetCommand({ TableName: CONV_TABLE, Key: { conversationId }, ConsistentRead: true })
      );
      if (!conv) return respond(404, { error: "Conversation not found" });

      const [, parsedChannel, ...idParts] = conversationId.split("#");
      const channel = conv.channel;
      const recipientId = idParts.join("#");
      if (!channel || parsedChannel !== channel || !recipientId) {
        return respond(400, { error: "Corrupted conversation record" });
      }

      versionOf(conv);
      // A completed deterministic request is read-only, including after reassignment.
      if (requestId && !retryOfMessageId) {
        const { Item } = await ddb.send(new GetCommand({ TableName: MSG_TABLE,
          Key: { conversationId, messageId: `MSG#${requestId.slice(0, 13)}#OUT-${requestId}` }, ConsistentRead: true }));
        if (Item) {
          if (Item.agentId !== agentId || Item.content !== content) return respond(409, { error: "Message is already being handled" });
          return respond(200, { ok: Item.status === "SENT", message: Item, conversation: publicConversation(conv) });
        }
      }

      // Chặn trước ở bước ghi nguyên tử để tránh hai nhân viên gửi trùng cho cùng một khách
      if (conv.assignedAgent && conv.assignedAgent !== "unassigned" && conv.assignedAgent !== agentId) {
        return respond(409, {
          error: "CONVERSATION_ASSIGNED_TO_OTHER",
          message: `Conversation is assigned to ${conv.assignedAgent}`,
          conversation: publicConversation(conv),
        });
      }

      if (!conv.assignedAgent || conv.assignedAgent === "unassigned") {
        try {
          const claimRes = await ddb.send(
            new UpdateCommand({
              TableName: CONV_TABLE,
              Key: { conversationId },
              UpdateExpression: "SET assignedAgent = :ag, #ver = if_not_exists(#ver, :zero) + :one",
              ConditionExpression:
                `attribute_exists(conversationId) AND (attribute_not_exists(assignedAgent) OR assignedAgent = :unassigned) AND ${versionCondition(versionOf(conv))}`,
              ExpressionAttributeNames: { "#ver": "version" },
              ExpressionAttributeValues: { ":ag": agentId, ":unassigned": "unassigned", ":zero": 0, ":one": 1,
                ...(versionOf(conv) ? { ":prevVersion": versionOf(conv) } : {}) },
              ReturnValues: "ALL_NEW",
            })
          );
          if (claimRes.Attributes) conv = claimRes.Attributes;
        } catch (err) {
          if (err.name !== "ConditionalCheckFailedException") throw err;
          const { Item: current } = await ddb.send(
            new GetCommand({ TableName: CONV_TABLE, Key: { conversationId }, ConsistentRead: true })
          );
          if (!current) return respond(404, { error: "Conversation not found" });
          if (
            current.assignedAgent &&
            current.assignedAgent !== "unassigned" &&
            current.assignedAgent !== agentId
          ) {
            return respond(409, {
              error: "CONVERSATION_ASSIGNED_TO_OTHER",
              message: `Conversation is assigned to ${current.assignedAgent}`,
              conversation: publicConversation(current),
            });
          }
          return respond(409, { error: "Conversation changed; refresh before replying", conversation: publicConversation(current) });
        }
      }

      let existing = null;
      if (retryOfMessageId) {
        const { Item } = await ddb.send(
          new GetCommand({
            TableName: MSG_TABLE,
            Key: { conversationId, messageId: retryOfMessageId },
            ConsistentRead: true,
          })
        );
        if (!Item) return respond(404, { error: "Message to retry not found" });
        if (Item.status === "SENDING" || Item.status === "UNKNOWN") {
          return respond(409, { error: "Delivery is pending or unconfirmed", message: Item });
        }
        if (Item.direction !== "OUTBOUND" || Item.status !== "FAILED") {
          return respond(400, { error: "Only FAILED outbound messages can be retried" });
        }
        existing = Item;
        content = Item.content;
      }

      const startedMs = now();
      const deliveredVia = channel === "telegram" ? "telegram" : "simulator";
      const message = existing || {
        conversationId,
        messageId: requestId
          ? `MSG#${requestId.slice(0, 13)}#OUT-${requestId}`
          : `MSG#${String(startedMs).padStart(13, "0")}#OUT-${uuid()}`,
        channel,
        channelMessageId: "",
        direction: "OUTBOUND",
        senderId: agentId,
        senderName: agentId,
        content,
        deliveredVia,
        agentId,
        createdAt: new Date(startedMs).toISOString(),
      };
      const key = { conversationId, messageId: message.messageId };
      try {
        if (existing) {
          await ddb.send(
            new UpdateCommand({
              TableName: MSG_TABLE,
              Key: key,
              UpdateExpression: "SET #st = :sending",
              ConditionExpression: "#st = :failed",
              ExpressionAttributeNames: { "#st": "status" },
              ExpressionAttributeValues: { ":sending": "SENDING", ":failed": "FAILED" },
            })
          );
        } else {
          await ddb.send(
            new PutCommand({
              TableName: MSG_TABLE,
              Item: { ...message, status: "SENDING" },
              ConditionExpression: "attribute_not_exists(messageId)",
            })
          );
        }
      } catch (err) {
        if (err.name !== "ConditionalCheckFailedException") throw err;
        const { Item } = await ddb.send(
          new GetCommand({ TableName: MSG_TABLE, Key: key, ConsistentRead: true })
        );
        if (!existing && Item?.agentId === agentId && Item.content === content) {
          return respond(200, {
            ok: Item.status === "SENT",
            message: Item,
            conversation: publicConversation(conv),
          });
        }
        return respond(409, { error: "Message is already being handled", message: Item });
      }

      const delivery = channel === "telegram" ? await sendViaTelegram(recipientId, content) : { ok: true };
      const status = delivery.ok ? "SENT" : delivery.uncertain ? "UNKNOWN" : "FAILED";
      const errorDetail = delivery.errorDetail ?? null;
      const nowIso = new Date(now()).toISOString();
      const outboundMsg = { ...message, status, errorDetail, deliveredVia, agentId };
      if (existing) outboundMsg.retriedAt = nowIso;
      // Final message and conversation state commit together. Persistence retries never send again.
      const messageUpdate = {
        TableName: MSG_TABLE, Key: key,
        UpdateExpression: "SET #st = :st, errorDetail = :ed, deliveredVia = :dv, agentId = :ag" +
          (existing ? ", retriedAt = :now" : ""),
        ConditionExpression: "#st = :sending",
        ExpressionAttributeNames: { "#st": "status" },
        ExpressionAttributeValues: { ":st": status, ":ed": errorDetail, ":dv": deliveredVia,
          ":ag": agentId, ":sending": "SENDING", ...(existing ? { ":now": nowIso } : {}) },
      };
      const snapshotVersion = versionOf(conv);
      let latestConv = conv;
      let committed = false;
      const commitTokens = new Map();
      for (let attempt = 0; attempt < 3; attempt++) {
        const currentVersion = versionOf(latestConv);
        const names = { "#ver": "version" };
        const values = { ":zero": 0, ":one": 1,
          ...(currentVersion ? { ":prevVersion": currentVersion } : {}) };
        const sets = ["#ver = if_not_exists(#ver, :zero) + :one"];
        if (status === "SENT") {
          // Only the original snapshot may mark read. A refreshed version never clears unread.
          if (currentVersion === snapshotVersion) sets.push("unreadCount = :zero");
          if (!existing && (!latestConv.lastMessageAt || message.createdAt > latestConv.lastMessageAt)) {
            sets.push("lastMessage = :lm", "lastMessageAt = :lma", "lastMessageId = :lid", "lastMessageDirection = :dir");
            Object.assign(values, { ":lm": `[NV] ${content}`.slice(0, 200), ":lma": message.createdAt,
              ":lid": message.messageId, ":dir": "OUTBOUND" });
          }
          if (!latestConv.status || latestConv.status === "OPEN") {
            names["#st"] = "status"; values[":inProgress"] = "IN_PROGRESS"; sets.push("#st = :inProgress");
          }
        }
        const conversationUpdate = { TableName: CONV_TABLE, Key: { conversationId },
          UpdateExpression: `SET ${sets.join(", ")}`,
          ConditionExpression: `attribute_exists(conversationId) AND ${versionCondition(currentVersion)}`,
          ExpressionAttributeNames: names, ExpressionAttributeValues: values };
        try {
          // Failed/unknown delivery changes only the message, preserving conversation semantics.
          if (status === "SENT") {
            if (!commitTokens.has(currentVersion)) commitTokens.set(currentVersion, randomUUID());
            await ddb.send(new TransactWriteCommand({ ClientRequestToken: commitTokens.get(currentVersion), TransactItems: [
              { Update: messageUpdate }, { Update: conversationUpdate },
            ] }));
            latestConv = { ...latestConv, version: currentVersion + 1 };
            if (currentVersion === snapshotVersion) latestConv.unreadCount = 0;
            if (values[":lm"] !== undefined) Object.assign(latestConv, { lastMessage: values[":lm"],
              lastMessageAt: values[":lma"], lastMessageId: values[":lid"], lastMessageDirection: "OUTBOUND" });
            if (values[":inProgress"]) latestConv.status = "IN_PROGRESS";
          } else {
            // Reuse one transaction token if a lost FAILED/UNKNOWN commit response races an explicit retry.
            // An old worker must never finalize a later worker's SENDING reservation.
            if (!commitTokens.has("message")) commitTokens.set("message", randomUUID());
            await ddb.send(new TransactWriteCommand({ ClientRequestToken: commitTokens.get("message"),
              TransactItems: [{ Update: messageUpdate }] }));
          }
          committed = true;
          break;
        } catch (err) {
          const reasons = err.CancellationReasons || [];
          const retryable = ["ConditionalCheckFailedException", "TransactionConflictException", "TransactionInProgressException", "ProvisionedThroughputExceededException",
            "ThrottlingException", "InternalServerError", "TimeoutError"].includes(err.name) ||
            (err.name === "TransactionCanceledException" && reasons.length > 0 &&
              reasons.every(r => ["None", "ConditionalCheckFailed", "TransactionConflict", "ProvisionedThroughputExceeded", "ThrottlingError"].includes(r.Code)));
          if (!retryable) throw err;
          // Resolve a lost commit response before another write. No Telegram retry here.
          const { Item: persisted } = await ddb.send(new GetCommand({ TableName: MSG_TABLE, Key: key, ConsistentRead: true }));
          const { Item: current } = await ddb.send(new GetCommand({ TableName: CONV_TABLE, Key: { conversationId }, ConsistentRead: true }));
          if (!current) throw new Error("Conversation no longer exists");
          latestConv = current;
          if (persisted?.status === status) { committed = true; break; }
          if (persisted?.status !== "SENDING") throw new Error("Message reservation changed");
        }
      }
      if (!committed) throw new Error("Outbound persistence retry exhausted");

      const pubConv = publicConversation(latestConv);
      await broadcastToAgents({
        event: "OUTBOUND_MESSAGE",
        conversation: pubConv,
        message: outboundMsg,
      });

      return respond(200, { ok: status === "SENT", message: outboundMsg, conversation: pubConv });
    } catch (err) {
      console.error("Outbound Sender Error:", err.name);
      return respond(500, { error: "Could not confirm delivery" });
    }
  };
}

export const handler = createHandler();
