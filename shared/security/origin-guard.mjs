import { createHash, timingSafeEqual } from "node:crypto";
import { GetParameterCommand } from "@aws-sdk/client-ssm";

const HEADER_NAME = "x-omni-origin-verify";
const CACHE_TTL_MS = 60_000;

function headerValues(headers) {
  return Object.entries(headers ?? {})
    .filter(([name]) => name.toLowerCase() === HEADER_NAME)
    .flatMap(([, value]) => value);
}

function digest(value) {
  return createHash("sha256").update(value).digest();
}

export function createOriginGuard({ ssm, parameterName, now = Date.now }) {
  let cachedDigest;
  let expiresAt = 0;

  return async function verifyOrigin(event) {
    // REST proxy events can contain both maps. Prefer the multi-value map for this header.
    const multiValues = headerValues(event.multiValueHeaders);
    const values = multiValues.length ? multiValues : headerValues(event.headers);
    const [value] = values;
    if (values.length !== 1 || typeof value !== "string" || !value.trim() || value.includes(",")) {
      return 403;
    }

    if (!parameterName) return 503;
    if (!cachedDigest || now() >= expiresAt) {
      try {
        const result = await ssm.send(new GetParameterCommand({
          Name: parameterName,
          WithDecryption: true,
        }));
        const secret = result.Parameter?.Value;
        if (typeof secret !== "string" || !secret.trim() || secret.includes(",")) return 503;
        cachedDigest = digest(secret);
        expiresAt = now() + CACHE_TTL_MS;
      } catch {
        // Keep the parameter value and incoming header out of logs and responses.
        return 503;
      }
    }

    return timingSafeEqual(digest(value), cachedDigest) ? null : 403;
  };
}
