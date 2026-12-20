import { CliActionableError } from "./errors.js";
import { defaultNameFromHost, deriveOsOrigin, isAllowedInstanceUrl, isLoopback, isOsHost, slugifyInstanceName, trimSlashes } from "./instances.js";

export const DISCOVERY_TIMEOUT_MS = 10_000;
export const DISCOVERY_MAX_BYTES = 256 * 1024;
const MAX_REDIRECTS = 3;

/** What discovery found; the caller adds the name, timestamps and the CLI client ID it was given. */
export type DiscoveredInstance = {
  apiBaseUrl: string;
  apiKey: string;
  apiRouting: string;
  clientId?: string;
  discoveryUrl: string;
  displayName?: string;
  iamBaseUrl: string;
  osBaseUrl: string;
  platformVersion?: string;
  serviceVersion: string;
  source: "discovery" | "runtime-config";
  suggestedName: string;
};

type Attempt = { status: string; url: string };
type Fetched = { body: string; contentType: string; status: number; url: string };

/**
 * Finds an instance from its public endpoints: `<origin>/.well-known/blocks.json`, then the same on the derived os
 * (console) origin, then the console's `runtime-config.js`. At most these three requests (IAM validation is the
 * fourth, see validateIamDiscovery). Requests carry no credentials and no x-blocks-key; redirects only to https,
 * at most 3; every request times out after 10 s; bodies over 256 KiB are refused.
 */
export async function discoverInstance(origin: string, fetchImpl: typeof fetch = fetch): Promise<DiscoveredInstance> {
  const attempts: Attempt[] = [];
  const fromDocument = await tryBlocksJson(origin, attempts, fetchImpl);
  if (fromDocument) return fromDocument;

  const host = new URL(origin).hostname;
  const osOrigin = isOsHost(host) ? origin : deriveOsOrigin(origin);
  if (osOrigin && osOrigin !== origin) {
    const fromOsDocument = await tryBlocksJson(osOrigin, attempts, fetchImpl);
    if (fromOsDocument) return fromOsDocument;
  }

  const fromRuntime = await tryRuntimeConfig(osOrigin ?? origin, attempts, fetchImpl);
  if (fromRuntime) return fromRuntime;

  throw new CliActionableError(
    `Could not discover a Blocks instance at ${origin}. Tried: ${attempts.map((attempt) => `${attempt.url} (${attempt.status})`).join("; ")}.`,
    "instance_discovery_failed",
    "blocks instance add <name> --manual --api-url <url> --x-blocks-key <id> --client-id <id>"
  );
}

async function tryBlocksJson(origin: string, attempts: Attempt[], fetchImpl: typeof fetch): Promise<DiscoveredInstance | undefined> {
  const url = `${origin}/.well-known/blocks.json`;
  const response = await fetchDiscovery(url, "application/json", attempts, fetchImpl);
  if (!response || response.status !== 200) return undefined;

  const text = response.body.trim();
  // A console that has no document yet answers its SPA shell (HTML, 200) for unknown paths: that is "absent".
  if (text.startsWith("<")) {
    attempts[attempts.length - 1].status = "200, HTML instead of JSON";
    return undefined;
  }

  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw invalid(url, "the document is not JSON");
  }
  // A document without osBaseUrl belongs to the origin the user named (or its derived console host), never to a
  // host a redirect led to.
  return parseDocument(value, url, url);
}

/** Validates a `/.well-known/blocks.json` document (schemaVersion 1, blocks-os-net-react SPEC18). */
export function parseDocument(value: unknown, url: string, fetchedFrom: string = url): DiscoveredInstance {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw invalid(url, "the document is not a JSON object");
  const document = value as Record<string, unknown>;
  if (document.schemaVersion !== 1) throw invalid(url, `unknown schemaVersion ${JSON.stringify(document.schemaVersion ?? null)}`);

  const text = (key: string): string | undefined => {
    const field = document[key];
    return typeof field === "string" && field.trim() && !field.trim().startsWith("__") ? field.trim() : undefined;
  };
  const required = (key: string): string => {
    const field = text(key);
    if (!field) throw invalid(url, `required field '${key}' is missing`);
    return field;
  };
  const urlField = (key: string, value: string): string => {
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      throw invalid(url, `'${key}' is not a URL`);
    }
    if (!isAllowedInstanceUrl(parsed)) throw invalid(url, `'${key}' is not https`);
    return trimSlashes(value);
  };

  const serviceVersion = required("serviceVersion");
  const apiBaseUrl = urlField("apiBaseUrl", required("apiBaseUrl"));
  const iamBaseUrl = urlField("iamBaseUrl", required("iamBaseUrl"));
  const apiKey = required("rootTenantId");
  const documentOrigin = new URL(fetchedFrom).origin;
  const osText = text("osBaseUrl");
  const osBaseUrl = osText ? urlField("osBaseUrl", osText) : documentOrigin;
  const clients = typeof document.clients === "object" && document.clients !== null ? document.clients as Record<string, unknown> : {};
  const cli = typeof clients.cli === "string" && clients.cli.trim() ? clients.cli.trim() : undefined;
  const displayName = text("name");

  return {
    apiBaseUrl,
    apiKey,
    apiRouting: text("apiRouting") ?? "gateway",
    clientId: cli,
    discoveryUrl: url,
    displayName,
    iamBaseUrl,
    osBaseUrl,
    platformVersion: text("platformVersion"),
    serviceVersion,
    source: "discovery",
    suggestedName: displayName ? slugifyInstanceName(displayName) : defaultNameFromHost(new URL(osBaseUrl).hostname)
  };
}

async function tryRuntimeConfig(osOrigin: string, attempts: Attempt[], fetchImpl: typeof fetch): Promise<DiscoveredInstance | undefined> {
  const url = `${osOrigin}/runtime-config.js`;
  const response = await fetchDiscovery(url, "application/javascript, text/javascript, */*", attempts, fetchImpl);
  if (!response || response.status !== 200) return undefined;

  const values = parseRuntimeConfig(response.body);
  if (!values.apiBaseUrl || !values.iamBaseUrl || !values.apiKey) {
    attempts[attempts.length - 1].status = "200, missing BLOCKS_PUBLIC_API_BASE_URL, BLOCKS_IAM_BASE_URL or BLOCKS_X_BLOCKS_KEY";
    return undefined;
  }
  for (const [key, value] of [["BLOCKS_PUBLIC_API_BASE_URL", values.apiBaseUrl], ["BLOCKS_IAM_BASE_URL", values.iamBaseUrl]] as const) {
    let parsed: URL | undefined;
    try {
      parsed = new URL(value);
    } catch {
      parsed = undefined;
    }
    if (!parsed || !isAllowedInstanceUrl(parsed)) throw invalid(url, `${key} is not an https URL`);
  }

  const host = new URL(osOrigin).hostname;
  return {
    apiBaseUrl: trimSlashes(values.apiBaseUrl),
    apiKey: values.apiKey,
    apiRouting: "gateway",
    // runtime-config.js carries the console client, never the CLI one: the caller supplies the CLI client ID.
    clientId: undefined,
    discoveryUrl: url,
    iamBaseUrl: trimSlashes(values.iamBaseUrl),
    osBaseUrl: osOrigin,
    serviceVersion: "v4",
    source: "runtime-config",
    suggestedName: defaultNameFromHost(host)
  };
}

// The three keys the CLI reads from runtime-config.js, as fixed patterns (`KEY: "value"` or `"KEY": "value"`).
const RUNTIME_KEYS = {
  apiBaseUrl: /\bBLOCKS_PUBLIC_API_BASE_URL["']?\s*:\s*["']([^"']+)["']/i,
  apiKey: /\bBLOCKS_X_BLOCKS_KEY["']?\s*:\s*["']([^"']+)["']/i,
  iamBaseUrl: /\bBLOCKS_IAM_BASE_URL["']?\s*:\s*["']([^"']+)["']/i
} as const;

/** Reads the console's runtime config with the extension's rule: `KEY: "value"`; values starting `__` are absent. */
export function parseRuntimeConfig(source: string): { apiBaseUrl?: string; apiKey?: string; iamBaseUrl?: string } {
  const read = (pattern: RegExp): string | undefined => {
    const value = source.match(pattern)?.[1]?.trim();
    return value && !value.startsWith("__") ? value : undefined;
  };
  return {
    apiBaseUrl: read(RUNTIME_KEYS.apiBaseUrl),
    apiKey: read(RUNTIME_KEYS.apiKey),
    iamBaseUrl: read(RUNTIME_KEYS.iamBaseUrl)
  };
}

/**
 * Step 5: IAM must answer its OIDC discovery for the root tenant on its own host with JSON that lists a device
 * authorization endpoint and an issuer under iamBaseUrl. HTML (the IAM SPA shell) or anything else fails.
 */
export async function validateIamDiscovery(iamBaseUrl: string, apiKey: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  const base = trimSlashes(iamBaseUrl);
  const url = `${base}/${encodeURIComponent(apiKey)}/.well-known/openid-configuration`;
  const attempts: Attempt[] = [];
  const unreachable = (reason: string): CliActionableError => new CliActionableError(
    `IAM OIDC discovery failed for ${url}: ${reason}.`,
    "instance_iam_unreachable",
    "Check the instance's IAM URL; to give it yourself use 'blocks instance add <name> --manual --iam-url <url> ...'."
  );

  let response: Fetched | undefined;
  try {
    response = await fetchDiscovery(url, "application/json", attempts, fetchImpl);
  } catch (error) {
    if (error instanceof CliActionableError) throw unreachable(error.message);
    throw error;
  }
  if (!response) throw unreachable(attempts[0]?.status ?? "no answer");
  if (response.status !== 200) throw unreachable(`HTTP ${response.status}`);

  let document: unknown;
  try {
    document = JSON.parse(response.body);
  } catch {
    throw unreachable("the answer is not JSON");
  }
  const fields = typeof document === "object" && document !== null ? document as Record<string, unknown> : {};
  if (typeof fields.device_authorization_endpoint !== "string" || !fields.device_authorization_endpoint) {
    throw unreachable("it lists no device_authorization_endpoint");
  }
  if (typeof fields.issuer !== "string" || !fields.issuer.toLowerCase().startsWith(base.toLowerCase())) {
    throw unreachable(`its issuer is not under ${base}`);
  }
}

/**
 * One anonymous GET: no credentials, cookies or x-blocks-key; manual redirects (https only, at most 3); 10 s timeout;
 * 256 KiB cap. Network failures are recorded in `attempts` and return undefined; unsafe redirects and oversize
 * bodies throw.
 */
async function fetchDiscovery(url: string, accept: string, attempts: Attempt[], fetchImpl: typeof fetch): Promise<Fetched | undefined> {
  const attempt: Attempt = { status: "pending", url };
  attempts.push(attempt);
  let current = url;
  for (let redirects = 0; ; redirects++) {
    let response: Response;
    try {
      response = await fetchImpl(current, {
        credentials: "omit",
        headers: { Accept: accept },
        redirect: "manual",
        signal: AbortSignal.timeout(DISCOVERY_TIMEOUT_MS)
      });
    } catch (error) {
      attempt.status = `network error: ${error instanceof Error ? error.message : String(error)}`;
      return undefined;
    }

    if (response.status >= 300 && response.status < 400 && response.headers.get("location")) {
      const target = new URL(response.headers.get("location")!, current);
      const fromLoopback = new URL(current);
      const allowed = target.protocol === "https:"
        || (target.protocol === "http:" && fromLoopback.protocol === "http:" && isLoopback(fromLoopback.hostname) && isLoopback(target.hostname));
      if (!allowed) {
        throw new CliActionableError(
          `Discovery stopped: ${current} redirects to a non-https URL (${target.origin}).`,
          "instance_discovery_failed",
          "blocks instance add <name> --manual ..."
        );
      }
      if (redirects >= MAX_REDIRECTS) {
        throw new CliActionableError(
          `Discovery stopped: ${url} redirects more than ${MAX_REDIRECTS} times.`,
          "instance_discovery_failed",
          "blocks instance add <name> --manual ..."
        );
      }
      current = target.href;
      continue;
    }

    attempt.status = `HTTP ${response.status}`;
    const body = await readCapped(response, current);
    return { body, contentType: response.headers.get("content-type") ?? "", status: response.status, url: current };
  }
}

async function readCapped(response: Response, url: string): Promise<string> {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > DISCOVERY_MAX_BYTES) {
    await response.body?.cancel().catch(() => undefined);
    throw invalid(url, `the answer is larger than ${DISCOVERY_MAX_BYTES / 1024} KiB`);
  }
  if (!response.body) return "";

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > DISCOVERY_MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw invalid(url, `the answer is larger than ${DISCOVERY_MAX_BYTES / 1024} KiB`);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function invalid(url: string, reason: string): CliActionableError {
  return new CliActionableError(
    `The discovery document at ${url} is invalid: ${reason}.`,
    "instance_discovery_invalid",
    "Ask the instance's operator to fix it, or add the instance with 'blocks instance add <name> --manual ...'."
  );
}
