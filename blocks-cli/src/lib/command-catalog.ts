// GENERATED FILE -- do not edit by hand.
// Run: node scripts/generate-command-catalog.mjs
// Summaries live in blocks-cli/command-docs.json; everything else is derived
// from src/index.ts and each command's own source.

export type CommandScope = "account" | "local" | "project" | "project-or-account";

export type CommandEntry = {
  details?: string;
  family: string;
  flags: string[];
  mutating: boolean;
  name: string;
  positional?: string;
  scope: CommandScope;
  summary: string;
};

export const commandCatalog: readonly CommandEntry[] = [
  {
    "name": "agents archive",
    "family": "agents",
    "summary": "Archive an agent.",
    "positional": "<agent-id>",
    "details": "Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents ask",
    "family": "agents",
    "summary": "Ask an agent one question and print its complete answer.",
    "positional": "<agent-id> <question>",
    "details": "Runs the saved configuration; publishing first is not needed. Returns content, conversationId and finishReason (completed, cancelled, or why the turn paused, e.g. approval_pending). Continue with --conversation-id <id> \"<question>\" and no agent id. --temporary makes the new conversation expire. Spends AI credits and the agent may use its tools, so it needs --yes. On agent_answer_incomplete do not blindly ask again. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "conversation-id",
      "id",
      "question",
      "question-file",
      "temporary"
    ]
  },
  {
    "name": "agents configure",
    "family": "agents",
    "summary": "Set the model, prompt, knowledge, tools, skills, subagents and response format of an agent.",
    "positional": "<agent-id>",
    "details": "Settings left out are kept: nested settings (model, retrieval, memory, sandbox) are read and merged first. --folders/--tools/--skills/--subagents replace the whole list and switch the feature on; pass none to empty a list. --model takes an id from `agents models list` and resets temperature and max tokens to that model's defaults unless given. --body/--file takes the raw snake_case payload (e.g. guardrails). --dry-run reads the agent and prints the merged request. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "enable-guardrails",
      "enable-memory",
      "enable-rag",
      "enable-sandbox",
      "enable-skills",
      "enable-subagents",
      "enable-suggestions",
      "enable-tools",
      "enable-web-tools",
      "file",
      "folders",
      "id",
      "max-tokens",
      "model",
      "prompt",
      "prompt-file",
      "response-schema-file",
      "response-type",
      "score-threshold",
      "skills",
      "subagents",
      "temperature",
      "tools",
      "top-k"
    ]
  },
  {
    "name": "agents create",
    "family": "agents",
    "summary": "Create an AI agent.",
    "details": "Needs --name (3-100 characters). It starts on the platform default model with a generic prompt: set it up with `agents configure` and `agents soul set`. No avatar is generated unless --generate-avatar is passed. Needs the blocks-agents::agents::create permission. Returns item_id, the agent id. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "description",
      "file",
      "generate-avatar",
      "name",
      "visibility"
    ]
  },
  {
    "name": "agents delete",
    "family": "agents",
    "summary": "Delete an agent for every user.",
    "positional": "<agent-id>",
    "details": "It can be brought back with `agents restore` for 10 minutes, then it is purged. Refused while the agent is a subagent of another one. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents disable",
    "family": "agents",
    "summary": "Disable an agent without deleting it.",
    "positional": "<agent-id>",
    "details": "Marks the agent disabled; it does not block it: `agents ask` still gets an answer from a disabled agent. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents enable",
    "family": "agents",
    "summary": "Enable a disabled agent.",
    "positional": "<agent-id>",
    "details": "Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents get",
    "family": "agents",
    "summary": "Read one agent with its full configuration.",
    "positional": "<agent-id>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents guardrails list",
    "family": "agents",
    "summary": "List the guardrails an agent can use, with their parameters.",
    "details": "Set them with `agents configure --file`, as the guardrails object of the payload.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "agents kb add-link",
    "family": "agents",
    "summary": "Add a web page to a knowledge folder.",
    "details": "--recursive also follows its links. Processed in the background; the answer has no kb_id, so find the item with `agents kb list`. Spends AI credits. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "folder",
      "link",
      "recursive",
      "visibility"
    ]
  },
  {
    "name": "agents kb add-qa",
    "family": "agents",
    "summary": "Add a question and its answer to a knowledge folder.",
    "details": "Processed in the background. Spends AI credits. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "answer",
      "folder",
      "question",
      "visibility"
    ]
  },
  {
    "name": "agents kb add-text",
    "family": "agents",
    "summary": "Add a text to a knowledge folder.",
    "details": "100 to 10000 characters from --text-file or --text. Processed in the background. Spends AI credits. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "folder",
      "text",
      "text-file",
      "visibility"
    ]
  },
  {
    "name": "agents kb delete",
    "family": "agents",
    "summary": "Delete a knowledge item.",
    "positional": "<kb-id>",
    "details": "Not undoable. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents kb folders agents",
    "family": "agents",
    "summary": "List the agents a knowledge folder is attached to.",
    "positional": "<folder-id>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents kb folders create",
    "family": "agents",
    "summary": "Create a knowledge folder.",
    "details": "Needs --name and --description. Uses the default embedding model; pass embedding_model_config with --body/--file for another. Attach it with `agents configure --folders`. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "description",
      "file",
      "name",
      "visibility"
    ]
  },
  {
    "name": "agents kb folders delete",
    "family": "agents",
    "summary": "Delete a knowledge folder and the knowledge in it.",
    "positional": "<folder-id>",
    "details": "Refused while the folder is attached to an agent. Not undoable. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents kb folders list",
    "family": "agents",
    "summary": "List the knowledge folders of the selected project.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "page",
      "page-size",
      "search"
    ]
  },
  {
    "name": "agents kb folders update",
    "family": "agents",
    "summary": "Update a knowledge folder.",
    "positional": "<folder-id>",
    "details": "Fields left out are kept. Changing --visibility also changes the items in the folder. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "description",
      "file",
      "id",
      "name",
      "visibility"
    ]
  },
  {
    "name": "agents kb list",
    "family": "agents",
    "summary": "List the knowledge items in a folder.",
    "details": "Needs --folder. Filter with --type file|link|qa|text and --search.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "folder",
      "page",
      "page-size",
      "search",
      "type"
    ]
  },
  {
    "name": "agents kb test",
    "family": "agents",
    "summary": "Search an agent's knowledge folders as the agent would.",
    "positional": "<agent-id>",
    "details": "Needs --query and an agent with at least one folder attached. Changes nothing, but spends AI credits.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id",
      "query",
      "score-threshold",
      "top-k"
    ]
  },
  {
    "name": "agents kb update",
    "family": "agents",
    "summary": "Replace the content or visibility of a knowledge item.",
    "positional": "<kb-id>",
    "details": "--type must be the item's own type (see `agents kb list`). A qa item needs --question and --content (the answer) together. New content is processed again in the background. Spends AI credits. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "content",
      "content-file",
      "id",
      "question",
      "type",
      "visibility"
    ]
  },
  {
    "name": "agents list",
    "family": "agents",
    "summary": "List the AI agents of the selected project.",
    "details": "Filter with --search, --tags, --disabled and --archived; page with --page (1-based) and --page-size (1-100, default 20).",
    "scope": "project",
    "mutating": false,
    "flags": [
      "archived",
      "disabled",
      "page",
      "page-size",
      "search",
      "tags"
    ]
  },
  {
    "name": "agents models list",
    "family": "agents",
    "summary": "List the models an agent or a knowledge folder can use.",
    "details": "Chat and embedding models; --all-types adds image, speech and rerank. Filter with --search and --tag. Use a chat model's id with `agents configure --model`.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "all-types",
      "search",
      "tag"
    ]
  },
  {
    "name": "agents publish",
    "family": "agents",
    "summary": "Publish an agent's current configuration as a new version.",
    "positional": "<agent-id>",
    "details": "Only its creator or a platform admin can publish. The server's route is a GET that writes, so --dry-run and --yes apply. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents restore",
    "family": "agents",
    "summary": "Undo an agent delete within 10 minutes of it.",
    "positional": "<agent-id>",
    "details": "Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents soul clear",
    "family": "agents",
    "summary": "Remove an agent's own soul, back to the platform default.",
    "positional": "<agent-id>",
    "details": "Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "expected-revision",
      "id"
    ]
  },
  {
    "name": "agents soul get",
    "family": "agents",
    "summary": "Read an agent's soul: its identity, voice and values.",
    "positional": "<agent-id>",
    "details": "source says whether it is the agent's own or the platform default.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents soul set",
    "family": "agents",
    "summary": "Replace an agent's soul.",
    "positional": "<agent-id>",
    "details": "The full text, at most 8000 characters, from --content-file or --content. Saved only if the soul is still at the revision that was read (or --expected-revision); otherwise the server answers 409. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "content",
      "content-file",
      "expected-revision",
      "id"
    ]
  },
  {
    "name": "agents unarchive",
    "family": "agents",
    "summary": "Bring an archived agent back.",
    "positional": "<agent-id>",
    "details": "Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "agents update",
    "family": "agents",
    "summary": "Update an agent's name, description, tags or visibility.",
    "positional": "<agent-id>",
    "details": "Reads the agent first and carries name, tags and description, because the server erases an omitted one. --tags none removes all tags. Only the owner can change --visibility. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "description",
      "file",
      "id",
      "name",
      "tags",
      "visibility"
    ]
  },
  {
    "name": "auth client-credentials delete",
    "family": "auth",
    "summary": "Delete a machine-to-machine client credential.",
    "positional": "<id>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "auth client-credentials list",
    "family": "auth",
    "summary": "List this project's machine-to-machine client credentials.",
    "details": "The service never returns clientSecret on list.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "auth client-credentials save",
    "family": "auth",
    "summary": "Omit --item-id to create; pass it to update.",
    "details": "On create, the response carries clientSecret once; copy it then. List never returns it. A lost secret is replaced from Blocks OS (Rotate Secret).",
    "scope": "project",
    "mutating": true,
    "flags": [
      "access-token-valid-minutes",
      "active",
      "body",
      "file",
      "item-id",
      "name",
      "permissions",
      "roles"
    ]
  },
  {
    "name": "auth config get",
    "family": "auth",
    "summary": "Read the tenant's AuthController configuration, including isOidcEnabled.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "auth config save",
    "family": "auth",
    "summary": "Save AuthController config.",
    "details": "Fetches and merges current values first. Enabling OIDC requires accountActionBaseUrl. The --password-policy-* flags set the structured password policy the IAM screens show; --password-strength-message explains a custom --password-strength-regex.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "absolute-refresh-token-minutes",
      "access-token-minutes",
      "account-action-base-url",
      "account-lock-duration-minutes",
      "body",
      "file",
      "logout-on-password-change",
      "oidc-enabled",
      "password-policy-max-length",
      "password-policy-message",
      "password-policy-min-length",
      "password-policy-require-lowercase",
      "password-policy-require-numbers",
      "password-policy-require-special-chars",
      "password-policy-require-uppercase",
      "password-strength-message",
      "password-strength-regex",
      "refresh-token-minutes",
      "remember-me-refresh-token-minutes",
      "wrong-attempts-to-lock"
    ]
  },
  {
    "name": "auth idp create",
    "family": "auth",
    "summary": "Register an identity provider so end users can sign in through it.",
    "details": "Apple-specific fields (teamId, keyId, privateKey, appleAudience) go in --body/--file so no private key lands in shell history. IAM's create endpoint stores issuer/jwksUri/wellKnownUrl but drops authorizationUrl/tokenUrl/userInfoUrl -- set those with 'auth idp update' afterward.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "active",
      "authorization-url",
      "body",
      "client-id",
      "client-secret",
      "display-name",
      "file",
      "grant-types",
      "icon",
      "initial-permissions",
      "initial-roles",
      "issuer",
      "jwks-uri",
      "protocol",
      "provider",
      "provider-type",
      "redirect-uris",
      "require-pkce",
      "response-type",
      "scope",
      "token-endpoint-auth-method",
      "token-url",
      "user-info-url",
      "well-known-url"
    ]
  },
  {
    "name": "auth idp delete",
    "family": "auth",
    "summary": "Irreversible; also deletes the related OIDC client registration.",
    "positional": "<id>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "auth idp get",
    "family": "auth",
    "summary": "Read one identity provider by id.",
    "positional": "<id>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "auth idp list",
    "family": "auth",
    "summary": "List the project's identity providers.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "auth idp status",
    "family": "auth",
    "summary": "Enable/disable a provider without deleting its configuration.",
    "positional": "<id>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "active",
      "id"
    ]
  },
  {
    "name": "auth idp update",
    "family": "auth",
    "summary": "provider/providerType/protocol/clientId are immutable: omit them, or echo the existing values exactly if you also pass --body/--file.",
    "positional": "<id> [same flags as create, all optional]",
    "details": "The only endpoint that persists authorizationUrl/tokenUrl/userInfoUrl -- create accepts and drops them, and update never re-runs discovery, so values set here stick. Use it to repair a provider whose authorizationUrl came back null: '/idp/initiate' builds its redirect from that field, so hosted login goes nowhere without it. Read the endpoint values from the tenant's discovery document rather than composing them by hand.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "active",
      "authorization-url",
      "body",
      "client-id",
      "display-name",
      "file",
      "grant-types",
      "icon",
      "id",
      "initial-permissions",
      "initial-roles",
      "issuer",
      "jwks-uri",
      "protocol",
      "provider",
      "provider-type",
      "redirect-uris",
      "require-pkce",
      "response-type",
      "scope",
      "token-endpoint-auth-method",
      "token-url",
      "user-info-url",
      "well-known-url"
    ]
  },
  {
    "name": "auth oidc-clients delete",
    "family": "auth",
    "summary": "Irreversible; revokes all tokens issued to the client.",
    "positional": "<clientId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "client-id"
    ]
  },
  {
    "name": "auth oidc-clients get",
    "family": "auth",
    "summary": "Read one OIDC client registration.",
    "positional": "<clientId>",
    "details": "Never returns client_secret.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "client-id"
    ]
  },
  {
    "name": "auth oidc-clients list",
    "family": "auth",
    "summary": "List registered OAuth 2.0 / OIDC client applications for the tenant.",
    "details": "The service never returns client_secret on list/get (the CLI also redacts it). Use rotate-secret to obtain a working secret.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "auth oidc-clients rotate-secret",
    "family": "auth",
    "summary": "Generates a new client_secret, shown once; the old secret stops working immediately.",
    "positional": "<clientId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "client-id"
    ]
  },
  {
    "name": "auth oidc-clients save",
    "family": "auth",
    "summary": "Upsert: omit --item-id to register a new client, pass it to update an existing one.",
    "details": "On create, the response carries client_secret once; list/get never return it. --client-type is not optional in practice: IAM derives tokenEndpointAuthMethod from it, so omitting it stores a browser/SPA client as confidential (\"client_secret_post\") and lets it request the client_credentials grant. Pass --client-type public for any PKCE/browser client. --register-as-identity-provider creates the linked identity provider in the same call. Its authorize/token/userinfo/jwks/issuer values are filled from the discovery document. When omitted, --external-discovery-endpoint defaults to external provider or non-standard IAM base URL.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "active",
      "allowed-mfa-methods",
      "allowed-response-types",
      "allowed-scopes",
      "auto-redirect",
      "back-channel-logout-uri",
      "body",
      "client-brand-color",
      "client-display-name",
      "client-logo-url",
      "client-type",
      "device-flow-client",
      "external-discovery-endpoint",
      "file",
      "front-channel-logout-uri",
      "item-id",
      "login-mode",
      "oidc-url",
      "post-logout-redirect-uris",
      "redirect-uris",
      "register-as-identity-provider",
      "require-consent",
      "require-mfa",
      "require-pkce",
      "scope",
      "use-tokens-cookie"
    ]
  },
  {
    "name": "auth refresh",
    "family": "auth",
    "summary": "Force account token refresh, or project token refresh with --project.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "auth remove",
    "family": "auth",
    "summary": "Clear cached tokens and stored local credentials for that account.",
    "positional": "<account>",
    "details": "The packaged default OS account is restored from package defaults.",
    "scope": "local",
    "mutating": false,
    "flags": []
  },
  {
    "name": "auth status",
    "family": "auth",
    "summary": "Show only whether account/project access and refresh tokens are missing, valid, expired, or available.",
    "details": "Does not print account config values.",
    "scope": "local",
    "mutating": false,
    "flags": []
  },
  {
    "name": "captcha delete",
    "family": "captcha",
    "summary": "Delete a captcha configuration and retire its stored secret.",
    "positional": "<id>",
    "details": "The server retires the stored secret first, then removes the record. The confirmation states whether the record is currently enabled, since deleting the enforced one stops requiring a captcha at login. Not undoable. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "captcha disable",
    "family": "captcha",
    "summary": "Disable one captcha configuration without changing anything else.",
    "positional": "<id>",
    "details": "Compound counterpart of captcha enable: re-saves with isEnable false and no secret, then reports which configuration (if any) is now enforced at login. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "captcha enable",
    "family": "captcha",
    "summary": "Enable one captcha configuration without changing anything else.",
    "positional": "<id>",
    "details": "Compound: reads the record, re-saves it with isEnable true and no secret (so the stored secret is untouched), then lists to report activeForLogin. Since blocks-iam enforces the first enabled record in id order, the output (and a stderr note) says when another enabled record still takes precedence. A record that is already enabled reports upToDate. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "captcha get",
    "family": "captcha",
    "summary": "One captcha configuration by id (provider, site key, generator, isEnable, secretId).",
    "positional": "<id>",
    "details": "Never returns the captcha secret, only a secretId reference; no command reveals it. Unknown ids fail with captcha_not_found. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "captcha list",
    "family": "captcha",
    "summary": "List the project's login-captcha configurations and which one blocks-iam enforces.",
    "details": "Output is {activeForLogin, configs, totalCount}. activeForLogin mirrors blocks-iam's rule -- the FIRST enabled record in id order -- so several enabled records are legal but only that one gates login. Each config carries secretId, never the secret value. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "captcha save",
    "family": "captcha",
    "summary": "Create or update a login-captcha configuration.",
    "positional": "[id]",
    "details": "Omit the id to create -- then --enable or --enable=false is required, because the server treats an omitted flag as disabled. Pass the id to update. --provider must be one blocks-iam can verify (recaptcha, hcaptcha, bcaptcha). --captcha-secret stores the secret on create and REPLACES it on update; omitted or empty leaves the stored secret untouched. --body/--file supply raw fields, convenience flags win. The secret is redacted in --dry-run output and never echoed back. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "captcha-key",
      "captcha-secret",
      "enable",
      "file",
      "generator",
      "id",
      "provider"
    ]
  },
  {
    "name": "certificate upload",
    "family": "certificate",
    "summary": "Upload a public certificate for token validation via Certificate/UploadCertificate.",
    "details": "Requires --file pointing at an existing non-empty PEM/CRT. Sends multipart form field 'certificate' plus query isThirdParty (--third-party) and optional providerRef (--provider-ref). Defaults isThirdParty to false and omits providerRef when empty. When --provider-ref is set without --third-party, the query is still sent and JSON notes providerRefIgnoredWhenNotThirdParty. Permission: blocks-os::project::mutate-token-validation-params. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "file",
      "provider-ref",
      "third-party"
    ]
  },
  {
    "name": "data config create",
    "family": "data",
    "summary": "Point the Data Gateway at an external database.",
    "details": "Rare and deliberate.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "connection-string",
      "database-name",
      "file"
    ]
  },
  {
    "name": "data config get",
    "family": "data",
    "summary": "Read the project's data-source configuration.",
    "details": "Defaults to Blocks-managed storage.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "data config update",
    "family": "data",
    "summary": "Update an existing data-source configuration.",
    "details": "--enable-analytics toggles Graph Log analytics; the first enable opens a 14-day access window. Omitted, the stored value is kept.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "collection-name-editable",
      "collection-name-pattern",
      "connection-string",
      "database-name",
      "enable-analytics",
      "file",
      "item-id"
    ]
  },
  {
    "name": "data files access-grant",
    "family": "data",
    "summary": "Grant a principal access to a file or directory.",
    "positional": "<resourceId>",
    "details": "--principal-type is one of User, Role, Everyone, or Organization.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "effect",
      "expires-at",
      "file",
      "permission",
      "policy-id",
      "principal-id",
      "principal-type",
      "priority",
      "resource-id",
      "resource-type"
    ]
  },
  {
    "name": "data files access-list",
    "family": "data",
    "summary": "List the access policies attached to a resource.",
    "positional": "<resourceId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "resource-id"
    ]
  },
  {
    "name": "data files access-resolve",
    "family": "data",
    "summary": "Resolve the effective access a principal has on a resource, including inherited policies.",
    "positional": "<resourceId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "resource-id"
    ]
  },
  {
    "name": "data files access-revoke",
    "family": "data",
    "summary": "Remove one access policy from a resource.",
    "positional": "<resourceId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "policy-id",
      "resource-id"
    ]
  },
  {
    "name": "data files access-update",
    "family": "data",
    "summary": "Update one access policy on a resource.",
    "positional": "<resourceId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "effect",
      "expires-at",
      "file",
      "permission",
      "policy-id",
      "principal-id",
      "principal-type",
      "priority",
      "resource-id",
      "resource-type"
    ]
  },
  {
    "name": "data files complete-upload",
    "family": "data",
    "summary": "Verify and promote a quarantined upload (cloud upload step 3).",
    "positional": "<fileId> <fileVersionId>",
    "details": "Only for an upload whose presign response said uploadCompletionRequired; any other version answers file_version_not_found. Idempotent: a repeat returns the recorded Verified/Rejected outcome.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "file-id",
      "file-version-id"
    ]
  },
  {
    "name": "data files copy",
    "family": "data",
    "summary": "Copy a file into another directory.",
    "positional": "<fileId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "copy-access-policies",
      "file-id",
      "target-directory-id"
    ]
  },
  {
    "name": "data files create-version",
    "family": "data",
    "summary": "Add a new version to an existing file.",
    "positional": "<fileId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "configuration-name",
      "file-id"
    ]
  },
  {
    "name": "data files delete",
    "family": "data",
    "summary": "Defaults to moving the file to trash; --permanent removes bytes and metadata.",
    "positional": "<fileId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "configuration-name",
      "event-queue-name",
      "file-id",
      "permanent"
    ]
  },
  {
    "name": "data files directory-create",
    "family": "data",
    "summary": "Create a directory in the object tree.",
    "positional": "<name>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "allowed-extensions",
      "body",
      "configuration-name",
      "description",
      "file",
      "module-name",
      "name",
      "parent-directory-id",
      "parent-id"
    ]
  },
  {
    "name": "data files directory-delete",
    "family": "data",
    "summary": "Delete a directory.",
    "positional": "<directoryId>",
    "details": "Trashes by default; --permanent removes data.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "directory-id",
      "permanent"
    ]
  },
  {
    "name": "data files directory-get",
    "family": "data",
    "summary": "Read one directory's metadata.",
    "positional": "<directoryId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "directory-id"
    ]
  },
  {
    "name": "data files directory-move",
    "family": "data",
    "summary": "Move a directory under a different parent.",
    "positional": "<directoryId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "directory-id",
      "target-directory-id",
      "target-id"
    ]
  },
  {
    "name": "data files directory-update",
    "family": "data",
    "summary": "Rename or re-describe a directory.",
    "positional": "<directoryId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "description",
      "directory-id",
      "file",
      "name"
    ]
  },
  {
    "name": "data files get",
    "family": "data",
    "summary": "Download a file from the storage object tree.",
    "positional": "<fileId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "configuration-name",
      "file-id",
      "version"
    ]
  },
  {
    "name": "data files get-many",
    "family": "data",
    "summary": "Download several files by id in one call.",
    "positional": "<fileId...>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "configuration-name",
      "file-ids"
    ]
  },
  {
    "name": "data files info",
    "family": "data",
    "summary": "List file metadata records with paging and sorting.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "name",
      "page",
      "page-size",
      "sort-by",
      "sort-desc",
      "tenant-id"
    ]
  },
  {
    "name": "data files inheritance",
    "family": "data",
    "summary": "Turn access-policy inheritance on or off for a resource.",
    "positional": "<resourceId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "enabled",
      "file",
      "resource-id"
    ]
  },
  {
    "name": "data files list",
    "family": "data",
    "summary": "List object-tree entries under a directory, with cursor paging.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "cursor",
      "limit",
      "module-name",
      "parent-directory-id",
      "parent-id",
      "search",
      "type"
    ]
  },
  {
    "name": "data files move",
    "family": "data",
    "summary": "Move a file into another directory.",
    "positional": "<fileId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "file-id",
      "target-directory-id"
    ]
  },
  {
    "name": "data files presigned-upload-url",
    "family": "data",
    "summary": "Mutating cloud step 1: creates metadata/version and returns uploadUrl/fileId.",
    "details": "When the response says uploadCompletionRequired, PUT with its requiredHeaders and finish with 'data files complete-upload <fileId> <fileVersionId>'. Pass --size-in-bytes, --content-type and --checksum so verification can check them.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "access-modifier",
      "body",
      "checksum",
      "checksum-algorithm",
      "configuration-name",
      "content-type",
      "file",
      "inherits-parent-access",
      "item-id",
      "meta-data",
      "module-name",
      "name",
      "object-access-level",
      "parent-directory-id",
      "size-in-bytes",
      "tags"
    ]
  },
  {
    "name": "data files purge",
    "family": "data",
    "summary": "Permanently delete a trashed entry.",
    "positional": "<resourceId>",
    "details": "Irreversible.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "resource-id"
    ]
  },
  {
    "name": "data files rename",
    "family": "data",
    "summary": "Rename a file.",
    "positional": "<fileId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "file-id",
      "name"
    ]
  },
  {
    "name": "data files restore",
    "family": "data",
    "summary": "Restore a trashed object-tree entry.",
    "positional": "<resourceId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "resource-id"
    ]
  },
  {
    "name": "data files search",
    "family": "data",
    "summary": "Search the object tree by name.",
    "positional": "<query>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "cursor",
      "directory-id",
      "limit",
      "query",
      "type"
    ]
  },
  {
    "name": "data files share",
    "family": "data",
    "summary": "Share a resource with a principal.",
    "positional": "<resourceId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "effect",
      "expires-at",
      "file",
      "permission",
      "policy-id",
      "principal-id",
      "principal-type",
      "priority",
      "resource-id",
      "resource-type"
    ]
  },
  {
    "name": "data files shared",
    "family": "data",
    "summary": "List object-tree entries shared with the caller.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "cursor",
      "limit",
      "type"
    ]
  },
  {
    "name": "data files trash",
    "family": "data",
    "summary": "List soft-deleted object-tree entries.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "cursor",
      "limit",
      "type"
    ]
  },
  {
    "name": "data files update-additional-info",
    "family": "data",
    "summary": "Replace a file's additional properties.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "additional-properties",
      "item-id"
    ]
  },
  {
    "name": "data files upload",
    "family": "data",
    "summary": "Cloud: create file/version metadata, PUT bytes to the returned URL, then complete the upload when required.",
    "details": "Declares size, content type and a SHA-256 checksum so Blocks OS (Data area) can refuse an oversized file and verify it. When the storage configuration requires completion for the access modifier, the bytes land in quarantine and the command calls complete-upload; a rejected upload fails with its reason. Local: one multipart request. The file appears in the object tree without registration.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "access-modifier",
      "configuration-name",
      "content-type",
      "file",
      "inherits-parent-access",
      "item-id",
      "local-storage",
      "meta-data",
      "module-name",
      "name",
      "object-access-level",
      "parent-directory-id",
      "parent-id",
      "tags"
    ]
  },
  {
    "name": "data files upload-to-local-storage",
    "family": "data",
    "summary": "One-call alternative to the two commands above, for local-storage-backed projects.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "access-modifier",
      "additional-properties",
      "configuration-name",
      "file",
      "inherits-parent-access",
      "item-id",
      "meta-data",
      "name",
      "object-access-level",
      "parent-directory-id",
      "tags"
    ]
  },
  {
    "name": "data files upload-to-url",
    "family": "data",
    "summary": "PUT a local file straight to a pre-signed storage URL (upload step 2).",
    "details": "Follows 'data files presigned-upload-url'. Provider-direct PUT - no x-blocks-key and no bearer token, by design. Adds 'x-ms-blob-type: BlockBlob' for Azure; pass --blob-type to change it or --no-blob-type-header to omit it for other providers. The URL's query string is itself a write credential, so dry-run output shows the origin and path only.",
    "scope": "local",
    "mutating": true,
    "flags": [
      "blob-type",
      "content-type",
      "file",
      "no-blob-type-header",
      "url"
    ]
  },
  {
    "name": "data files versions",
    "family": "data",
    "summary": "List a file's stored versions.",
    "positional": "<fileId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "cursor",
      "file-id",
      "limit"
    ]
  },
  {
    "name": "data reload",
    "family": "data",
    "summary": "Reload Data schema configuration so staged schema/rule changes become live.",
    "details": "Mutating; calls POST /data/v4/schema-configurations/reload.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "data rules deploy",
    "family": "data",
    "summary": "Apply schema security and data-access policies.",
    "details": "Mutating; supports dry-run and confirmation. Resolves each policy's destination schema id and any existing policy id by name -- never reuses a source-project id. Security entries take a schemaName (resolved the same way, so one data sync can create and lock down a schema) or a raw schemaId; they are checked (operation 0-3, policyType, accessLevel, fieldNames) before anything is sent, including on --dry-run, as are the policies' lookup rules (the same checks as 'data validate'), and a missing target schema fails the deploy before any write.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "data rules policy delete",
    "family": "data",
    "summary": "Delete one data-access policy without a full rules pull and deploy.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "item-id"
    ]
  },
  {
    "name": "data rules policy get",
    "family": "data",
    "summary": "Read all data-access policies for one schema.",
    "positional": "<schemaName>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "schema-name"
    ]
  },
  {
    "name": "data rules pull",
    "family": "data",
    "summary": "Download data-access policies into blocks/data/rules.json in the CLI's portable format (schemaName, no itemId/schemaId).",
    "details": "Writes local files only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "data schema aggregation",
    "family": "data",
    "summary": "Schemas plus an access-level summary (Public/User/Custom x Read/Write/Edit/Delete).",
    "scope": "project",
    "mutating": false,
    "flags": [
      "collection-name",
      "keyword",
      "page",
      "page-size",
      "schema-name",
      "schema-type",
      "sort-by",
      "sort-desc"
    ]
  },
  {
    "name": "data schema change-logs",
    "family": "data",
    "summary": "Unadapted schema change logs; data reload clears these.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "data schema delete",
    "family": "data",
    "summary": "Irreversible.",
    "positional": "<id>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "data schema fields",
    "family": "data",
    "summary": "Add/update field definitions; the 'fields' array (name/type/isArray/isPIIData/isUniqueData/description) goes in --body/--file.",
    "details": "e.g. --body '{\"fields\":[{\"name\":\"email\",\"type\":\"String\"}]}'. type is case-sensitive: String, Int, Float, Boolean, DateTime, ID, GeoJson, or another schema's name; a miscased scalar is refused locally. A non-array GeoJson field on an Entity schema gets an automatic 2dsphere index (dropped when the field is deleted or changes type).",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "deletable-fields",
      "file",
      "schema-id"
    ]
  },
  {
    "name": "data schema get",
    "family": "data",
    "summary": "Non-JSON output also prints the schema's exact GraphQL operation names -- generated names are naive string concatenation, not English...",
    "positional": "<id>",
    "details": "Non-JSON output also prints the schema's exact GraphQL operation names -- generated names are naive string concatenation, not English pluralization (e.g. Company -> getCompanys/Companys, not Companies).",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "data schema get-by-name",
    "family": "data",
    "summary": "Full field-level detail by collection name (info-by-name).",
    "positional": "<schemaName>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "schema-name"
    ]
  },
  {
    "name": "data schema indexes create",
    "family": "data",
    "summary": "Create a single-field or compound index on an Entity schema's collection.",
    "details": "POST /data/v4/schemas/indexes. --fields name[:asc|desc],... (1-10 distinct fields, default asc); --name defaults to field_1_other_-1; --unique for a unique index. Scalar fields only: GeoJson fields are refused (FIELD_NOT_INDEXABLE) because their 2dsphere index is automatic. Max 15 user indexes per schema. Mutating; reloads the gateway.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "fields",
      "file",
      "name",
      "schema-id",
      "unique"
    ]
  },
  {
    "name": "data schema indexes delete",
    "family": "data",
    "summary": "Delete a user-managed schema index and drop the MongoDB index.",
    "positional": "<indexItemId>",
    "details": "DELETE /data/v4/schemas/indexes?itemId=. system:* (GeoJson) ids are refused locally. Mutating; reloads the gateway.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "item-id"
    ]
  },
  {
    "name": "data schema indexes list",
    "family": "data",
    "summary": "List a schema's indexes: user-managed indexes plus read-only systemIndexes (automatic GeoJson 2dsphere).",
    "positional": "<schemaDefinitionItemId>",
    "details": "GET /data/v4/schemas/indexes. systemIndexes have ids of the form system:<field>_2dsphere, cannot be deleted, and do not count against the 15-index limit.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "schema-id"
    ]
  },
  {
    "name": "data schema info list",
    "family": "data",
    "summary": "Entity-type schema collections with basic info.",
    "details": "--schema-type: 1 Entity, 2 Dto. There is no 0.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "data schema info save",
    "family": "data",
    "summary": "Create schema metadata only (no fields yet) - pair with data schema fields.",
    "details": "Mutating. The new schema gets User access (signed-in users only) unless --access public.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "collection-name",
      "file",
      "schema-name",
      "schema-type"
    ]
  },
  {
    "name": "data schema info update",
    "family": "data",
    "summary": "Update schema metadata without touching field definitions.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "collection-name",
      "file",
      "item-id",
      "schema-name",
      "schema-type"
    ]
  },
  {
    "name": "data schema list",
    "family": "data",
    "summary": "List project schemas via /data/v4/schemas using an impersonated project token.",
    "details": "Read-only. Page defaults are 1/100; fails clearly on an unexpected response shape instead of treating it as an empty list.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "page",
      "page-size"
    ]
  },
  {
    "name": "data schema pull",
    "family": "data",
    "summary": "Download every project schema (paging through all of them) into blocks/data/schemas/*.json.",
    "details": "Strips the API id, project identifiers, and platform-managed fields so the file is portable and re-pushable as-is. Writes local files only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "data schema push",
    "family": "data",
    "summary": "Create or update project schemas via /data/v4/schemas/define.",
    "details": "Mutating. Looks up the destination project's schema by name -- never trusts a local id/itemId, which may belong to another project -- and uses PUT with the destination id when found, POST otherwise. Warns when a local id is ignored; fails clearly instead of treating an empty response as success. New schemas get User access (signed-in users only) unless --access public, which opens read/write/edit/delete to anonymous callers; existing schemas keep their access. The output reports it as newSchemaAccess.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "data sync",
    "family": "data",
    "summary": "Composed flow: validate local schemas/rules, then data schema push -> data rules deploy -> data reload, so pushed changes actually go live in one...",
    "details": "Composed flow: validate local schemas/rules, then data schema push -> data rules deploy -> data reload, so pushed changes actually go live in one step. Validation runs first and hard-fails before anything is sent if it finds errors. Prints 3 separate step outputs (one per underlying command), not one combined document. One confirmation covers the whole flow. --access user|public is passed to the push (default user).",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "data validate",
    "family": "data",
    "summary": "Validate local blocks/data/schemas/*.json and blocks/data/rules.json before pushing.",
    "details": "Local-only; makes no network request. Besides the schema files and security entries, checks each policy's ruleGroup (rules and nestedGroups): every operator is a PolicyOperator name or 0-16, EXISTS_IN/NOT_EXISTS_IN rules carry reference.schemaName (and a non-empty reference.fieldName when set), and a deny policy (isAllowPolicy false) uses no lookup rule. Target schema and field fit stay server-side checks.",
    "scope": "local",
    "mutating": false,
    "flags": []
  },
  {
    "name": "data validation by-schema",
    "family": "data",
    "summary": "List validation rules for one schema.",
    "positional": "<schemaId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "schema-id"
    ]
  },
  {
    "name": "data validation by-schema-field",
    "family": "data",
    "summary": "List validation rules for one field of one schema.",
    "positional": "<schemaId> <fieldName>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "field-name",
      "schema-id"
    ]
  },
  {
    "name": "data validation delete",
    "family": "data",
    "summary": "Delete a validation rule.",
    "positional": "<validationId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "validation-id"
    ]
  },
  {
    "name": "data validation get",
    "family": "data",
    "summary": "Read one validation rule by id.",
    "positional": "<validationId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "validation-id"
    ]
  },
  {
    "name": "data validation list",
    "family": "data",
    "summary": "List field-level validation rules.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "field-name",
      "keyword",
      "page",
      "page-size",
      "schema-id",
      "sort-by",
      "sort-desc"
    ]
  },
  {
    "name": "data validation save",
    "family": "data",
    "summary": "Create or replace the field-level validation rules on a schema field.",
    "details": "One rule from scalar flags: --type regex --value \"^[0-9]+$\" --error-message \"Digits only\". Several rules: a \"validations\" array via --body/--file. --type accepts a name (notempty, regex, minlength, maxlength, lengthrange, equal, notequal, greaterthan, lessthan, greaterthanorequal, lessthanorequal, range, reference, in, notin, minitems, maxitems, uniqueitems, notexistsin) or its number 0-18. Values: notempty and uniqueitems take no --value; reference and notexistsin take the target schema name as --value and optionally the target field as --secondary-value (default ItemId); in and notin take a comma-separated --value, sent as a list of strings (numeric items need --body); minitems and maxitems take a whole number of 0 or more; lengthrange and range need both bounds. --evaluation-version 0|1|2|3 sets how the rule is evaluated (0 legacy, 1 list items one by one, 2 deleted reference targets don't count, 3 notempty also fails a property an insert leaves out); a rule built from flags defaults to 3, like the console. Rules in a --body/--file \"validations\" array are sent exactly as given, without an added evaluationVersion. --item-id is optional: without it the command finds the field's existing rule record and updates it. The endpoint replaces the whole rule list, so the rules passed are the rules the field ends up with; --dry-run reports how many it would replace.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "error-message",
      "evaluation-version",
      "field-name",
      "file",
      "is-active",
      "item-id",
      "schema-id",
      "secondary-value",
      "type",
      "value"
    ]
  },
  {
    "name": "deselect",
    "family": "deselect",
    "summary": "Stop the active impersonation (restoring a fresh account refresh token), then clear that account's selected project tenant and blocks.json entry...",
    "details": "Stop the active impersonation (restoring a fresh account refresh token), then clear that account's selected project tenant and blocks.json entry and drop its cached impersonation token. Run 'blocks use <tenantId>' again to reselect and re-impersonate.",
    "scope": "local",
    "mutating": false,
    "flags": []
  },
  {
    "name": "doctor",
    "family": "doctor",
    "summary": "Inspect cached CLI version, Node.js, OIDC config, token, optional project, and storage health.",
    "details": "Account-only mode is valid. Performs no token refresh, network request, or state write. The 'CLI up to date' check reads the daily-cached npm registry lookup; an outdated version is reported (JSON: cliUpdateAvailable) but never fails the run -- ask the user before running 'npm install -g @seliseblocks/cli-os@latest'.",
    "scope": "local",
    "mutating": false,
    "flags": []
  },
  {
    "name": "domain configure",
    "family": "domain",
    "summary": "Set the project's cookie/custom domain via Domain/Configure in Blocks OS (Os area).",
    "details": "Requires --cookie-domain (non-empty). POSTs { cookieDomain } to /os/v4/Domain/Configure and reports { configured, cookieDomain } because the API does not echo the value. Empty domain fails client-side with domain_missing_required_fields (\"domain name is missing\"), matching the server. No get/remove exists on Blocks OS (Os area) yet. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "cookie-domain"
    ]
  },
  {
    "name": "git branch create",
    "family": "git",
    "summary": "Create a new branch from the connected repository and push it.",
    "positional": "<name>",
    "details": "Requires a connected repository (repo_not_bound). --from names the starting point (default: the connected branch). Uses 'git branch', never 'git checkout -b' -- the workspace's checked-out HEAD is never touched, so 'git push'/'git pull' keep targeting the connected branch exactly as before. branch_create_failed if the name already exists locally; push_rejected if the remote branch already exists. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "from",
      "name"
    ]
  },
  {
    "name": "git clone",
    "family": "git",
    "summary": "Clone a GitHub repository and bind it to the selected project.",
    "positional": "<owner/name>",
    "details": "Clones with the connected GitHub account's credential into --dir (default: the repository name) and writes repo + project.tenantId into that directory's blocks.json, merging with any blocks.json the repository already carries. Refuses a non-empty directory with directory_not_empty -- attaching an existing directory is 'git connect'.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "branch",
      "dir",
      "repo"
    ]
  },
  {
    "name": "git connect",
    "family": "git",
    "summary": "Attach this directory to an existing GitHub repository, with an explicit strategy for the two histories.",
    "positional": "<owner/name>",
    "details": "--strategy is required (strategy_required) because every choice destroys something: keep-local force-pushes this directory's branch over the remote's; adopt-remote resets this directory to the remote branch, discarding local commits and uncommitted files; merge joins the unrelated histories and pushes, aborting with merge_conflict (nothing pushed) if they conflict. Requires an existing git repository here (not_a_git_repository otherwise -- use 'git init'). Records the binding in blocks.json. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "branch",
      "message",
      "repo",
      "strategy"
    ]
  },
  {
    "name": "git disconnect",
    "family": "git",
    "summary": "Forget the connected repository without touching git history or GitHub.",
    "details": "Removes only the repo entry from blocks.json; .git, its remotes, every commit and the GitHub repository are left as they are. Undo with 'git connect <owner/name> --strategy keep-local'. Mutating; --dry-run shows the binding that would be removed.",
    "scope": "local",
    "mutating": true,
    "flags": []
  },
  {
    "name": "git init",
    "family": "git",
    "summary": "Create a GitHub repository for code that exists only here, push it, and connect it.",
    "details": "Creates the repository through blocks-release using the GitHub account connected via 'blocks github connect' (or the portal) (private unless --public; --org places it under an organisation the account belongs to; --repo <owner/name> uses an existing empty repository instead). Runs git init if needed, ensures a .gitignore, commits everything, pushes --branch (default main, or the current branch) and writes the repo binding to blocks.json. Refuses with repo_already_bound when a repository is already connected -- run 'git disconnect' first. github_not_connected means the Blocks account has no GitHub connection -- run 'blocks github connect'. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "branch",
      "description",
      "message",
      "name",
      "org",
      "public",
      "repo"
    ]
  },
  {
    "name": "git pull",
    "family": "git",
    "summary": "Pull the connected branch from GitHub.",
    "details": "Requires a connected repository (repo_not_bound). Refuses when the working tree has uncommitted changes (working_tree_dirty) rather than stashing them. A conflicting pull is aborted and reported as merge_conflict, with errors.conflictedFiles naming the files both sides changed. --rebase rebases instead of merging. --keep-conflicts (merge only) leaves the conflict in place for the caller to resolve, then 'blocks git push' commits the merge; --abort gives up on such a merge and restores the workspace.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "abort",
      "keep-conflicts",
      "rebase"
    ]
  },
  {
    "name": "git push",
    "family": "git",
    "summary": "Commit what changed and push the connected branch to GitHub.",
    "details": "Requires a connected repository (repo_not_bound). Stages and commits all changes with --message (default 'Update from Blocks'), then pushes; with nothing changed and nothing ahead it exits 0 with nothingToPush:true. A non-fast-forward rejection is push_rejected with 'blocks git pull' as the next step. This is the command Studio runs after a successful build, with --yes and the run's summary as --message. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "message"
    ]
  },
  {
    "name": "git status",
    "family": "git",
    "summary": "Connected repository, branch, uncommitted files and ahead/behind counts for this workspace.",
    "details": "Local and read-only -- never fetches, so behind reflects the last fetch or pull. Exits 0 with bound:null / isRepository:false when nothing is connected, so a caller branches on the JSON rather than on an error.",
    "scope": "local",
    "mutating": false,
    "flags": []
  },
  {
    "name": "github connect",
    "family": "github",
    "summary": "Connect this Blocks account to GitHub via OAuth (open browser, then poll).",
    "details": "Resolves the public BLOCKS_GITHUB_SSO_CLIENT_ID from blocks-release's served SPA (or BLOCKS_GITHUB_SSO_CLIENT_ID env), opens the GitHub authorize URL with scopes repo, user:email, read:user, read:repo_hook, then polls GET /release/v4/Github/credential every 5s until connected or --timeout (default 300). --dry-run prints the authorize URL and plan without opening a browser or polling. Stores nothing new locally -- blocks-release persists the token. Mutating (GitHub consent / server-side token).",
    "scope": "project",
    "mutating": false,
    "flags": [
      "timeout"
    ]
  },
  {
    "name": "github status",
    "family": "github",
    "summary": "Show whether this Blocks account has a GitHub connection.",
    "details": "Calls GET /release/v4/Github/credential. Reports {connected:false} on 404, or {connected:true,login} when a credential exists. Read-only; never opens a browser.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "iam email available",
    "family": "iam",
    "summary": "Check whether an email address is free to register.",
    "positional": "<email>",
    "details": "Answers {isAvailable} for the selected project: true when no user in this project has the address, so `iam users create` will accept it. Your role in the root project needs blocks-iam::iam::email-available (IAM protects the check); without it the command stops with permission_required. Agrees with `iam users exists`. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "email"
    ]
  },
  {
    "name": "iam me",
    "family": "iam",
    "summary": "Read the current user from IAM (bootstrapping/CLI operator identity, not a project resource).",
    "details": "The server resolves this to the root identity either way, so the impersonated project session works too.",
    "scope": "project-or-account",
    "mutating": false,
    "flags": []
  },
  {
    "name": "iam organizations config get",
    "family": "iam",
    "summary": "Read the tenant's organization policy, including isMultiOrgEnabled.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "iam organizations config save",
    "family": "iam",
    "summary": "Save the tenant's organization policy.",
    "details": "Reads the current policy and merges the flags over it; pass --flag=false to switch a setting off. --org-name-uniqueness makes organization names unique within the tenant. Multi-org can only be switched on, once, with --consent-for-multi-org-enable.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "allow-org-creation-from-cloud",
      "allow-org-creation-from-construct",
      "allow-org-creation-from-portal",
      "allow-org-creation-from-signup",
      "body",
      "consent-for-multi-org-enable",
      "file",
      "multi-org-enabled",
      "org-name-uniqueness"
    ]
  },
  {
    "name": "iam organizations create",
    "family": "iam",
    "summary": "Create an organization.",
    "details": "Organizations are a tenant-isolation boundary.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "default-permissions",
      "default-roles",
      "description",
      "email",
      "file",
      "name",
      "phone-number",
      "website-url"
    ]
  },
  {
    "name": "iam organizations get",
    "family": "iam",
    "summary": "Read one organization by id.",
    "positional": "<id>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "iam organizations list",
    "family": "iam",
    "summary": "List organizations in the project.",
    "details": "--page is 1-based (default 1) and --page-size defaults to 20. --search narrows by name, short code or description. --ids (CSV), --is-disabled[=false] and --parent-organization-id filter too; IAM refuses those without a search term (its Search field is required once any filter is sent), so without --search the CLI reads every organization and applies them itself -- the output then carries filteredBy: \"cli\". Answers {organizations, totalCount}. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "ids",
      "is-disabled",
      "page",
      "page-size",
      "parent-organization-id",
      "search",
      "sort-by",
      "sort-desc"
    ]
  },
  {
    "name": "iam organizations my",
    "family": "iam",
    "summary": "List the signed-in user's own organizations.",
    "details": "Source for an org switcher.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "iam organizations update",
    "family": "iam",
    "summary": "Update an organization's profile and locale settings.",
    "positional": "<id>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "currency",
      "description",
      "email",
      "file",
      "id",
      "industry",
      "is-enabled",
      "locale",
      "name",
      "phone-number",
      "time-zone",
      "website-url"
    ]
  },
  {
    "name": "iam permissions by-severity",
    "family": "iam",
    "summary": "List permissions filtered by severity and resource type.",
    "details": "--severity is PermissionSeverity, ordered most-severe-first, not least: 0 None, 1 Critical, 2 High, 3 Medium, 4 Low. --type is IAM's ResourceType: 0 None, 1 Endpoint, 2 FrontendAction.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "iam permissions create",
    "family": "iam",
    "summary": "Create an IAM permission definition.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "dependent-permissions",
      "description",
      "file",
      "is-built-in",
      "name",
      "resource",
      "resource-group",
      "severity",
      "tags",
      "type"
    ]
  },
  {
    "name": "iam permissions get",
    "family": "iam",
    "summary": "Read one IAM permission by id.",
    "positional": "<id>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "iam permissions list",
    "family": "iam",
    "summary": "List IAM permissions.",
    "details": "--type is ResourceType (0-2), --severity is PermissionSeverity (0 None, 1 Critical .. 4 Low).",
    "scope": "project",
    "mutating": false,
    "flags": [
      "body",
      "file",
      "is-archived",
      "is-built-in",
      "organization-id",
      "page",
      "page-size",
      "resource-group",
      "resources",
      "roles",
      "search",
      "severity",
      "sort-by",
      "sort-desc",
      "tags",
      "type"
    ]
  },
  {
    "name": "iam permissions update",
    "family": "iam",
    "summary": "Update an IAM permission definition, including archiving it.",
    "positional": "<id> [same flags as create, plus",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "dependent-permissions",
      "description",
      "file",
      "id",
      "is-archived",
      "is-built-in",
      "name",
      "resource",
      "resource-group",
      "severity",
      "tags",
      "type"
    ]
  },
  {
    "name": "iam resources features",
    "family": "iam",
    "summary": "List IAM feature flags for the active user context.",
    "details": "Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "is-built-in",
      "search"
    ]
  },
  {
    "name": "iam resources groups",
    "family": "iam",
    "summary": "List IAM resource groups.",
    "details": "Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "iam roles assign-permissions",
    "family": "iam",
    "summary": "Add or remove permissions on a role, addressed by slug.",
    "positional": "<slug>",
    "details": "Resolves permission resource strings to itemIds first.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "add-permissions",
      "organization-id",
      "remove-permissions",
      "slug"
    ]
  },
  {
    "name": "iam roles assignable",
    "family": "iam",
    "summary": "List the roles the current caller is allowed to assign to others.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "iam roles create",
    "family": "iam",
    "summary": "Create an IAM role.",
    "details": "Role hierarchy keys off --parent-role-slug, not itemId.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "can-create-own",
      "description",
      "file",
      "name",
      "parent-role-slug",
      "slug"
    ]
  },
  {
    "name": "iam roles get",
    "family": "iam",
    "summary": "Read one IAM role by id.",
    "positional": "<id>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "iam roles list",
    "family": "iam",
    "summary": "List IAM roles defined in the project.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "body",
      "file",
      "organization-id",
      "page",
      "page-size",
      "search",
      "slugs",
      "sort-by",
      "sort-desc"
    ]
  },
  {
    "name": "iam roles update",
    "family": "iam",
    "summary": "Update an IAM role's name, description, or parent.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "can-create-own",
      "description",
      "file",
      "item-id",
      "name",
      "parent-role-slug",
      "propagate-to-other-org"
    ]
  },
  {
    "name": "iam signup-settings get",
    "family": "iam",
    "summary": "Read the tenant's signup policy.",
    "details": "Public endpoint.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "iam signup-settings save",
    "family": "iam",
    "summary": "Save the tenant's signup policy.",
    "details": "Boolean flags only turn settings on; use --body to switch one off.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "default-permissions",
      "default-roles",
      "email-password-signup",
      "file",
      "sso-signup"
    ]
  },
  {
    "name": "iam users access grant",
    "family": "iam",
    "summary": "Grant roles or permissions to an IAM user.",
    "positional": "<userId>",
    "details": "Your role in the root project needs blocks-iam::iam::manage-user-roles (permission_required otherwise). A non-empty --roles/--permissions list REPLACES that organization's list and an omitted one is kept; an empty parsed list (--roles \",\") would clear it, so it is refused before any request with empty_list_flag. A grant above your own role is refused with access_grant_not_allowed.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "organization-id",
      "permissions",
      "roles",
      "user-id"
    ]
  },
  {
    "name": "iam users access revoke",
    "family": "iam",
    "summary": "Revoke an IAM user's roles and permissions.",
    "positional": "<userId>",
    "details": "Your role in the root project needs blocks-iam::iam::revoke-user-access (permission_required otherwise).",
    "scope": "project",
    "mutating": true,
    "flags": [
      "organization-id",
      "user-id"
    ]
  },
  {
    "name": "iam users activate",
    "family": "iam",
    "summary": "Enable a disabled IAM user account.",
    "positional": "<userId>",
    "details": "Not the same as the user completing their own activation link. --reason is required (IAM's activate request requires it; deactivate takes none) and is refused locally with reason_required when missing. Your role in the root project needs blocks-iam::iam::activate-users (permission_required otherwise). Activating changes the account in every organization, so IAM allows it only from the default organization (default_organization_required); to remove a user from one organization use `iam users access revoke`.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "reason",
      "user-id"
    ]
  },
  {
    "name": "iam users create",
    "family": "iam",
    "summary": "Create an IAM user.",
    "details": "Requires --email or --user-name; omit --password to let the user set their own via activation mail. --no-send-mail: do not send the activation mail to a brand-new account (it can be sent later). --no-notify-user: do not notify an existing account that is added to the organization. The two flags send sendMail:false / notifyUser:false and win over the same keys in --body/--file; --dry-run shows them. Your role in the root project needs blocks-iam::iam::create-users (permission_required otherwise). An email that is already a member of the organization is refused with user_already_member and nothing changes: look the user up with `iam users exists` and change their roles with `iam users access grant`.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "email",
      "file",
      "first-name",
      "last-name",
      "no-notify-user",
      "no-send-mail",
      "organization-id",
      "password",
      "permissions",
      "phone-number",
      "roles",
      "user-name"
    ]
  },
  {
    "name": "iam users deactivate",
    "family": "iam",
    "summary": "Disable an IAM user account, suspending their access.",
    "positional": "<userId>",
    "details": "Your role in the root project needs blocks-iam::iam::deactivate-users (permission_required otherwise). Deactivating changes the account in every organization, so IAM allows it only from the default organization (default_organization_required); to remove a user from one organization use `iam users access revoke`.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "user-id"
    ]
  },
  {
    "name": "iam users exists",
    "family": "iam",
    "summary": "Check whether an IAM user with this email exists.",
    "positional": "<email>",
    "details": "Answers {userId, organizationIds} for the selected project; userId is null when no user there has the address. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "email"
    ]
  },
  {
    "name": "iam users get",
    "family": "iam",
    "summary": "Read one IAM user by id.",
    "positional": "<id>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id",
      "organization-id"
    ]
  },
  {
    "name": "iam users list",
    "family": "iam",
    "summary": "Query users with paging, sorting, and filters.",
    "details": "--page is 1-based (default 1). Convenience filters: --email, --name, --organization-id (one id or a CSV; sent as IAM's organizationIds, so only members of those organizations come back). For any other filter pass a raw JSON object in --body/--file with a \"filter\" key -- e.g. --body '{\"filter\":{\"status\":{\"active\":true}}}', or accountStates/roles/userIds lists; the convenience flags are merged over it, and a body filter's singular organizationId is translated to organizationIds.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "body",
      "email",
      "file",
      "name",
      "organization-id",
      "page",
      "page-size",
      "sort-by",
      "sort-desc"
    ]
  },
  {
    "name": "iam users update",
    "family": "iam",
    "summary": "Update an existing IAM user's profile fields (sparse patch: omitted fields are kept). Roles/permissions/MFA belong to 'iam users access grant' and the MFA commands.",
    "positional": "<id>",
    "details": "Your role in the root project needs blocks-iam::iam::update-user-profiles (permission_required otherwise).",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "file",
      "first-name",
      "id",
      "last-name",
      "organization-id",
      "phone-number"
    ]
  },
  {
    "name": "init",
    "family": "init",
    "summary": "Create local Blocks workspace files: blocks.json, .env.example, and the blocks/ tree (data, localization, workflows, and a folder per service).",
    "scope": "local",
    "mutating": false,
    "flags": []
  },
  {
    "name": "instance add",
    "family": "instance",
    "summary": "Add a Blocks instance (deployment) from its console URL, or by hand with --manual.",
    "positional": "<url> | <name> --manual",
    "details": "Discovery reads <origin>/.well-known/blocks.json, then the same on the derived console (os) host, then the console's runtime-config.js (then --client-id is needed, except on SELISE cloud hosts). It validates IAM OIDC discovery (device_authorization_endpoint) and the version (v4 only; gateway routing only; platform version outside the supported range warns, or refuses with --strict-version / BLOCKS_CLI_STRICT_VERSION=1), shows the values and asks to confirm; non-interactive runs need --yes (confirmation_required). https only (http only for localhost). Discovery requests send no credentials and no x-blocks-key. --manual takes --api-url, --x-blocks-key, --client-id and optional --iam-url/--os-url (derived api.->iam./os.). --use also makes it active.",
    "scope": "local",
    "mutating": false,
    "flags": [
      "client-id",
      "display-name",
      "iam-url",
      "manual",
      "name",
      "os-url",
      "service-version",
      "strict-version",
      "use",
      "x-blocks-key"
    ]
  },
  {
    "name": "instance export",
    "family": "instance",
    "summary": "Print an instance as the browser extension's configuration JSON (default) or the CLI's own format.",
    "positional": "[<name>]",
    "details": "--format extension prints {BLOCKS_PUBLIC_API_BASE_URL, BLOCKS_X_BLOCKS_KEY}; --format cli prints {blocksInstances: 1, instances: [...]} (all instances when no name). Never includes tokens or accounts.",
    "scope": "local",
    "mutating": false,
    "flags": [
      "format"
    ]
  },
  {
    "name": "instance import",
    "family": "instance",
    "summary": "Import an instance from the extension's configuration JSON or the CLI's export.",
    "positional": "<file|->",
    "details": "Extension JSON is validated like the extension (object; non-empty strings; URL starts with http:// or https://, else instance_import_invalid); hosts are derived and discovery is tried on the derived console host to fill the IAM URL and CLI client ID; --client-id is required when discovery cannot supply it, and --name in non-interactive runs.",
    "scope": "local",
    "mutating": false,
    "flags": [
      "client-id",
      "display-name",
      "name",
      "strict-version",
      "use"
    ]
  },
  {
    "name": "instance list",
    "family": "instance",
    "summary": "List Blocks instances: '*' marks the active one, '(project)' the one this folder's blocks.json pins.",
    "details": "Reads local config only; no network request.",
    "scope": "local",
    "mutating": false,
    "flags": []
  },
  {
    "name": "instance remove",
    "family": "instance",
    "summary": "Log out and delete the instance's accounts, then delete the instance.",
    "positional": "<name>",
    "details": "selise-cloud is built in and cannot be removed (instance_builtin_readonly). Non-interactive runs need --yes. If it was active, selise-cloud becomes active.",
    "scope": "local",
    "mutating": false,
    "flags": []
  },
  {
    "name": "instance show",
    "family": "instance",
    "summary": "Show one instance; --refresh re-runs discovery and updates it.",
    "positional": "[<name>]",
    "scope": "local",
    "mutating": false,
    "flags": [
      "client-id",
      "display-name",
      "name",
      "refresh",
      "strict-version"
    ]
  },
  {
    "name": "instance use",
    "family": "instance",
    "summary": "Make an instance active and select its last-used account.",
    "positional": "<name>",
    "details": "Does not touch blocks.json unless --pin is given. With no account on the instance yet, run 'blocks login' to sign in to it.",
    "scope": "local",
    "mutating": false,
    "flags": [
      "pin"
    ]
  },
  {
    "name": "localization assistant translation-suggestion",
    "family": "localization",
    "summary": "Ask the localization assistant to suggest a translation for one string.",
    "details": "--source-text is required. --glossary-ids constrains the suggestion to agreed terminology; --temperature and --max-character-length tune the output.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "body",
      "current-language",
      "destination-language",
      "destination-language-code",
      "element-application-context",
      "element-detail-context",
      "element-type",
      "file",
      "glossary-ids",
      "max-character-length",
      "module-id",
      "source-text",
      "temperature"
    ]
  },
  {
    "name": "localization config get-webhook",
    "family": "localization",
    "summary": "Read the tenant's localization change webhook.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "localization config save-webhook",
    "family": "localization",
    "summary": "Create or update the webhook the Localization service calls on changes.",
    "details": "Upsert: omit --item-id to create, pass it to update. --secret and --header-key sign the callback so the receiver can verify it; both are redacted from dry-run output.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "content-type",
      "file",
      "header-key",
      "is-disabled",
      "item-id",
      "secret",
      "url"
    ]
  },
  {
    "name": "localization glossary delete",
    "family": "localization",
    "summary": "Delete a glossary term.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "localization glossary get",
    "family": "localization",
    "summary": "Read one glossary term.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "localization glossary list",
    "family": "localization",
    "summary": "List glossary terms.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "is-global",
      "module-id",
      "page-number",
      "page-size",
      "search"
    ]
  },
  {
    "name": "localization glossary save",
    "family": "localization",
    "summary": "Create or update a glossary term.",
    "details": "Upsert on --item-id.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "additional-note",
      "body",
      "context",
      "file",
      "is-global",
      "item-id",
      "language",
      "module-ids",
      "name",
      "type"
    ]
  },
  {
    "name": "localization glossary suggested",
    "family": "localization",
    "summary": "Get AI-suggested glossary terms for an entry.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id",
      "max-results"
    ]
  },
  {
    "name": "localization key delete",
    "family": "localization",
    "summary": "Delete one localization key.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "localization key delete-keys",
    "family": "localization",
    "summary": "Delete several localization keys in one call.",
    "positional": "<itemId...>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "item-ids"
    ]
  },
  {
    "name": "localization key generate-uilm-file",
    "family": "localization",
    "summary": "Generate a UILM language file for a module.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "guid",
      "module-id"
    ]
  },
  {
    "name": "localization key get",
    "family": "localization",
    "summary": "Read one localization key by itemId.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "localization key get-by-names",
    "family": "localization",
    "summary": "Look up localization keys by name.",
    "positional": "<keyName...>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "key-names",
      "module-id"
    ]
  },
  {
    "name": "localization key get-language-file-generation-history",
    "family": "localization",
    "summary": "List past UILM language-file generation runs.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "page-number",
      "page-size"
    ]
  },
  {
    "name": "localization key get-localization-timeline",
    "family": "localization",
    "summary": "Read the tenant-wide localization change history.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "create-date-end",
      "create-date-start",
      "exclude-log-from-values",
      "log-from",
      "log-from-values",
      "page-number",
      "page-size",
      "sort-by",
      "sort-desc",
      "user-id"
    ]
  },
  {
    "name": "localization key get-timeline",
    "family": "localization",
    "summary": "Read the change history for a localization entity.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "create-date-end",
      "create-date-start",
      "entity-id",
      "page-number",
      "page-size",
      "sort-by",
      "sort-desc",
      "user-id"
    ]
  },
  {
    "name": "localization key get-timeline-by-operation-id",
    "family": "localization",
    "summary": "Read the change history for one async operation.",
    "positional": "<operationId>",
    "details": "Use with translate-and-export --wait.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "operation-id",
      "page-number",
      "page-size"
    ]
  },
  {
    "name": "localization key get-uilm-exported-files",
    "family": "localization",
    "summary": "List previously exported UILM files.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "create-date-end",
      "create-date-start",
      "page-number",
      "page-size",
      "search"
    ]
  },
  {
    "name": "localization key get-uilm-file",
    "family": "localization",
    "summary": "Read a generated UILM language file for a module and language.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "language",
      "module"
    ]
  },
  {
    "name": "localization key list",
    "family": "localization",
    "summary": "Search localization keys across modules and languages.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "body",
      "create-date-end",
      "create-date-start",
      "file",
      "glossary-id",
      "is-partially-translated",
      "key-search-text",
      "last-update-date-end",
      "last-update-date-start",
      "missing-languages",
      "module-ids",
      "page-number",
      "page-size",
      "search-key",
      "sort-by",
      "sort-desc"
    ]
  },
  {
    "name": "localization key rollback",
    "family": "localization",
    "summary": "Roll back one localization timeline entry.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "localization key save",
    "family": "localization",
    "summary": "Create or update one localization key.",
    "details": "Upsert on --item-id.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "context",
      "culture",
      "file",
      "glossary-ids",
      "is-new-key",
      "is-partially-translated",
      "item-id",
      "key-name",
      "module-id",
      "routes",
      "should-publish",
      "value"
    ]
  },
  {
    "name": "localization key translate-all",
    "family": "localization",
    "summary": "Trigger AI machine translation for every untranslated key in a module.",
    "details": "Async.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "default-language",
      "message-co-relation-id",
      "module-id"
    ]
  },
  {
    "name": "localization key translate-and-export",
    "family": "localization",
    "summary": "Composed flow: translate-all -> generate-uilm-file -> uilm-export.",
    "details": "Without --wait, fires all 3 back to back (same as running them by hand). With --wait, polls GetTimelineByOperationId (using a generated messageCoRelationId) between translate and generate, since translation runs async and there's no documented explicit \"done\" field to check -- it stops once the timeline entry count settles across 2 polls, or times out with a clear next-step message. Prints one output block per step, not a single combined document.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "app-ids",
      "caller-tenant-id",
      "default-language",
      "end-date",
      "guid",
      "languages",
      "message-co-relation-id",
      "module-id",
      "output-type",
      "poll-interval",
      "reference-file-id",
      "start-date",
      "timeout",
      "wait"
    ]
  },
  {
    "name": "localization key translate-key",
    "family": "localization",
    "summary": "Trigger AI machine translation for one key.",
    "positional": "<keyId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "default-language",
      "key-id",
      "message-co-relation-id"
    ]
  },
  {
    "name": "localization key translate-keys",
    "family": "localization",
    "summary": "Trigger AI machine translation for several keys.",
    "positional": "<keyId...>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "default-language",
      "key-ids",
      "message-co-relation-id",
      "project-key"
    ]
  },
  {
    "name": "localization key uilm-export",
    "family": "localization",
    "summary": "Export translation keys as a downloadable UILM file.",
    "details": "--output-type selects the format: 0 Json (default), 1 Xml, 2 Text, 3 Xlsx, 4 Csv, 5 Xlf.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "app-ids",
      "caller-tenant-id",
      "end-date",
      "languages",
      "message-co-relation-id",
      "output-type",
      "reference-file-id",
      "start-date"
    ]
  },
  {
    "name": "localization key uilm-import",
    "family": "localization",
    "summary": "Import a previously exported UILM file by file id.",
    "positional": "<fileId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "file-id",
      "message-co-relation-id"
    ]
  },
  {
    "name": "localization language delete",
    "family": "localization",
    "summary": "Remove a language from the tenant's catalog.",
    "positional": "<languageName>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "language-name"
    ]
  },
  {
    "name": "localization language list",
    "family": "localization",
    "summary": "List languages in the tenant's catalog.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "localization language list-for-tenant",
    "family": "localization",
    "summary": "List languages enabled for the current tenant.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "localization language save",
    "family": "localization",
    "summary": "Add or update a language in the tenant's catalog.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "file",
      "is-default",
      "item-id",
      "language-code",
      "language-name"
    ]
  },
  {
    "name": "localization language set-default",
    "family": "localization",
    "summary": "Set the tenant's default language.",
    "positional": "<languageName>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "language-name"
    ]
  },
  {
    "name": "localization module list",
    "family": "localization",
    "summary": "List localization modules.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "localization module list-for-tenant",
    "family": "localization",
    "summary": "List localization modules for the current tenant.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "localization module save",
    "family": "localization",
    "summary": "Create or update a localization module.",
    "details": "Upsert on --item-id.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "file",
      "item-id",
      "module-name"
    ]
  },
  {
    "name": "localization module tag-glossary",
    "family": "localization",
    "summary": "Attach glossary terms to a localization module.",
    "positional": "<moduleId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "glossary-ids",
      "module-id"
    ]
  },
  {
    "name": "localization pull",
    "family": "localization",
    "summary": "Download published cloud localization via /localization/v4/Key/GetCloudUilmFile and write a local JSON dictionary.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "language",
      "module",
      "out"
    ]
  },
  {
    "name": "localization push",
    "family": "localization",
    "summary": "Create or update Localization keys from a local i18n JSON dictionary via /localization/v4/Key/SaveKeys.",
    "details": "Creates the module first when it is missing. --publish controls UILM regeneration: once (default) saves every key unpublished then regenerates the module's UILM file a single time; per-key sets shouldPublish on each key so the worker regenerates once per key (the old behaviour -- slow for bulk pushes); none saves without publishing, so you run key generate-uilm-file later. Prefer once for bulk pushes: per-key queues one regeneration per key and blocks other modules' publishes.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "context",
      "file",
      "language",
      "module",
      "publish",
      "route"
    ]
  },
  {
    "name": "localization validate",
    "family": "localization",
    "summary": "Validate a local i18n JSON dictionary.",
    "details": "Supports nested JSON input and validates the flattened key/value set locally.",
    "scope": "local",
    "mutating": false,
    "flags": [
      "file",
      "language",
      "module"
    ]
  },
  {
    "name": "logic function access grant",
    "family": "logic",
    "summary": "Let a role call a Private function.",
    "positional": "<id>",
    "details": "Reads the function's permission, then POSTs /iam/v4/iam/roles/assign-permissions {slug, organizationId, addPermissions:[permissionId]}. FN_PERMISSION_MISSING when the function has no active permission. Callers need a new token. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "organization-id",
      "role"
    ]
  },
  {
    "name": "logic function access revoke",
    "family": "logic",
    "summary": "Stop a role calling a Private function.",
    "positional": "<id>",
    "details": "Same as `access grant` with removePermissions. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "organization-id",
      "role"
    ]
  },
  {
    "name": "logic function access roles",
    "family": "logic",
    "summary": "List roles and whether each may call the function.",
    "positional": "<id>",
    "details": "GETs /logic/v4/functionapp/functions/<id>/access/roles (page 0-based, page size 1-50). Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "organization-id",
      "page",
      "page-size",
      "search"
    ]
  },
  {
    "name": "logic function access show",
    "family": "logic",
    "summary": "Show who can call a Private function.",
    "positional": "<id>",
    "details": "GETs /logic/v4/functionapp/functions/<id>/access: resource, registered/archived in IAM, permissionId, roles with access. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "organization-id"
    ]
  },
  {
    "name": "logic function access users",
    "family": "logic",
    "summary": "List users that hold the function's permission directly.",
    "positional": "<id>",
    "details": "GETs /logic/v4/functionapp/functions/<id>/access/users. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "organization-id",
      "page",
      "page-size",
      "search"
    ]
  },
  {
    "name": "logic function commit",
    "family": "logic",
    "summary": "Commit the functions draft (message optional).",
    "details": "POSTs /logic/v4/functionapp/workspace/commit with the draft version. When the head moved, a 3-way merge runs; a conflict leaves markers in the draft and fails with FN_MERGE_CONFLICT (nothing committed). Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "message"
    ]
  },
  {
    "name": "logic function config list",
    "family": "logic",
    "summary": "Show ctx.config values (plain settings, not secrets).",
    "details": "GETs /logic/v4/functionapp/settings. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic function config set",
    "family": "logic",
    "summary": "Set one ctx.config value.",
    "positional": "<key> <value>",
    "details": "PUTs /logic/v4/functionapp/settings/config/<key> {value}. Key [A-Za-z0-9._-]{1,128}, value at most 4096 characters, at most 100 keys. A key that looks like a secret is refused (use Blocks Secrets) unless --plain. Running pods read it again. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "plain",
      "value"
    ]
  },
  {
    "name": "logic function config status",
    "family": "logic",
    "summary": "Check config keys and secret names (never values).",
    "details": "GETs /logic/v4/functionapp/config-status?names=&secrets=: config set or not; secret allowed and found once in Blocks Secrets. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "names",
      "secrets"
    ]
  },
  {
    "name": "logic function config unset",
    "family": "logic",
    "summary": "Remove one ctx.config value.",
    "positional": "<key>",
    "details": "DELETEs /logic/v4/functionapp/settings/config/<key>. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic function conflicts",
    "family": "logic",
    "summary": "Show the three sides of a conflicting file.",
    "positional": "<path>",
    "details": "GETs /logic/v4/functionapp/workspace/conflicts?path=. 404 when the path has no conflict. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic function create",
    "family": "logic",
    "summary": "Create a function: code file plus settings file in the draft.",
    "positional": "<id>",
    "details": "Writes functions/[--folder/]<id>.ts (a starter FnHandler) and .blocks/functions/<id>.json ({visibility, triggers:[http], routes?}) through /logic/v4/functionapp/workspace/changes. Id: lower-case letters, digits, '-' (file name, unique). Restricted (default, stored as private) first creates the IAM permission fn::<id>::<8 random> via /iam/v4/iam/permissions/create (type Endpoint, group fn, no roles: nobody can call until a role gets it) and stores it as access.resource. --visibility signed-in: any valid token of the project, no permission. --visibility public: anyone with the project key can call it. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "folder",
      "name",
      "route",
      "visibility"
    ]
  },
  {
    "name": "logic function delete",
    "family": "logic",
    "summary": "Remove a function's code and settings from the draft.",
    "positional": "<id>",
    "details": "Deletes functions/**/<id>.ts and .blocks/functions/<id>.json via /logic/v4/functionapp/workspace/changes. It stays live until the next deploy; that deploy is refused with FN_DEPLOY_FUNCTION_IN_USE while a published workflow step calls it. The IAM permission is kept. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic function deploy",
    "family": "logic",
    "summary": "Deploy the project's functions (commits the draft first if it changed).",
    "details": "Commits the draft when it has changes (or takes --commit <id>), POSTs /api/fn/manage/deploys {commitId} (202 {deployId}), polls /api/fn/manage/deploys/<id> until it ends (--timeout, default 900 s; FN_DEPLOY_WAIT_TIMEOUT leaves it running), then records the result in Blocks OS: POST /logic/v4/functionapp/live {deployId, kind, commitId, lockfile} (retried 1/3/10 s), which moves the live commit and Action routing. One deploy per project: 409 FN_DEPLOY_IN_PROGRESS names the running one; builds per hour are capped: 429 FN_DEPLOY_RATE_LIMIT (same input and rollbacks do not count). A failed build exits with its FN_DEPLOY_* code; read the log with `deploys get <id> --log`. --no-wait prints the deploy id (then `deploys wait`). Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "commit",
      "interval-ms",
      "message",
      "no-wait",
      "timeout"
    ]
  },
  {
    "name": "logic function deploys cancel",
    "family": "logic",
    "summary": "Cancel a deploy that waits or builds.",
    "positional": "<deploy-id>",
    "details": "POSTs /api/fn/manage/deploys/<id>/cancel. FN_DEPLOY_NOT_CANCELLABLE once it ended or switches versions. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic function deploys get",
    "family": "logic",
    "summary": "Show one deploy (--log for the build log).",
    "positional": "<deploy-id>",
    "details": "GETs /api/fn/manage/deploys/<id>: status, stage, error {code, message, fix}, warnings, report. --log prints the build log text. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "log"
    ]
  },
  {
    "name": "logic function deploys list",
    "family": "logic",
    "summary": "List deploys and rollbacks, newest first.",
    "details": "GETs /api/fn/manage/deploys?page=&size= (page 0-based, size 1-50): status, stage, commit, Node version, canRollback. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "page",
      "page-size"
    ]
  },
  {
    "name": "logic function deploys wait",
    "family": "logic",
    "summary": "Wait for a deploy and record a success in Blocks OS.",
    "positional": "<deploy-id>",
    "details": "Polls like `deploy` and records the live commit (also for a deploy someone else started). A repeat record changes nothing.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "interval-ms",
      "timeout"
    ]
  },
  {
    "name": "logic function diff",
    "family": "logic",
    "summary": "Show changes between commits, a commit and the draft, or the draft and its base.",
    "details": "GETs /logic/v4/functionapp/workspace/diff (or diff/summary with --summary). --from/--to are commit ids or 'draft'; --to is required with --from; none = draft against its base. Live vs draft: --from <liveCommitId from `logic function status`> --to draft. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "from",
      "path",
      "summary",
      "to"
    ]
  },
  {
    "name": "logic function drop",
    "family": "logic",
    "summary": "Drop your draft changes (all, or one file with --path).",
    "details": "POSTs /logic/v4/functionapp/workspace/discard with the draft version (409 FN_CONFLICT if it moved). Without --path the whole draft goes back to its base commit. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "path"
    ]
  },
  {
    "name": "logic function events clear",
    "family": "logic",
    "summary": "Delete every failed event of the project.",
    "details": "DELETEs /api/fn/manage/events?status=failed. --dry-run shows how many. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic function events delete",
    "family": "logic",
    "summary": "Delete one failed event.",
    "positional": "<event-id>",
    "details": "DELETEs /api/fn/manage/events/<id>. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic function events get",
    "family": "logic",
    "summary": "Show one event's timeline.",
    "positional": "<event-id>",
    "details": "GETs /api/fn/manage/events/<id>: received, each try (request id), retries, failure, replays. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic function events list",
    "family": "logic",
    "summary": "List background events (Actions, sends, queue, schedules).",
    "details": "GETs /api/fn/manage/events (--status queued|running|done|retrying|failed, --function, --from/--to, page 1-based, size 1-100): one row per event over all its tries, plus in-flight counts and failed count. Failed items are kept 7 days. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "from",
      "function",
      "page",
      "page-size",
      "status",
      "to"
    ]
  },
  {
    "name": "logic function events replay",
    "family": "logic",
    "summary": "Run a failed event again from its kept input.",
    "positional": "<event-id>",
    "details": "POSTs /api/fn/manage/events/<id>/replay. FN_EVENT_NOT_FAILED / FN_EVENT_NOT_REPLAYABLE / FN_EVENT_DONE explain refusals. Real side effects. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic function export",
    "family": "logic",
    "summary": "Download the project's functions as a zip.",
    "details": "GETs /logic/v4/functionapp/transfer/export/summary then /logic/v4/functionapp/transfer/export?version=draft|live|<commitId> and writes --out (default: the server's file name). Config and secret names travel, values never. Refuses an existing file unless --force. Read-only on the server.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "force",
      "out",
      "version"
    ]
  },
  {
    "name": "logic function files",
    "family": "logic",
    "summary": "Show your functions draft: version, base/head commit, files and their status, conflicts.",
    "details": "GETs /logic/v4/functionapp/workspace. `behind: true` = someone committed after your base (the next commit merges). Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic function history",
    "family": "logic",
    "summary": "List commits, newest first.",
    "details": "GETs /logic/v4/functionapp/workspace/history (page 0-based, page size 1-100); --path limits it to one file. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "page",
      "page-size",
      "path"
    ]
  },
  {
    "name": "logic function import",
    "family": "logic",
    "summary": "Review (and with --yes apply) a functions zip into your draft.",
    "positional": "<file.zip>",
    "details": "POSTs the zip to /logic/v4/functionapp/transfer/import/zip and prints the review (new/changed/only-here files, conflicts, packages, settings with looser access, missing config/secret names). With --yes POSTs /logic/v4/functionapp/transfer/import/<previewId>/apply: conflicting files take --conflicts mine|incoming|both (default both = markers), --remove-only-here removes files the zip lacks. Nothing is deployed. Mutating with --yes.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "conflicts",
      "remove-only-here"
    ]
  },
  {
    "name": "logic function invoke",
    "family": "logic",
    "summary": "Call a deployed function and print its status, headers and body.",
    "positional": "<id|route/path>",
    "details": "Sends --method (default POST) to /api/fn/<id or route path>[/--path] with x-blocks-key = the project and NO token by default (Public functions; --anonymous is the same). --as-impersonated sends your impersonated project token for a Private function: the function runs as you, and one with allowImpersonatedToken: true receives that token and can call Blocks as you (a warning is printed). --data/--data-file JSON body, repeatable --query k=v and --header k=v (Authorization, Cookie, x-blocks-key, x-fn-*, proxy-* refused). A non-2xx answer exits 1 with the function's FN_* code, fix and request id (`runs get <request-id>`). Real side effects.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "anonymous",
      "as-impersonated",
      "data",
      "data-file",
      "header",
      "method",
      "path",
      "query"
    ]
  },
  {
    "name": "logic function limits",
    "family": "logic",
    "summary": "Show the plan and limits of this project.",
    "details": "GETs /api/fn/manage/limits (instances, sleep, ctx.db storage, history: run days, daily summary days, builds per hour; HTTP timeout, background window, body size, ctx.db limits) and /logic/v4/functionapp/plan. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic function list",
    "family": "logic",
    "summary": "List the live functions (or with --draft the ids in your draft).",
    "details": "GETs /logic/v4/functionapp/functions: the live commit's functions with visibility, triggers, routes, access, needsSignedInCaller and canBeCalledOverHttp (what the workflow Function step offers). --draft reads /logic/v4/functionapp/workspace instead. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "draft"
    ]
  },
  {
    "name": "logic function logs",
    "family": "logic",
    "summary": "Show the app log of the last 24 hours.",
    "details": "GETs /api/fn/manage/logs (--function, --level info|warn|error, --kind log|call|app, --search text, --from/--to at most 24 h apart, --before <cursor> pages back, --limit 1-500). Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "before",
      "from",
      "function",
      "kind",
      "level",
      "limit",
      "search",
      "to"
    ]
  },
  {
    "name": "logic function merge",
    "family": "logic",
    "summary": "Merge the newest commit into your draft without committing.",
    "details": "POSTs /logic/v4/functionapp/workspace/update. Returns {version, conflicts}; conflicting files keep markers. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic function pause",
    "family": "logic",
    "summary": "Pause one function, or the whole app with --all.",
    "positional": "<id>",
    "details": "One function: adds it to pausedFunctions (/logic/v4/functionapp/settings: read fresh, written with expectedVersion; a change made meanwhile is kept and the write is made again, at most 3 tries, then FN_CONFLICT); calls answer FN_FUNCTION_PAUSED. --all: POSTs /api/fn/manage/pause; calls answer FN_TENANT_PAUSED and background work waits. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "all"
    ]
  },
  {
    "name": "logic function pull",
    "family": "logic",
    "summary": "Write the functions draft (or a commit) into a local folder.",
    "details": "Reads /logic/v4/functionapp/workspace and each file (/logic/v4/functionapp/workspace/file), writes them under --dir (default functions-app/) and records the hashes in .blocks-sync.json. --commit <id> or --live pulls a commit instead of the draft. A file edited here since the last pull, or made here and never pulled, is kept and listed (keptLocalEdits) unless --force; it is recorded at the server hash, so after a merge by hand the next push sends it. Refuses a folder of another project or one with files that were never pulled, unless --force. Local write only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "commit",
      "dir",
      "force",
      "live"
    ]
  },
  {
    "name": "logic function push",
    "family": "logic",
    "summary": "Send local changes to the functions draft (and optionally commit).",
    "details": "Compares --dir with the draft by SHA-256 and POSTs /logic/v4/functionapp/workspace/changes in batches of at most 200 changes and 2 MiB, each on the version the last one returned. Deletes only files the last pull wrote and you removed (--delete-missing deletes every server file missing here). Refuses with FN_CONFLICT when a file changed on the server and here since the pull, or was deleted on the server and edited here (--force overwrites). A pulled file deleted on the server and unchanged here is not sent again (deletedOnServer). Without a sync record (the folder was never pulled) a push that would overwrite or delete server files is refused with FN_NO_SYNC_BASE (pull into an empty folder first); --force overwrites them and the output lists them in `overwrites`. Files are at most 512 KiB (FN_TOO_LARGE, nothing sent); paths outside the workspace layout are listed as ignored. A failed batch stops the push and names applied/notApplied files. --commit commits afterwards (FN_MERGE_CONFLICT when the merge conflicts). Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "commit",
      "delete-missing",
      "dir",
      "force",
      "message"
    ]
  },
  {
    "name": "logic function resume",
    "family": "logic",
    "summary": "Resume one function, or the whole app with --all.",
    "positional": "<id>",
    "details": "Undoes `pause`. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "all"
    ]
  },
  {
    "name": "logic function revert",
    "family": "logic",
    "summary": "Make a new commit with the files of an older commit.",
    "positional": "<commit-id>",
    "details": "POSTs /logic/v4/functionapp/workspace/versions/<commitId>/restore. History is kept; deploy afterwards to make it live. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "message"
    ]
  },
  {
    "name": "logic function rollback",
    "family": "logic",
    "summary": "Go back to the previous successful build.",
    "details": "POSTs /api/fn/manage/rollback, waits like `deploy` and records the result in Blocks OS. FN_NO_PREVIOUS_VERSION / FN_ROLLBACK_UNAVAILABLE when there is nothing to go back to. Published workflows are checked like a deploy: FN_DEPLOY_FUNCTION_IN_USE when a Function step calls a function the previous build does not have, FN_DEPLOY_WORKFLOWS_UNAVAILABLE (retry) when they cannot be read, FN_DEPLOY_STEP_WARNING warnings in the result. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "interval-ms",
      "no-wait",
      "timeout"
    ]
  },
  {
    "name": "logic function rules",
    "family": "logic",
    "summary": "Show the build and runtime rule values (names, limits, triggers).",
    "details": "GETs /api/fn/manage/rules. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic function run-schedule",
    "family": "logic",
    "summary": "Run one of a function's schedules now (Playground).",
    "positional": "<id>",
    "details": "POSTs /api/fn/manage/playground/schedule {functionId, index} (Function service, x-blocks-key = the project). Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "index"
    ]
  },
  {
    "name": "logic function runs get",
    "family": "logic",
    "summary": "Show one run with its error rows and logs.",
    "positional": "<request-id>",
    "details": "GETs /api/fn/manage/runs/<requestId>. FN_NOT_FOUND after the retention days. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic function runs list",
    "family": "logic",
    "summary": "List single runs, newest first (kept 7 days).",
    "details": "GETs /api/fn/manage/runs (--function, --status ok|error, --from/--to/--before ISO, --limit 1-200). Older days only as the daily summary (`stats --daily`). Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "before",
      "from",
      "function",
      "limit",
      "status",
      "to"
    ]
  },
  {
    "name": "logic function runs logs",
    "family": "logic",
    "summary": "Show the log lines of one request (last 15 minutes).",
    "positional": "<request-id>",
    "details": "GETs /api/fn/manage/runs/<requestId>/logs?after=<seq>; pass `next` as --after to get only newer lines. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "after"
    ]
  },
  {
    "name": "logic function secrets allow",
    "family": "logic",
    "summary": "Let functions read a secret with ctx.secrets.get.",
    "positional": "<name>",
    "details": "Adds the name to secretNames (PUT /logic/v4/functionapp/settings, read fresh and written with expectedVersion like `pause`) and shows its status. Create the secret itself with `blocks secrets`. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic function secrets list",
    "family": "logic",
    "summary": "List the secret names functions may read.",
    "details": "GETs /logic/v4/functionapp/settings (secretNames). Values stay in Blocks Secrets. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic function secrets remove",
    "family": "logic",
    "summary": "Stop functions reading a secret.",
    "positional": "<name>",
    "details": "Removes the name from secretNames. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic function send-action",
    "family": "logic",
    "summary": "Send a test Action to a function (Playground).",
    "positional": "<id>",
    "details": "POSTs /api/fn/manage/playground/action {functionId, action, payload} (Function service, x-blocks-key = the project): behaves like a real Action (Function switch must be on, only declared payload fields kept, sender = you, full inbox 503). Prints the request id. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "action",
      "payload"
    ]
  },
  {
    "name": "logic function set",
    "family": "logic",
    "summary": "Change a function's settings (read-merge-write).",
    "positional": "<id>",
    "details": "Reads .blocks/functions/<id>.json, changes only the flags given and writes it back via /logic/v4/functionapp/workspace/changes (OS validates it strictly at save). --visibility restricted (or private) on a function without access.resource creates its IAM permission (as `create`). --rate-limit/--body-limit 'default' removes the value. --invalid-token anonymous needs public. --visibility signed-in needs no permission. Not live until deploy. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "access-resource",
      "actions",
      "allow-impersonated-token",
      "body-limit",
      "clear-routes",
      "invalid-token",
      "name",
      "rate-limit",
      "route",
      "skip-middleware",
      "tags",
      "triggers",
      "visibility"
    ]
  },
  {
    "name": "logic function settings",
    "family": "logic",
    "summary": "Show a function's settings file.",
    "positional": "<id>",
    "details": "GETs /logic/v4/functionapp/workspace/file?path=.blocks/functions/<id>.json. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic function stats",
    "family": "logic",
    "summary": "Show calls, errors and timings per minute (or per day with --daily).",
    "details": "GETs /api/fn/manage/stats (at most 7 days, one point per minute) or /api/fn/manage/stats/daily (UTC days, one row per function per day, kept 365 days). Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "daily",
      "from",
      "function",
      "to"
    ]
  },
  {
    "name": "logic function status",
    "family": "logic",
    "summary": "Show the function app state, pods, last deploy, live commit and switches.",
    "details": "GETs /api/fn/manage/status (state running|sleeping|starting|paused|failed|none, pods, plan, last deploy, pause reason) and /logic/v4/functionapp/settings (live/previous commit, paused functions, switches). Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic function switches",
    "family": "logic",
    "summary": "Show or set the WebSockets and workflow-step switches.",
    "details": "No flags: shows them. --websockets on|off (off = FN_WEBSOCKETS_OFF), --workflow-step on|off (off = workflows cannot call functions): PUT /logic/v4/functionapp/settings. Mutating when a flag is given.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "websockets",
      "workflow-step"
    ]
  },
  {
    "name": "logic function types",
    "family": "logic",
    "summary": "Write the SDK type files (FnHandler, ctx.*) for local type checks.",
    "details": "GETs /api/fn/manage/sdk-types and writes functions.d.ts and globals.d.ts to --out (default <--dir>/.blocks-types, never pushed). The types come from the platform, never from this CLI.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "dir",
      "out"
    ]
  },
  {
    "name": "logic function url",
    "family": "logic",
    "summary": "Show a function's public URL and the headers callers send.",
    "positional": "<id|route/path>",
    "details": "Local: <console host>/api/fn/<id or route> (the instance console host, os.seliseblocks.com on SELISE cloud; BLOCKS_CLI_FUNCTIONS_URL or --api-url overrides it); x-blocks-key = the project; Bearer token for Private functions.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "path"
    ]
  },
  {
    "name": "logic proxy create",
    "family": "logic",
    "summary": "Create a logic proxy (simple flags or full --file body).",
    "details": "Mode A: --name, --upstream (absolute https://), --methods (CSV of GET,POST,PUT,PATCH,DELETE), optional --enabled/--disabled (default enabled), --requests-per-minute (1-100000; default 600 for a Public proxy, unlimited for a token one) and --timeout-seconds (1-30). Mode B: --file with a full ProxyCreateRequestDto (routes/headers/query/access/resilience/requestsPerMinute/…). Modes are mutually exclusive. POSTs /logic/v4/Proxies, then GETs the new proxy and prints the full ProxyDetailDto (including server-derived slug). Surfaces PROXY_SLUG_CONFLICT and PROXY_VALIDATION verbatim. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "disabled",
      "enabled",
      "file",
      "methods",
      "name",
      "requests-per-minute",
      "timeout-seconds",
      "upstream"
    ]
  },
  {
    "name": "logic proxy delete",
    "family": "logic",
    "summary": "Hard-delete a logic proxy.",
    "positional": "<proxy-id>",
    "details": "DELETEs /logic/v4/Proxies/{id}. Requires --yes (or interactive confirmation). Reports {itemId, deleted:true}. Server retains version history and execution logs. Errors: proxy_not_found. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic proxy disable",
    "family": "logic",
    "summary": "Disable a logic proxy via PATCH (Enabled=false).",
    "positional": "<proxy-id>",
    "details": "PATCHes /logic/v4/Proxies/{id} with {ItemId, Enabled:false}. Does not change any other field. Reports {itemId, enabled:false}. Errors: proxy_not_found. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic proxy enable",
    "family": "logic",
    "summary": "Enable a logic proxy via PATCH (Enabled=true).",
    "positional": "<proxy-id>",
    "details": "PATCHes /logic/v4/Proxies/{id} with {ItemId, Enabled:true}. Does not change any other field. Reports {itemId, enabled:true}. Errors: proxy_not_found. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic proxy execution",
    "family": "logic",
    "summary": "Fetch one proxy execution detail.",
    "positional": "<proxy-id> <execution-id>",
    "details": "GETs /logic/v4/Proxies/{id}/executions/{executionId}. Returns ProxyExecutionDetailDto verbatim, or {\"data\":null} (exit 0) for unknown/mismatched/foreign ids — never a 404. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic proxy executions",
    "family": "logic",
    "summary": "List recent proxy executions (rolling 24h window).",
    "positional": "<proxy-id>",
    "details": "GETs /logic/v4/Proxies/{id}/executions. --status-class all|2xx|4xx|5xx (default all). --after-id live-tails (ignores --page). --as-of pins the window across pages (echo asOfUtc). Page 0-based; page-size default 25. Errors: PROXY_NOT_FOUND, PROXY_VALIDATION. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "after-id",
      "as-of",
      "page",
      "page-size",
      "status-class"
    ]
  },
  {
    "name": "logic proxy get",
    "family": "logic",
    "summary": "Fetch one proxy from /logic/v4/Proxies/{id}.",
    "positional": "<proxy-id>",
    "details": "Returns the API response verbatim. Unknown or foreign ids return {\"data\":null} with exit 0 (matching the API contract), not an error. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic proxy list",
    "family": "logic",
    "summary": "List Proxies from Blocks OS (Logic area) /logic/v4/Proxies.",
    "details": "GETs /logic/v4/Proxies with Search, optional IsActive (--active/--inactive), Page (0-based, default 0), PageSize (1-200, default 20). Returns the API response verbatim (items + totalCount). Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "active",
      "inactive",
      "page",
      "page-size",
      "search"
    ]
  },
  {
    "name": "logic proxy openapi-preview",
    "family": "logic",
    "summary": "Preview the proxy routes an OpenAPI 3 document would produce (read-only).",
    "details": "POSTs /logic/v4/Proxies/openapi/preview with exactly one of --spec-file (read locally, sent as specJson, max 5 MB) or --spec-url (absolute http(s) URL the server fetches; redirects and private addresses are refused). Returns {baseUrl, operations[{operationId, method, path, summary, queryParameters, headerParameters, securityHeaders, alreadyExists}], errors, warnings}. --proxy-id flags operations that proxy already routes (alreadyExists). Writes nothing: copy the chosen operations into `routes` of a `logic proxy create|update --file` body. A document with no usable operations is PROXY_VALIDATION with the reasons. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "proxy-id",
      "spec-file",
      "spec-url"
    ]
  },
  {
    "name": "logic proxy overview",
    "family": "logic",
    "summary": "Proxy metrics overview (rolling 24h / all-time).",
    "positional": "<proxy-id>",
    "details": "GETs /logic/v4/Proxies/{id}/overview and returns ProxyOverviewDto verbatim (calls24h, avgLatencyMs, errorRatePct, …). Errors: PROXY_NOT_FOUND only when the proxy is unknown AND has no execution rows. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "logic proxy revert",
    "family": "logic",
    "summary": "Revert a proxy to a prior version.",
    "positional": "<proxy-id> <version-id>",
    "details": "POSTs /logic/v4/Proxies/{id}/versions/{versionId}/revert. Reports {itemId, revertedTo}. History is append-only (a Revert row is recorded). Errors: PROXY_NOT_FOUND, PROXY_VERSION_NOT_FOUND, PROXY_DELETED, PROXY_REVERT_CONFLICT, PROXY_VERSION_NOT_REVERTABLE. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic proxy test",
    "family": "logic",
    "summary": "Test a saved proxy or an unsaved draft against upstream without writing logs.",
    "positional": "<proxy-id>",
    "details": "Exactly one of a positional proxy id or --draft-file (create-shaped JSON). Requires --method. Optional --path-suffix, --query, --body, --content-type. POSTs /logic/v4/Proxies/test and returns ProxyTestResponseDto verbatim. Creates no ProxyExecutions row and mutates nothing. Errors: PROXY_VALIDATION (client-side for both/neither target; server-side for bad method etc.).",
    "scope": "project",
    "mutating": false,
    "flags": [
      "body",
      "content-type",
      "draft-file",
      "method",
      "path-suffix",
      "query"
    ]
  },
  {
    "name": "logic proxy update",
    "family": "logic",
    "summary": "Update a logic proxy with read-before-write merge (or full --file replace).",
    "positional": "<proxy-id>",
    "details": "Mode A: any subset of --name/--upstream/--methods/--requests-per-minute (n or 'default')/--timeout-seconds — CLI GETs the current ProxyDetailDto, merges only the supplied fields, and PUTs the complete body. PUT is a full replace that resets omitted access, resilience and requestsPerMinute to defaults, so all three are carried over (a --timeout-seconds change keeps the stored retry/breaker). Sends expectedVersion = the read currentVersion, so a change made in between is refused with PROXY_VERSION_CONFLICT (409) instead of overwritten. Mode B: --file supplies the full replacement body (omitted fields reset). Enabled and Slug are never sent (PATCH-only / immutable). Follow-up GET prints the stored detail. Errors: proxy_not_found (no PUT), PROXY_VALIDATION, PROXY_VERSION_CONFLICT. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "file",
      "methods",
      "name",
      "requests-per-minute",
      "timeout-seconds",
      "upstream"
    ]
  },
  {
    "name": "logic proxy versions",
    "family": "logic",
    "summary": "List a proxy's version history (newest first).",
    "positional": "<proxy-id>",
    "details": "GETs /logic/v4/Proxies/{id}/versions with Page (0-based) and PageSize (default 50). Returns ProxyVersionDto rows + totalCount verbatim. Works for proxies that were later deleted. Errors: PROXY_NOT_FOUND when the id never existed for this tenant. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "page",
      "page-size"
    ]
  },
  {
    "name": "logic scheduler create",
    "family": "logic",
    "summary": "Create a cron-triggered webhook schedule in Blocks OS (Logic area).",
    "details": "Requires --name, --cron (5-field), --url (absolute), or supply the full body via --file. Optional --method (default POST), repeatable --header key=value, --payload, --signing-secret (sent, never echoed), --description, --start-date, --end-date. POSTs Scheduler/CreateSchedule. Reports {itemId,name,cronExpression,isActive:true}. Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "cron",
      "description",
      "end-date",
      "file",
      "header",
      "method",
      "name",
      "payload",
      "signing-secret",
      "start-date",
      "url"
    ]
  },
  {
    "name": "logic scheduler delete",
    "family": "logic",
    "summary": "Delete a logic schedule.",
    "positional": "<schedule-id>",
    "details": "Confirms the schedule exists via GetSchedules, then POSTs Scheduler/DeleteSchedule. Requires --yes. Reports {itemId, deleted:true}. Errors: scheduler_not_found. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "logic scheduler list",
    "family": "logic",
    "summary": "List logic schedules from Scheduler/GetSchedules.",
    "details": "POSTs {SearchKey (--search, or \"\" when omitted), PageNumber (0-based), PageSize (default 10)} to GetSchedules and returns the response with signingSecret fields stripped. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "page",
      "page-size",
      "search"
    ]
  },
  {
    "name": "logic scheduler update",
    "family": "logic",
    "summary": "Update a schedule with read-before-write merge.",
    "positional": "<schedule-id>",
    "details": "Lists schedules and filters by id (no GetById), merges supplied flags (or --file body), POSTs Scheduler/UpdateSchedule. --active/--inactive toggles IsActive. Errors: scheduler_not_found (no Update call). Mutating unless --dry-run.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "active",
      "cron",
      "description",
      "end-date",
      "file",
      "header",
      "inactive",
      "method",
      "name",
      "payload",
      "signing-secret",
      "start-date",
      "url"
    ]
  },
  {
    "name": "logic workflow delete",
    "family": "logic",
    "summary": "Delete a workflow.",
    "positional": "<id>",
    "details": "Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "logic workflow export",
    "family": "logic",
    "summary": "Export one workflow (by id) or all (--all) to portable JSON files.",
    "details": "Writes files that 'logic workflow import' can consume. Secrets in node parameters (client secrets, the x-blocks-key header) are stripped to __REDACTED__ unless --include-secrets is passed. --out <path> sets the file for a single export; --out-dir <dir> sets the directory; the default is blocks/workflows/. Read-only on the server; writes local files.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "all",
      "id",
      "include-secrets",
      "out",
      "out-dir",
      "page-size"
    ]
  },
  {
    "name": "logic workflow get",
    "family": "logic",
    "summary": "Read one workflow, including its full node/edge graph.",
    "positional": "<id>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "logic workflow import",
    "family": "logic",
    "summary": "Import an exported workflow file into the selected project.",
    "details": "Reads a workflow export (--file <path.json>), assigns fresh node ids, rewrites edges, and re-points tenant-scoped keys (dataAction/dataGateway/sendMail) at this project. Upserts by name -- never trusts the file's id -- using Update when a workflow of the same name exists, otherwise an empty Create followed by an Update of the nodes and edges (Workflow/Create rejects node parameters; a failed Update deletes the empty workflow). --publish activates it afterwards; --project-slug <slug> updates projectShortKey references; --name overrides the imported name. Warns about dropped nodes/edges and any __REDACTED__ secret placeholders that must be filled before the workflow will run. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "file",
      "name",
      "project-slug",
      "publish"
    ]
  },
  {
    "name": "logic workflow list",
    "family": "logic",
    "summary": "List workflows in the selected project.",
    "details": "Filter by name with --search and by state with --is-published; page with --page-number (1-based) and --page-size. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "is-published",
      "page-number",
      "page-size",
      "search"
    ]
  },
  {
    "name": "logic workflow publish",
    "family": "logic",
    "summary": "Publish a new version, activating the workflow.",
    "positional": "<id>",
    "details": "This is what makes a workflow run: its webhook becomes reachable and schedule triggers are registered. A created or imported workflow stays inactive until published. --name defaults to the workflow's current name; --description is optional. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "description",
      "id",
      "name"
    ]
  },
  {
    "name": "logic workflow save",
    "family": "logic",
    "summary": "Create or update a workflow from a JSON payload.",
    "details": "Low-level. Provide the graph with --file <path.json> or --body '<json>'. Omit --item-id to create, pass it to update (PUT). A create with nodes is sent as an empty Create (POST) followed by an Update (PUT) of the nodes and edges, because Workflow/Create rejects node parameters; if the Update fails the empty workflow is deleted, and --dry-run shows both requests. To turn an exported file into a live workflow with id remapping and tenant rewrite, use 'logic workflow import' instead. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "description",
      "file",
      "item-id",
      "name"
    ]
  },
  {
    "name": "logic workflow unpublish",
    "family": "logic",
    "summary": "Take a workflow out of service.",
    "positional": "<id>",
    "details": "Stops the webhook and removes schedule triggers; the workflow and its draft are kept. Re-publish to reactivate. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "login",
    "family": "login",
    "summary": "Device-code login.",
    "details": "Prints a verification URL and user code, opens the browser to the verification page when possible so you only need to click approve, then polls until the device is authorized; bootstraps a missing named profile without importing credentials, stores account access and refresh tokens, and makes that account active. If a project was previously selected, re-impersonates it automatically; otherwise lists projects and prompts you to run 'blocks use <tenantId>'. The account is created on, and bound to, the resolved instance (--instance, BLOCKS_CLI_INSTANCE, the blocks.json pin, the account's instance, the active instance, selise-cloud), which becomes the active instance; an existing account bound to another instance fails with account_instance_mismatch.",
    "scope": "local",
    "mutating": false,
    "flags": [
      "strict-version"
    ]
  },
  {
    "name": "logout",
    "family": "logout",
    "summary": "Revoke the current refresh token when possible and remove local session data.",
    "scope": "local",
    "mutating": false,
    "flags": []
  },
  {
    "name": "mail config delete",
    "family": "mail",
    "summary": "Delete a mail configuration.",
    "positional": "<configurationId>",
    "details": "Before the prompt, reads how many templates still name the configuration (blocks-os::mail::gets) and names a nonzero count in the prompt; the output gains templateCount. The count only informs and never blocks the delete; when it cannot be read the delete runs as before. --dry-run stays offline. Needs blocks-os::mail::delete.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "mail config duplicate",
    "family": "mail",
    "summary": "Copy an existing mail configuration into a new one.",
    "positional": "<configurationId>",
    "details": "An office365-smtp source needs --client-secret for the copy: a duplicate never shares the source's secret.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "client-secret",
      "id"
    ]
  },
  {
    "name": "mail config get",
    "family": "mail",
    "summary": "Read one mail configuration by name.",
    "positional": "<name>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "name"
    ]
  },
  {
    "name": "mail config list",
    "family": "mail",
    "summary": "List SMTP/inbound mail configurations for the selected project.",
    "details": "--organization-id <id> lists that IAM organization's configurations plus the Default organization's, which every organization shares; --organization-id default lists the Default organization's only; omitted lists every configuration. Organization ids come from `blocks iam organizations list`. Needs blocks-os::mail::gets.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "organization-id"
    ]
  },
  {
    "name": "mail config save",
    "family": "mail",
    "summary": "Create or update an SMTP / inbound mail server configuration.",
    "details": "Upsert: omit --configuration-id to create; pass it to update. --provider takes amazon-ses, zoho or office365-smtp (or the raw number); --security-mode takes legacy, none, starttls or ssl-on-connect. office365-smtp is outbound-only OAuth: pass --entra-tenant-id (the Microsoft Entra tenant, not the Blocks one), --client-id, --client-secret and --mailbox-address, and no --account-password; the server fixes host, port and TLS. The client secret goes to Blocks Secrets and is never returned; omit it on an update to keep the stored one. Provider and direction cannot change on an existing configuration. --account-password and --client-secret are redacted from dry-run output. --organization-id puts a new configuration in that IAM organization; omitted, it goes to the Default organization. An update keeps its organization: leave the flag out (the server refuses a different one). --organization-default (or --organization-default=false) sets or clears the organization's default outbound configuration; omitted, the stored mark is kept. It is refused on an inbound configuration (inbound_organization_default) before anything is sent. Organization ids come from `blocks iam organizations list`. Needs blocks-os::mail::save.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "account-password",
      "body",
      "client-id",
      "client-secret",
      "configuration-id",
      "enable-ssl",
      "entra-tenant-id",
      "file",
      "host",
      "inbound",
      "mailbox-address",
      "name",
      "organization-default",
      "organization-id",
      "port",
      "sender-address",
      "sender-name",
      "sender-username"
    ]
  },
  {
    "name": "mail config usage",
    "family": "mail",
    "summary": "Show how many mail templates name a mail configuration.",
    "positional": "<configurationId>",
    "details": "Pass the id as an argument or with --id. Prints `<N> template(s) use mail configuration '<id>'.`; --json prints the server response {isSuccess, templateCount}. An unknown id fails with mail_configuration_not_found. Counts templates across all organizations. Read-only. Needs blocks-os::mail::gets.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "mail mailbox get",
    "family": "mail",
    "summary": "Read one mailbox message by id.",
    "positional": "<messageId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "mail mailbox list",
    "family": "mail",
    "summary": "List mailbox messages.",
    "details": "Filters are date, status, search and direction only; there is no --configuration-id.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "end-date",
      "inbound",
      "page-number",
      "page-size",
      "search",
      "start-date",
      "status"
    ]
  },
  {
    "name": "mail send",
    "family": "mail",
    "summary": "Send an email through the tenant's default mail configuration (/logic/v4/Mail/Send).",
    "details": "--project-key defaults to the selected project.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "attachments",
      "bcc",
      "body",
      "body-data-context",
      "cc",
      "file",
      "language",
      "project-key",
      "purpose",
      "reply-to",
      "send-phone-number-as-email",
      "subject-data-context",
      "to"
    ]
  },
  {
    "name": "mail sendtoany",
    "family": "mail",
    "summary": "Same as mail send but via /logic/v4/Mail/SendToAny, which lets the mail provider route the send (e.g.",
    "positional": "[same flags as mail send, plus",
    "details": "mark it --is-test-mail).",
    "scope": "project",
    "mutating": true,
    "flags": [
      "attachments",
      "bcc",
      "body",
      "body-data-context",
      "cc",
      "file",
      "is-test-mail",
      "language",
      "project-key",
      "purpose",
      "reply-to",
      "send-phone-number-as-email",
      "subject-data-context",
      "to"
    ]
  },
  {
    "name": "mail template clone",
    "family": "mail",
    "summary": "Copy a mail template into a new one.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "configuration-id",
      "id",
      "language",
      "name",
      "subject"
    ]
  },
  {
    "name": "mail template delete",
    "family": "mail",
    "summary": "Delete a mail template.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "mail template get",
    "family": "mail",
    "summary": "Read one mail template by itemId.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "mail template list",
    "family": "mail",
    "summary": "List mail templates, optionally filtered by configuration.",
    "details": "--organization-id <id> lists that IAM organization's templates; omitted (or default), the server lists the Default organization's templates only. Organization ids come from `blocks iam organizations list`. Needs blocks-os::mail-template::gets.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "configuration-id",
      "language",
      "organization-id",
      "page-number",
      "page-size",
      "search",
      "sort-by",
      "sort-desc"
    ]
  },
  {
    "name": "mail template save",
    "family": "mail",
    "summary": "Create or update a mail template for one language.",
    "details": "Upsert: omit --item-id to create; pass it to update. --organization-id puts a new template in that IAM organization; omitted, it goes to the Default organization. An update keeps its organization (the server refuses a different one). Organization ids come from `blocks iam organizations list`. Needs blocks-os::mail-template::save.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "configuration-id",
      "file",
      "image-id",
      "image-url",
      "item-id",
      "json-content",
      "language",
      "name",
      "organization-id",
      "subject",
      "template-body"
    ]
  },
  {
    "name": "mfa backup-codes generate",
    "family": "mfa",
    "summary": "Mint a fresh set of MFA backup codes, invalidating existing ones.",
    "details": "Shown once.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "mfa backup-codes list",
    "family": "mfa",
    "summary": "Returns { remaining: <count> } only -- the codes themselves are shown once, at generate.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "mfa backup-codes use",
    "family": "mfa",
    "summary": "Consume one MFA backup code.",
    "positional": "<userId> <code>",
    "details": "Anonymous endpoint, hence the explicit userId.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "code",
      "user-id"
    ]
  },
  {
    "name": "mfa config get",
    "family": "mfa",
    "summary": "Read the tenant's MFA policy.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "mfa config save",
    "family": "mfa",
    "summary": "Save the tenant's MFA policy.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "allow-backup-codes",
      "allow-user-opt-out",
      "backup-codes-count",
      "body",
      "enable",
      "exempt-roles",
      "file",
      "require-for-all-users",
      "required-roles",
      "user-mfa-type"
    ]
  },
  {
    "name": "mfa disable",
    "family": "mfa",
    "summary": "Disable MFA for the impersonated user.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "mfa generate",
    "family": "mfa",
    "summary": "Send an OTP challenge; returns an mfaId to pass to resend/verify.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "mfa-type",
      "send-phone-number-as-email-domain"
    ]
  },
  {
    "name": "mfa method set",
    "family": "mfa",
    "summary": "Switch the impersonated user's active MFA method.",
    "details": "IAM only branches on 1 (TOTP) and 2 (Email) here -- any other value falls through to its disable path and turns the user's MFA off. Use 'blocks mfa disable' when that is what you mean.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "mfa-type"
    ]
  },
  {
    "name": "mfa resend",
    "family": "mfa",
    "summary": "Re-send a pending OTP challenge for an existing mfaId.",
    "positional": "<mfaId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "mfa-id",
      "send-phone-number-as-email-domain"
    ]
  },
  {
    "name": "mfa totp enable",
    "family": "mfa",
    "summary": "Composed enrollment: totp setup -> (scan the printed QR/secret, enter the code -- interactively prompted if --code is omitted) -> totp...",
    "details": "Composed enrollment: totp setup -> (scan the printed QR/secret, enter the code -- interactively prompted if --code is omitted) -> totp verify-setup -> method set --mfa-type <n> -> backup-codes generate. One sitting, one confirmation. Non-interactive callers must pass --code or receive interactive_input_required. --mfa-type is required and not defaulted: pass IAM UserMfaType 1 for TOTP (the same value plain mfa method set expects). Stops with totp_unavailable when IAM cannot read the TOTP secret store; retry later.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "code",
      "mfa-type"
    ]
  },
  {
    "name": "mfa totp setup",
    "family": "mfa",
    "summary": "Start TOTP enrollment for the impersonated user.",
    "details": "Fails with totp_unavailable when IAM cannot read the TOTP secret store; retry later.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "mfa totp verify-setup",
    "family": "mfa",
    "summary": "Confirm TOTP enrollment.",
    "positional": "<code>",
    "details": "May fail with totp_unavailable when IAM cannot read the TOTP secret store; retry later.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "code"
    ]
  },
  {
    "name": "mfa verify",
    "family": "mfa",
    "summary": "Verify an OTP or step-up challenge.",
    "positional": "<mfaId> <code>",
    "details": "--auth-type is the UserMfaType that issued it. Fails with totp_unavailable when IAM cannot read the TOTP secret store; retry later.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "auth-type",
      "code",
      "from-token-call",
      "mfa-id"
    ]
  },
  {
    "name": "new web",
    "family": "new",
    "summary": "Create a Vite React starter app that talks to Blocks exclusively through @seliseblocks/client (a single createBlocksClient() instance) using the...",
    "positional": "<name>",
    "details": "Create a Vite React starter app that talks to Blocks exclusively through @seliseblocks/client (a single createBlocksClient() instance) using the SDK hosted IdP flow: blocksClient.auth.idp.redirectToProvider() on login click and blocksClient.auth.idp.callback() on /login/callback. Includes route guards (signed in only when IAM's auth/me answers 2xx with claims; any other answer or a network error means signed out, and a refused callback shows its error instead of navigating), auto-refresh through auth.oidc.refreshToken(), live auth/iam/localization SDK examples, a Profile landing page, environment config, and safe .gitignore defaults. Uses the selected project (see 'use') unless --x-blocks-key overrides it. --app-domain and --client-id are resolved from the project when omitted: if the project has one domain it's used automatically, otherwise you're prompted to choose; the OIDC client is picked from a list of the project's existing clients, or you can create a minimal one (display name + redirect URI, active, registered as a Blocks OIDC identity provider) on the spot, or skip and register one later from the portal or 'auth oidc-clients save'. Non-interactive callers must provide --app-domain and --client-id or receive interactive_input_required. When a client id resolves, the command checks AuthController and may enable OIDC login. In non-interactive runs, pass --yes only after approving that possible tenant mutation; failure stops before scaffold files are written. --dry-run only reads: it prints the plan (target directory and whether it exists, the AuthController fields that would change, the OIDC client, the selection and blocks.json updates) and writes no files and changes nothing on the tenant. --client-id must be one of the project's OIDC clients, otherwise oidc_client_not_found. If --blocks-api-url is omitted, it is derived from the app domain: https://blocksapi.<registrable-domain> (for example, app domain https://dqrsf.slsblx.com uses https://blocksapi.slsblx.com). Pass a different Data/IAM/Localization/OS gateway URL explicitly only if your project uses a non-default one. --oidc-url defaults to https://iam.seliseblocks.com.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "app-domain",
      "blocks-api-url",
      "client-id",
      "dev-port",
      "oidc-url",
      "x-blocks-key"
    ]
  },
  {
    "name": "notification delete",
    "family": "notification",
    "summary": "Delete a notification channel configuration.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "notification get",
    "family": "notification",
    "summary": "Read one notification channel configuration.",
    "positional": "<itemId>",
    "scope": "project",
    "mutating": false,
    "flags": [
      "id"
    ]
  },
  {
    "name": "notification list",
    "family": "notification",
    "summary": "List notification channel configurations.",
    "details": "--page is 1-based (default 1) and --page-size defaults to 20; the service pages from 0, which the CLI converts. Answers {configurations, totalCount}. The `name` of a configuration is what `notifier notify --configuration-name` takes. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "filter",
      "page",
      "page-size",
      "sort-by",
      "sort-desc"
    ]
  },
  {
    "name": "notification save",
    "family": "notification",
    "summary": "Pass --update when saving over an existing notification configuration.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "channel",
      "enable-persistence",
      "file",
      "name",
      "notify-method",
      "type",
      "update"
    ]
  },
  {
    "name": "notifier list",
    "family": "notifier",
    "summary": "List the signed-in user's notifications (GetNotifications).",
    "details": "Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "filter",
      "page",
      "page-size",
      "sort-by",
      "sort-desc",
      "unread-only"
    ]
  },
  {
    "name": "notifier mark-all-read",
    "family": "notifier",
    "summary": "Mark every notification as read for the caller.",
    "scope": "project",
    "mutating": true,
    "flags": []
  },
  {
    "name": "notifier mark-read",
    "family": "notifier",
    "summary": "Mark one notification as read.",
    "positional": "<id>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "id"
    ]
  },
  {
    "name": "notifier notify",
    "family": "notifier",
    "summary": "Push a notification to specific users/roles, or everyone matching a subscription filter.",
    "details": "Target with at least one of --user-ids/--roles/--organization-ids/--subscription-filters, and pass the content as --denormalized-payload; both are checked before sending. --configuration-name is the `name` of one of the project's notification configurations (`blocks notification list`); when omitted and the project has exactly one, that one is used (the dry-run says so), otherwise the command asks for it. connectionId/responseKey/responseValue, which the service requires but a server-side send has no use for, default to server/notification/notification. Needs blocks-logic::notifier::send on your role (401 otherwise: permission_required). Blocks OS (Logic area) resolves configurations in the root project for the CLI's project session, so a project's own configuration fails with notify_impersonation_unsupported until that is fixed server-side; send from the app with the SDK meanwhile. Errors: notify_target_required, notify_payload_required, notification_configuration_required, notification_configuration_not_found, notify_impersonation_unsupported, permission_required.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "configuration-name",
      "connection-id",
      "content-available",
      "denormalized-payload",
      "file",
      "organization-ids",
      "response-key",
      "response-value",
      "roles",
      "save-denormalized-payload-as-object",
      "subscription-filters",
      "user-ids"
    ]
  },
  {
    "name": "notifier unread",
    "family": "notifier",
    "summary": "Read unread notifications matching a subscription filter.",
    "details": "Sent as query parameters even though swagger documents this endpoint as GET with a JSON body -- the Fetch spec forbids a body on GET. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "action-name",
      "context",
      "order-by",
      "user-id",
      "value"
    ]
  },
  {
    "name": "projects create",
    "family": "projects",
    "summary": "Create a new Blocks project via /os/v4/Project/Create using the account token (no project needs to be selected yet).",
    "positional": "<name>",
    "details": "Creates exactly one application, always in the 'dev' environment -- environment, domain, cookie domain, and production flag are fixed and not configurable here; the domain sent is a placeholder the platform discards and replaces with the one it assigns. Confirms first because it accepts the Blocks terms on your behalf. Refuses a name already used by another project unless --allow-duplicate-name is passed. Verifies the result against Project/Gets and prints the new tenantId, tenantGroupId, and assigned domain. Does not select the project -- run 'blocks use <tenantId>' next. If the account is in project mode, temporarily stops that session for the account-level create call and restores it afterward.",
    "scope": "account",
    "mutating": true,
    "flags": [
      "allow-duplicate-name",
      "name"
    ]
  },
  {
    "name": "projects get",
    "family": "projects",
    "summary": "Read one project from Project/Gets.",
    "positional": "[tenantId]",
    "details": "Uses selected project when tenantId is omitted. Pass --deployment to also include the environment, tenantGroupId, and linked repo assets (from Project/GetAsset) that 'release deploy' uses to resolve its target. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "deployment"
    ]
  },
  {
    "name": "projects list",
    "family": "projects",
    "summary": "List accessible Blocks projects via /os/v4/Project/Gets.",
    "details": "Uses the impersonated project session when a project is selected, otherwise the account token. Read-only.",
    "scope": "local",
    "mutating": false,
    "flags": []
  },
  {
    "name": "pull",
    "family": "pull",
    "summary": "Write a read-only snapshot of the project's IAM, auth, mail, storage, release and logic setup into blocks/<service>/.",
    "details": "Read-only on the server; overwrites the snapshot files locally. Each file is {\"_meta\": {tenantId, pulledAt, cliVersion, readOnly, secretsRedacted, service}, \"data\": ...}. --only limits it to some services. Secret fields are redacted to *** unless --include-secrets. Refuses a --project other than the workspace's own unless --force. A failing service is listed under 'failed' with a non-zero exit; the others are still written. Change state with each service's own commands, then pull again.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "force",
      "include-secrets",
      "only"
    ]
  },
  {
    "name": "release builds list",
    "family": "release",
    "summary": "Paged builds of one repository, addressed by name or id.",
    "positional": "[repo]",
    "details": "Resolves the repo from Build/repos-list: explicit name or id wins, else the single registered repo; multiple repos with no selector fail with repo_ambiguous listing the candidates (never an interactive prompt). --branch filters, --page (1-based) and --page-size (default 30) page through Build/repo-details, and totalCount travels with each page. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "branch",
      "page",
      "page-size",
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "release deploy",
    "family": "release",
    "summary": "Deploy the selected project's environment (Build/manual), optionally syncing secrets and setting the domain first.",
    "details": "Resolves the repo from --repo (name or id via Build/repos-list) or, when omitted, in order: (1) this workspace's blocks.json repo binding matched against Build/repos-list on the environment's branch, (2) the single Build/repos-list entry whose branch is the environment's branch, (3) the project's linked OS assets (Project/GetAsset) as a legacy fallback. Labels the choice as repoSource: explicit | workspace-binding | repos-list-match | project-asset. Aborts with repo_ambiguous when multiple env-branch matches exist and none is the workspace binding; repo_not_linked when nothing matches (nextStep suggests git init/connect or --repo). Aborts if the connected branch isn't the environment's branch (the environment name, except prod which deploys from main). --with-secrets <dotenvFile> first runs release secrets sync for that file and folds its summary into the final document as secretsSync; --domain also sets the custom deployment domain before deploying. --wait polls the build's status FIELD until a server terminal value (Succeeded/Failed/Cancelled/...; or --timeout elapses, default 900s); --follow implies --wait and streams build events to stderr. All progress goes to stderr, so --json stdout stays one parseable verdict document ({buildId, status, verdict, build, repoSource}). Mutating; no artifact upload is performed by this CLI.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "domain",
      "follow",
      "poll-interval",
      "register-callback",
      "repo",
      "timeout",
      "wait",
      "with-secrets"
    ]
  },
  {
    "name": "release domain set",
    "family": "release",
    "summary": "Set a repo's custom deployment domain (Build/repo-update).",
    "positional": "<domain>",
    "details": "Resolves the repo from --repo (name or id) or the single registered repo. Uses the project's environment as projectEnv. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "domain",
      "register-callback",
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "release git branches",
    "family": "release",
    "summary": "List branches of one source repository of the connected account.",
    "positional": "<owner/repo>",
    "details": "--provider defaults to github, the only active provider. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "provider",
      "source-repo"
    ]
  },
  {
    "name": "release git repos",
    "family": "release",
    "summary": "Browse repositories of the connected source-control account.",
    "details": "--provider names the VCS and defaults to github -- the only provider active in blocks-release today; anything else fails with provider_not_supported (no rename needed when more providers go live). --search filters; --page (1-based) and --page-size (default 30) page. Requires the GitHub account to be connected from the Blocks portal. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "page",
      "page-size",
      "provider",
      "search"
    ]
  },
  {
    "name": "release logs",
    "family": "release",
    "summary": "Print a build's stored pipeline events (Clone/Build/Deploy/Sast/Sca stages).",
    "positional": "<buildId>",
    "details": "Events come from GET Build (no extra endpoint). --group filters to one stage. --follow keeps polling and streaming new events until the build's status field is terminal; in --json mode streamed lines go to stderr and stdout ends with one {buildId, events, status, verdict} document. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "build-id",
      "follow",
      "group",
      "poll-interval",
      "timeout"
    ]
  },
  {
    "name": "release monitor list",
    "family": "release",
    "summary": "Monitoring/alerting entries for one deployed repo.",
    "details": "Resolves the repo from --repo/--repo-id or the single registered repo. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "release repo get",
    "family": "release",
    "summary": "One registered repo's details plus its most recent builds, addressed by name or id.",
    "positional": "<repo>",
    "details": "Output is {repo, recentBuilds (up to 5), totalBuilds}. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "release reports get",
    "family": "release",
    "summary": "Security scan report for one build: SAST (SonarQube), SCA (Dependency-Track), or DAST.",
    "positional": "<buildId>",
    "details": "--type is required and must be one of the server's report types: sast (SonarQube), sca-container (Dependency-Track, container image), sca-libraries (Dependency-Track, library manifests), or dast. Anything else fails with invalid_report_type before any request. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "build-id",
      "type"
    ]
  },
  {
    "name": "release repos list",
    "family": "release",
    "summary": "List the repositories registered in blocks-release for the selected project.",
    "details": "Compact mapped rows: repoId, name, branch, deploymentType, lastDeploymentStatus, lastDeploymentDate, url (custom over default), namespace, repoUrl. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "release secrets audit",
    "family": "release",
    "summary": "Audit trail of a repo's secret set (saves, locks, audited value reads).",
    "details": "Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "release secrets delete",
    "family": "release",
    "summary": "Soft-delete a repo's WHOLE secret set (recoverable with release secrets restore).",
    "details": "The vault value is retained server-side, so restore undoes this. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "release secrets list",
    "family": "release",
    "summary": "Secret-set metadata for one repo (RepoSecret/get).",
    "details": "Metadata only -- the server never returns key names or values on this endpoint. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "release secrets lock",
    "family": "release",
    "summary": "Lock a repo's secret set against changes.",
    "details": "Resolves the repo from --repo/--repo-id or the single registered repo. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "release secrets restore",
    "family": "release",
    "summary": "Restore a repo's soft-deleted secret set.",
    "details": "Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "release secrets sync",
    "family": "release",
    "summary": "Bulk env-var upsert into a repo's secret set from a dotenv file.",
    "details": "The server stores ONE whole secret set per repo (RepoSecret/save replaces the set), so merge mode reads the current set first -- an audited read, same as the portal's reveal -- and merges the file over it; nothing is ever removed without --prune, which makes the file the entire set and lists the removed key names in the plan. Only the server's not-found answer (no set yet) starts from empty; any other read failure aborts with secrets_read_failed before saving, so a transient error can never wipe the set. --file defaults to .env; --repo/--repo-id picks the repo (auto when only one is registered). Output and --dry-run show key NAMES and counts only -- values are never displayed. A no-change run reports upToDate without calling save. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "file",
      "prune",
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "release secrets unlock",
    "family": "release",
    "summary": "Unlock a repo's secret set.",
    "details": "Resolves the repo from --repo/--repo-id or the single registered repo. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "release settings list",
    "family": "release",
    "summary": "Hosting providers, regions, and machine configs valid for 'release setup'.",
    "details": "Mapped from Build/settings: providers with nested regions and machineConfigs (ids plus names/specs), so setup flags can be chosen in one read. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "release setup",
    "family": "release",
    "summary": "First-time deploy of a registered repo (Build/run-build): creates the deployment namespace and push webhook.",
    "positional": "[repo]",
    "details": "Replaces the portal's Configure Deployment modal. Resolves the repo by name or id (auto-picked when only one is registered) and --hosting-provider/--region/--machine-config by name or id against Build/settings; all three are optional (server defaults apply). Refuses when the repo's linked branch isn't the environment's branch (the environment name, except prod which deploys from main). --wait/--follow behave as in release deploy. Re-deploys of an already-configured repo belong to 'release deploy'. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "follow",
      "hosting-provider",
      "machine-config",
      "poll-interval",
      "region",
      "register-callback",
      "repo",
      "repo-id",
      "timeout",
      "wait"
    ]
  },
  {
    "name": "release status",
    "family": "release",
    "summary": "Read one build's status plus a stable verdict (succeeded/failed/running) derived from the status field.",
    "positional": "<buildId>",
    "details": "Output is {buildId, status, verdict, build}. --wait polls the status field until a server terminal value (progress on stderr); --follow implies --wait and also streams build events to stderr. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "build-id",
      "follow",
      "poll-interval",
      "timeout",
      "wait"
    ]
  },
  {
    "name": "release teardown",
    "family": "release",
    "summary": "DELETE a repo's live deployment: cancels in-flight builds and deletes the Kubernetes namespace.",
    "positional": "<repo>",
    "details": "Destructive and not undoable, so the repo must be named EXPLICITLY (name or id) -- there is deliberately no fall-back to 'the only repo'. The confirmation states the namespace and served URL being destroyed; --dry-run prints the target first. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "repo",
      "repo-id"
    ]
  },
  {
    "name": "secrets access",
    "family": "secrets",
    "summary": "Set which users and roles may read a secret's value.",
    "positional": "<secretId>",
    "details": "The server replaces the access list, so the default mode does too. --merge reads the current list first and adds --user-ids/--roles to it; --clear sends empty lists (no per-secret restriction). Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "clear",
      "merge",
      "roles",
      "secret-id",
      "user-ids"
    ]
  },
  {
    "name": "secrets audit",
    "family": "secrets",
    "summary": "Paged audit trail of the secret store: every set, value read, rotation, lock, delete, access change, denial.",
    "positional": "[secretId]",
    "details": "Filters: the secret (positional or --secret-id), --action (Set, GetValue, Rotate, Lock, Delete, UpdateAccess, AccessDenied, ...), --actor-user-id, --from/--to (ISO dates); --page is 1-based, --page-size defaults to 20. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "action",
      "actor-user-id",
      "from",
      "page",
      "page-size",
      "secret-id",
      "to"
    ]
  },
  {
    "name": "secrets delete",
    "family": "secrets",
    "summary": "Soft-delete a secret (recoverable with secrets restore).",
    "positional": "<secretId>",
    "details": "Metadata is marked deleted and the vault value retained, so 'secrets restore' undoes it; 'secrets list --include-deleted' still shows it. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "secret-id"
    ]
  },
  {
    "name": "secrets get",
    "family": "secrets",
    "summary": "One secret's metadata: name, status, access list, rotation history, canReadValue.",
    "positional": "<secretId>",
    "details": "Never returns the value; no command does. Unknown ids fail with secret_not_found. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "secret-id"
    ]
  },
  {
    "name": "secrets list",
    "family": "secrets",
    "summary": "Paged metadata of the project's secrets.",
    "details": "Filters: --search, --status active|locked|deleted, --include-deleted, --organization-id; --page is 1-based and --page-size defaults to 20. Returns {data, totalCount}; never a value. Read-only.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "include-deleted",
      "organization-id",
      "page",
      "page-size",
      "search",
      "status"
    ]
  },
  {
    "name": "secrets lock",
    "family": "secrets",
    "summary": "Lock a secret: value reads and rotations are refused until it is unlocked.",
    "positional": "<secretId>",
    "details": "Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "secret-id"
    ]
  },
  {
    "name": "secrets restore",
    "family": "secrets",
    "summary": "Restore a soft-deleted secret.",
    "positional": "<secretId>",
    "details": "Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "secret-id"
    ]
  },
  {
    "name": "secrets rotate",
    "family": "secrets",
    "summary": "Replace a secret's value in place; id, access list and audit trail stay.",
    "positional": "<secretId>",
    "details": "The new value comes from exactly one of --value-file, --value-env or --value, redacted in --dry-run output. Refused on a locked or deleted secret (409 invalid_state). Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "secret-id",
      "value",
      "value-env",
      "value-file"
    ]
  },
  {
    "name": "secrets set",
    "family": "secrets",
    "summary": "Create one secret and return its secretId.",
    "positional": "<name>",
    "details": "Always creates: names are not unique server-side, so re-running makes a second secret -- change an existing value with 'secrets rotate' and metadata with 'secrets update'. The value comes from exactly one of --value-file (whole file content, one trailing newline stripped), --value-env (an environment variable name) or --value; the first two keep it out of shell history. The type is fixed (there is no flag); --user-ids/--roles set the initial access list. The value is redacted in --dry-run output and never printed. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "body",
      "description",
      "file",
      "name",
      "organization-id",
      "roles",
      "user-ids",
      "value",
      "value-env",
      "value-file"
    ]
  },
  {
    "name": "secrets set-many",
    "family": "secrets",
    "summary": "Create one secret per KEY=value line of a dotenv file.",
    "details": "Each key becomes a secret name; the response maps every name to its new secretId. Always creates (re-running duplicates). --description/--organization-id apply to all; the type is fixed. Dry-run lists the names and redacts the values. Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "description",
      "env-file",
      "organization-id"
    ]
  },
  {
    "name": "secrets unlock",
    "family": "secrets",
    "summary": "Unlock a locked secret.",
    "positional": "<secretId>",
    "details": "Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "secret-id"
    ]
  },
  {
    "name": "secrets update",
    "family": "secrets",
    "summary": "Rename or re-describe a secret; the value is untouched.",
    "positional": "<secretId>",
    "details": "At least one of --name/--description is required (secret_update_empty otherwise). Mutating.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "description",
      "name",
      "secret-id"
    ]
  },
  {
    "name": "storage config delete",
    "family": "storage",
    "summary": "Delete a storage backend configuration.",
    "positional": "<name>",
    "scope": "project",
    "mutating": true,
    "flags": [
      "name"
    ]
  },
  {
    "name": "storage config get",
    "family": "storage",
    "summary": "Read one storage backend configuration by name.",
    "positional": "<name>",
    "details": "Each secret shows only a status (connectionStringStatus, secretKeyStatus, accessKeyStatus, passwordStatus, sftpSecretKeyStatus: none|active|locked|archived|missing|unavailable); Blocks OS (Os area) never returns a secret value. A missing or archived secret needs the configuration deleted and created again.",
    "scope": "project",
    "mutating": false,
    "flags": [
      "name"
    ]
  },
  {
    "name": "storage config list",
    "family": "storage",
    "summary": "List storage backend configurations.",
    "details": "Each secret shows only a status (connectionStringStatus, secretKeyStatus, accessKeyStatus, passwordStatus, sftpSecretKeyStatus: none|active|locked|archived|missing|unavailable); Blocks OS (Os area) never returns a secret value. A missing or archived secret needs the configuration deleted and created again.",
    "scope": "project",
    "mutating": false,
    "flags": []
  },
  {
    "name": "storage config save",
    "family": "storage",
    "summary": "Upsert: omit --item-id to create; pass --update to update.",
    "details": "Credentials are sent on create only (the Blocks OS Os area keeps them in SecretStore; a create whose --name is taken is refused). Once a configuration exists (by --item-id with --update) only the upload settings change: --upload-url-expiry-seconds, --download-url-expiry-seconds, --max-file-size-bytes (max 50 MB) and --upload-completion-required-for. Those four are carried from the stored record, since the server resets any left out. Provider and credential flags are refused on an existing configuration because the server would drop them.",
    "scope": "project",
    "mutating": true,
    "flags": [
      "access-key",
      "body",
      "connection-string",
      "download-url-expiry-seconds",
      "file",
      "host",
      "item-id",
      "max-file-size-bytes",
      "name",
      "password",
      "port",
      "region-endpoint",
      "remote-base-path",
      "secret-key",
      "strategy",
      "update",
      "upload-completion-required-for",
      "upload-url-expiry-seconds",
      "username"
    ]
  },
  {
    "name": "use",
    "family": "use",
    "summary": "Pin the selected project tenant to this workspace's blocks.json and the resolved account, then immediately impersonate it.",
    "positional": "<project-tenant-id>",
    "details": "Writes the nearest blocks.json at or above the working directory (created here if there is none; never in the home directory). A workspace's pin wins over the account selection, so sessions in other project directories keep their own project. If a different project was selected, stops that impersonation first to reclaim a fresh account refresh token before starting the new one. If the new project cannot be started (unknown, root or unshared tenant), restarts the previous project's session, keeps it selected and fails with project_switch_failed; if that restart fails too, clears the selection and fails with project_not_selected, so later project-scoped commands stop instead of running with account tokens. Also writes the resolved instance's pin (name, apiBaseUrl, apiKey, osBaseUrl) into blocks.json, so the folder keeps its instance.",
    "scope": "local",
    "mutating": false,
    "flags": []
  }
];
