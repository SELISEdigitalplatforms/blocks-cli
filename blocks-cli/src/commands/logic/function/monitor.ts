import { booleanFlag, optionalIntegerFlag, stringFlag } from "../../../lib/args.js";
import { confirmMutation } from "../../../lib/confirm.js";
import { CliActionableError } from "../../../lib/errors.js";
import {
  boundedInteger,
  clearFailedEvents,
  deleteEvent,
  type FnContext,
  FUNCTION_ID,
  getEvent,
  getRun,
  getRunLogs,
  isoTime,
  pickOne,
  replayEvent,
  requireArg,
  serviceRead
} from "../../../lib/function-app.js";
import { writeOutput } from "../../../lib/output.js";
import { parseCommand, selectedProject } from "../../../lib/workspace.js";

async function context(flags: Record<string, string | boolean>): Promise<FnContext> {
  return { projectKey: await selectedProject(flags), flags };
}

function functionFilter(flags: Record<string, string | boolean>): string | undefined {
  const id = stringFlag(flags, "function") || undefined;
  if (id && !FUNCTION_ID.test(id)) throw new CliActionableError(`--function '${id}' is not a function id.`, "FN_BAD_REQUEST");
  return id;
}

function kindFilter(raw: string): string | undefined {
  return raw ? pickOne(raw, ["log", "call", "app"], "kind") : undefined;
}

/** Single runs, newest first (kept 7 days by default; older days only as the daily summary in `stats --daily`). */
export async function logicFunctionRunsList(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const status = stringFlag(flags, "status");
  const query = {
    functionId: functionFilter(flags),
    status: status ? pickOne(status, ["ok", "error"], "status") : undefined,
    from: isoTime(flags, "from"),
    to: isoTime(flags, "to"),
    before: isoTime(flags, "before"),
    limit: boundedInteger(flags, "limit", 50, 1, 200)
  };
  const ctx = await context(flags);
  writeOutput(await serviceRead(ctx, "runs", query), flags);
}

/** One run with its error rows and logs. */
export async function logicFunctionRunsGet(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const requestId = requireArg(args[0], "request id", "blocks logic function runs get <request-id> [--json]");
  const ctx = await context(flags);
  writeOutput(await getRun(ctx, requestId), flags);
}

/** The log lines of one request (last 15 minutes): the run record once it ended, and the lines after --after. */
export async function logicFunctionRunsLogs(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const requestId = requireArg(args[0], "request id", "blocks logic function runs logs <request-id> [--after <seq>]");
  const after = optionalIntegerFlag(flags, "after");
  const ctx = await context(flags);
  writeOutput(await getRunLogs(ctx, requestId, after), flags);
}

/** The app log of the last 24 hours, newest first (filters: function, level, kind, text; --before pages back). */
export async function logicFunctionLogs(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const level = stringFlag(flags, "level");
  const query = {
    functionId: functionFilter(flags),
    level: level ? pickOne(level, ["info", "warn", "error"], "level") : undefined,
    kind: kindFilter(stringFlag(flags, "kind")),
    q: stringFlag(flags, "search") || undefined,
    from: isoTime(flags, "from"),
    to: isoTime(flags, "to"),
    before: stringFlag(flags, "before") || undefined,
    limit: boundedInteger(flags, "limit", 100, 1, 500)
  };
  const ctx = await context(flags);
  writeOutput(await serviceRead(ctx, "logs", query), flags);
}

/** Calls, errors and timings per minute (at most 7 days), or with --daily one row per function per day (365 days kept). */
export async function logicFunctionStats(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const daily = booleanFlag(flags, "daily");
  // The daily summary takes UTC days (YYYY-MM-DD); the minute stats take full times.
  const day = (time: string | undefined) => (daily ? time?.slice(0, 10) : time);
  const query = { functionId: functionFilter(flags), from: day(isoTime(flags, "from")), to: day(isoTime(flags, "to")) };
  const ctx = await context(flags);
  writeOutput(await serviceRead(ctx, daily ? "stats/daily" : "stats", query), flags);
}

// ------------------------------------------------------------------ events --

/** Background events (Actions, ctx.send, ctx.queue, schedules): one row per event over all its tries. */
export async function logicFunctionEventsList(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const status = stringFlag(flags, "status");
  const query = {
    status: status ? pickOne(status, ["queued", "running", "done", "retrying", "failed"], "status") : undefined,
    functionId: functionFilter(flags),
    from: isoTime(flags, "from"),
    to: isoTime(flags, "to"),
    page: boundedInteger(flags, "page", 1, 1, 1000),
    size: boundedInteger(flags, "page-size", 20, 1, 100)
  };
  const ctx = await context(flags);
  writeOutput(await serviceRead(ctx, "events", query), flags);
}

/** One event's timeline: received, each try, retries, failure, replays. */
export async function logicFunctionEventsGet(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const eventId = requireArg(args[0], "event id", "blocks logic function events get <event-id> [--json]");
  const ctx = await context(flags);
  writeOutput(await getEvent(ctx, eventId), flags);
}

/** Runs a failed event again from its kept input (the function must handle a repeat: same idempotency key). */
export async function logicFunctionEventsReplay(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const eventId = requireArg(args[0], "event id", "blocks logic function events replay <event-id> [--yes]");
  const ctx = await context(flags);
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, replay: eventId }, flags);
    return;
  }
  await confirmMutation(flags, `Run failed event ${eventId} again (real side effects).`);
  await replayEvent(ctx, eventId);
  writeOutput({ eventId, replayed: true, next: `blocks logic function events get ${eventId}` }, flags);
}

/** Deletes one failed event (its kept input goes too). */
export async function logicFunctionEventsDelete(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const eventId = requireArg(args[0], "event id", "blocks logic function events delete <event-id> [--yes]");
  const ctx = await context(flags);
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, delete: eventId }, flags);
    return;
  }
  await confirmMutation(flags, `Delete failed event ${eventId}; it can no longer run again.`);
  await deleteEvent(ctx, eventId);
  writeOutput({ eventId, deleted: true }, flags);
}

/** Deletes every failed event of the project. */
export async function logicFunctionEventsClear(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const ctx = await context(flags);
  if (booleanFlag(flags, "dry-run")) {
    const page = await serviceRead<{ failed?: number }>(ctx, "events", { status: "failed", page: 1, size: 1 });
    writeOutput({ dryRun: true, deleteFailedEvents: page.failed ?? null }, flags);
    return;
  }
  await confirmMutation(flags, `Delete ALL failed events of project ${ctx.projectKey}; none of them can run again.`);
  await clearFailedEvents(ctx);
  writeOutput({ cleared: true }, flags);
}
