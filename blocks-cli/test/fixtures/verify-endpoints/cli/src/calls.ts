// Fixture for test/verify-endpoints.test.mjs: CLI calls that all match a fixture controller.
const LOCALIZATION_API = "/localization/v4";
declare function blocksRequest<T>(path: string, options?: Record<string, unknown>): Promise<T>;

export async function calls(body: unknown, id: string): Promise<void> {
  await blocksRequest("/os/v4/Mail/Save", { method: "POST", body });
  await blocksRequest("/data/v4/Health/Ping");
  await blocksRequest(`/data/v4/files/GetFile/${id}`);
  await blocksRequest("/logic/v4/Workflow/GetAll");
  await blocksRequest(`${LOCALIZATION_API}/Key/Gets`, { method: "POST", body });
  await blocksRequest("/iam/v4/iam/GetUsers");
  await blocksRequest("/release/v4/Build/repos-list");
}
