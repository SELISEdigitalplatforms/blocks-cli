import { CliActionableError } from "./errors.js";

/**
 * Blocks platform versions this CLI is built for (CalVer, compared as semver). No instance publishes a
 * platformVersion yet; the range starts at the discovery document's first release (2026.12) and spans the
 * following year. An instance outside it only warns unless --strict-version or BLOCKS_CLI_STRICT_VERSION=1.
 */
export const SUPPORTED_PLATFORM_RANGE = ">=2026.12.0 <2028.0.0";

export type VersionedInstance = {
  apiRouting?: string;
  name?: string;
  platformVersion?: string | null;
  serviceVersion?: string;
};

/**
 * Refuses what the CLI cannot call (service version other than v4, routing other than the API gateway) and checks the
 * platform version against SUPPORTED_PLATFORM_RANGE: outside it warns through `warn`, or refuses in strict mode.
 */
export function checkInstanceVersion(
  instance: VersionedInstance,
  label: string,
  options: { strict?: boolean; warn?: (message: string) => void } = {}
): void {
  if (instance.serviceVersion !== "v4") {
    throw new CliActionableError(
      `Instance ${label} runs Blocks ${instance.serviceVersion ?? "(unknown version)"}; this CLI supports v4 only.`,
      "instance_unsupported_version"
    );
  }

  const routing = instance.apiRouting ?? "gateway";
  if (routing !== "gateway") {
    throw new CliActionableError(
      `Instance ${label} does not expose the Blocks API gateway routes this CLI needs (apiRouting: ${routing}). This CLI supports gateway instances only for now.`,
      "instance_routing_unsupported"
    );
  }

  const platform = instance.platformVersion?.trim();
  if (!platform || platformInRange(platform, SUPPORTED_PLATFORM_RANGE)) return;
  const message = `Instance ${label} runs Blocks ${platform}; this CLI supports ${SUPPORTED_PLATFORM_RANGE}. Some commands may fail.`;
  if (options.strict ?? strictVersionFromEnv()) {
    throw new CliActionableError(message, "instance_unsupported_version", "Use a CLI version that supports this platform, or run without --strict-version.");
  }
  (options.warn ?? ((text: string) => console.error(`Warning: ${text}`)))(message);
}

export function strictVersionFromEnv(): boolean {
  return process.env.BLOCKS_CLI_STRICT_VERSION?.trim() === "1";
}

/** True when `version` satisfies every comparator in `range` (">=a <b" style, space-separated). */
export function platformInRange(version: string, range: string): boolean {
  const parsed = parseVersion(version);
  if (!parsed) return false;
  return range.trim().split(/\s+/).every((comparator) => {
    const match = comparator.match(/^(>=|<=|>|<|=)?(.+)$/);
    const bound = match && parseVersion(match[2]);
    if (!match || !bound) return false;
    const order = compareVersions(parsed, bound);
    switch (match[1] ?? "=") {
      case ">=": return order >= 0;
      case "<=": return order <= 0;
      case ">": return order > 0;
      case "<": return order < 0;
      default: return order === 0;
    }
  });
}

function parseVersion(text: string): [number, number, number] | undefined {
  const match = text.trim().replace(/^v/i, "").match(/^(\d+)\.(\d+)(?:\.(\d+))?(?:[-+].*)?$/);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)] : undefined;
}

function compareVersions(a: [number, number, number], b: [number, number, number]): number {
  for (let index = 0; index < 3; index++) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}
