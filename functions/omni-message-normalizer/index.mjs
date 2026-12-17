import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  ScanCommand,
  DeleteCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand,
} from "@aws-sdk/client-apigatewaymanagementapi";

// Phải lớn hơn timeout Lambda (10s) và nhỏ hơn Visibility Timeout của SQS (30s/60s)
const STALE_LOCK_MS = 20_000;
const MAX_CONTENT = 4000;
const IDEMPOTENCY_TTL_SECONDS = 86400;

function stableId(value) {
  return (typeof value === "string" && value.trim() !== "") || Number.isSafeInteger(value);
}

function failureCode(err) {
  // Keep the existing CloudWatch alert prefix and HN-14 error marker, but never log raw payloads/errors.
  if (err?.message?.startsWith("SIMULATED_DLQ_ERROR:")) return "SIMULATED_DLQ_ERROR";
  if (err instanceof SyntaxError) return "INVALID_JSON";
  const codes = new Set([
    "INVALID_INBOUND_ID", "INVALID_CANONICAL_TIME", "INVALID_CONVERSATION_VERSION", "IDEMPOTENCY_LOCKED",
    "LEGACY_PROCESSING_REQUIRES_REVIEW", "IDEMPOTENCY_OWNERSHIP_LOST", "MESSAGE_ID_COLLISION",
    "TransactionCanceledException", "TransactionConflictException", "ConditionalCheckFailedException",
    "ProvisionedThroughputExceededException", "ThrottlingException", "AccessDeniedException",
    "ValidationException", "ResourceNotFoundException", "TimeoutError", "GoneException",
  ]);
  return codes.has(err?.message) ? err.message : codes.has(err?.name) ? err.name : "PROCESSING_ERROR";
}

function canonicalIdentity(norm, existing) {
  let ms = norm.createdAtMs;
  // Preserve the existing same-second Telegram adjustment for the initial claim only.
  if (norm.channel === "telegram" && norm.telegramDateSec !== null && existing?.lastMessageAt) {
    const previous = Date.parse(existing.lastMessageAt);
    if (Number.isFinite(previous) && Math.floor(previous / 1000) === norm.telegramDateSec &&
        norm.receivedMs >= previous && ms <= previous) {
      ms = Math.min((norm.telegramDateSec + 1) * 1000 - 1, Math.max(ms, previous + 1));
    }
  }
  if (!Number.isSafeInteger(ms) || ms < 0 || ms > 8640000000000000) {
    throw new Error("INVALID_CANONICAL_TIME");
  }
  return { canonicalCreatedAtMs: ms, canonicalMessageId: messageIdFor(ms, norm.channelMessageId) };
}

function messageIdFor(ms, externalId) {
  return `MSG#${String(ms).padStart(13, "0")}#${externalId}`;
}

function extractTelegramContent(msg = {}) {
  if (typeof msg.text === "string" && msg.text.trim()) {
    return { content: msg.text, mediaType: undefined };
  }

  let media = null;
  if (Array.isArray(msg.photo) && msg.photo.length > 0) {
    media = { mediaType: "photo", label: "Hình ảnh" };
  } else if (msg.document) {
    const fileName = String(msg.document.file_name || "").trim();
    media = {
      mediaType: "document",
      label: fileName ? `Tệp: ${fileName}` : "Tệp đính kèm",
    };
  } else if (msg.voice) {
    media = { mediaType: "voice", label: "Tin nhắn thoại" };
  } else if (msg.audio) {
    media = { mediaType: "audio", label: "Âm thanh" };
  } else if (msg.video || msg.video_note) {
    media = { mediaType: "video", label: "Video" };
  } else if (msg.sticker) {
    const emoji = msg.sticker.emoji ? ` ${msg.sticker.emoji}` : "";
    media = { mediaType: "sticker", label: `Sticker${emoji}` };
  } else if (msg.location) {
    media = { mediaType: "location", label: "Vị trí" };
  } else if (msg.contact) {
    media = { mediaType: "contact", label: "Danh bạ" };
  }

  const caption = typeof msg.caption === "string" ? msg.caption.trim() : "";
  if (media && caption) {
    return { content: `[${media.label}] ${caption}`, mediaType: media.mediaType };
  }
  if (media) {
    return {
      content: `[Khách gửi ${media.label} — chưa hỗ trợ hiển thị media]`,
      mediaType: media.mediaType,
    };
  }
  if (caption) {
    return { content: caption, mediaType: undefined };
  }
  return null;
}

export function normalizeInboundPayload(channel, payload, receivedAt, env = process.env, now = Date.now) {
  if (env.ENABLE_FAULT_INJECTION === "true" && payload?.forceError === true) {
    throw new Error("SIMULATED_DLQ_ERROR: Malformed or corrupted channel payload!");
  }

  const parsedReceived = Date.parse(receivedAt);
  const receivedMs = Number.isFinite(parsedReceived) ? parsedReceived : now();

  if (channel === "telegram") {
    const msg = payload?.message;
    if (!msg || msg.chat?.id === undefined || msg.message_id === undefined) {
      return { ignored: true };
    }
    const extracted = extractTelegramContent(msg);
    if (!extracted) return { ignored: true };

    const chatId = String(msg.chat.id);
    const msgId = String(msg.message_id);
    const senderName =
      `${msg.from?.first_name || ""} ${msg.from?.last_name || ""}`.trim() ||
      msg.from?.username ||
      `Telegram #${chatId}`;
    const rawDateSec = msg.date !== undefined ? Number(msg.date) : NaN;
    const telegramDateSec = Number.isFinite(rawDateSec) ? rawDateSec : null;
    const createdAtMs =
      telegramDateSec !== null
        ? Math.floor(receivedMs / 1000) === telegramDateSec
          ? receivedMs
          : telegramDateSec * 1000
        : receivedMs;

    return {
      ignored: false,
      // message_id chỉ duy nhất trong từng chat nên phải ghép cùng chat.id
      idempotencyKey: `telegram#${chatId}#${msgId}`,
      conversationId: `CONV#telegram#${chatId}`,
      createdAtMs,
      receivedMs,
      telegramDateSec,
      channel: "telegram",
      channelMessageId: msgId,
      senderId: chatId,
      senderName,
      content: extracted.content.slice(0, MAX_CONTENT),
      mediaType: extracted.mediaType,
    };
  }

  // A generated timestamp is not an idempotency key. Preserve existing valid ID strings.
  if (!stableId(payload?.customerId) || !stableId(payload?.externalMessageId)) {
    throw new Error("INVALID_INBOUND_ID");
  }
  const customerId = String(payload.customerId);
  const extMsgId = String(payload.externalMessageId);
  const customerName = payload?.customerName || `Khách ${String(channel || "").toUpperCase()}`;
  const content = String(payload?.text ?? payload?.content ?? "");
  if (!content.trim()) return { ignored: true };

  const sentAt = Number(payload?.sentAtMs);

  return {
    ignored: false,
    idempotencyKey: `${channel}#${customerId}#${extMsgId}`,
    conversationId: `CONV#${channel}#${customerId}`,
    createdAtMs: receivedMs,
    receivedMs,
    telegramDateSec: null,
    channel,
    channelMessageId: extMsgId,
    senderId: customerId,
    senderName: customerName,
    content: content.slice(0, MAX_CONTENT),
    clientSentAtMs: Number.isFinite(sentAt) ? sentAt : undefined,
  };
}

export function createHandler(deps = {}) {
  const env = deps.env || process.env;
  const ddb =
    deps.ddbClient ||
    DynamoDBDocumentClient.from(new DynamoDBClient({}), {
      marshallOptions: { removeUndefinedValues: true },
    });
  const now = deps.now || Date.now;
  const createWsClient =
    deps.createWsClient ||
    ((endpoint) => new ApiGatewayManagementApiClient({ endpoint }));

  const CONV_TABLE = env.CONVERSATIONS_TABLE || "OmniConversations";
  const MSG_TABLE = env.MESSAGES_TABLE || "OmniMessages";
  const IDEM_TABLE = env.IDEMPOTENCY_TABLE || "OmniIdempotency";
  const CONN_TABLE = env.WS_CONNECTIONS_TABLE || "OmniWSConnections";
  const WS_ENDPOINT = env.WS_ENDPOINT || "";

  let wsClient;

  async function readIdempotency(key) {
    const { Item } = await ddb.send(new GetCommand({
      TableName: IDEM_TABLE, Key: { messageKey: key }, ConsistentRead: true,
    }));
    return Item;
  }

  async function readConversation(conversationId) {
    const { Item } = await ddb.send(new GetCommand({
      TableName: CONV_TABLE, Key: { conversationId }, ConsistentRead: true,
    }));
    return Item;
  }

  async function claim(norm, nowMs, existing) {
    const key = norm.idempotencyKey;
    const ownerToken = randomUUID();
    const candidate = {
      messageKey: key,
      state: "PROCESSING",
      ...canonicalIdentity(norm, existing),
      ownerToken,
      lockedAt: nowMs,
      ttl: Math.floor(nowMs / 1000) + IDEMPOTENCY_TTL_SECONDS,
    };
    try {
      await ddb.send(new PutCommand({
        TableName: IDEM_TABLE, Item: candidate,
        ConditionExpression: "attribute_not_exists(messageKey)",
      }));
      return candidate;
    } catch (err) {
      if (err.name !== "ConditionalCheckFailedException") throw err;
    }

    const old = await readIdempotency(key);
    // Legacy DONE rows are intentionally compatible; no rewriting historical data.
    if (old?.state === "DONE") return null;
    if (old?.state !== "PROCESSING" || !Number.isFinite(old.lockedAt) ||
        old.lockedAt >= nowMs - STALE_LOCK_MS) throw new Error("IDEMPOTENCY_LOCKED");

    // Legacy PROCESSING may already have committed a message with another timestamp.
    // Do not invent a canonical identity or silently acknowledge an ambiguous record.
    if (!Number.isSafeInteger(old.canonicalCreatedAtMs) || old.canonicalCreatedAtMs < 0 ||
        old.canonicalCreatedAtMs > 8640000000000000 ||
        old.canonicalMessageId !== messageIdFor(old.canonicalCreatedAtMs, norm.channelMessageId) ||
        typeof old.ownerToken !== "string" || !old.ownerToken) {
      throw new Error("LEGACY_PROCESSING_REQUIRES_REVIEW");
    }

    await ddb.send(new UpdateCommand({
      TableName: IDEM_TABLE, Key: { messageKey: key },
      UpdateExpression: "SET ownerToken = :owner, lockedAt = :now, #ttl = :ttl",
      ConditionExpression: "#s = :processing AND lockedAt = :previousLock AND lockedAt < :staleBefore AND ownerToken = :previousOwner AND canonicalMessageId = :canonicalId AND canonicalCreatedAtMs = :canonicalMs",
      ExpressionAttributeNames: { "#s": "state", "#ttl": "ttl" },
      ExpressionAttributeValues: {
        ":processing": "PROCESSING", ":previousLock": old.lockedAt,
        ":staleBefore": nowMs - STALE_LOCK_MS, ":previousOwner": old.ownerToken,
        ":owner": ownerToken, ":now": nowMs, ":ttl": candidate.ttl,
        ":canonicalId": old.canonicalMessageId, ":canonicalMs": old.canonicalCreatedAtMs,
      },
    }));
    return { ...old, ownerToken, lockedAt: nowMs, ttl: candidate.ttl };
  }

  async function isCommittedDuplicate(norm, lock) {
    // A message-key collision is not enough to acknowledge success. DONE must agree.
    const { Item: msg } = await ddb.send(new GetCommand({
      TableName: MSG_TABLE,
      Key: { conversationId: norm.conversationId, messageId: lock.canonicalMessageId },
      ConsistentRead: true,
    }));
    const idem = await readIdempotency(norm.idempotencyKey);
    return msg?.conversationId === norm.conversationId && msg.messageId === lock.canonicalMessageId &&
      msg.channel === norm.channel && msg.channelMessageId === norm.channelMessageId &&
      msg.direction === "INBOUND" && msg.createdAt === new Date(lock.canonicalCreatedAtMs).toISOString() &&
      idem?.state === "DONE" && idem.canonicalMessageId === lock.canonicalMessageId &&
      idem.canonicalCreatedAtMs === lock.canonicalCreatedAtMs;
  }

  async function broadcastToAgents(payload) {
    if (!WS_ENDPOINT) return;
    wsClient ??= createWsClient(WS_ENDPOINT);
    const data = Buffer.from(JSON.stringify(payload));
    const nowSec = Math.floor(now() / 1000);

    const connections = [];
    let lastKey;
    do {
      const res = await ddb.send(
        new ScanCommand({ TableName: CONN_TABLE, ExclusiveStartKey: lastKey })
      );
      // Không phát tin inbound thật xuống các kết nối WebSocket chỉ thuộc Simulator
      for (const item of res.Items || []) {
        if (item.clientType === "simulator") continue;
        // Bỏ qua kết nối đã quá hạn TTL vì DynamoDB có thể xóa chậm
        if (Number.isFinite(item.ttl) && item.ttl <= nowSec) continue;
        connections.push(item);
      }
      lastKey = res.LastEvaluatedKey;
    } while (lastKey);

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
            console.warn("Broadcast connection failed:", failureCode(err));
          }
        }
      })
    );
  }

  async function processRecord(record) {
    const envelope = JSON.parse(record.body);
    const norm = normalizeInboundPayload(
      envelope.channel,
      envelope.payload,
      envelope.receivedAt,
      env,
      now
    );
    if (norm.ignored) return "IGNORED";

    // Reuse the first snapshot for the first transaction attempt. A conflict forces a fresh read.
    const initial = await readConversation(norm.conversationId);
    const lock = await claim(norm, now(), initial);
    if (!lock) return "DUPLICATE";

    const createdAt = new Date(lock.canonicalCreatedAtMs).toISOString();
    let finalMessageItem = null;
    for (let attempt = 0; ; attempt += 1) {
      const existing = attempt === 0 ? initial : await readConversation(norm.conversationId);
      const messageItem = {
        conversationId: norm.conversationId,
        messageId: lock.canonicalMessageId,
        channel: norm.channel,
        channelMessageId: norm.channelMessageId,
        direction: "INBOUND",
        senderId: norm.senderId,
        senderName: norm.senderName,
        content: norm.content,
        mediaType: norm.mediaType,
        status: "RECEIVED",
        createdAt,
        clientSentAtMs: norm.clientSentAtMs,
      };
      finalMessageItem = messageItem;

      const newer =
        !existing?.lastMessageAt ||
        createdAt > existing.lastMessageAt ||
        (createdAt === existing.lastMessageAt &&
          messageItem.messageId.localeCompare(existing.lastMessageId || "", "en", { numeric: true }) >
            0);

      // A missing version is legacy (logical 0); never coerce an invalid stored version.
      const previousVersion = existing?.version === undefined ? 0 : existing.version;
      if (existing?.version !== undefined &&
          (!Number.isSafeInteger(previousVersion) || previousVersion < 1 ||
           previousVersion >= Number.MAX_SAFE_INTEGER)) {
        throw new Error("INVALID_CONVERSATION_VERSION");
      }
      const names = { "#st": "status", "#ver": "version" };
      const values = {
        ":pk": "CONV",
        ":c": norm.channel,
        ":cid": norm.senderId,
        ":cname": norm.senderName,
        ":unassigned": "unassigned",
        ":one": 1,
        ":nextVersion": previousVersion + 1,
        ":st":
          !existing?.status || (newer && existing.status === "RESOLVED")
            ? "OPEN"
            : existing.status,
      };

      // Distinguish new items from existing legacy items. The CAS and increment
      // are inside the same message/conversation/DONE transaction.
      const conditions = [existing ? "attribute_exists(conversationId)" : "attribute_not_exists(conversationId)"];
      if (previousVersion === 0) {
        conditions.push("attribute_not_exists(#ver)");
      } else {
        conditions.push("#ver = :expectedVersion");
        values[":expectedVersion"] = previousVersion;
      }
      for (const [field, expression] of [
        ["status", "#st"],
        ["lastMessageAt", "lastMessageAt"],
        ["lastMessageId", "lastMessageId"],
      ]) {
        if (existing?.[field] === undefined) {
          conditions.push(`attribute_not_exists(${expression})`);
        } else {
          const token = `:previous${field}`;
          conditions.push(`${expression} = ${token}`);
          values[token] = existing[field];
        }
      }

      const customerNameExpr = newer
        ? "customerName = :cname"
        : "customerName = if_not_exists(customerName, :cname)";
      const preview = newer
        ? ", lastMessage = :lm, lastMessageAt = :lma, lastMessageId = :lid, lastMessageDirection = :dir, lastInboundAt = :lma"
        : "";
      if (newer) {
        Object.assign(values, {
          ":lm": norm.content,
          ":lma": createdAt,
          ":lid": messageItem.messageId,
          ":dir": "INBOUND",
        });
      }

      try {
        await ddb.send(
          new TransactWriteCommand({
            TransactItems: [
              {
                Put: {
                  TableName: MSG_TABLE,
                  Item: messageItem,
                  ConditionExpression: "attribute_not_exists(messageId)",
                },
              },
              {
                Update: {
                  TableName: CONV_TABLE,
                  Key: { conversationId: norm.conversationId },
                  UpdateExpression:
                    "SET gsi1pk = :pk, channel = :c, customerId = if_not_exists(customerId, :cid), " +
                    `${customerNameExpr}, #st = :st, ` +
                    "assignedAgent = if_not_exists(assignedAgent, :unassigned), #ver = :nextVersion" +
                    preview +
                    " ADD unreadCount :one",
                  ConditionExpression: conditions.join(" AND "),
                  ExpressionAttributeNames: names,
                  ExpressionAttributeValues: values,
                },
              },
              {
                Update: {
                  TableName: IDEM_TABLE,
                  Key: { messageKey: norm.idempotencyKey },
                  UpdateExpression: "SET #s = :done, doneAt = :now",
                  ConditionExpression: "#s = :processing AND ownerToken = :owner AND canonicalMessageId = :canonicalId AND canonicalCreatedAtMs = :canonicalMs",
                  ExpressionAttributeNames: { "#s": "state" },
                  ExpressionAttributeValues: {
                    ":done": "DONE", ":now": new Date(now()).toISOString(),
                    ":processing": "PROCESSING", ":owner": lock.ownerToken,
                    ":canonicalId": lock.canonicalMessageId, ":canonicalMs": lock.canonicalCreatedAtMs,
                  },
                },
              },
            ],
          })
        );
        break;
      } catch (err) {
        if (err.name !== "TransactionCanceledException") throw err;
        const reasons = err.CancellationReasons || [];
        const [messageResult, conversationResult, ownerResult] = reasons;
        if (messageResult?.Code === "ConditionalCheckFailed" || reasons.length !== 3) {
          if (await isCommittedDuplicate(norm, lock)) return "DUPLICATE";
          if (messageResult?.Code === "ConditionalCheckFailed") throw new Error("MESSAGE_ID_COLLISION");
          throw err;
        }
        if (ownerResult?.Code === "ConditionalCheckFailed") throw new Error("IDEMPOTENCY_OWNERSHIP_LOST");
        const retryable = reasons.some((reason) => reason?.Code === "TransactionConflict") ||
          conversationResult?.Code === "ConditionalCheckFailed";
        if (!retryable || attempt >= 2) throw err;
      }
    }

    try {
      const { Item: conv } = await ddb.send(
        new GetCommand({
          TableName: CONV_TABLE,
          Key: { conversationId: norm.conversationId },
          ConsistentRead: true,
        })
      );
      if (conv) {
        const { gsi1pk, lastMessageId, ...conversation } = conv;
        await broadcastToAgents({ event: "NEW_MESSAGE", conversation, message: finalMessageItem });
      }
    } catch (err) {
      console.warn("Broadcast NEW_MESSAGE failed (ignored):", failureCode(err));
    }
    return "COMMITTED";
  }

  return async (event = {}, context = {}) => {
    const records = event.Records || [];
    const requestId = context.awsRequestId || randomUUID();
    const batchItemFailures = [];
    const log = (eventName, fields) => console.log(JSON.stringify({ event: eventName, requestId, ...fields }));
    log("NORMALIZER_BATCH_START", { batchSize: records.length });
    for (const record of records) {
      const rawCount = Number(record.attributes?.ApproximateReceiveCount);
      const fields = { recordId: record.messageId, receiveCount: Number.isSafeInteger(rawCount) && rawCount > 0 ? rawCount : null };
      log("NORMALIZER_RECORD_START", fields);
      try {
        const outcome = await processRecord(record);
        log("NORMALIZER_RECORD_SUCCESS", { ...fields, outcome });
        if (outcome === "DUPLICATE") console.log(`[IDEMPOTENCY] Duplicate message skipped: record=${record.messageId}`);
      } catch (err) {
        const code = failureCode(err);
        // Preserve the legacy metric-filter prefix; the structured line is for record correlation.
        console.error(`[NORMALIZER_FAILURE] record=${record.messageId} reason=${code}`);
        log("NORMALIZER_RECORD_FAILED", { ...fields, errorCode: code });
        batchItemFailures.push({ itemIdentifier: record.messageId });
      }
    }
    log("NORMALIZER_BATCH_END", { batchSize: records.length, succeeded: records.length - batchItemFailures.length, failed: batchItemFailures.length });
    return { batchItemFailures };
  };
}

export const handler = createHandler();
