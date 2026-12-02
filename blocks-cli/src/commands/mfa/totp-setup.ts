import { blocksRequest } from "../../lib/api.js";
import { withTotpUnavailable } from "../../lib/errors.js";
import { writeOutput } from "../../lib/output.js";
import { requestContext } from "../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../lib/workspace.js";

export async function mfaTotpSetup(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const projectKey = await selectedProject(flags);

  const result = await withTotpUnavailable(
    blocksRequest<unknown>("/iam/v4/mfa/totp/setup", {
      impersonatedProjectAuth: true,
      method: "POST",
      ...requestContext(flags),
      projectTenantId: projectKey
    })
  );
  writeOutput(result, flags);
}
