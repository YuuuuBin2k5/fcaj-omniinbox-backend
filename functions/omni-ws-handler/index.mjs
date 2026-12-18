import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand, PutCommand, DeleteCommand } from "@aws-sdk/lib-dynamodb";

const CONNECTION_TTL_SECONDS = 3 * 60 * 60; // Giới hạn kết nối WebSocket tối đa của API Gateway là 2 giờ
const TICKET_FORMAT = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function toMillis(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return n < 1e12 ? n * 1000 : n;
}

export function createHandler(deps = {}) {
  const env = deps.env || process.env;
  const ddb =
    deps.ddbClient ||
    DynamoDBDocumentClient.from(new DynamoDBClient({}), {
      marshallOptions: { removeUndefinedValues: true },
    });
  const now = deps.now || Date.now;

  const CONN_TABLE = env.WS_CONNECTIONS_TABLE || "OmniWSConnections";
  const IDEM_TABLE = env.IDEMPOTENCY_TABLE || "OmniIdempotency";

  // REQUEST chỉ đọc vé. Integration $connect vẫn là nơi duy nhất tiêu thụ vé một lần.
  async function authorizeConnect(event) {
    const ticket = event.queryStringParameters?.ticket;
    if (
      event.requestContext?.routeKey !== "$connect" ||
      !event.methodArn?.endsWith("/$connect") ||
      typeof ticket !== "string" ||
      !TICKET_FORMAT.test(ticket) ||
      event.multiValueQueryStringParameters?.ticket?.length > 1
    ) {
      throw new Error("Unauthorized");
    }
    const { Item } = await ddb.send(
      new GetCommand({
        TableName: IDEM_TABLE,
        Key: { messageKey: `WSTICKET#${ticket}` },
        ConsistentRead: true,
        ProjectionExpression: "expiresAt",
      })
    );
    if (toMillis(Item?.expiresAt) <= now()) throw new Error("Unauthorized");

    return {
      principalId: "ws-ticket",
      policyDocument: {
        Version: "2012-10-17",
        Statement: [{ Effect: "Allow", Action: "execute-api:Invoke", Resource: event.methodArn }],
      },
    };
  }

  return async (event = {}) => {
    // Gateway cần IAM policy hoặc lỗi Unauthorized, không nhận proxy response ở bước này.
    if (event.type === "REQUEST") return authorizeConnect(event);

    const routeKey = event.requestContext?.routeKey;
    const connectionId = event.requestContext?.connectionId;
    const nowMs = now();

    try {
      if (routeKey === "$connect") {
        if (!connectionId) {
          return { statusCode: 400, body: "Missing connectionId" };
        }
        const ticket = event.queryStringParameters?.ticket;
        if (!ticket) {
          return { statusCode: 401, body: "Missing ticket" };
        }

        // Xóa ngay khi đọc để đảm bảo mỗi ticket WebSocket chỉ dùng một lần
        let oldItem;
        try {
          const res = await ddb.send(
            new DeleteCommand({
              TableName: IDEM_TABLE,
              Key: { messageKey: `WSTICKET#${ticket}` },
              ConditionExpression: "attribute_exists(messageKey)",
              ReturnValues: "ALL_OLD",
            })
          );
          oldItem = res.Attributes;
        } catch (err) {
          if (err.name === "ConditionalCheckFailedException") {
            return { statusCode: 401, body: "Invalid or used ticket" };
          }
          throw err;
        }

        // Kiểm tra hết hạn thủ công vì TTL của DynamoDB có thể xóa trễ
        if (!oldItem || toMillis(oldItem.expiresAt) <= now()) {
          return { statusCode: 401, body: "Expired ticket" };
        }

        const clientType = oldItem.clientType === "simulator" ? "simulator" : "portal";

        await ddb.send(
          new PutCommand({
            TableName: CONN_TABLE,
            Item: {
              connectionId,
              agent: oldItem.agent || "unknown",
              clientType,
              connectedAt: new Date(nowMs).toISOString(),
              ttl: Math.floor(nowMs / 1000) + CONNECTION_TTL_SECONDS,
            },
          })
        );
        return { statusCode: 200, body: "Connected" };
      }

      if (routeKey === "$disconnect") {
        if (!connectionId) {
          return { statusCode: 200, body: "Disconnected" };
        }
        await ddb.send(new DeleteCommand({ TableName: CONN_TABLE, Key: { connectionId } }));
        return { statusCode: 200, body: "Disconnected" };
      }

      return { statusCode: 200, body: JSON.stringify({ event: "PONG" }) };
    } catch (err) {
      console.error("WebSocket Handler Error:", err);
      return { statusCode: 500, body: "Internal error" };
    }
  };
}

export const handler = createHandler();
