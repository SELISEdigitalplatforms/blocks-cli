// Fixture for test/verify-endpoints.test.mjs: CLI calls that no fixture controller in their area serves.
declare function blocksRequest<T>(path: string, options?: Record<string, unknown>): Promise<T>;

export async function calls(body: unknown): Promise<void> {
  // Served only by the Os area's MailController: areas are never merged.
  await blocksRequest("/logic/v4/Mail/Send", { method: "POST", body });
  // Absolute template outside ~/api/: not served under /logic/v4.
  await blocksRequest("/logic/v4/SesEvents/Receive", { method: "POST", body });
  // Declared only by a test-project controller, outside the Os area folder.
  await blocksRequest("/os/v4/Fake/Get");
  // Declared only by a controller under bin/.
  await blocksRequest("/os/v4/Stale/Get");
  // Declared only by a controller in a Tests/ folder inside the Os area folder.
  await blocksRequest("/os/v4/Hidden/Get");
  // Declared only by the import/ history of the merge, outside the Os area folder.
  await blocksRequest("/os/v4/Legacy/Get");
  // Declared only by the retired blocks-os checkout.
  await blocksRequest("/os/v4/Retired/Ping");
  // Matches the Os area's MailController: checked, not reported.
  await blocksRequest("/os/v4/Mail/Save", { method: "POST", body });
}
