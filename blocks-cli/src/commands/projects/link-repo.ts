import { booleanFlag, integerFlag, stringFlag } from "../../lib/args.js";
import { blocksRequest } from "../../lib/api.js";
import { confirmMutation } from "../../lib/confirm.js";
import { BlocksApiError, CliActionableError, withPermissionHint } from "../../lib/errors.js";
import { writeOutput } from "../../lib/output.js";
import { findProjectByTenantId } from "../../lib/project-info.js";
import { RELEASE_API, requireSupportedGitProvider } from "../../lib/release.js";
import { requestContext } from "../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../lib/workspace.js";

const ADD_ASSET_ENDPOINT = "/os/v4/Project/AddAsset";

// GitHub's /search/repositories items, as blocks-release re-serializes them
// (GithubRepositoryResponse: `id` numeric, `full_name`/`html_url` restored by
// their JsonPropertyName). These three are exactly what the portal copies into
// the asset Resource -- the id is the match key the server base26-encodes into
// the repo's per-environment subdomain, so it must be GitHub's numeric id, not
// a value we invent.
type GithubRepo = { id?: number; name?: string; full_name?: string; html_url?: string };
type GithubReposEnvelope = { data?: { items?: GithubRepo[] } };

type AddAssetResponse = {
  errors?: Record<string, string> | null;
  isSuccess?: boolean;
  status?: "Added" | "Updated" | "Unchanged" | "Restored";
};

/**
 * Links a GitHub repository to the selected project as a deployable asset
 * (POST Project/AddAsset) -- the one step that previously forced a trip to the
 * Blocks portal before 'release deploy' could resolve a repo. The repo must
 * already be visible to the connected GitHub account ('blocks github connect');
 * we look it up by full_name via the same Github/repos search the portal's
 * picker uses, then hand its id/full_name/html_url to the server.
 *
 * The link is group-wide: the server writes it to every environment in the
 * project group (keyed by tenantGroupId) and registers a platform subdomain for
 * it, so this is a mutation and confirms first.
 */
export async function linkRepoProject(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  requireSupportedGitProvider(stringFlag(flags, "provider", { defaultValue: "github" }));

  const repoSelector = stringFlag(flags, "repo");
  if (!repoSelector) {
    throw new CliActionableError(
      "Missing --repo: the owner/name of the GitHub repository to link.",
      "missing_repo",
      "blocks projects link-repo --repo <owner/name>  (browse with 'blocks release git repos')"
    );
  }

  const tenantId = args[0] || await selectedProject(flags);
  const { group, project } = await findProjectByTenantId(tenantId, flags);
  const tenantGroupId = group.tenantGroupId;
  if (!tenantGroupId) {
    throw new CliActionableError(
      `Project '${tenantId}' has no tenantGroupId in Project/Gets, so its asset group cannot be resolved.`,
      "tenant_group_unknown",
      "blocks projects get --json to inspect the project, then retry."
    );
  }

  const repo = await resolveGithubRepo(repoSelector, tenantId, flags);
  // Mirror the portal exactly: resourceId is GitHub's numeric id (as a string),
  // name is full_name, link is html_url. The server stamps timestamps itself.
  const resource = {
    link: repo.html_url ?? "",
    name: repo.full_name ?? repoSelector,
    resourceId: String(repo.id)
  };
  const body = { resource, tenantGroupId };

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: ADD_ASSET_ENDPOINT, request: body }, flags);
    return;
  }

  await confirmMutation(
    flags,
    `Link repository '${resource.name}' to project '${group.name ?? tenantId}' (group ${tenantGroupId}). `
      + "This adds it as a deployable asset across every environment in the group and registers a platform subdomain for it."
  );

  const result = await withPermissionHint(
    "blocks-os::project::add-asset",
    blocksRequest<AddAssetResponse>(ADD_ASSET_ENDPOINT, {
      acceptFailureEnvelope: true,
      impersonatedProjectAuth: true,
      projectTenantId: tenantId,
      ...requestContext(flags),
      body
    })
  );

  if (result?.isSuccess === false) {
    throw new CliActionableError(
      `Project/AddAsset rejected the link: ${formatErrors(result.errors)}`,
      "link_repo_failed",
      "Confirm the project group id and that your role holds 'repositories::add', then retry."
    );
  }

  writeOutput(
    {
      environment: project.environment,
      linked: true,
      repo: resource,
      status: result?.status ?? "Added",
      tenantGroupId,
      tenantId
    },
    flags
  );
}

/**
 * Finds the repo the user named among the connected GitHub account's
 * repositories. Searches by the short name (the part after '/') to narrow the
 * GitHub query, then matches full_name exactly so 'org/web' never links a
 * same-named repo under a different owner.
 */
async function resolveGithubRepo(
  selector: string,
  projectKey: string,
  flags: Record<string, string | boolean>
): Promise<GithubRepo> {
  const wanted = selector.toLowerCase();
  const search = stringFlag(flags, "search") || selector.split("/").pop() || selector;
  // per_page caps at 100 on GitHub's search API; one page is plenty to find an
  // exact full_name match for a name the user already knows.
  const pageSize = integerFlag(flags, "page-size", 100);

  let envelope: GithubReposEnvelope;
  try {
    envelope = await blocksRequest<GithubReposEnvelope>(`${RELEASE_API}/Github/repos`, {
      impersonatedProjectAuth: true,
      projectTenantId: projectKey,
      query: { PageNumber: 1, PageSize: pageSize, Search: search },
      ...requestContext(flags)
    });
  } catch (error) {
    // blocks-release answers 404 (not a 500) when the caller has not connected
    // GitHub, so the CLI can tell "connect first" from a real failure.
    if (error instanceof BlocksApiError && error.status === 404) {
      throw new CliActionableError(
        "GitHub is not connected for this account, so its repositories can't be listed.",
        "github_not_connected",
        "Run 'blocks github connect', then retry."
      );
    }
    throw error;
  }

  const items = envelope?.data?.items ?? [];
  const match = items.find((repo) => repo.full_name?.toLowerCase() === wanted);
  if (match && match.id !== undefined) return match;

  const candidates = items
    .map((repo) => repo.full_name)
    .filter((name): name is string => Boolean(name))
    .slice(0, 10);
  throw new CliActionableError(
    `No repository named '${selector}' is visible to the connected GitHub account.`,
    "repo_not_found",
    candidates.length > 0
      ? `Did you mean one of: ${candidates.join(", ")}? Pass the exact owner/name, or narrow with --search.`
      : "Check that the repo exists and the connected GitHub account can see it, or narrow with --search."
  );
}

function formatErrors(errors: Record<string, string> | null | undefined): string {
  if (!errors || typeof errors !== "object") return "no error detail returned.";
  const entries = Object.entries(errors).map(([key, value]) => `${key}: ${String(value)}`);
  return entries.length > 0 ? entries.join("; ") : "no error detail returned.";
}
