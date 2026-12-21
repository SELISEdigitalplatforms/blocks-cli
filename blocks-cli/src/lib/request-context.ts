import { stringFlag } from "./args.js";

export function requestContext(flags: Record<string, string | boolean>): { accountName?: string; apiUrl?: string; instanceName?: string } {
  const accountName = stringFlag(flags, "account") || undefined;
  const apiUrl = stringFlag(flags, "api-url") || undefined;
  const instanceName = stringFlag(flags, "instance") || undefined;

  return {
    accountName,
    apiUrl,
    instanceName
  };
}

export function commandContextArgs(flags: Record<string, string | boolean>): string[] {
  const args: string[] = [];
  for (const name of ["account", "instance", "project", "api-url"]) {
    const value = stringFlag(flags, name);
    if (value) args.push(`--${name}`, value);
  }
  return args;
}
