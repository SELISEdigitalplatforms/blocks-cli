import assert from "node:assert/strict";
import test from "node:test";
import { BlocksApiError, createBlocksClient } from "../dist/index.js";

test("creates a framework-neutral client", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com/",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ url, headers: Object.fromEntries(init.headers) });
    },
    xBlocksKey: "tenant-1"
  });

  const response = await blocks.http.request("/iam/v4/iam/me", { auth: false });
  assert.equal(response.url, "https://api.seliseblocks.com/iam/v4/iam/me");
  assert.equal(response.headers["x-blocks-key"], "tenant-1");
  assert.equal(calls.length, 1);
});

test("uses caller-owned access token with x-blocks-key", async () => {
  const blocks = createBlocksClient({
    accessToken: () => "user-token",
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => jsonResponse({ url, headers: Object.fromEntries(init.headers) }),
    xBlocksKey: "tenant-1"
  });

  const response = await blocks.iam.me();
  assert.equal(response.headers.authorization, "Bearer user-token");
  assert.equal(response.headers["x-blocks-key"], "tenant-1");
});

test("localization t returns fallback before dictionary load", () => {
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com",
    xBlocksKey: "tenant-1"
  });

  assert.equal(blocks.localization.t("missing.key", "Fallback"), "Fallback");
});

test("auth separates idp, AuthController, and oidc token endpoint flows", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      if (url.includes("/idp/initiate")) return jsonResponse({ redirect_uri: "https://provider.example/authorize" });
      return jsonResponse({ access_token: "access-1", refresh_token: "refresh-1", expires_in: 3600, token_type: "Bearer" });
    },
    oidc: {
      clientId: "browser-client",
      redirectUri: "https://app.example/login/callback",
      url: "https://api.seliseblocks.com"
    },
    xBlocksKey: "tenant-1"
  });

  await blocks.auth.idp.initiate();
  await blocks.auth.login({ username: "user@example.com", password: "pw" });
  await blocks.auth.oidc.refreshToken({ refreshToken: "refresh-from-app" });

  assert.equal(calls[0].url, "https://api.seliseblocks.com/iam/v4/idp/initiate?clientId=browser-client&redirectUri=https%3A%2F%2Fapp.example%2Flogin%2Fcallback");
  assert.equal(calls[1].url, "https://api.seliseblocks.com/iam/v4/auth/login");
  assert.deepEqual(JSON.parse(calls[1].init.body), { username: "user@example.com", password: "pw" });
  assert.equal(calls[2].url, "https://api.seliseblocks.com/iam/v4/oidc/token");
  assert.equal(calls[2].init.body.toString(), "client_id=browser-client&grant_type=refresh_token&refresh_token=refresh-from-app");
  assert.equal(Object.fromEntries(calls[2].init.headers)["x-blocks-key"], "tenant-1");
});

test("switch-org sends IAM's organization_id and never the refresh token", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    accessToken: () => "user-token",
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ access_token: "access-2", refresh_token: "refresh-2", expires_in: 3600, token_type: "Bearer" });
    },
    xBlocksKey: "tenant-1"
  });

  await blocks.auth.switchOrganization({ organizationId: "org-2", refreshToken: "never-sent" });
  // Callers that already worked around the bug with the wire name keep working.
  await blocks.auth.switchOrganization({ organization_id: "org-3" });
  // Both given: the wire name wins, exactly as IAM bound it before this fix.
  await blocks.auth.switchOrganization({ organizationId: "org-x", organization_id: "org-4", extra: 1 });

  assert.equal(calls[0].url, "https://api.seliseblocks.com/iam/v4/auth/switch-org");
  assert.equal(Object.fromEntries(calls[0].init.headers).authorization, "Bearer user-token");
  assert.deepEqual(JSON.parse(calls[0].init.body), { organization_id: "org-2" });
  assert.deepEqual(JSON.parse(calls[1].init.body), { organization_id: "org-3" });
  assert.deepEqual(JSON.parse(calls[2].init.body), { organization_id: "org-4", extra: 1 });
});

test("oidc refresh sends caller provided client id without full oidc config", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ access_token: "access-1" });
    },
    xBlocksKey: "tenant-1"
  });

  await blocks.auth.oidc.refreshToken({
    clientId: "browser-client",
    refreshToken: "refresh-from-app"
  });

  assert.equal(calls[0].url, "https://api.seliseblocks.com/iam/v4/oidc/token");
  assert.equal(calls[0].init.body.toString(), "client_id=browser-client&grant_type=refresh_token&refresh_token=refresh-from-app");
});

test("auth exposes remaining AuthController endpoints as pass-through wrappers", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ received: url, method: init?.method ?? "GET" }, 400);
    },
    xBlocksKey: "tenant-1"
  });

  const response = await blocks.auth.identityProviders.updateStatus("idp-1", { isActive: false });
  await blocks.auth.config.get();
  await blocks.auth.userCodes.generate({ clientId: "client-1" });
  await blocks.auth.clientCredentials.delete("cred-1");

  assert.deepEqual(response, {
    method: "PATCH",
    received: "https://api.seliseblocks.com/iam/v4/auth/identity-providers/idp-1/status"
  });
  assert.equal(calls[1].url, "https://api.seliseblocks.com/iam/v4/auth/config");
  assert.equal(calls[2].url, "https://api.seliseblocks.com/iam/v4/auth/user-codes");
  assert.deepEqual(JSON.parse(calls[2].init.body), { clientId: "client-1" });
  assert.equal(calls[3].url, "https://api.seliseblocks.com/iam/v4/auth/client-credentials/cred-1");
  assert.equal(calls[3].init.method, "DELETE");
});

test("iam maps controller sections without ProjectKey query", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ ok: true });
    },
    xBlocksKey: "tenant-1"
  });

  await blocks.iam.me();
  await blocks.iam.users.list({ pageNo: 1, pageSize: 20 });
  await blocks.iam.organizations.my();
  await blocks.iam.resources.features({ search: "dashboard" });

  assert.equal(calls[0].url, "https://api.seliseblocks.com/iam/v4/iam/me");
  assert.equal(calls[1].url, "https://api.seliseblocks.com/iam/v4/iam/users");
  assert.deepEqual(JSON.parse(calls[1].init.body), { pageNo: 1, pageSize: 20 });
  assert.equal(calls[2].url, "https://api.seliseblocks.com/iam/v4/iam/organizations/my");
  assert.equal(calls[3].url, "https://api.seliseblocks.com/iam/v4/iam/resource/features?search=dashboard");
  assert.equal(Object.fromEntries(calls[0].init.headers)["x-blocks-key"], "tenant-1");
});

test("mfa exposes self-service endpoints plus admin config save", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    accessToken: () => "user-token",
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ ok: true });
    },
    xBlocksKey: "tenant-1"
  });

  await blocks.mfa.config();
  await blocks.mfa.saveConfig({ enableMfa: true, mfaRequiredRoles: ["admin"], userMfaType: [1] });
  await blocks.mfa.generate({ mfaType: 1 });

  assert.equal(calls[0].url, "https://api.seliseblocks.com/iam/v4/mfa/config");
  assert.equal(calls[0].init.method, "GET");
  assert.equal(calls[1].url, "https://api.seliseblocks.com/iam/v4/mfa/config");
  assert.equal(calls[1].init.method, "POST");
  assert.deepEqual(JSON.parse(calls[1].init.body), { enableMfa: true, mfaRequiredRoles: ["admin"], userMfaType: [1] });
  assert.equal(calls[2].url, "https://api.seliseblocks.com/iam/v4/mfa/generate");
});

test("localization uses x-blocks-key header for runtime endpoints", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    accessToken: () => "user-token",
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ HELLO: "Hello" });
    },
    xBlocksKey: "tenant-1"
  });

  await blocks.localization.languages();
  await blocks.localization.modules();
  await blocks.localization.translations("common", "en-US");
  await blocks.localization.languagesForCurrentTenant();
  await blocks.localization.modulesForCurrentTenant();
  await blocks.localization.cloudTranslations("private", "en-US");
  await blocks.localization.keysByNames({
    keyNames: ["HELLO"],
    moduleId: "module-1",
    projectKey: "legacy-project-key"
  });

  assert.equal(calls[0].url, "https://api.seliseblocks.com/localization/v4/Language/Gets");
  assert.equal(calls[1].url, "https://api.seliseblocks.com/localization/v4/Module/Gets");
  assert.equal(calls[2].url, "https://api.seliseblocks.com/localization/v4/Key/GetUilmFile?Language=en-US&ModuleName=common");
  assert.equal(calls[3].url, "https://api.seliseblocks.com/localization/v4/Language/GetLanguagesForCurrentTenant");
  assert.equal(calls[4].url, "https://api.seliseblocks.com/localization/v4/Module/GetModulesForCurrentTenant");
  assert.equal(calls[5].url, "https://api.seliseblocks.com/localization/v4/Key/GetCloudUilmFile?Language=en-US&ModuleName=private");
  assert.equal(calls[6].url, "https://api.seliseblocks.com/localization/v4/Key/GetsByKeyNames");
  assert.equal(Object.fromEntries(calls[0].init.headers)["x-blocks-key"], "tenant-1");
  assert.equal(Object.fromEntries(calls[1].init.headers)["x-blocks-key"], "tenant-1");
  assert.equal(Object.fromEntries(calls[2].init.headers)["x-blocks-key"], "tenant-1");
  assert.equal(Object.fromEntries(calls[3].init.headers).authorization, "Bearer user-token");
  assert.equal(Object.fromEntries(calls[4].init.headers).authorization, "Bearer user-token");
  assert.equal(Object.fromEntries(calls[5].init.headers).authorization, "Bearer user-token");
  assert.deepEqual(JSON.parse(calls[6].init.body), {
    keyNames: ["HELLO"],
    moduleId: "module-1"
  });
  assert.equal(calls.some((call) => call.url.includes("/localization/v4/api/")), false);
  assert.equal(blocks.localization.t("HELLO"), "Hello");
});

test("data exposes schema info and current storage helper endpoints", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ ok: true });
    },
    xBlocksKey: "tenant-1"
  });

  await blocks.data.schemas.list({ keyword: "student", pageSize: 10 });
  await blocks.data.schemas.aggregation({ schemaType: 1 });
  await blocks.data.schemas.getById("schema-1");
  await blocks.data.schemas.info();
  await blocks.data.schemas.infoByName("Student");
  await blocks.data.files.presignedUploadUrl({ fileName: "a.txt" });
  await blocks.data.files.info({ page: 1, pageSize: 10, projectKey: "legacy-project-key" });
  await blocks.data.files.delete({ fileId: "file-1", permanent: false, projectKey: "legacy-project-key" });
  await blocks.data.files.updateAdditionalInfo({
    additionalProperties: { status: "ready" },
    itemId: "file-1",
    ProjectKey: "legacy-project-key"
  });
  await blocks.data.directories.create({ name: "Docs", parentDirectoryId: "root" });
  await blocks.data.directories.get("folder-1");
  await blocks.data.objects.list({ limit: 20, parentDirectoryId: "folder-1", type: "file" });
  await blocks.data.objects.share({
    permission: "View",
    principalId: "role-1",
    principalType: "Role",
    resourceId: "folder-1",
    resourceType: "Directory"
  });
  await blocks.data.validations.list({ schemaId: "schema-1", fieldName: "email", projectKey: "legacy-project-key" });
  await blocks.data.validations.getById("validation-1");
  await blocks.data.validations.bySchemaId("schema-1");
  await blocks.data.validations.bySchemaAndField({ schemaId: "schema-1", fieldName: "email" });
  await blocks.data.utilities.generateRegex({ description: "email" });
  await blocks.data.utilities.mockData();
  await blocks.data.graphql({ query: "{ students { items { itemId } } }", variables: { take: 10 } });

  assert.equal(calls[0].url, "https://api.seliseblocks.com/data/v4/schemas?Keyword=student&PageNo=1&PageSize=10");
  assert.equal(calls[1].url, "https://api.seliseblocks.com/data/v4/schemas/aggregation?PageNo=1&PageSize=100&SchemaType=1");
  assert.equal(calls[2].url, "https://api.seliseblocks.com/data/v4/schemas/get-by-id?id=schema-1");
  assert.equal(calls[3].url, "https://api.seliseblocks.com/data/v4/schemas/info");
  assert.equal(calls[4].url, "https://api.seliseblocks.com/data/v4/schemas/info-by-name?schemaName=Student");
  assert.equal(calls[5].url, "https://api.seliseblocks.com/data/v4/files/get-pre-signed-url-for-upload");
  assert.equal(calls[5].init.method, "POST");
  assert.equal(Object.fromEntries(calls[0].init.headers)["x-blocks-key"], "tenant-1");
  assert.equal(Object.fromEntries(calls[1].init.headers)["x-blocks-key"], "tenant-1");
  assert.equal(Object.fromEntries(calls[2].init.headers)["x-blocks-key"], "tenant-1");
  assert.equal(Object.fromEntries(calls[3].init.headers)["x-blocks-key"], "tenant-1");
  assert.deepEqual(JSON.parse(calls[5].init.body), { Name: "a.txt" });
  assert.equal(calls[6].url, "https://api.seliseblocks.com/data/v4/files/get-files-info");
  assert.deepEqual(JSON.parse(calls[6].init.body), { page: 1, pageSize: 10 });
  assert.equal(calls[7].url, "https://api.seliseblocks.com/data/v4/files/delete-file");
  assert.deepEqual(JSON.parse(calls[7].init.body), { fileId: "file-1", permanent: false });
  assert.equal(calls[8].url, "https://api.seliseblocks.com/data/v4/files/update-file-additional-info");
  assert.deepEqual(JSON.parse(calls[8].init.body), {
    additionalProperties: { status: "ready" },
    itemId: "file-1"
  });
  assert.equal(calls[9].url, "https://api.seliseblocks.com/data/v4/directory/create-directory");
  assert.deepEqual(JSON.parse(calls[9].init.body), { name: "Docs", parentDirectoryId: "root" });
  assert.equal(calls[10].url, "https://api.seliseblocks.com/data/v4/directory/get-directory?directoryId=folder-1");
  assert.equal(calls[11].url, "https://api.seliseblocks.com/data/v4/objects/get-objects?limit=20&parentDirectoryId=folder-1&type=file");
  assert.equal(calls[12].url, "https://api.seliseblocks.com/data/v4/objects/share-object");
  assert.deepEqual(JSON.parse(calls[12].init.body), {
    permission: "View",
    principalId: "role-1",
    principalType: "Role",
    resourceId: "folder-1",
    resourceType: "Directory"
  });
  assert.equal(calls[13].url, "https://api.seliseblocks.com/data/v4/data-validations?FieldName=email&PageNo=1&PageSize=100&SchemaId=schema-1");
  assert.equal(calls[14].url, "https://api.seliseblocks.com/data/v4/data-validations/get-by-id?id=validation-1");
  assert.equal(calls[15].url, "https://api.seliseblocks.com/data/v4/data-validations/by-schema-id?schemaId=schema-1");
  assert.equal(calls[16].url, "https://api.seliseblocks.com/data/v4/data-validations/by-schema-and-field?schemaId=schema-1&fieldName=email");
  assert.equal(calls[17].url, "https://api.seliseblocks.com/data/v4/regex/generate-regex");
  assert.deepEqual(JSON.parse(calls[17].init.body), { description: "email" });
  assert.equal(calls[18].url, "https://api.seliseblocks.com/data/v4/mock-data");
  assert.equal(calls[19].url, "https://api.seliseblocks.com/data/v4/gateway");
  assert.equal(calls.some((call) => call.url.includes("/data/v4/api/")), false);
  assert.deepEqual(JSON.parse(calls[19].init.body), {
    query: "{ students { items { itemId } } }",
    variables: { take: 10 }
  });
});

test("files.completeUpload posts the file and version ids to Storage", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ fileId: "file-1", fileVersionId: "v-1", isSuccess: true, verificationStatus: "Verified" });
    },
    xBlocksKey: "tenant-1"
  });

  const result = await blocks.data.files.completeUpload({ fileId: "file-1", fileVersionId: "v-1" });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.seliseblocks.com/data/v4/files/complete-upload");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(Object.fromEntries(calls[0].init.headers)["x-blocks-key"], "tenant-1");
  assert.deepEqual(JSON.parse(calls[0].init.body), { fileId: "file-1", fileVersionId: "v-1" });
  assert.equal(result.verificationStatus, "Verified");
});

test("storage object-tree helpers cover file, directory, trash, and access operations", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ ok: true });
    },
    xBlocksKey: "tenant-1"
  });

  await blocks.data.files.versions({ fileId: "file-1", limit: 25 });
  await blocks.data.files.createVersion({ fileId: "file-1" });
  await blocks.data.files.copy({ copyAccessPolicies: true, fileId: "file-1", targetDirectoryId: "dir-2" });
  await blocks.data.files.move({ fileId: "file-1", targetDirectoryId: "dir-2" });
  await blocks.data.files.rename({ fileId: "file-1", name: "renamed.pdf" });
  await blocks.data.directories.update({ directoryId: "dir-1", name: "Renamed" });
  await blocks.data.directories.delete({ directoryId: "dir-1", permanent: false });
  await blocks.data.directories.move({ directoryId: "dir-1", targetDirectoryId: "dir-2" });
  await blocks.data.objects.search({ directoryId: "dir-1", query: "invoice" });
  await blocks.data.objects.trash({ limit: 10, type: "file" });
  await blocks.data.objects.shared({ limit: 10 });
  await blocks.data.objects.restore({ resourceId: "file-1" });
  await blocks.data.objects.deleteFromTrash({ resourceId: "file-1" });
  await blocks.data.objects.accessPolicies("dir-1");
  await blocks.data.objects.grantAccess({
    effect: "Allow", permission: "Edit", principalId: "role-1", principalType: "Role",
    resourceId: "dir-1", resourceType: "Directory"
  });
  await blocks.data.objects.updateAccess({
    effect: "Deny", permission: "Delete", policyItemId: "policy-1", principalId: "role-1",
    principalType: "Role", resourceId: "dir-1", resourceType: "Directory"
  });
  await blocks.data.objects.revokeAccess({ policyItemId: "policy-1", resourceId: "dir-1" });
  await blocks.data.objects.resolveAccess("dir-1");
  await blocks.data.objects.toggleInheritance({ inheritsParentAccess: false, resourceId: "dir-1" });

  assert.deepEqual(calls.map((call) => new URL(call.url).pathname), [
    "/data/v4/files/get-file-versions",
    "/data/v4/files/create-file-version",
    "/data/v4/files/copy-file",
    "/data/v4/files/move-file",
    "/data/v4/files/rename-file",
    "/data/v4/directory/update-directory",
    "/data/v4/directory/delete-directory",
    "/data/v4/directory/move-directory",
    "/data/v4/objects/search-objects",
    "/data/v4/objects/get-trash",
    "/data/v4/objects/get-shared-objects",
    "/data/v4/objects/restore-from-trash",
    "/data/v4/objects/delete-from-trash",
    "/data/v4/objects/get-access-policies",
    "/data/v4/objects/grant-access",
    "/data/v4/objects/update-access-policy",
    "/data/v4/objects/revoke-access-policy",
    "/data/v4/objects/resolve-access",
    "/data/v4/objects/toggle-inheritance"
  ]);
  assert.deepEqual(JSON.parse(calls[6].init.body), { directoryId: "dir-1", permanent: false });
  assert.equal(calls[8].url, "https://api.seliseblocks.com/data/v4/objects/search-objects?directoryId=dir-1&query=invoice");
});

test("data collection helpers use the GraphQL gateway runtime", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ ok: true });
    },
    xBlocksKey: "tenant-1"
  });

  const products = blocks.data.collection("Product", { fields: ["name", "price"] });
  await products.list({ filter: { status: "Active" }, pageNo: 2, pageSize: 5 });
  await products.get("product-1");
  await products.create({ name: "Laptop", price: 1200 });
  await products.update("product-1", { price: 1100 });
  await products.delete("product-1", { hardDelete: true });

  assert.deepEqual(calls.map((call) => call.url), [
    "https://api.seliseblocks.com/data/v4/gateway",
    "https://api.seliseblocks.com/data/v4/gateway",
    "https://api.seliseblocks.com/data/v4/gateway",
    "https://api.seliseblocks.com/data/v4/gateway",
    "https://api.seliseblocks.com/data/v4/gateway"
  ]);
  assert.deepEqual(calls.map((call) => call.init.method), ["POST", "POST", "POST", "POST", "POST"]);

  const [listBody, getBody, createBody, updateBody, deleteBody] = calls.map((call) => JSON.parse(call.init.body));
  assert.equal(listBody.operationName, "getProducts");
  assert.match(listBody.query, /getProducts\(input: \$input\)/);
  assert.match(listBody.query, /items \{\s+ItemId\s+name\s+price\s+\}/);
  assert.deepEqual(listBody.variables.input, {
    filter: JSON.stringify({ status: "Active" }),
    pageNo: 2,
    pageSize: 5
  });

  assert.equal(getBody.operationName, "getProducts");
  assert.deepEqual(getBody.variables.input, {
    filter: JSON.stringify({ ItemId: "product-1" }),
    pageNo: 1,
    pageSize: 1
  });

  assert.equal(createBody.operationName, "insertProduct");
  assert.match(createBody.query, /mutation insertProduct\(\$input: ProductInsertInput!\)/);
  assert.deepEqual(createBody.variables.input, { name: "Laptop", price: 1200 });

  assert.equal(updateBody.operationName, "updateProduct");
  assert.match(updateBody.query, /mutation updateProduct\(\$filter: String, \$input: ProductUpdateInput!\)/);
  assert.equal(updateBody.variables.filter, JSON.stringify({ ItemId: "product-1" }));
  assert.deepEqual(updateBody.variables.input, { price: 1100 });

  assert.equal(deleteBody.operationName, "deleteProduct");
  assert.match(deleteBody.query, /mutation deleteProduct\(\$filter: String, \$input: ProductDeleteInput!\)/);
  assert.equal(deleteBody.variables.filter, JSON.stringify({ ItemId: "product-1" }));
  assert.deepEqual(deleteBody.variables.input, { isHardDelete: true });
});

test("data upload helpers support FormData and external pre-signed upload without Blocks headers", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      calls.push({ url, init });
      return jsonResponse({ ok: true });
    },
    xBlocksKey: "tenant-1"
  });

  await blocks.data.files.uploadToLocalStorage({
    file: new Blob(["hello"], { type: "text/plain" }),
    name: "a.txt",
    projectKey: "legacy-project-key"
  });
  await blocks.data.files.uploadToUrl({
    body: new Blob(["hello"], { type: "text/plain" }),
    contentType: "text/plain",
    url: "https://storage.example/upload"
  });

  assert.equal(calls[0].url, "https://api.seliseblocks.com/data/v4/files/upload-file-to-local-storage");
  assert.equal(calls[0].init.body instanceof FormData, true);
  assert.equal(Object.fromEntries(calls[0].init.headers)["x-blocks-key"], "tenant-1");
  assert.equal(calls[1].url, "https://storage.example/upload");
  assert.equal(Object.fromEntries(calls[1].init.headers)["content-type"], "text/plain");
  assert.equal(Object.fromEntries(calls[1].init.headers)["x-blocks-key"], undefined);
  assert.equal(Object.fromEntries(calls[1].init.headers).authorization, undefined);
});

test("falls back to a branded global fetch without losing its required Window-like receiver", async () => {
  const originalFetch = globalThis.fetch;
  function brandedFetch(url, init) {
    if (this !== globalThis) {
      throw new TypeError("Failed to execute 'fetch' on 'Window': Illegal invocation");
    }
    return jsonResponse({ url, headers: Object.fromEntries(new Headers(init?.headers)) });
  }
  globalThis.fetch = brandedFetch;

  try {
    const blocks = createBlocksClient({
      apiUrl: "https://api.seliseblocks.com/",
      xBlocksKey: "tenant-1"
    });

    const response = await blocks.http.request("/iam/v4/iam/me", { auth: false });
    assert.equal(response.url, "https://api.seliseblocks.com/iam/v4/iam/me");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("isAuthenticated validates against IAM auth/me instead of a locally cached token", async () => {
  let shouldSucceed = true;
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com/",
    fetch: async (url) => {
      assert.equal(url, "https://api.seliseblocks.com/iam/v4/auth/me");
      return shouldSucceed ? jsonResponse({ sub: "user-1" }) : jsonResponse({ message: "unauthorized" }, 401);
    },
    xBlocksKey: "tenant-1"
  });

  assert.equal(await blocks.auth.isAuthenticated(), true, "no local accessToken was configured, but IAM auth/me succeeded");

  shouldSucceed = false;
  assert.equal(await blocks.auth.isAuthenticated(), false, "IAM auth/me rejected the session cookie");
});

test("sends credentials so IAM's httpOnly session cookie reaches Blocks API and Auth/IdP endpoints, but never third-party external URLs", async () => {
  const calls = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com/",
    fetch: async (url, init) => {
      calls.push({ credentials: init?.credentials, url });
      return jsonResponse({ ok: true });
    },
    xBlocksKey: "tenant-1"
  });

  await blocks.auth.isAuthenticated();
  await blocks.http.request("/iam/v4/iam/me", { auth: false });
  await blocks.http.external("https://storage.example/upload", { method: "PUT" });

  assert.equal(calls[0].credentials, "include", "auth/me must send the session cookie");
  assert.equal(calls[1].credentials, "include", "Blocks API requests must send the session cookie");
  assert.equal(calls[2].credentials, undefined, "external() must not leak Blocks session credentials to third-party URLs");
});

test("retries once with a fresh token when onUnauthorized recovers from a 401", async () => {
  const authHeaders = [];
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com/",
    accessToken: () => "stale-token",
    fetch: async (url, init) => {
      const auth = new Headers(init?.headers).get("authorization");
      authHeaders.push(auth);
      if (auth === "Bearer stale-token") return jsonResponse({ message: "unauthorized" }, 401);
      return jsonResponse({ ok: true });
    },
    onUnauthorized: async () => "fresh-token",
    xBlocksKey: "tenant-1"
  });

  const response = await blocks.http.request("/iam/v4/iam/me");
  assert.deepEqual(response, { ok: true });
  assert.deepEqual(authHeaders, ["Bearer stale-token", "Bearer fresh-token"]);
});

test("does not retry when onUnauthorized cannot recover, and leaves the 401 to throw", async () => {
  let onUnauthorizedCalls = 0;
  let fetchCalls = 0;
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com/",
    accessToken: () => "dead-token",
    fetch: async () => {
      fetchCalls += 1;
      return jsonResponse({ message: "unauthorized" }, 401);
    },
    onUnauthorized: async () => {
      onUnauthorizedCalls += 1;
      return undefined;
    },
    xBlocksKey: "tenant-1"
  });

  await assert.rejects(() => blocks.http.request("/iam/v4/iam/me"), /Blocks API 401/);
  assert.equal(fetchCalls, 1, "no retry attempted without a fresh token");
  assert.equal(onUnauthorizedCalls, 1);
});

test("an onUnauthorized that dedupes itself resolves one refresh for concurrent 401s, not one each", async () => {
  // The SDK never dedupes calls to onUnauthorized on its own -- that's the app's
  // responsibility (mirroring the scaffold's forceRefreshAccessToken, which guards
  // refreshAccessToken() behind a shared refreshInFlight promise). This proves that
  // pattern actually resolves one refresh for a burst of concurrent 401s.
  let onUnauthorizedCalls = 0;
  let refreshInFlight;
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com/",
    accessToken: () => "stale-token",
    fetch: async (url, init) => {
      const auth = new Headers(init?.headers).get("authorization");
      if (auth === "Bearer stale-token") return jsonResponse({ message: "unauthorized" }, 401);
      return jsonResponse({ ok: true, auth });
    },
    onUnauthorized: () => {
      if (!refreshInFlight) {
        onUnauthorizedCalls += 1;
        refreshInFlight = new Promise((resolve) => setTimeout(() => resolve("fresh-token"), 5))
          .finally(() => { refreshInFlight = undefined; });
      }
      return refreshInFlight;
    },
    xBlocksKey: "tenant-1"
  });

  const responses = await Promise.all([
    blocks.http.request("/iam/v4/iam/me"),
    blocks.http.request("/iam/v4/iam/me"),
    blocks.http.request("/iam/v4/iam/me")
  ]);

  assert.equal(onUnauthorizedCalls, 1, "three concurrent 401s should resolve one refresh, not one each");
  assert.deepEqual(responses.map((r) => r.auth), ["Bearer fresh-token", "Bearer fresh-token", "Bearer fresh-token"]);
});

test("a non-2xx body that lies about being JSON still throws BlocksApiError, not a SyntaxError", async () => {
  const blocks = createBlocksClient({
    apiUrl: "https://api.seliseblocks.com",
    // A proxy/WAF in front of the API answering with an HTML error page while
    // still claiming application/json -- the status is what the caller needs.
    fetch: async () => new Response("<html><body>502 Bad Gateway</body></html>", {
      headers: { "content-type": "application/json" },
      status: 502
    }),
    xBlocksKey: "tenant-1"
  });

  await assert.rejects(
    () => blocks.iam.me(),
    (error) => {
      assert.equal(error instanceof BlocksApiError, true, "expected BlocksApiError, got " + error.name);
      assert.equal(error.status, 502);
      assert.match(String(error.body), /502 Bad Gateway/);
      return true;
    }
  );
});

test("http.request refuses to send Blocks credentials to a foreign origin", async () => {
  let called = 0;
  const blocks = createBlocksClient({
    accessToken: () => "user-token",
    apiUrl: "https://api.seliseblocks.com",
    fetch: async (url, init) => {
      called += 1;
      return jsonResponse({ url, headers: Object.fromEntries(init.headers ?? []) });
    },
    xBlocksKey: "tenant-1"
  });

  await assert.rejects(
    () => blocks.http.request("https://evil.example/steal"),
    /Refusing to send Blocks credentials to https:\/\/evil\.example/
  );
  assert.equal(called, 0, "the request must not be attempted at all");

  // An absolute URL on the configured API is still a legitimate caller spelling.
  const ok = await blocks.http.request("https://api.seliseblocks.com/iam/v4/iam/me");
  assert.equal(ok.url, "https://api.seliseblocks.com/iam/v4/iam/me");
  assert.equal(ok.headers.authorization, "Bearer user-token");

  // external() is the sanctioned path for third-party URLs and sends no Blocks credentials.
  const external = await blocks.http.external("https://storage.example/presigned");
  assert.equal(external.url, "https://storage.example/presigned");
  assert.equal(external.headers.authorization, undefined);
  assert.equal(external.headers["x-blocks-key"], undefined);
});

test("blocks.config exposes settings but never the caller's token resolver", async () => {
  const blocks = createBlocksClient({
    accessToken: () => "user-token",
    apiUrl: "https://api.seliseblocks.com/",
    onUnauthorized: () => "fresh-token",
    xBlocksKey: "tenant-1"
  });

  assert.equal(blocks.config.apiUrl, "https://api.seliseblocks.com");
  assert.equal(blocks.config.xBlocksKey, "tenant-1");
  assert.equal("accessToken" in blocks.config, false, "config must not carry the token resolver");
  assert.equal("onUnauthorized" in blocks.config, false, "config must not carry the 401 hook");
  assert.equal(JSON.stringify(blocks.config).includes("user-token"), false);

  // The token stays reachable through the documented accessor.
  assert.equal(await blocks.auth.accessToken(), "user-token");
});

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status
  });
}

test("BlocksApiError puts validation reasons in the message and keeps existing messages as they were", () => {
  const message = (body) => new BlocksApiError(400, "Bad Request", body).message;

  // Unchanged: bodies that already carried a reason.
  assert.equal(message({ message: "bad input", errors: { Reason: ["required"] } }), "Blocks API 400 Bad Request: bad input");
  assert.equal(message({ error: "invalid_grant" }), "Blocks API 400 Bad Request: invalid_grant");
  assert.equal(message("plain text"), "Blocks API 400 Bad Request: plain text");
  assert.equal(message({}), "Blocks API 400 Bad Request");
  assert.equal(message(null), "Blocks API 400 Bad Request");

  // ASP.NET problem details: errors win over the generic title.
  assert.equal(
    message({ title: "One or more validation errors occurred.", errors: { Reason: ["The Reason field is required."], Email: ["a", "b"] } }),
    "Blocks API 400 Bad Request: Reason: The Reason field is required.; Email: a, b"
  );
  assert.equal(message({ title: "One or more validation errors occurred." }), "Blocks API 400 Bad Request: One or more validation errors occurred.");
  // Blocks mutation responses: { errors: { Field: "text" } } and PascalCase Errors.
  assert.equal(message({ isSuccess: false, errors: { OrganizationId: "Other org user can not add/update" } }), "Blocks API 400 Bad Request: OrganizationId: Other org user can not add/update");
  assert.equal(message({ Errors: { user_not_found: "No user found" } }), "Blocks API 400 Bad Request: user_not_found: No user found");
  // Empty / odd shapes fall back to the status line.
  assert.equal(message({ errors: {} }), "Blocks API 400 Bad Request");
  assert.equal(message({ errors: ["x"] }), "Blocks API 400 Bad Request");
  assert.equal(message({ errors: { A: [1, null, ""] } }), "Blocks API 400 Bad Request");
  // Capped at five fields.
  const many = Object.fromEntries(["A", "B", "C", "D", "E", "F"].map((k) => [k, "x"]));
  assert.equal(message({ errors: many }), "Blocks API 400 Bad Request: A: x; B: x; C: x; D: x; E: x");

  // status/statusText/body are untouched.
  const error = new BlocksApiError(422, "Unprocessable Entity", { errors: { A: "x" } });
  assert.equal(error.status, 422);
  assert.deepEqual(error.body, { errors: { A: "x" } });
});
