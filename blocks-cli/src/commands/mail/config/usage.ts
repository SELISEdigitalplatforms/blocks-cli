import { stringFlag } from "../../../lib/args.js";
import { blocksRequest } from "../../../lib/api.js";
import { CliActionableError } from "../../../lib/errors.js";
import { writeOutput } from "../../../lib/output.js";
import { requestContext } from "../../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../../lib/workspace.js";

/** GET Mail/GetConfigurationUsage: how many templates name a configuration, across all organizations. */
export async function mailConfigUsage(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });
  const projectKey = await selectedProject(flags);

  let result: { isSuccess?: boolean; templateCount?: unknown };
  try {
    result = await blocksRequest("/os/v4/Mail/GetConfigurationUsage", {
      impersonatedProjectAuth: true,
      ...requestContext(flags),
      projectTenantId: projectKey,
      query: { ConfigurationId: id }
    });
  } catch (error) {
    // The provider answers an unknown id with HTTP 400 and errors.ConfigurationId.
    if (error instanceof Error && /^Blocks API 400\b/.test(error.message) && /\bConfigurationId\b/i.test(error.message)) {
      throw new CliActionableError(
        `No mail configuration '${id}' in this project`,
        "mail_configuration_not_found",
        "Run `blocks mail config list` to see the configuration ids."
      );
    }
    throw error;
  }

  if (flags.json || typeof result?.templateCount !== "number") {
    writeOutput(result, flags);
    return;
  }
  writeOutput(`${result.templateCount} template(s) use mail configuration '${id}'.`, flags);
}
