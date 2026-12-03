import { booleanFlag, stringFlag } from "../../../lib/args.js";
import { blocksRequest } from "../../../lib/api.js";
import { confirmMutation } from "../../../lib/confirm.js";
import { defaultOrganizationRequired, withIamUserErrors } from "../../../lib/errors.js";
import { writeOutput } from "../../../lib/output.js";
import { requestContext } from "../../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../../lib/workspace.js";

export async function iamUsersDeactivate(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const userId = args[0] || stringFlag(flags, "user-id", { required: true });
  const body = { userId };

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/iam/v4/iam/users/deactivate", request: body }, flags);
    return;
  }

  await confirmMutation(flags, `Deactivate IAM user '${userId}'.`);
  const projectKey = await selectedProject(flags);
  // Deactivate changes the account in every organization, so IAM allows it only from the
  // default organization (Default_Organization_Required). Never retried from another one.
  const result = await withIamUserErrors(
    "blocks-iam::iam::deactivate-users",
    blocksRequest<unknown>("/iam/v4/iam/users/deactivate", {
      body,
      impersonatedProjectAuth: true,
      ...requestContext(flags),
      projectTenantId: projectKey
    }),
    { Default_Organization_Required: () => defaultOrganizationRequired(userId, "deactivate") }
  );
  writeOutput(result, flags);
}
