import { readFile, stat, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { booleanFlag, stringFlag } from "../../../lib/args.js";
import { confirmMutation } from "../../../lib/confirm.js";
import { CliActionableError } from "../../../lib/errors.js";
import { exportSummary, exportZip, type FnContext, importApply, importPreview, pickOne, requireArg } from "../../../lib/function-app.js";
import { writeOutput } from "../../../lib/output.js";
import { parseCommand, selectedProject } from "../../../lib/workspace.js";

/** Largest zip the CLI uploads (the server checks its own limits; a workspace holds at most 20 MiB). */
const MAX_ZIP_BYTES = 20 * 1024 * 1024;

async function context(flags: Record<string, string | boolean>): Promise<FnContext> {
  return { projectKey: await selectedProject(flags), flags };
}

/** Downloads the project's functions as a zip: the draft, the live commit or a commit id. Config and secret names only, never values. */
export async function logicFunctionExport(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const version = stringFlag(flags, "version") || "draft";
  const ctx = await context(flags);
  const summary = await exportSummary(ctx, version);
  const out = stringFlag(flags, "out") || (typeof summary.fileName === "string" ? basename(summary.fileName) : "functions-export.zip");
  if (!booleanFlag(flags, "force")) {
    const exists = await stat(out).then(() => true, () => false);
    if (exists) throw new CliActionableError(`${out} already exists.`, "FN_CONFLICT", "Pass another --out, or --force to replace it.");
  }
  const bytes = await exportZip(ctx, version);
  await writeFile(out, bytes);
  writeOutput({ ...summary, out, bytes: bytes.byteLength }, flags);
}

/**
 * Imports a functions zip into your draft. Without --yes it only shows the review (new, changed and only-here files,
 * conflicts with your draft, packages, settings whose access gets looser, missing config/secret names). With --yes it
 * applies: conflicts take --conflicts mine|incoming|both (default both = conflict markers to fix by hand).
 */
export async function logicFunctionImport(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const file = requireArg(args[0], "zip file", "blocks logic function import <file.zip> [--conflicts mine|incoming|both] [--remove-only-here] [--yes]");
  const info = await stat(file).catch(() => undefined);
  if (!info?.isFile()) throw new CliActionableError(`${file} is not a file.`, "FN_BAD_REQUEST");
  if (info.size > MAX_ZIP_BYTES) throw new CliActionableError(`${file} is ${info.size} bytes; the CLI uploads at most 20 MiB.`, "FN_TOO_LARGE");
  const resolution = pickOne(stringFlag(flags, "conflicts") || "both", ["mine", "incoming", "both"], "conflicts");
  const removeOnlyHere = booleanFlag(flags, "remove-only-here");
  const ctx = await context(flags);

  const preview = await importPreview(ctx, basename(file), new Uint8Array(await readFile(file)));
  const apply = booleanFlag(flags, "yes") && !booleanFlag(flags, "dry-run");
  if (!apply) {
    writeOutput({ review: preview, applied: false, next: "Re-run with --yes to apply it to your draft (nothing is deployed)." }, flags);
    return;
  }
  const files = Array.isArray(preview.files) ? preview.files as Array<{ path?: string; conflict?: boolean }> : [];
  const body = {
    files: files.filter((entry) => entry.conflict && entry.path).map((entry) => ({ path: entry.path, include: true, resolution })),
    packages: [],
    removeOnlyHere
  };
  await confirmMutation(flags, `Import ${basename(file)} into your functions draft.`);
  const result = await importApply(ctx, String(preview.previewId ?? ""), body);
  writeOutput({ applied: true, result, next: "Review (blocks logic function files), then deploy (blocks logic function deploy --yes)." }, flags);
}
