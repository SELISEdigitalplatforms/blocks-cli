export class CliActionableError extends Error {
  readonly code: string;
  readonly nextStep?: string;
  /** Optional structured field errors (e.g. PROXY_VALIDATION). */
  readonly errors?: unknown;

  constructor(message: string, code: string, nextStep?: string, errors?: unknown) {
    super(message);
    this.name = "CliActionableError";
    this.code = code;
    this.nextStep = nextStep;
    if (errors !== undefined) this.errors = errors;
  }
}

/**
 * What `blocksRequest` throws for a non-2xx answer. `message` is exactly the plain
 * `Error` text it always threw (`Blocks API <status> <statusText><detail>`), so every
 * `startsWith("Blocks API 403")` check keeps working; `status` and the already-redacted
 * `body` let a command map a documented server error code without parsing that text.
 * `name` is deliberately left as "Error" so nothing that prints the error changes.
 */
export class BlocksApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Seconds the server asked to wait (`Retry-After`), when it said and the value is readable. */
  readonly retryAfterSeconds?: number;

  constructor(message: string, status: number, body: unknown, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.body = body;
    if (retryAfterSeconds !== undefined) this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** `Retry-After` as seconds (digits, or an HTTP date); undefined when absent or unreadable. */
export function retryAfterOf(headers: Headers): number | undefined {
  const raw = headers.get("retry-after")?.trim();
  if (!raw) return undefined;
  if (/^\d+$/.test(raw)) return Number(raw);
  const at = /[a-z]/i.test(raw) ? Date.parse(raw) : Number.NaN;
  return Number.isNaN(at) ? undefined : Math.max(0, Math.ceil((at - Date.now()) / 1000));
}

/**
 * The error codes a Blocks API failure body names: the keys of its `errors` map (the IAM
 * mutation envelope `{isSuccess:false, errors:{<code>:"<message>"}}`) plus an OAuth-style
 * `error` string. Empty for anything that is not a `BlocksApiError`.
 */
export function apiErrorCodes(error: unknown): string[] {
  if (!(error instanceof BlocksApiError) || !error.body || typeof error.body !== "object") return [];
  const { error: code, errors } = error.body as Record<string, unknown>;
  const codes = errors && typeof errors === "object" && !Array.isArray(errors) ? Object.keys(errors) : [];
  if (typeof code === "string" && code) codes.push(code);
  return codes;
}

/** True when the failure body names `code` (compared case-insensitively). */
export function hasApiErrorCode(error: unknown, code: string): boolean {
  const wanted = code.toLowerCase();
  return apiErrorCodes(error).some((candidate) => candidate.toLowerCase() === wanted);
}

/**
 * Runs a request and turns a failure whose body names one of `codes` into that code's
 * actionable error. Anything else is rethrown untouched, so an unmapped answer keeps its
 * `Blocks API <status> ...` message byte-identical.
 */
export async function withApiErrorCodes<T>(request: Promise<T>, codes: Record<string, () => CliActionableError>): Promise<T> {
  try {
    return await request;
  } catch (error) {
    for (const [code, toError] of Object.entries(codes)) {
      if (hasApiErrorCode(error, code)) throw toError();
    }
    throw error;
  }
}

/** The one `totp_unavailable` answer every TOTP command gives (TOTP secrets live in Blocks Secrets). */
export function withTotpUnavailable<T>(request: Promise<T>): Promise<T> {
  return withApiErrorCodes(request, {
    totp_unavailable: () =>
      new CliActionableError(
        "IAM could not use TOTP right now (totp_unavailable).",
        "totp_unavailable",
        "TOTP is temporarily unavailable (the secret store could not be read). Retry later."
      )
  });
}

/**
 * Runs a request to a `[ProtectedEndPoint]` action and turns its 403 into the permission it
 * needs. The generic 401/403 hint is `blocks login`, which cannot help here: for an impersonated
 * call Genesis checks the signed-in account's roles in the ROOT tenant's Permissions, so the
 * account's role there needs `resource`. `statuses` lists the refusal codes: an action that checks
 * the permission itself may answer 401 instead. A refusal whose body names one of `unlessCodes`
 * is left alone: the action itself refused it, so the caller does hold the permission.
 */
export async function withPermissionHint<T>(
  resource: string,
  request: Promise<T>,
  statuses: readonly number[] = [403],
  unlessCodes: readonly string[] = []
): Promise<T> {
  try {
    return await request;
  } catch (error) {
    if (
      error instanceof Error
      && statuses.some((status) => error.message.startsWith(`Blocks API ${status}`))
      && !unlessCodes.some((code) => hasApiErrorCode(error, code))
    ) {
      throw new CliActionableError(
        `This account's role does not have the '${resource}' permission.`,
        "permission_required",
        `Have an admin of your root project add '${resource}' to your role, then sign in again (blocks login) so the token carries it.`
      );
    }
    throw error;
  }
}

/**
 * The IAM error codes that explain a 403 on their own (blocks-iam `AccessGrantErrors`). A 403
 * carrying one means the caller holds the endpoint's permission and a rule of the action
 * refused the call.
 */
const SELF_EXPLAINING_IAM_CODES = ["Access_Grant_Not_Allowed", "Default_Organization_Required"];

/**
 * The error handling every `iam users` mutation shares since IAM split `mutate-users` into one
 * permission per endpoint: the command's own documented codes first, then a 403 with none of
 * IAM's self-explaining codes becomes `permission_required` naming `permission`. Anything else
 * keeps its `Blocks API <status> ...` message unchanged.
 */
export function withIamUserErrors<T>(
  permission: string,
  request: Promise<T>,
  codes: Record<string, () => CliActionableError> = {}
): Promise<T> {
  return withPermissionHint(permission, withApiErrorCodes(request, codes), [403], SELF_EXPLAINING_IAM_CODES);
}

/** The `default_organization_required` answer shared by `iam users activate` and `deactivate`. */
export function defaultOrganizationRequired(userId: string, action: "activate" | "deactivate"): CliActionableError {
  return new CliActionableError(
    `IAM refused to ${action} '${userId}': activating or deactivating an account changes it in every organization, so it is allowed only from the default organization.`,
    "default_organization_required",
    "Activate/deactivate changes the account in every organization and is allowed only from the default organization. "
      + `To remove the user from your organization instead: blocks iam users access revoke ${userId} --organization-id <id>`
  );
}
