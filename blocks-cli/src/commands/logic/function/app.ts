import { booleanFlag, stringFlag } from "../../../lib/args.js";
import { confirmMutation } from "../../../lib/confirm.js";
import { CliActionableError } from "../../../lib/errors.js";
import {
  type AppSettings,
  configStatus,
  type FnContext,
  FUNCTION_ID,
  getAppSettings,
  getPlan,
  pauseApp,
  removeConfigValue,
  requireArg,
  serviceRead,
  setConfigValue,
  updateAppSettings
} from "../../../lib/function-app.js";
import { listFlag } from "../../../lib/json-flag.js";
import { writeOutput } from "../../../lib/output.js";
import { parseCommand, selectedProject } from "../../../lib/workspace.js";

const CONFIG_KEY = /^[A-Za-z0-9._-]{1,128}$/;
const SECRET_NAME = /^[A-Za-z0-9._-]{1,128}$/;

async function context(flags: Record<string, string | boolean>): Promise<FnContext> {
  return { projectKey: await selectedProject(flags), flags };
}

/** The app now: state (running, sleeping, paused...), pods, last deploy, plan, live commit, paused functions, switches. */
export async function logicFunctionStatus(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const ctx = await context(flags);
  const [status, settings] = await Promise.all([serviceRead<Record<string, unknown>>(ctx, "status"), getAppSettings(ctx)]);
  writeOutput({
    ...status,
    liveCommitId: settings.deployedCommitId ?? null,
    previousCommitId: settings.previousCommitId ?? null,
    pausedFunctions: settings.pausedFunctions,
    webSocketsEnabled: settings.webSocketsEnabled,
    workflowStepEnabled: settings.workflowStepEnabled
  }, flags);
}

/** The plan and limits that apply to this project (instances, sleep, storage, history, call and ctx.db limits). */
export async function logicFunctionLimits(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const ctx = await context(flags);
  const [limits, plan] = await Promise.all([serviceRead(ctx, "limits"), getPlan(ctx).catch(() => null)]);
  writeOutput({ limits, storedPlan: plan }, flags);
}

/** Which target a pause/resume names: one function id, or the whole app (--all); never both, never none. */
function pauseTarget(args: string[], flags: Record<string, string | boolean>, verb: string): string | undefined {
  const all = booleanFlag(flags, "all");
  const id = args[0];
  if (!all && !id) {
    throw new CliActionableError("Name a function, or pass --all for the whole app.", "missing_argument", `Usage: blocks logic function ${verb} <id> | --all [--yes]`);
  }
  if (all && id) throw new CliActionableError("Pass a function id or --all, not both.", "FN_BAD_REQUEST");
  if (id && !FUNCTION_ID.test(id)) throw new CliActionableError(`'${id}' is not a function id.`, "FN_BAD_REQUEST");
  return id;
}

function pauseMessage(pause: boolean, projectKey: string, id: string | undefined): string {
  const action = pause ? "Pause" : "Resume";
  if (id) return `${action} function '${id}'.`;
  const effect = pause ? " (calls answer FN_TENANT_PAUSED; background work waits)" : "";
  return `${action} the whole function app of project ${projectKey}${effect}.`;
}

/** Tries of one list change before FN_CONFLICT is shown (each try reads the settings again). */
const LIST_CHANGE_TRIES = 3;

/**
 * Adds or removes one name in a settings list. The PUT replaces the whole list, so it carries the version it was read
 * at: a change made meanwhile (the console, another terminal) answers 409 FN_CONFLICT and this one is made again on a
 * fresh read (at most 3 tries) instead of writing over it. A name already in the wanted state writes nothing.
 */
async function changeNameList(ctx: FnContext, field: "pausedFunctions" | "secretNames", name: string, add: boolean): Promise<AppSettings> {
  for (let attempt = 1; ; attempt += 1) {
    const current = await getAppSettings(ctx);
    if (current[field].includes(name) === add) return current;
    const names = (add ? [...current[field], name] : current[field].filter((item) => item !== name)).sort((a, b) => a.localeCompare(b));
    const list = field === "pausedFunctions" ? { pausedFunctions: names } : { secretNames: names };
    try {
      return await updateAppSettings(ctx, { ...list, expectedVersion: current.version });
    } catch (error) {
      if (attempt >= LIST_CHANGE_TRIES || !(error instanceof CliActionableError && error.code === "FN_CONFLICT")) throw error;
    }
  }
}

async function changePause(argv: string[], pause: boolean): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const verb = pause ? "pause" : "resume";
  const id = pauseTarget(args, flags, verb);
  const ctx = await context(flags);

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, [verb]: id ?? "the whole function app" }, flags);
    return;
  }
  await confirmMutation(flags, pauseMessage(pause, ctx.projectKey, id));

  if (!id) {
    await pauseApp(ctx, pause);
    writeOutput({ app: pause ? "paused" : "resumed", status: await serviceRead(ctx, "status") }, flags);
    return;
  }
  const after = await changeNameList(ctx, "pausedFunctions", id, pause);
  writeOutput({ functionId: id, paused: after.pausedFunctions.includes(id), pausedFunctions: after.pausedFunctions }, flags);
}

export async function logicFunctionPause(argv: string[]): Promise<void> {
  await changePause(argv, true);
}

export async function logicFunctionResume(argv: string[]): Promise<void> {
  await changePause(argv, false);
}

function onOff(raw: string, flag: string): boolean | undefined {
  if (!raw) return undefined;
  const value = raw.toLowerCase();
  if (value === "on" || value === "true") return true;
  if (value === "off" || value === "false") return false;
  throw new CliActionableError(`--${flag} must be on or off (got '${raw}').`, "FN_BAD_REQUEST");
}

/** Project switches: WebSockets (off = FN_WEBSOCKETS_OFF) and the workflow Function step. No flags = show them. */
export async function logicFunctionSwitches(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const webSocketsEnabled = onOff(stringFlag(flags, "websockets"), "websockets");
  const workflowStepEnabled = onOff(stringFlag(flags, "workflow-step"), "workflow-step");
  const ctx = await context(flags);
  if (webSocketsEnabled === undefined && workflowStepEnabled === undefined) {
    const settings = await getAppSettings(ctx);
    writeOutput({ webSocketsEnabled: settings.webSocketsEnabled, workflowStepEnabled: settings.workflowStepEnabled }, flags);
    return;
  }
  const change = { ...(webSocketsEnabled === undefined ? {} : { webSocketsEnabled }), ...(workflowStepEnabled === undefined ? {} : { workflowStepEnabled }) };
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, change }, flags);
    return;
  }
  await confirmMutation(flags, `Change function switches: ${JSON.stringify(change)}.`);
  const after = await updateAppSettings(ctx, change);
  writeOutput({ webSocketsEnabled: after.webSocketsEnabled, workflowStepEnabled: after.workflowStepEnabled }, flags);
}

// ------------------------------------------------------------------ config --

/** ctx.config values of the project (plain settings, not secrets). */
export async function logicFunctionConfigList(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const ctx = await context(flags);
  const settings = await getAppSettings(ctx);
  writeOutput({ version: settings.version, config: settings.config }, flags);
}

export async function logicFunctionConfigSet(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const usage = "blocks logic function config set <key> <value> [--yes]";
  const key = requireArg(args[0], "key", usage);
  const value = args[1] ?? stringFlag(flags, "value");
  if (value === undefined || value === "") throw new CliActionableError("Missing value.", "missing_argument", `Usage: ${usage}`);
  if (!CONFIG_KEY.test(key)) throw new CliActionableError("A key is 1-128 of A-Z a-z 0-9 . _ -", "FN_BAD_REQUEST");
  if (value.length > 4096) throw new CliActionableError("A value is at most 4096 characters.", "FN_BAD_REQUEST");
  if (/secret|password|token|apikey|api-key|private/i.test(key) && !booleanFlag(flags, "plain")) {
    throw new CliActionableError(`'${key}' looks like a secret. ctx.config is plain text that every editor sees.`, "FN_BAD_REQUEST",
      `Keep it in Blocks Secrets (blocks secrets ...) and allow the name: blocks logic function secrets allow <name>. If it really is not secret, add --plain.`);
  }
  const ctx = await context(flags);
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, set: key, valueLength: value.length }, flags);
    return;
  }
  await confirmMutation(flags, `Set ctx.config '${key}'.`);
  const after = await setConfigValue(ctx, key, value);
  writeOutput({ key, set: Object.hasOwn(after.config, key), version: after.version }, flags);
}

export async function logicFunctionConfigUnset(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const key = requireArg(args[0], "key", "blocks logic function config unset <key> [--yes]");
  const ctx = await context(flags);
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, unset: key }, flags);
    return;
  }
  await confirmMutation(flags, `Remove ctx.config '${key}'.`);
  const after = await removeConfigValue(ctx, key);
  writeOutput({ key, removed: !Object.hasOwn(after.config, key), version: after.version }, flags);
}

/** Whether config keys exist and secret names are allowed and found in the vault (never values). */
export async function logicFunctionConfigStatus(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const names = listFlag(flags, "names") ?? [];
  const secrets = listFlag(flags, "secrets") ?? [];
  if (names.length === 0 && secrets.length === 0) throw new CliActionableError("Pass --names and/or --secrets.", "missing_argument");
  const ctx = await context(flags);
  writeOutput(await configStatus(ctx, names, secrets), flags);
}

// ----------------------------------------------------------------- secrets --

/** Secret names functions may read with ctx.secrets.get (names only; values stay in Blocks Secrets). */
export async function logicFunctionSecretsList(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const ctx = await context(flags);
  writeOutput({ secretNames: (await getAppSettings(ctx)).secretNames }, flags);
}

async function changeSecretName(argv: string[], allow: boolean): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const verb = allow ? "allow" : "remove";
  const name = requireArg(args[0], "secret name", `blocks logic function secrets ${verb} <name> [--yes]`);
  if (!SECRET_NAME.test(name)) throw new CliActionableError("A secret name is 1-128 of A-Z a-z 0-9 . _ -", "FN_BAD_REQUEST");
  const ctx = await context(flags);
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, [verb]: name }, flags);
    return;
  }
  await confirmMutation(flags, allow ? `Let functions read secret '${name}'.` : `Stop functions reading secret '${name}'.`);
  const after = await changeNameList(ctx, "secretNames", name, allow);
  const status = allow ? await configStatus(ctx, [], [name]) : undefined;
  writeOutput({ name, allowed: after.secretNames.includes(name), ...(status ? { status } : {}) }, flags);
}

export async function logicFunctionSecretsAllow(argv: string[]): Promise<void> {
  await changeSecretName(argv, true);
}

export async function logicFunctionSecretsRemove(argv: string[]): Promise<void> {
  await changeSecretName(argv, false);
}
