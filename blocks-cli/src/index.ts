import { agentsArchive, agentsCreate, agentsDelete, agentsDisable, agentsEnable, agentsGet, agentsList, agentsPublish, agentsRestore, agentsUnarchive, agentsUpdate } from "./commands/agents/agent.js";
import { agentsAsk } from "./commands/agents/ask.js";
import { agentsGuardrailsList, agentsModelsList } from "./commands/agents/catalog.js";
import { agentsConfigure } from "./commands/agents/configure.js";
import { agentsKbAddLink, agentsKbAddQa, agentsKbAddText, agentsKbDelete, agentsKbFoldersAgents, agentsKbFoldersCreate, agentsKbFoldersDelete, agentsKbFoldersList, agentsKbFoldersUpdate, agentsKbList, agentsKbTest, agentsKbUpdate } from "./commands/agents/kb.js";
import { agentsSoulClear, agentsSoulGet, agentsSoulSet } from "./commands/agents/soul.js";
import { authRefresh } from "./commands/auth/refresh.js";
import { authRemove } from "./commands/auth/remove.js";
import { authStatus } from "./commands/auth/status.js";
import { deselectProject } from "./commands/deselect.js";
import { doctor } from "./commands/doctor.js";
import { dataReload } from "./commands/data/reload.js";
import { dataSync } from "./commands/data/sync.js";
import { dataValidate } from "./commands/data/validate.js";
import { dataConfigCreate } from "./commands/data/config/create.js";
import { dataConfigGet } from "./commands/data/config/get.js";
import { dataConfigUpdate } from "./commands/data/config/update.js";
import { dataRulesDeploy } from "./commands/data/rules/deploy.js";
import { dataRulesPull } from "./commands/data/rules/pull.js";
import { dataRulesPolicyDelete } from "./commands/data/rules/policy/delete.js";
import { dataRulesPolicyGet } from "./commands/data/rules/policy/get.js";
import { dataSchemaList } from "./commands/data/schema/list.js";
import { dataSchemaPull } from "./commands/data/schema/pull.js";
import { dataSchemaPush } from "./commands/data/schema/push.js";
import { dataSchemaAggregation } from "./commands/data/schema/aggregation.js";
import { dataSchemaChangeLogs } from "./commands/data/schema/change-logs.js";
import { dataSchemaDelete } from "./commands/data/schema/delete.js";
import { dataSchemaFields } from "./commands/data/schema/fields.js";
import { dataSchemaGet } from "./commands/data/schema/get.js";
import { dataSchemaGetByName } from "./commands/data/schema/get-by-name.js";
import { dataSchemaIndexesCreate } from "./commands/data/schema/indexes/create.js";
import { dataSchemaIndexesDelete } from "./commands/data/schema/indexes/delete.js";
import { dataSchemaIndexesList } from "./commands/data/schema/indexes/list.js";
import { dataSchemaInfoList } from "./commands/data/schema/info/list.js";
import { dataSchemaInfoSave } from "./commands/data/schema/info/save.js";
import { dataSchemaInfoUpdate } from "./commands/data/schema/info/update.js";
import { dataValidationBySchema } from "./commands/data/validation/by-schema.js";
import { dataValidationBySchemaField } from "./commands/data/validation/by-schema-field.js";
import { dataValidationDelete } from "./commands/data/validation/delete.js";
import { dataValidationGet } from "./commands/data/validation/get.js";
import { dataValidationList } from "./commands/data/validation/list.js";
import { dataValidationSave } from "./commands/data/validation/save.js";
import { dataFilesDelete } from "./commands/data/files/delete.js";
import { dataFilesGet } from "./commands/data/files/get.js";
import { dataFilesGetMany } from "./commands/data/files/get-many.js";
import { dataFilesInfo } from "./commands/data/files/info.js";
import { dataFilesPresignedUploadUrl } from "./commands/data/files/presigned-upload-url.js";
import { dataFilesUpdateAdditionalInfo } from "./commands/data/files/update-additional-info.js";
import { dataFilesUpload } from "./commands/data/files/upload.js";
import { dataFilesUploadToLocalStorage } from "./commands/data/files/upload-to-local-storage.js";
import { dataFilesCompleteUpload } from "./commands/data/files/complete-upload.js";
import { dataFilesUploadToUrl } from "./commands/data/files/upload-to-url.js";
import {
  dataFilesAccessGrant,
  dataFilesAccessList,
  dataFilesAccessResolve,
  dataFilesAccessRevoke,
  dataFilesAccessUpdate,
  dataFilesCopy,
  dataFilesCreateVersion,
  dataFilesDirectoryCreate,
  dataFilesDirectoryDelete,
  dataFilesDirectoryGet,
  dataFilesDirectoryMove,
  dataFilesDirectoryUpdate,
  dataFilesInheritance,
  dataFilesList,
  dataFilesMove,
  dataFilesPurge,
  dataFilesRename,
  dataFilesRestore,
  dataFilesSearch,
  dataFilesShare,
  dataFilesShared,
  dataFilesTrash,
  dataFilesVersions
} from "./commands/data/files/object-tree.js";
import { iamMe } from "./commands/iam/me.js";
import { init } from "./commands/init.js";
import { pull } from "./commands/pull.js";
import { localizationAssistantTranslationSuggestion } from "./commands/localization/assistant/translation-suggestion.js";
import { localizationConfigGetWebhook } from "./commands/localization/config/get-webhook.js";
import { localizationConfigSaveWebhook } from "./commands/localization/config/save-webhook.js";
import { localizationGlossaryDelete } from "./commands/localization/glossary/delete.js";
import { localizationGlossaryGet } from "./commands/localization/glossary/get.js";
import { localizationGlossaryList } from "./commands/localization/glossary/list.js";
import { localizationGlossarySave } from "./commands/localization/glossary/save.js";
import { localizationGlossarySuggested } from "./commands/localization/glossary/suggested.js";
import { localizationKeyDelete } from "./commands/localization/key/delete.js";
import { localizationKeyDeleteKeys } from "./commands/localization/key/delete-keys.js";
import { localizationKeyGenerateUilmFile } from "./commands/localization/key/generate-uilm-file.js";
import { localizationKeyGet } from "./commands/localization/key/get.js";
import { localizationKeyGetByNames } from "./commands/localization/key/get-by-names.js";
import { localizationKeyGetLanguageFileGenerationHistory } from "./commands/localization/key/get-language-file-generation-history.js";
import { localizationKeyGetLocalizationTimeline } from "./commands/localization/key/get-localization-timeline.js";
import { localizationKeyGetTimeline } from "./commands/localization/key/get-timeline.js";
import { localizationKeyGetTimelineByOperationId } from "./commands/localization/key/get-timeline-by-operation-id.js";
import { localizationKeyGetUilmExportedFiles } from "./commands/localization/key/get-uilm-exported-files.js";
import { localizationKeyGetUilmFile } from "./commands/localization/key/get-uilm-file.js";
import { localizationKeyList } from "./commands/localization/key/list.js";
import { localizationKeyRollback } from "./commands/localization/key/rollback.js";
import { localizationKeySave } from "./commands/localization/key/save.js";
import { localizationKeyTranslateAll } from "./commands/localization/key/translate-all.js";
import { localizationKeyTranslateAndExport } from "./commands/localization/key/translate-and-export.js";
import { localizationKeyTranslateKey } from "./commands/localization/key/translate-key.js";
import { localizationKeyTranslateKeys } from "./commands/localization/key/translate-keys.js";
import { localizationKeyUilmExport } from "./commands/localization/key/uilm-export.js";
import { localizationKeyUilmImport } from "./commands/localization/key/uilm-import.js";
import { localizationLanguageDelete } from "./commands/localization/language/delete.js";
import { localizationLanguageList } from "./commands/localization/language/list.js";
import { localizationLanguageListForTenant } from "./commands/localization/language/list-for-tenant.js";
import { localizationLanguageSave } from "./commands/localization/language/save.js";
import { localizationLanguageSetDefault } from "./commands/localization/language/set-default.js";
import { localizationModuleList } from "./commands/localization/module/list.js";
import { localizationModuleListForTenant } from "./commands/localization/module/list-for-tenant.js";
import { localizationModuleSave } from "./commands/localization/module/save.js";
import { localizationModuleTagGlossary } from "./commands/localization/module/tag-glossary.js";
import { localizationPull } from "./commands/localization/pull.js";
import { localizationPush } from "./commands/localization/push.js";
import { localizationValidate } from "./commands/localization/validate.js";
import { instanceAdd } from "./commands/instance/add.js";
import { instanceExport } from "./commands/instance/export.js";
import { instanceImport } from "./commands/instance/import.js";
import { instanceList } from "./commands/instance/list.js";
import { instanceRemove } from "./commands/instance/remove.js";
import { instanceShow } from "./commands/instance/show.js";
import { instanceUse } from "./commands/instance/use.js";
import { login } from "./commands/login.js";
import { logout } from "./commands/logout.js";
import { newWeb } from "./commands/new/web.js";
import { createProject } from "./commands/projects/create.js";
import { getProject } from "./commands/projects/get.js";
import { listProjects } from "./commands/projects/list.js";
import { releaseBuildsList } from "./commands/release/builds/list.js";
import { releaseDeploy } from "./commands/release/deploy.js";
import { releaseDomainSet } from "./commands/release/domain/set.js";
import { releaseGitBranches } from "./commands/release/git/branches.js";
import { releaseGitRepos } from "./commands/release/git/repos.js";
import { gitBranchCreate } from "./commands/git/branch/create.js";
import { gitClone } from "./commands/git/clone.js";
import { gitConnect } from "./commands/git/connect.js";
import { gitDisconnect } from "./commands/git/disconnect.js";
import { githubConnect } from "./commands/github/connect.js";
import { githubStatus } from "./commands/github/status.js";
import { logicProxyList } from "./commands/logic/proxy/list.js";
import { logicProxyCreate } from "./commands/logic/proxy/create.js";
import { logicProxyGet } from "./commands/logic/proxy/get.js";
import { logicProxyUpdate } from "./commands/logic/proxy/update.js";
import { logicProxyEnable, logicProxyDisable } from "./commands/logic/proxy/enable.js";
import { logicProxyDelete } from "./commands/logic/proxy/delete.js";
import { logicProxyVersions } from "./commands/logic/proxy/versions.js";
import { logicProxyRevert } from "./commands/logic/proxy/revert.js";
import { logicProxyTest } from "./commands/logic/proxy/test.js";
import { logicProxyExecutions } from "./commands/logic/proxy/executions.js";
import { logicProxyExecution } from "./commands/logic/proxy/execution.js";
import { logicProxyOverview } from "./commands/logic/proxy/overview.js";
import { logicProxyOpenApiPreview } from "./commands/logic/proxy/openapi-preview.js";
import { logicFunctionConfigList, logicFunctionConfigSet, logicFunctionConfigStatus, logicFunctionConfigUnset, logicFunctionLimits, logicFunctionPause, logicFunctionResume, logicFunctionSecretsAllow, logicFunctionSecretsList, logicFunctionSecretsRemove, logicFunctionStatus, logicFunctionSwitches } from "./commands/logic/function/app.js";
import { logicFunctionAccessGrant, logicFunctionAccessRevoke, logicFunctionAccessRoles, logicFunctionAccessShow, logicFunctionAccessUsers, logicFunctionCreate, logicFunctionDelete, logicFunctionList, logicFunctionSet, logicFunctionSettings } from "./commands/logic/function/code.js";
import { logicFunctionDeploy, logicFunctionDeploysCancel, logicFunctionDeploysGet, logicFunctionDeploysList, logicFunctionDeploysWait, logicFunctionRollback } from "./commands/logic/function/deploy.js";
import { logicFunctionInvoke, logicFunctionRules, logicFunctionRunSchedule, logicFunctionSendAction, logicFunctionTypes, logicFunctionUrl } from "./commands/logic/function/invoke.js";
import { logicFunctionEventsClear, logicFunctionEventsDelete, logicFunctionEventsGet, logicFunctionEventsList, logicFunctionEventsReplay, logicFunctionLogs, logicFunctionRunsGet, logicFunctionRunsList, logicFunctionRunsLogs, logicFunctionStats } from "./commands/logic/function/monitor.js";
import { logicFunctionExport, logicFunctionImport } from "./commands/logic/function/transfer.js";
import { logicFunctionCommit, logicFunctionConflicts, logicFunctionDiff, logicFunctionDrop, logicFunctionFiles, logicFunctionHistory, logicFunctionMerge, logicFunctionPull, logicFunctionPush, logicFunctionRevert } from "./commands/logic/function/workspace.js";
import { logicSchedulerCreate } from "./commands/logic/scheduler/create.js";
import { logicSchedulerUpdate } from "./commands/logic/scheduler/update.js";
import { logicSchedulerDelete } from "./commands/logic/scheduler/delete.js";
import { logicSchedulerList } from "./commands/logic/scheduler/list.js";
import { gitInit } from "./commands/git/init.js";
import { gitPull } from "./commands/git/pull.js";
import { gitPush } from "./commands/git/push.js";
import { gitStatus } from "./commands/git/status.js";
import { releaseLogs } from "./commands/release/logs.js";
import { releaseMonitorList } from "./commands/release/monitor/list.js";
import { releaseRepoGet } from "./commands/release/repo/get.js";
import { releaseReposList } from "./commands/release/repos/list.js";
import { releaseReportsGet } from "./commands/release/reports/get.js";
import { releaseSecretsAudit } from "./commands/release/secrets/audit.js";
import { releaseSecretsDelete } from "./commands/release/secrets/delete.js";
import { releaseSecretsList } from "./commands/release/secrets/list.js";
import { releaseSecretsLock } from "./commands/release/secrets/lock.js";
import { releaseSecretsRestore } from "./commands/release/secrets/restore.js";
import { releaseSecretsSync } from "./commands/release/secrets/sync.js";
import { releaseSecretsUnlock } from "./commands/release/secrets/unlock.js";
import { releaseSettingsList } from "./commands/release/settings/list.js";
import { releaseSetup } from "./commands/release/setup.js";
import { releaseStatus } from "./commands/release/status.js";
import { releaseTeardown } from "./commands/release/teardown.js";
import { useProject } from "./commands/use.js";
import { authClientCredentialsDelete } from "./commands/auth/client-credentials/delete.js";
import { authClientCredentialsList } from "./commands/auth/client-credentials/list.js";
import { authClientCredentialsSave } from "./commands/auth/client-credentials/save.js";
import { authConfigGet } from "./commands/auth/config/get.js";
import { authConfigSave } from "./commands/auth/config/save.js";
import { authIdpCreate } from "./commands/auth/idp/create.js";
import { authIdpDelete } from "./commands/auth/idp/delete.js";
import { authIdpGet } from "./commands/auth/idp/get.js";
import { authIdpList } from "./commands/auth/idp/list.js";
import { authIdpStatus } from "./commands/auth/idp/status.js";
import { authIdpUpdate } from "./commands/auth/idp/update.js";
import { authOidcClientsDelete } from "./commands/auth/oidc-clients/delete.js";
import { authOidcClientsGet } from "./commands/auth/oidc-clients/get.js";
import { authOidcClientsList } from "./commands/auth/oidc-clients/list.js";
import { authOidcClientsRotateSecret } from "./commands/auth/oidc-clients/rotate-secret.js";
import { authOidcClientsSave } from "./commands/auth/oidc-clients/save.js";
import { iamEmailAvailable } from "./commands/iam/email/available.js";
import { iamOrganizationsConfigGet } from "./commands/iam/organizations/config-get.js";
import { iamOrganizationsConfigSave } from "./commands/iam/organizations/config-save.js";
import { iamOrganizationsCreate } from "./commands/iam/organizations/create.js";
import { iamOrganizationsGet } from "./commands/iam/organizations/get.js";
import { iamOrganizationsList } from "./commands/iam/organizations/list.js";
import { iamOrganizationsMy } from "./commands/iam/organizations/my.js";
import { iamOrganizationsUpdate } from "./commands/iam/organizations/update.js";
import { iamPermissionsBySeverity } from "./commands/iam/permissions/by-severity.js";
import { iamPermissionsCreate } from "./commands/iam/permissions/create.js";
import { iamPermissionsGet } from "./commands/iam/permissions/get.js";
import { iamPermissionsList } from "./commands/iam/permissions/list.js";
import { iamPermissionsUpdate } from "./commands/iam/permissions/update.js";
import { iamResourcesFeatures } from "./commands/iam/resources/features.js";
import { iamResourcesGroups } from "./commands/iam/resources/groups.js";
import { iamRolesAssignPermissions } from "./commands/iam/roles/assign-permissions.js";
import { iamRolesAssignable } from "./commands/iam/roles/assignable.js";
import { iamRolesCreate } from "./commands/iam/roles/create.js";
import { iamRolesGet } from "./commands/iam/roles/get.js";
import { iamRolesList } from "./commands/iam/roles/list.js";
import { iamRolesUpdate } from "./commands/iam/roles/update.js";
import { iamSignupSettingsGet } from "./commands/iam/signup-settings/get.js";
import { iamSignupSettingsSave } from "./commands/iam/signup-settings/save.js";
import { iamUsersAccessGrant } from "./commands/iam/users/access-grant.js";
import { iamUsersAccessRevoke } from "./commands/iam/users/access-revoke.js";
import { iamUsersActivate } from "./commands/iam/users/activate.js";
import { iamUsersCreate } from "./commands/iam/users/create.js";
import { iamUsersDeactivate } from "./commands/iam/users/deactivate.js";
import { iamUsersExists } from "./commands/iam/users/exists.js";
import { iamUsersGet } from "./commands/iam/users/get.js";
import { iamUsersList } from "./commands/iam/users/list.js";
import { iamUsersUpdate } from "./commands/iam/users/update.js";
import { mailConfigDelete } from "./commands/mail/config/delete.js";
import { mailConfigDuplicate } from "./commands/mail/config/duplicate.js";
import { mailConfigGet } from "./commands/mail/config/get.js";
import { mailConfigList } from "./commands/mail/config/list.js";
import { mailConfigSave } from "./commands/mail/config/save.js";
import { mailConfigUsage } from "./commands/mail/config/usage.js";
import { mailMailboxGet } from "./commands/mail/mailbox/get.js";
import { mailMailboxList } from "./commands/mail/mailbox/list.js";
import { mailSend } from "./commands/mail/send.js";
import { mailSendToAny } from "./commands/mail/sendtoany.js";
import { mailTemplateClone } from "./commands/mail/template/clone.js";
import { mailTemplateDelete } from "./commands/mail/template/delete.js";
import { mailTemplateGet } from "./commands/mail/template/get.js";
import { mailTemplateList } from "./commands/mail/template/list.js";
import { mailTemplateSave } from "./commands/mail/template/save.js";
import { workflowDelete } from "./commands/workflow/delete.js";
import { workflowExport } from "./commands/workflow/export.js";
import { workflowGet } from "./commands/workflow/get.js";
import { workflowImport } from "./commands/workflow/import.js";
import { workflowList } from "./commands/workflow/list.js";
import { workflowPublish } from "./commands/workflow/publish.js";
import { workflowSave } from "./commands/workflow/save.js";
import { workflowUnpublish } from "./commands/workflow/unpublish.js";
import { mfaBackupCodesGenerate } from "./commands/mfa/backup-codes/generate.js";
import { mfaBackupCodesList } from "./commands/mfa/backup-codes/list.js";
import { mfaBackupCodesUse } from "./commands/mfa/backup-codes/use.js";
import { mfaConfigGet } from "./commands/mfa/config-get.js";
import { mfaConfigSave } from "./commands/mfa/config-save.js";
import { mfaDisable } from "./commands/mfa/disable.js";
import { mfaGenerate } from "./commands/mfa/generate.js";
import { mfaMethodSet } from "./commands/mfa/method-set.js";
import { mfaResend } from "./commands/mfa/resend.js";
import { mfaTotpEnable } from "./commands/mfa/totp-enable.js";
import { mfaTotpSetup } from "./commands/mfa/totp-setup.js";
import { mfaTotpVerifySetup } from "./commands/mfa/totp-verify-setup.js";
import { mfaVerify } from "./commands/mfa/verify.js";
import { notificationDelete } from "./commands/notification/delete.js";
import { notificationGet } from "./commands/notification/get.js";
import { notificationList } from "./commands/notification/list.js";
import { notificationSave } from "./commands/notification/save.js";
import { notifierList } from "./commands/notifier/list.js";
import { notifierMarkAllRead } from "./commands/notifier/mark-all-read.js";
import { notifierMarkRead } from "./commands/notifier/mark-read.js";
import { notifierNotify } from "./commands/notifier/notify.js";
import { notifierUnread } from "./commands/notifier/unread.js";
import { storageConfigDelete } from "./commands/storage/config/delete.js";
import { storageConfigGet } from "./commands/storage/config/get.js";
import { storageConfigList } from "./commands/storage/config/list.js";
import { storageConfigSave } from "./commands/storage/config/save.js";
import { captchaDelete } from "./commands/captcha/delete.js";
import { captchaDisable, captchaEnable } from "./commands/captcha/enable.js";
import { captchaGet } from "./commands/captcha/get.js";
import { captchaList } from "./commands/captcha/list.js";
import { captchaSave } from "./commands/captcha/save.js";
import { certificateUpload } from "./commands/certificate/upload.js";
import { domainConfigure } from "./commands/domain/configure.js";
import { secretsAccess } from "./commands/secrets/access.js";
import { secretsAudit } from "./commands/secrets/audit.js";
import { secretsGet } from "./commands/secrets/get.js";
import { secretsDelete, secretsLock, secretsRestore, secretsUnlock } from "./commands/secrets/lifecycle.js";
import { secretsList } from "./commands/secrets/list.js";
import { secretsRotate } from "./commands/secrets/rotate.js";
import { secretsSetMany } from "./commands/secrets/set-many.js";
import { secretsSet } from "./commands/secrets/set.js";
import { secretsUpdate } from "./commands/secrets/update.js";
import type { CommandEntry } from "./lib/command-catalog.js";
import { parseFlags } from "./lib/args.js";
import { CliActionableError } from "./lib/errors.js";
import { setInstanceOverride } from "./lib/instances.js";
import { requestContext } from "./lib/request-context.js";
import { maybePrintUpdateNotice } from "./lib/update-check.js";
import {
  findCommand,
  renderCommand,
  renderFamily,
  renderIndex,
  resolveHelpTarget,
  unknownFlagMessage,
  unknownFlags
} from "./lib/help.js";

type CommandHandler = (args: string[]) => Promise<void>;

// Every command below is reachable with either colon or space separators,
// e.g. "auth:status" and "auth status" both resolve to authStatus. Keys are
// the canonical colon-joined form; the deepest is 4 segments
// (e.g. iam:users:access:grant).
const commands: Partial<Record<string, CommandHandler>> = {
  "agents:list": agentsList,
  "agents:get": agentsGet,
  "agents:create": agentsCreate,
  "agents:update": agentsUpdate,
  "agents:configure": agentsConfigure,
  "agents:enable": agentsEnable,
  "agents:disable": agentsDisable,
  "agents:archive": agentsArchive,
  "agents:unarchive": agentsUnarchive,
  "agents:publish": agentsPublish,
  "agents:delete": agentsDelete,
  "agents:restore": agentsRestore,
  "agents:ask": agentsAsk,
  "agents:soul:get": agentsSoulGet,
  "agents:soul:set": agentsSoulSet,
  "agents:soul:clear": agentsSoulClear,
  "agents:models:list": agentsModelsList,
  "agents:guardrails:list": agentsGuardrailsList,
  "agents:kb:folders:list": agentsKbFoldersList,
  "agents:kb:folders:create": agentsKbFoldersCreate,
  "agents:kb:folders:update": agentsKbFoldersUpdate,
  "agents:kb:folders:delete": agentsKbFoldersDelete,
  "agents:kb:folders:agents": agentsKbFoldersAgents,
  "agents:kb:list": agentsKbList,
  "agents:kb:add-text": agentsKbAddText,
  "agents:kb:add-link": agentsKbAddLink,
  "agents:kb:add-qa": agentsKbAddQa,
  "agents:kb:update": agentsKbUpdate,
  "agents:kb:delete": agentsKbDelete,
  "agents:kb:test": agentsKbTest,
  "auth:status": authStatus,
  "auth:refresh": authRefresh,
  "doctor": doctor,
  "init": init,
  "pull": pull,
  "login": login,
  "logout": logout,
  "instance:add": instanceAdd,
  "instance:list": instanceList,
  "instance:show": instanceShow,
  "instance:use": instanceUse,
  "instance:remove": instanceRemove,
  "instance:export": instanceExport,
  "instance:import": instanceImport,
  "projects:create": createProject,
  "projects:list": listProjects,
  "use": useProject,
  "deselect": deselectProject,
  "data:schema:list": dataSchemaList,
  "data:schema:pull": dataSchemaPull,
  "data:schema:push": dataSchemaPush,
  "data:rules:pull": dataRulesPull,
  "data:rules:deploy": dataRulesDeploy,
  "data:reload": dataReload,
  "data:sync": dataSync,
  "data:validate": dataValidate,
  "data:config:get": dataConfigGet,
  "data:config:create": dataConfigCreate,
  "data:config:update": dataConfigUpdate,
  "data:schema:get": dataSchemaGet,
  "data:schema:get-by-name": dataSchemaGetByName,
  "data:schema:aggregation": dataSchemaAggregation,
  "data:schema:change-logs": dataSchemaChangeLogs,
  "data:schema:delete": dataSchemaDelete,
  "data:schema:fields": dataSchemaFields,
  "data:schema:indexes:list": dataSchemaIndexesList,
  "data:schema:indexes:create": dataSchemaIndexesCreate,
  "data:schema:indexes:delete": dataSchemaIndexesDelete,
  "data:schema:info:list": dataSchemaInfoList,
  "data:schema:info:save": dataSchemaInfoSave,
  "data:schema:info:update": dataSchemaInfoUpdate,
  "data:rules:policy:get": dataRulesPolicyGet,
  "data:rules:policy:delete": dataRulesPolicyDelete,
  "data:validation:list": dataValidationList,
  "data:validation:get": dataValidationGet,
  "data:validation:by-schema": dataValidationBySchema,
  "data:validation:by-schema-field": dataValidationBySchemaField,
  "data:validation:save": dataValidationSave,
  "data:validation:delete": dataValidationDelete,
  "data:files:get": dataFilesGet,
  "data:files:get-many": dataFilesGetMany,
  "data:files:info": dataFilesInfo,
  "data:files:upload": dataFilesUpload,
  "data:files:presigned-upload-url": dataFilesPresignedUploadUrl,
  "data:files:upload-to-url": dataFilesUploadToUrl,
  "data:files:upload-to-local-storage": dataFilesUploadToLocalStorage,
  "data:files:complete-upload": dataFilesCompleteUpload,
  "data:files:update-additional-info": dataFilesUpdateAdditionalInfo,
  "data:files:delete": dataFilesDelete,
  "data:files:list": dataFilesList,
  "data:files:search": dataFilesSearch,
  "data:files:trash": dataFilesTrash,
  "data:files:shared": dataFilesShared,
  "data:files:restore": dataFilesRestore,
  "data:files:purge": dataFilesPurge,
  "data:files:directory-create": dataFilesDirectoryCreate,
  "data:files:directory-get": dataFilesDirectoryGet,
  "data:files:directory-update": dataFilesDirectoryUpdate,
  "data:files:directory-delete": dataFilesDirectoryDelete,
  "data:files:directory-move": dataFilesDirectoryMove,
  "data:files:versions": dataFilesVersions,
  "data:files:create-version": dataFilesCreateVersion,
  "data:files:copy": dataFilesCopy,
  "data:files:move": dataFilesMove,
  "data:files:rename": dataFilesRename,
  "data:files:access-list": dataFilesAccessList,
  "data:files:access-grant": dataFilesAccessGrant,
  "data:files:access-update": dataFilesAccessUpdate,
  "data:files:access-revoke": dataFilesAccessRevoke,
  "data:files:access-resolve": dataFilesAccessResolve,
  "data:files:inheritance": dataFilesInheritance,
  "data:files:share": dataFilesShare,
  "localization:validate": localizationValidate,
  "localization:push": localizationPush,
  "localization:pull": localizationPull,
  "localization:assistant:translation-suggestion": localizationAssistantTranslationSuggestion,
  "localization:config:get-webhook": localizationConfigGetWebhook,
  "localization:config:save-webhook": localizationConfigSaveWebhook,
  "localization:glossary:save": localizationGlossarySave,
  "localization:glossary:list": localizationGlossaryList,
  "localization:glossary:get": localizationGlossaryGet,
  "localization:glossary:suggested": localizationGlossarySuggested,
  "localization:glossary:delete": localizationGlossaryDelete,
  "localization:key:save": localizationKeySave,
  "localization:key:list": localizationKeyList,
  "localization:key:get-by-names": localizationKeyGetByNames,
  "localization:key:get-timeline": localizationKeyGetTimeline,
  "localization:key:get-localization-timeline": localizationKeyGetLocalizationTimeline,
  "localization:key:get-timeline-by-operation-id": localizationKeyGetTimelineByOperationId,
  "localization:key:get": localizationKeyGet,
  "localization:key:delete": localizationKeyDelete,
  "localization:key:delete-keys": localizationKeyDeleteKeys,
  "localization:key:get-uilm-file": localizationKeyGetUilmFile,
  "localization:key:generate-uilm-file": localizationKeyGenerateUilmFile,
  "localization:key:translate-all": localizationKeyTranslateAll,
  "localization:key:translate-and-export": localizationKeyTranslateAndExport,
  "localization:key:translate-key": localizationKeyTranslateKey,
  "localization:key:translate-keys": localizationKeyTranslateKeys,
  "localization:key:uilm-import": localizationKeyUilmImport,
  "localization:key:uilm-export": localizationKeyUilmExport,
  "localization:key:get-uilm-exported-files": localizationKeyGetUilmExportedFiles,
  "localization:key:get-language-file-generation-history": localizationKeyGetLanguageFileGenerationHistory,
  "localization:key:rollback": localizationKeyRollback,
  "localization:language:save": localizationLanguageSave,
  "localization:language:list": localizationLanguageList,
  "localization:language:list-for-tenant": localizationLanguageListForTenant,
  "localization:language:delete": localizationLanguageDelete,
  "localization:language:set-default": localizationLanguageSetDefault,
  "localization:module:save": localizationModuleSave,
  "localization:module:list": localizationModuleList,
  "localization:module:list-for-tenant": localizationModuleListForTenant,
  "localization:module:tag-glossary": localizationModuleTagGlossary,
  "release:deploy": releaseDeploy,
  "release:setup": releaseSetup,
  "release:status": releaseStatus,
  "release:builds:list": releaseBuildsList,
  "release:logs": releaseLogs,
  "release:repos:list": releaseReposList,
  "release:repo:get": releaseRepoGet,
  "release:settings:list": releaseSettingsList,
  "release:domain:set": releaseDomainSet,
  "release:git:repos": releaseGitRepos,
  "release:git:branches": releaseGitBranches,
  "release:secrets:sync": releaseSecretsSync,
  "release:secrets:list": releaseSecretsList,
  "release:secrets:lock": releaseSecretsLock,
  "release:secrets:unlock": releaseSecretsUnlock,
  "release:secrets:delete": releaseSecretsDelete,
  "release:secrets:restore": releaseSecretsRestore,
  "release:secrets:audit": releaseSecretsAudit,
  "release:reports:get": releaseReportsGet,
  "release:monitor:list": releaseMonitorList,
  "release:teardown": releaseTeardown,
  "iam:users:list": iamUsersList,
  "iam:users:get": iamUsersGet,
  "iam:users:create": iamUsersCreate,
  "iam:users:update": iamUsersUpdate,
  "iam:users:activate": iamUsersActivate,
  "iam:users:deactivate": iamUsersDeactivate,
  "iam:users:access:grant": iamUsersAccessGrant,
  "iam:users:access:revoke": iamUsersAccessRevoke,
  "iam:users:exists": iamUsersExists,
  "iam:email:available": iamEmailAvailable,
  "iam:roles:list": iamRolesList,
  "iam:roles:get": iamRolesGet,
  "iam:roles:create": iamRolesCreate,
  "iam:roles:update": iamRolesUpdate,
  "iam:roles:assign-permissions": iamRolesAssignPermissions,
  "iam:roles:assignable": iamRolesAssignable,
  "iam:permissions:list": iamPermissionsList,
  "iam:permissions:get": iamPermissionsGet,
  "iam:permissions:create": iamPermissionsCreate,
  "iam:permissions:update": iamPermissionsUpdate,
  "iam:permissions:by-severity": iamPermissionsBySeverity,
  "iam:resources:groups": iamResourcesGroups,
  "iam:resources:features": iamResourcesFeatures,
  "iam:organizations:list": iamOrganizationsList,
  "iam:organizations:get": iamOrganizationsGet,
  "iam:organizations:create": iamOrganizationsCreate,
  "iam:organizations:update": iamOrganizationsUpdate,
  "iam:organizations:my": iamOrganizationsMy,
  "iam:organizations:config:get": iamOrganizationsConfigGet,
  "iam:organizations:config:save": iamOrganizationsConfigSave,
  "iam:signup-settings:get": iamSignupSettingsGet,
  "iam:signup-settings:save": iamSignupSettingsSave,
  "mfa:config:get": mfaConfigGet,
  "mfa:config:save": mfaConfigSave,
  "mfa:totp:setup": mfaTotpSetup,
  "mfa:totp:verify-setup": mfaTotpVerifySetup,
  "mfa:totp:enable": mfaTotpEnable,
  "mfa:generate": mfaGenerate,
  "mfa:resend": mfaResend,
  "mfa:verify": mfaVerify,
  "mfa:method:set": mfaMethodSet,
  "mfa:disable": mfaDisable,
  "mfa:backup-codes:list": mfaBackupCodesList,
  "mfa:backup-codes:generate": mfaBackupCodesGenerate,
  "mfa:backup-codes:use": mfaBackupCodesUse,
  "mail:config:list": mailConfigList,
  "mail:config:get": mailConfigGet,
  "mail:config:save": mailConfigSave,
  "mail:config:delete": mailConfigDelete,
  "mail:config:duplicate": mailConfigDuplicate,
  "mail:config:usage": mailConfigUsage,
  "mail:template:list": mailTemplateList,
  "mail:template:get": mailTemplateGet,
  "mail:template:save": mailTemplateSave,
  "mail:template:delete": mailTemplateDelete,
  "mail:template:clone": mailTemplateClone,
  "mail:mailbox:list": mailMailboxList,
  "mail:mailbox:get": mailMailboxGet,
  "mail:send": mailSend,
  "mail:sendtoany": mailSendToAny,
  "notification:list": notificationList,
  "notification:get": notificationGet,
  "notification:save": notificationSave,
  "notification:delete": notificationDelete,
  "notifier:notify": notifierNotify,
  "notifier:list": notifierList,
  "notifier:unread": notifierUnread,
  "notifier:mark-read": notifierMarkRead,
  "notifier:mark-all-read": notifierMarkAllRead,
  "storage:config:list": storageConfigList,
  "storage:config:get": storageConfigGet,
  "storage:config:save": storageConfigSave,
  "storage:config:delete": storageConfigDelete,
  "captcha:list": captchaList,
  "captcha:get": captchaGet,
  "captcha:save": captchaSave,
  "captcha:enable": captchaEnable,
  "captcha:disable": captchaDisable,
  "captcha:delete": captchaDelete,
  "domain:configure": domainConfigure,
  "certificate:upload": certificateUpload,
  "secrets:list": secretsList,
  "secrets:get": secretsGet,
  "secrets:set": secretsSet,
  "secrets:set-many": secretsSetMany,
  "secrets:update": secretsUpdate,
  "secrets:rotate": secretsRotate,
  "secrets:lock": secretsLock,
  "secrets:unlock": secretsUnlock,
  "secrets:delete": secretsDelete,
  "secrets:restore": secretsRestore,
  "secrets:access": secretsAccess,
  "secrets:audit": secretsAudit,
  "auth:idp:list": authIdpList,
  "auth:idp:get": authIdpGet,
  "auth:idp:create": authIdpCreate,
  "auth:idp:update": authIdpUpdate,
  "auth:idp:delete": authIdpDelete,
  "auth:idp:status": authIdpStatus,
  "auth:config:get": authConfigGet,
  "auth:config:save": authConfigSave,
  "auth:client-credentials:list": authClientCredentialsList,
  "auth:client-credentials:save": authClientCredentialsSave,
  "auth:client-credentials:delete": authClientCredentialsDelete,
  "auth:oidc-clients:list": authOidcClientsList,
  "auth:oidc-clients:get": authOidcClientsGet,
  "auth:oidc-clients:save": authOidcClientsSave,
  "auth:oidc-clients:delete": authOidcClientsDelete,
  "auth:oidc-clients:rotate-secret": authOidcClientsRotateSecret,
  "auth:remove": authRemove,
  "iam:me": iamMe,
  "projects:get": getProject,
  "git:status": gitStatus,
  "git:init": gitInit,
  "git:branch:create": gitBranchCreate,
  "git:clone": gitClone,
  "git:connect": gitConnect,
  "git:pull": gitPull,
  "git:push": gitPush,
  "git:disconnect": gitDisconnect,
  "github:connect": githubConnect,
  "github:status": githubStatus,
  "logic:proxy:list": logicProxyList,
  "logic:proxy:create": logicProxyCreate,
  "logic:proxy:get": logicProxyGet,
  "logic:proxy:update": logicProxyUpdate,
  "logic:proxy:enable": logicProxyEnable,
  "logic:proxy:disable": logicProxyDisable,
  "logic:proxy:delete": logicProxyDelete,
  "logic:proxy:versions": logicProxyVersions,
  "logic:proxy:revert": logicProxyRevert,
  "logic:proxy:test": logicProxyTest,
  "logic:proxy:executions": logicProxyExecutions,
  "logic:proxy:execution": logicProxyExecution,
  "logic:proxy:overview": logicProxyOverview,
  "logic:proxy:openapi-preview": logicProxyOpenApiPreview,
  "logic:function:files": logicFunctionFiles,
  "logic:function:pull": logicFunctionPull,
  "logic:function:push": logicFunctionPush,
  "logic:function:diff": logicFunctionDiff,
  "logic:function:commit": logicFunctionCommit,
  "logic:function:history": logicFunctionHistory,
  "logic:function:drop": logicFunctionDrop,
  "logic:function:merge": logicFunctionMerge,
  "logic:function:conflicts": logicFunctionConflicts,
  "logic:function:revert": logicFunctionRevert,
  "logic:function:export": logicFunctionExport,
  "logic:function:import": logicFunctionImport,
  "logic:function:create": logicFunctionCreate,
  "logic:function:delete": logicFunctionDelete,
  "logic:function:settings": logicFunctionSettings,
  "logic:function:set": logicFunctionSet,
  "logic:function:list": logicFunctionList,
  "logic:function:access:show": logicFunctionAccessShow,
  "logic:function:access:roles": logicFunctionAccessRoles,
  "logic:function:access:users": logicFunctionAccessUsers,
  "logic:function:access:grant": logicFunctionAccessGrant,
  "logic:function:access:revoke": logicFunctionAccessRevoke,
  "logic:function:deploy": logicFunctionDeploy,
  "logic:function:rollback": logicFunctionRollback,
  "logic:function:deploys:list": logicFunctionDeploysList,
  "logic:function:deploys:get": logicFunctionDeploysGet,
  "logic:function:deploys:cancel": logicFunctionDeploysCancel,
  "logic:function:deploys:wait": logicFunctionDeploysWait,
  "logic:function:status": logicFunctionStatus,
  "logic:function:limits": logicFunctionLimits,
  "logic:function:pause": logicFunctionPause,
  "logic:function:resume": logicFunctionResume,
  "logic:function:switches": logicFunctionSwitches,
  "logic:function:config:list": logicFunctionConfigList,
  "logic:function:config:set": logicFunctionConfigSet,
  "logic:function:config:unset": logicFunctionConfigUnset,
  "logic:function:config:status": logicFunctionConfigStatus,
  "logic:function:secrets:list": logicFunctionSecretsList,
  "logic:function:secrets:allow": logicFunctionSecretsAllow,
  "logic:function:secrets:remove": logicFunctionSecretsRemove,
  "logic:function:runs:list": logicFunctionRunsList,
  "logic:function:runs:get": logicFunctionRunsGet,
  "logic:function:runs:logs": logicFunctionRunsLogs,
  "logic:function:logs": logicFunctionLogs,
  "logic:function:stats": logicFunctionStats,
  "logic:function:events:list": logicFunctionEventsList,
  "logic:function:events:get": logicFunctionEventsGet,
  "logic:function:events:replay": logicFunctionEventsReplay,
  "logic:function:events:delete": logicFunctionEventsDelete,
  "logic:function:events:clear": logicFunctionEventsClear,
  "logic:function:invoke": logicFunctionInvoke,
  "logic:function:url": logicFunctionUrl,
  "logic:function:send-action": logicFunctionSendAction,
  "logic:function:run-schedule": logicFunctionRunSchedule,
  "logic:function:types": logicFunctionTypes,
  "logic:function:rules": logicFunctionRules,
  "logic:scheduler:create": logicSchedulerCreate,
  "logic:scheduler:update": logicSchedulerUpdate,
  "logic:scheduler:delete": logicSchedulerDelete,
  "logic:scheduler:list": logicSchedulerList,
  "logic:workflow:list": workflowList,
  "logic:workflow:get": workflowGet,
  "logic:workflow:save": workflowSave,
  "logic:workflow:delete": workflowDelete,
  "logic:workflow:import": workflowImport,
  "logic:workflow:export": workflowExport,
  "logic:workflow:publish": workflowPublish,
  "logic:workflow:unpublish": workflowUnpublish,
  "new:web": newWeb,
};

const MAX_COMMAND_WORDS = 4;

function resolveCommand(argv: string[]): { args: string[]; handler: CommandHandler; name: string } | null {
  const words: string[] = [];
  let tokensConsumed = 0;

  for (const token of argv) {
    if (token.startsWith("-")) break;

    words.push(...token.split(":").filter(Boolean));
    tokensConsumed++;

    const handler = commands[words.join(":")];
    if (handler) return { args: argv.slice(tokensConsumed), handler, name: words.join(" ") };
    if (words.length >= MAX_COMMAND_WORDS) break;
  }

  return null;
}

const argv = process.argv.slice(2);
const [command, subcommand] = argv;

const asJson = argv.includes("--json");
const isHelpRequest = !command || command === "help" || command === "--help" || command === "-h";
// 'blocks help <command>' is a registered path rather than '<command> --help':
// most handlers treat --help as an ordinary argument and would run for real
// (e.g. 'login --help' would perform an actual login), so the safe spelling is
// a dedicated help command that never reaches a handler.
const helpWords = command === "help" ? argv.slice(1).filter((token) => !token.startsWith("-")) : [];

try {
  if (command === "--version" || command === "-v" || command === "version") {
    await printVersion();
  } else if (isHelpRequest && helpWords.length > 0) {
    const target = resolveHelpTarget(helpWords.flatMap((word) => word.split(":").filter(Boolean)));
    if (!target) {
      throw new CliActionableError(
        `No command or family matches '${helpWords.join(" ")}'.`,
        "unknown_help_target",
        "blocks --help --json"
      );
    }
    console.log(target.exact
      ? renderCommand(target.exact, asJson)
      : renderFamily(target.name, target.entries, asJson));
  } else if (isHelpRequest && asJson) {
    console.log(renderIndex());
  } else if (isHelpRequest) {
    printHelp();
  } else {
    const resolved = resolveCommand(argv);
    if (!resolved) {
      throw new Error(`Unknown command: ${[command, subcommand].filter(Boolean).join(" ")}`);
    }

    const entry = findCommand(resolved.name);
    if (entry && (resolved.args.includes("--help") || resolved.args.includes("-h"))) {
      // '<command> --help' used to fall through to the handler, which treats
      // --help as an ordinary argument and runs for real -- 'login --help'
      // performed an actual login. Route it to the same renderer
      // 'blocks help <command>' uses instead of ever reaching a handler.
      console.log(renderCommand(entry, asJson));
    } else {
      if (entry) reportUnknownFlags(entry, resolved.args);
      setInstanceOverride(requestContext(parseFlags(resolved.args).flags).instanceName);
      await resolved.handler(resolved.args);
    }
  }
} catch (error) {
  const cliError = toCliError(error);
  if (process.argv.includes("--json")) {
    console.error(JSON.stringify(cliError, null, 2));
  } else {
    console.error(cliError.message);
    if (cliError.nextStep) console.error(`Next: ${cliError.nextStep}`);
  }
  process.exitCode = 1;
}

// After the command, success or failure alike: a failed command is the moment
// an outdated install matters most (unknown command/flag), and stderr keeps it
// out of any --json stdout being parsed.
await maybePrintUpdateNotice();

/**
 * Says something when a command was handed a flag it will never read.
 *
 * Warns rather than failing by default: the flag list is derived from source,
 * and a false positive that refused a working command would be worse than the
 * silence this replaces. Set BLOCKS_STRICT_FLAGS=1 (CI, scripted agent runs)
 * to turn the warning into a hard failure before anything is sent.
 */
function reportUnknownFlags(entry: CommandEntry, args: string[]): void {
  const unknown = unknownFlags(entry, args);
  if (unknown.length === 0) return;

  const message = unknownFlagMessage(entry, unknown);
  if (process.env.BLOCKS_STRICT_FLAGS) {
    throw new CliActionableError(message, "unknown_flag", `blocks help ${entry.name}`);
  }

  // stderr, so it stays out of a --json document being piped into a parser.
  console.error(`Warning: ${message}`);
}

async function printVersion(): Promise<void> {
  const packageUrl = new URL("../package.json", import.meta.url);
  const pkg = JSON.parse(await (await import("node:fs/promises")).readFile(packageUrl, "utf8")) as { version?: string };
  console.log(pkg.version ?? "0.0.0");
}

function toCliError(error: unknown): { code: string; message: string; nextStep?: string; errors?: unknown } {
  if (error instanceof CliActionableError) {
    return {
      code: error.code,
      message: error.message,
      nextStep: error.nextStep,
      ...(error.errors !== undefined ? { errors: error.errors } : {})
    };
  }

  const message = error instanceof Error ? error.message : String(error);

  if (message.includes("is not logged in") || message.includes("Run 'blocks login' first")) {
    return {
      code: "not_logged_in",
      message,
      nextStep: "blocks login, then blocks projects list, then blocks use <tenantId>"
    };
  }

  if (message.includes("token expired") || message.includes("refresh token") || message.includes("cannot decrypt")) {
    return { code: "auth_repair_required", message, nextStep: "blocks login" };
  }

  if (message.includes("No project selected")) {
    return {
      code: "project_not_selected",
      message,
      nextStep: "blocks projects list, then blocks use <tenantId>"
    };
  }

  if (message.startsWith("Blocks API 401") || message.startsWith("Blocks API 403")) {
    return { code: "api_auth_failed", message, nextStep: "blocks auth status && blocks login" };
  }

  return { code: "command_failed", message };
}

function printHelp(): void {
  console.log(`Blocks CLI

Usage:
  blocks <command> [options]

  Namespaced commands use spaces, e.g. 'blocks data schema list'.
  ':' also works if you prefer it: 'blocks data:schema:list'.

Global options:
  --version                 Print CLI version.
  --json                    Print machine-readable JSON where supported.
  --api-url <url>           Override Blocks API URL for this command.
  --account <name>          Use exactly this account from the resolved config store.
  --instance <name>         Use this Blocks instance for this command (see 'Instances').
  --project <tenantId>      Override the project for this command only.
  --dry-run                 Show planned mutation without calling the API.
  --yes                     Skip mutation confirmation after explicit approval.

Update notice:
  After a command finishes, the CLI checks the npm registry for a newer
  @seliseblocks/cli-os at most once every 24 hours (cached in the config
  directory) and prints a notice to stderr when one exists. It never updates
  anything itself. Set BLOCKS_NO_UPDATE_CHECK=1 to disable the check.

Setup and health:
  blocks init
    Create local Blocks workspace files: blocks.json, .env.example, and the
    blocks/ tree -- data/ (schemas, rules.json), localization/, workflows/, and
    a README'd folder per service (iam, auth, mail, storage, release, logic).
    Never overwrites an existing file.

  blocks pull [--only iam,auth,mail,storage,release,logic] [--include-secrets]
              [--force] [--json]
    Write a read-only snapshot of the project's setup into blocks/<service>/ for
    agents to read. Each file wraps the data in a _meta block (tenantId,
    pulledAt, cliVersion). Secrets are redacted to *** unless --include-secrets.
    Refuses a --project other than the workspace's own unless --force. A failing
    service is reported and exits non-zero; the rest are still written.

  blocks doctor [--json]
    Inspect cached CLI version, Node.js, OIDC config, token, optional project,
    and storage health. Account-only mode is valid. Performs no token refresh,
    network request, or state write; the "CLI up to date" check reads the
    cached daily registry lookup (see 'Update notice' above) and never fails
    the run.

Instances:
  A Blocks instance is one Blocks deployment. 'selise-cloud' is built in and
  is the default. Each command resolves its instance in this order: --instance,
  BLOCKS_CLI_INSTANCE, the nearest blocks.json "instance" pin, the --account's
  instance, the active instance, selise-cloud. Accounts belong to one instance,
  and their tokens are only sent to that instance's hosts. For CI,
  BLOCKS_CLI_API_URL, BLOCKS_CLI_OIDC_URL, BLOCKS_CLI_OS_URL,
  BLOCKS_CLI_ROOT_TENANT_ID and BLOCKS_CLI_CLIENT_ID override one field of the
  resolved instance each. Resolving an instance never calls the network.

  blocks instance add <url> [--name <n>] [--display-name <t>] [--client-id <id>]
                      [--use] [--yes] [--strict-version] [--json]
    Discover an instance from its console URL: /.well-known/blocks.json, then
    the console's runtime-config.js (the CLI client ID is then needed with
    --client-id, except on SELISE cloud hosts). Checks IAM OIDC discovery and
    the version, shows the values and asks to confirm (--yes in scripts).

  blocks instance add <name> --manual --api-url <url> --x-blocks-key <id>
                      --client-id <id> [--iam-url <url>] [--os-url <url>]
                      [--service-version v4] [--yes]
    Enter an instance by hand; missing IAM/OS URLs are derived from the API
    host (api. -> iam./os.).

  blocks instance list [--json]
    All instances; '*' marks the active one, '(project)' the one this folder's
    blocks.json pins.

  blocks instance show [<name>] [--refresh] [--json]
    One instance; --refresh re-runs discovery and updates it.

  blocks instance use <name> [--pin]
    Make an instance active and select its last-used account. --pin also
    writes it into this folder's blocks.json.

  blocks instance remove <name> [--yes]
    Log out and delete the instance's accounts, then delete the instance.

  blocks instance export [<name>] [--format extension|cli]
    Print the instance as the browser extension's configuration JSON
    (default) or as the CLI's own format (all instances when no name). Never
    includes tokens or accounts.

  blocks instance import <file|-> [--name <n>] [--client-id <id>] [--yes]
    Import either format; the extension's JSON needs --name in scripts.

Auth:
  blocks login [--account <name>] [--instance <name>]
    Device-code login. Prints a verification URL and user code, opens the
    browser to the verification page when possible so you only need to click
    approve, then polls until the device is authorized; bootstraps a missing
    named profile without importing credentials, stores account access and
    refresh tokens, and makes that account active. If a project was previously
    selected, re-impersonates it automatically; otherwise lists projects and
    prompts you to run 'blocks use <tenantId>'. The account is created on, and
    bound to, the resolved instance, which becomes the active instance.

  blocks auth status [--json]
    Show only whether account/project access and refresh tokens are missing,
    valid, expired, or available. Does not print account config values.

  blocks auth refresh [--project] [--json]
    Force account token refresh, or project token refresh with --project.

  blocks auth remove <account>
    Clear cached tokens and stored local credentials for that account. The
    packaged default OS account is restored from package defaults.

  blocks logout
    Revoke the current refresh token when possible and remove local session data.

Projects:
  blocks projects create <name> [--allow-duplicate-name] [--yes] [--dry-run] [--json]
    Create a new Blocks project via /os/v4/Project/Create using the account
    token (no project needs to be selected yet). Creates exactly one
    application, always in the 'dev' environment -- environment, domain,
    cookie domain, and production flag are fixed and not configurable here;
    the domain sent is a placeholder the platform discards and replaces with
    the one it assigns. Confirms first because it accepts the Blocks terms on
    your behalf. Refuses a name already used by another project unless
    --allow-duplicate-name is passed. Verifies the result against
    Project/Gets and prints the new tenantId, tenantGroupId, and assigned
    domain. Does not select the project -- run 'blocks use <tenantId>' next.
    If the account is in project mode, temporarily stops that session for the
    account-level create call and restores it afterward.

  blocks projects list [--json]
    List accessible Blocks projects via /os/v4/Project/Gets. Uses the
    impersonated project session when a project is selected, otherwise the
    account token. Read-only.

  blocks projects get [tenantId] [--deployment] [--json]
    Read one project from Project/Gets. Uses selected project when tenantId is
    omitted. Pass --deployment to also include the environment, tenantGroupId,
    and linked repo assets (from Project/GetAsset) that 'release deploy' uses
    to resolve its target. Read-only.

  blocks use <project-tenant-id>
    Pin the selected project tenant to this workspace's blocks.json (the nearest
    one at or above the working directory, created here if there is none) and
    the resolved account, then immediately impersonate it. A workspace's pin
    wins over the account selection, so sessions in other project directories
    keep their own project. If a different project was selected,
    stops that impersonation first to reclaim a fresh account refresh token
    before starting the new one. If the new project cannot be started
    (unknown, root or unshared tenant), restarts the previous project's
    session, keeps it selected and fails with project_switch_failed; if that
    restart fails too, clears the selection and fails with
    project_not_selected, so later project-scoped commands stop instead of
    running with account tokens.

  blocks deselect
    Stop the active impersonation (restoring a fresh account refresh token),
    then clear that account's selected project tenant and blocks.json entry and
    drop its cached impersonation token. Run 'blocks use <tenantId>' again to
    reselect and re-impersonate.

IAM:
  blocks iam me [--json]
    Read the current user from IAM (bootstrapping/CLI operator identity, not
    a project resource). Uses the impersonated project session when a project
    is selected, otherwise the account token -- the server always resolves
    this to the root identity either way. Every other iam * command below is
    project-scoped: it requires a selected project and calls IAM using an
    impersonated project token only, never the account token.

  Users (/iam/v4/iam/users*):
    blocks iam users list [--page 1] [--page-size 20] [--email <e>] [--name <n>]
                              [--organization-id <id>] [--sort-by <field>] [--sort-desc]
                              [--filter '<json>'] [--json]
      Query users. --filter merges a raw JSON filter object over the convenience flags.
    blocks iam users get <id> [--organization-id <id>] [--json]
    blocks iam users create --email <e>|--user-name <n> [--first-name] [--last-name]
                                [--password] [--phone-number] [--organization-id]
                                [--roles a,b] [--permissions a,b] [--no-send-mail] [--no-notify-user]
                                [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
      --no-send-mail: do not send the activation mail to a brand-new account
      (it can be sent later). --no-notify-user: do not notify an existing
      account that is added to the organization. Both win over --body/--file.
    blocks iam users update <id> [--first-name] [--last-name] [--phone-number]
                                [--organization-id] [--roles a,b] [--permissions a,b]
                                [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    blocks iam users activate <userId> [--reason <text>] [--dry-run] [--yes] [--json]
    blocks iam users deactivate <userId> [--dry-run] [--yes] [--json]
    blocks iam users access grant <userId> [--roles a,b] [--permissions a,b]
                                [--organization-id] [--dry-run] [--yes] [--json]
    blocks iam users access revoke <userId> [--organization-id] [--dry-run] [--yes] [--json]
    blocks iam users exists <email> [--json]
    blocks iam email available <email> [--json]

  Roles (/iam/v4/iam/roles*):
    blocks iam roles list [--page] [--page-size] [--search] [--slugs a,b]
                              [--organization-id] [--filter '<json>'] [--json]
    blocks iam roles get <id> [--json]
    blocks iam roles create --name <n> [--slug] [--description] [--parent-role-slug]
                              [--can-create-own] [--body '<json>'|--file <path>]
                              [--dry-run] [--yes] [--json]
    blocks iam roles update <itemId> [--name] [--description] [--parent-role-slug]
                              [--propagate-to-other-org] [--can-create-own]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    blocks iam roles assign-permissions <slug> [--add-permissions a,b]
                              [--remove-permissions a,b] [--organization-id]
                              [--dry-run] [--yes] [--json]
    blocks iam roles assignable [--json]

  Permissions (/iam/v4/iam/permissions*):
    blocks iam permissions list [--page] [--page-size] [--search] [--type <0-2>]
                              [--severity <0-4>] [--resource-group] [--tags a,b]
                              [--resources a,b] [--is-built-in] [--is-archived]
                              [--roles a,b] [--organization-id] [--filter '<json>'] [--json]
    blocks iam permissions get <id> [--json]
    blocks iam permissions create --name <n> [--type] [--description] [--resource]
                              [--resource-group] [--tags a,b] [--severity] [--is-built-in]
                              [--dependent-permissions a,b] [--body '<json>'|--file <path>]
                              [--dry-run] [--yes] [--json]
    blocks iam permissions update <id> [same flags as create, plus --is-archived]
                              [--dry-run] [--yes] [--json]
    blocks iam permissions by-severity [--json]
      --type is IAM's ResourceType: 0 None, 1 Endpoint, 2 FrontendAction.
      --severity is PermissionSeverity, ordered most-severe-first, not least: 0 None,
      1 Critical, 2 High, 3 Medium, 4 Low.

  Resources (/iam/v4/iam/resource*):
    blocks iam resources groups [--json]
    blocks iam resources features [--search <text>] [--is-built-in] [--json]

  Organizations (/iam/v4/iam/organizations*):
    blocks iam organizations list [--page] [--page-size] [--search] [--ids a,b]
                              [--is-disabled] [--parent-organization-id] [--json]
    blocks iam organizations get <id> [--json]
    blocks iam organizations create --name <n> [--description] [--email] [--phone-number]
                              [--website-url] [--default-roles a,b] [--default-permissions a,b]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    blocks iam organizations update <id> [--name] [--description] [--email]
                              [--phone-number] [--website-url] [--industry] [--time-zone]
                              [--currency] [--locale] [--is-enabled]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    blocks iam organizations my [--json]
    blocks iam organizations config get [--json]
    blocks iam organizations config save [--allow-org-creation-from-cloud]
                              [--allow-org-creation-from-construct] [--allow-org-creation-from-signup]
                              [--allow-org-creation-from-portal] [--multi-org-enabled]
                              [--consent-for-multi-org-enable] [--org-name-uniqueness]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]

  Signup settings (/iam/v4/iam/signup-settings):
    blocks iam signup-settings get [--json]
    blocks iam signup-settings save [--email-password-signup] [--sso-signup]
                              [--default-roles a,b] [--default-permissions a,b]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]

MFA (/iam/v4/mfa*, project-scoped: requires a selected project, impersonated project token only):
  Every mfa-type/auth-type/user-mfa-type value is IAM's UserMfaType enum: 0 None, 1 TOTP,
  2 Email, 3 Sms, 4 WhatsApp. Only 1 and 2 have a working provider; 3 and 4 are declared
  but unimplemented. Leaving --user-mfa-type empty means no method is allowed, so MFA is
  never actually required no matter what else the policy says.
  blocks mfa config get [--json]
    Read the tenant's MFA policy.
  blocks mfa config save [--enable] [--require-for-all-users] [--allow-user-opt-out]
                              [--allow-backup-codes] [--backup-codes-count <n>]
                              [--user-mfa-type 1,2] [--required-roles a,b] [--exempt-roles a,b]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    Save the tenant's MFA policy.
  blocks mfa totp setup [--json]
    Start TOTP enrollment for the impersonated user.
  blocks mfa totp verify-setup <code> [--json]
    Confirm TOTP enrollment.
  blocks mfa totp enable --mfa-type <n> [--code <c>] [--dry-run] [--yes] [--json]
    Composed enrollment: totp setup -> (scan the printed QR/secret, enter the code --
    interactively prompted if --code is omitted) -> totp verify-setup -> method set
    --mfa-type <n> -> backup-codes generate. One sitting, one confirmation.
    Non-interactive callers must pass --code or receive interactive_input_required.
    --mfa-type is required and not defaulted: pass IAM UserMfaType 1 for TOTP
    (the same value plain mfa method set expects).
  blocks mfa generate --mfa-type <n> [--send-phone-number-as-email-domain <domain>] [--json]
    Send an OTP challenge; returns an mfaId to pass to resend/verify.
  blocks mfa resend <mfaId> [--send-phone-number-as-email-domain <domain>] [--json]
  blocks mfa verify <mfaId> <code> --auth-type <n> [--from-token-call] [--json]
  blocks mfa method set --mfa-type <n> [--dry-run] [--yes] [--json]
    Switch the impersonated user's active MFA method. IAM only branches on 1 (TOTP) and
    2 (Email) here -- any other value falls through to its disable path and turns the
    user's MFA off. Use 'blocks mfa disable' when that is what you mean.
  blocks mfa disable [--dry-run] [--yes] [--json]
  blocks mfa backup-codes list [--json]
    Returns { remaining: <count> } only -- the codes themselves are shown once, at generate.
  blocks mfa backup-codes generate [--dry-run] [--yes] [--json]
  blocks mfa backup-codes use <userId> <code> [--json]

Agents (/agents/v4/* — project-scoped: requires a selected project, impersonated project token only):
  blocks agents list [--search <s>] [--tags a,b] [--disabled] [--archived]
                     [--page <n>] [--page-size <1-100>] [--json]
  blocks agents get <agent-id> [--json]

  blocks agents create --name <n> [--description <d>] [--visibility public|private]
                       [--generate-avatar] [--body|--file] [--dry-run] [--yes] [--json]
  blocks agents update <agent-id> [--name <n>] [--description <d>] [--tags a,b|none]
                       [--visibility public|private] [--body|--file] [--dry-run] [--yes] [--json]
    Name, description, tags and visibility. Fields left out are kept.

  blocks agents configure <agent-id> [--model <model-id>] [--prompt <s>|--prompt-file <path>]
                          [--temperature <0-2>] [--max-tokens <n>]
                          [--folders a,b|none] [--tools a,b|none] [--skills a,b|none]
                          [--subagents a,b|none] [--top-k <n>] [--score-threshold <0-1>]
                          [--response-type text|json] [--response-schema-file <path.json>]
                          [--enable-<feature>[=false]] [--body|--file] [--dry-run] [--yes] [--json]
    Everything the agent runs with. Settings left out are kept; a list flag replaces
    the whole list. Features: rag, tools, skills, subagents, web-tools, guardrails,
    memory, sandbox, suggestions.

  blocks agents soul get <agent-id> [--json]
  blocks agents soul set <agent-id> (--content-file <path.md>|--content <s>)
                         [--expected-revision <n>] [--dry-run] [--yes] [--json]
  blocks agents soul clear <agent-id> [--expected-revision <n>] [--dry-run] [--yes] [--json]
    Who the agent is, how it sounds and what it values (at most 8000 characters).

  blocks agents enable|disable|archive|unarchive <agent-id> [--dry-run] [--yes] [--json]
  blocks agents publish <agent-id> [--dry-run] [--yes] [--json]
  blocks agents delete <agent-id> [--dry-run] [--yes] [--json]
  blocks agents restore <agent-id> [--dry-run] [--yes] [--json]
    A deleted agent can be restored for 10 minutes; then it is gone.

  blocks agents ask <agent-id> "<question>" [--question-file <path>] [--temporary]
                    [--dry-run] [--yes] [--json]
  blocks agents ask --conversation-id <id> "<question>" [--dry-run] [--yes] [--json]
    One turn, answered when complete. Spends AI credits, and the agent may use its tools.

  blocks agents models list [--search <s>] [--tag <t>] [--all-types] [--json]
  blocks agents guardrails list [--json]

  blocks agents kb folders list [--search <s>] [--page <n>] [--page-size <1-100>] [--json]
  blocks agents kb folders create --name <n> --description <d> [--visibility public|private]
                                  [--body|--file] [--dry-run] [--yes] [--json]
  blocks agents kb folders update <folder-id> [--name <n>] [--description <d>]
                                  [--visibility public|private] [--dry-run] [--yes] [--json]
  blocks agents kb folders agents <folder-id> [--json]
  blocks agents kb folders delete <folder-id> [--dry-run] [--yes] [--json]
    Refused while an agent uses the folder.

  blocks agents kb list --folder <id> [--type file|link|qa|text] [--search <s>]
                        [--page <n>] [--page-size <1-100>] [--json]
  blocks agents kb add-text --folder <id> (--text-file <path>|--text <s>) [--dry-run] [--yes] [--json]
  blocks agents kb add-link --folder <id> --link <url> [--recursive] [--dry-run] [--yes] [--json]
  blocks agents kb add-qa --folder <id> --question <q> --answer <a> [--dry-run] [--yes] [--json]
  blocks agents kb update <kb-id> --type <type> [--content <s>|--content-file <path>]
                          [--question <q>] [--visibility public|private] [--dry-run] [--yes] [--json]
  blocks agents kb delete <kb-id> [--dry-run] [--yes] [--json]
    Items are processed in the background: the add commands return before they are searchable.

  blocks agents kb test <agent-id> --query <q> [--top-k <n>] [--score-threshold <0-1>] [--json]
    What the agent would find in its folders. Spends AI credits.

Mail (/os/v4/Mail/* — project-scoped: requires a selected project, impersonated project token only):
  blocks mail config list [--organization-id <id|default>] [--json]
    List SMTP/inbound mail configurations for the selected project. --organization-id <id>
    lists that IAM organization's configurations plus the Default organization's; 'default'
    lists the Default organization's only; omitted lists every configuration.
  blocks mail config get <name> [--json]
  blocks mail config save [--configuration-id <id>] [--name <n>] [--host <h>] [--port <n>]
                              [--enable-ssl] [--sender-name] [--sender-address] [--sender-username]
                              [--account-password] [--inbound]
                              [--provider amazon-ses|zoho|office365-smtp] [--security-mode]
                              [--entra-tenant-id] [--client-id] [--client-secret] [--mailbox-address]
                              [--organization-id <id>] [--organization-default[=false]]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    Upsert: omit --configuration-id to create; pass it to update.
    --organization-id puts a new configuration in that IAM organization (omitted: the Default
    organization); an update keeps its organization. --organization-default marks the
    organization's default outbound configuration (refused on an inbound one).
    office365-smtp (outbound only) takes --entra-tenant-id, --client-id, --client-secret and
    --mailbox-address instead of a username/password; host, port and TLS are fixed by the server.
  blocks mail config delete <configurationId> [--dry-run] [--yes] [--json]
    Reads how many templates still name the configuration first, names a nonzero count in the
    prompt and adds templateCount to the output. It never blocks the delete.
  blocks mail config usage <configurationId>|--id <id> [--json]
    How many mail templates name the configuration. Needs blocks-os::mail::gets.
  blocks mail config duplicate <configurationId> [--client-secret] [--dry-run] [--yes] [--json]
    An office365-smtp copy needs its own --client-secret; it never shares the source's.
  blocks mail template list [--page-number] [--page-size] [--search] [--sort-by] [--sort-desc]
                              [--configuration-id] [--language] [--organization-id <id|default>]
                              [--json]
    Omitting --organization-id lists the Default organization's templates only.
  blocks mail template get <itemId> [--json]
  blocks mail template save [--item-id <id>] [--configuration-id] [--name] [--language]
                              [--subject] [--template-body] [--json-content] [--image-id]
                              [--image-url] [--organization-id <id>]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    Upsert: omit --item-id to create; pass it to update. --organization-id puts a new template
    in that IAM organization (omitted: the Default organization); an update keeps its organization.
  blocks mail template delete <itemId> [--dry-run] [--yes] [--json]
  blocks mail template clone <itemId> [--configuration-id] [--language] [--name] [--subject]
                              [--dry-run] [--yes] [--json]
  blocks mail mailbox list [--page-number] [--page-size] [--status] [--search]
                              [--start-date] [--end-date] [--inbound] [--json]
  blocks mail mailbox get <messageId> [--json]
  blocks mail send [--to a,b] [--cc a,b] [--bcc a,b] [--reply-to a,b] [--purpose <p>]
                              [--language <culture>] [--subject-data-context '<json>']
                              [--body-data-context '<json>'] [--attachments '<json>']
                              [--send-phone-number-as-email] [--project-key <key>]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    Send an email through the tenant's default mail configuration
    (/logic/v4/Mail/Send). --project-key defaults to the selected project.
  blocks mail sendtoany [same flags as mail send, plus --is-test-mail]
                              [--dry-run] [--yes] [--json]
    Same as mail send but via /logic/v4/Mail/SendToAny, which lets the mail
    provider route the send (e.g. mark it --is-test-mail).

Notification (/os/v4/Notification/* — project-scoped: requires a selected project, impersonated project token only):
  blocks notification list [--page] [--page-size] [--sort-by] [--sort-desc] [--filter] [--json]
  blocks notification get <itemId> [--json]
  blocks notification save [--name <n>] [--channel <0|1>] [--type <0-3>] [--enable-persistence]
                              [--notify-method] [--update] [--body '<json>'|--file <path>]
                              [--dry-run] [--yes] [--json]
    Pass --update when saving over an existing notification configuration.
  blocks notification delete <itemId> [--dry-run] [--yes] [--json]

Notifier (/logic/v4/Notifier/* — real-time/offline notification sends and inbox reads;
          project-scoped: requires a selected project, impersonated project token only.
          Distinct from 'notification' above, which manages notification channel
          configuration, not sending):
  blocks notifier notify [--user-ids a,b] [--roles a,b] [--connection-id <id>]
                              [--subscription-filters '<json>'] [--denormalized-payload <text>]
                              [--save-denormalized-payload-as-object] [--response-key]
                              [--response-value] [--content-available] [--configuration-name]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    Push a notification to specific users/roles, or everyone matching a subscription
    filter. Target with at least one of --user-ids/--roles/--subscription-filters.
    Needs blocks-logic::notifier::send. blocks-logic reads configurations from the root
    project for a CLI send, so a project configuration fails with
    notify_impersonation_unsupported until fixed server-side; send from the app meanwhile.
  blocks notifier list [--unread-only] [--page] [--page-size] [--sort-by] [--sort-desc]
                              [--filter] [--json]
    List the signed-in user's notifications (GetNotifications). Read-only.
  blocks notifier unread [--user-id <id>] [--context <c>] [--action-name <a>] [--value <v>]
                              [--order-by <1|2>] [--json]
    Read unread notifications matching a subscription filter. Sent as query
    parameters even though swagger documents this endpoint as GET with a JSON
    body -- the Fetch spec forbids a body on GET. Read-only.
  blocks notifier mark-read <id> [--dry-run] [--yes] [--json]
  blocks notifier mark-all-read [--dry-run] [--yes] [--json]

Storage (/os/v4/Storage/* — project-scoped: requires a selected project, impersonated project token only):
  blocks storage config list [--json]
  blocks storage config get <name> [--json]
    Each secret shows only a status (<field>Status: none|active|locked|archived|missing|
    unavailable); Blocks OS (Os area) never returns a secret value.
  blocks storage config save [--item-id <id>] [--name <n>] [--strategy] [--connection-string]
                              [--secret-key] [--access-key] [--region-endpoint] [--host] [--port]
                              [--username] [--password] [--remote-base-path] [--update]
                              [--upload-url-expiry-seconds] [--download-url-expiry-seconds]
                              [--max-file-size-bytes] [--upload-completion-required-for Public,Private]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    Upsert: omit --item-id to create; pass --update to update. Credentials are sent on create
    only. Once a configuration exists only the upload settings can change; the provider and
    its credentials are fixed.
  blocks storage config delete <name> [--dry-run] [--yes] [--json]

Domain (/os/v4/Domain/* — project-scoped: requires a selected project, impersonated project token only):
  blocks domain configure --cookie-domain <hostname> [--dry-run] [--yes] [--json]
    Set the tenant cookie/custom domain via Domain/Configure. There is no CLI
    read-back or remove today (the Blocks OS Os area exposes configure only). Mutating.

Certificate (/os/v4/Certificate/* — project-scoped: requires a selected project, impersonated project token only):
  blocks certificate upload --file <path.pem> [--third-party] [--provider-ref <id>] [--dry-run] [--yes] [--json]
    Upload a public certificate (multipart) via Certificate/UploadCertificate.
    --third-party targets an external IdP slot; --provider-ref names that provider.
    Permission: mutate-token-validation-params. Mutating.

Captcha (/os/v4/captcha/* — project-scoped: requires a selected project, impersonated project token only):
  blocks captcha list [--json]
    Every login-captcha configuration plus activeForLogin: the one blocks-iam enforces
    (the first ENABLED record in id order, or null). Read-only.
  blocks captcha get <id> [--json]
    Returns a secretId reference, never the secret value; no command reveals it.
  blocks captcha save [<id>] --provider recaptcha|hcaptcha|bcaptcha [--captcha-key <siteKey>]
                              [--captcha-secret <secret>] [--generator EasyCaptchaGenerator|HardCaptchaGenerator]
                              --enable|--enable=false [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    Omit <id> to create (then --enable or --enable=false is required); pass it to update.
    --captcha-secret stores the secret on create and REPLACES it on update; omitted
    leaves the stored secret untouched. Redacted in --dry-run output, never echoed back.
  blocks captcha enable <id> [--dry-run] [--yes] [--json]
  blocks captcha disable <id> [--dry-run] [--yes] [--json]
    Flip isEnable only (re-saves the record without a secret). The output states which
    configuration is live afterwards: several may be enabled, only the first in id order counts.
  blocks captcha delete <id> [--dry-run] [--yes] [--json]
    Also retires the stored captcha secret. Not undoable.

Secrets (/os/v4/Secrets/* — project-scoped: requires a selected project, impersonated project token only.
         The project's secret store: one named record per secret with status, access list, rotation
         and audit. The CLI NEVER prints a secret value -- there is no read-value command):
  blocks secrets list [--search <s>] [--status active|locked|deleted] [--include-deleted]
                              [--organization-id <id>] [--page <n>] [--page-size <n>] [--json]
  blocks secrets get <secretId> [--json]
    Metadata only (name, status, access, rotation, canReadValue). Read-only.
  blocks secrets set <name> --value-file <path>|--value-env <NAME>|--value <text>
                              [--description <d>] [--user-ids a,b] [--roles a,b] [--organization-id <id>]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    Always creates (names are not unique); returns {secretId}. Prefer --value-file/--value-env
    so the value stays out of shell history. The value is redacted in --dry-run output.
  blocks secrets set-many --env-file <dotenv> [--description <d>] [--organization-id <id>]
                              [--dry-run] [--yes] [--json]
    One secret per KEY=value line, named after the key; returns {secretIds: {name: id}}.
  blocks secrets update <secretId> [--name <n>] [--description <d>] [--dry-run] [--yes] [--json]
  blocks secrets rotate <secretId> --value-file <path>|--value-env <NAME>|--value <text>
                              [--dry-run] [--yes] [--json]
  blocks secrets lock <secretId> | unlock <secretId> | delete <secretId> | restore <secretId>
                              [--dry-run] [--yes] [--json]
    Locked secrets refuse value reads and rotation; delete is soft (restore undoes it).
  blocks secrets access <secretId> [--user-ids a,b] [--roles a,b] [--merge] [--clear]
                              [--dry-run] [--yes] [--json]
    Who may read the value. Replaces the list by default; --merge adds to the current
    one, --clear removes the restriction.
  blocks secrets audit [<secretId>] [--action <a>] [--actor-user-id <id>] [--from <iso>] [--to <iso>]
                              [--page <n>] [--page-size <n>] [--json]

Auth Admin (/iam/v4/auth/identity-providers*, /config, /client-credentials, /oidc-clients —
            project-scoped: requires a selected project, impersonated project token only):
  blocks auth idp list [--json]
  blocks auth idp get <id> [--json]
  blocks auth idp create --provider <p> --provider-type <t> --protocol <proto>
                              --client-id <id> [--client-secret] [--display-name] [--issuer]
                              [--scope] [--redirect-uris a,b] [--active]
                              [--authorization-url] [--token-url] [--user-info-url]
                              [--jwks-uri] [--well-known-url] [--response-type]
                              [--grant-types a,b] [--require-pkce]
                              [--token-endpoint-auth-method] [--initial-roles a,b]
                              [--initial-permissions a,b] [--icon]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    Apple-specific fields (teamId, keyId, privateKey, appleAudience) go in --body/--file
    so no private key lands in shell history.
    IAM's create endpoint stores issuer/jwksUri/wellKnownUrl but drops
    authorizationUrl/tokenUrl/userInfoUrl -- set those with 'idp update' afterward.
  blocks auth idp update <id> [same flags as create, all optional] [--dry-run] [--yes] [--json]
    provider/providerType/protocol/clientId are immutable: omit them, or echo the
    existing values exactly if you also pass --body/--file.
    The only endpoint that persists authorizationUrl/tokenUrl/userInfoUrl -- create accepts
    and drops them, and update never re-runs discovery, so values set here stick. Use it to
    repair a provider whose authorizationUrl came back null: '/idp/initiate' builds its
    redirect from that field, so hosted login goes nowhere without it. Read the endpoint
    values from the tenant's discovery document rather than composing them by hand.
  blocks auth idp delete <id> [--dry-run] [--yes] [--json]
    Irreversible; also deletes the related OIDC client registration.
  blocks auth idp status <id> --active|--active=false [--dry-run] [--yes] [--json]
    Enable/disable a provider without deleting its configuration.
  blocks auth config get [--json]
  blocks auth config save [--refresh-token-minutes] [--absolute-refresh-token-minutes]
                              [--access-token-minutes] [--remember-me-refresh-token-minutes]
                              [--wrong-attempts-to-lock] [--account-lock-duration-minutes]
                              [--oidc-enabled] [--logout-on-password-change]
                              [--password-strength-regex] [--password-strength-message]
                              [--password-policy-min-length] [--password-policy-max-length]
                              [--password-policy-require-uppercase] [--password-policy-require-lowercase]
                              [--password-policy-require-numbers] [--password-policy-require-special-chars]
                              [--password-policy-message] [--body '<json>'|--file <path>]
                              [--dry-run] [--yes] [--json]
  blocks auth client-credentials list [--json]
    The service never returns clientSecret on list.
  blocks auth client-credentials save --name <n> [--item-id <id>] [--roles a,b]
                              [--permissions a,b] [--access-token-valid-minutes] [--active]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    Omit --item-id to create; pass it to update. On create, the response carries
    clientSecret once; copy it then. List never returns it.
  blocks auth client-credentials delete <id> [--dry-run] [--yes] [--json]

  blocks auth oidc-clients list [--json]
    List registered OAuth 2.0 / OIDC client applications for the tenant. The service
    never returns client_secret here. Use rotate-secret to get one.
  blocks auth oidc-clients get <clientId> [--json]
  blocks auth oidc-clients save [--item-id <id>] [--client-display-name] [--client-type]
                              [--redirect-uris a,b] [--post-logout-redirect-uris a,b]
                              [--scope] [--allowed-scopes a,b] [--allowed-response-types a,b]
                              [--require-pkce] [--require-consent] [--require-mfa]
                              [--allowed-mfa-methods 1,2] [--front-channel-logout-uri]
                              [--back-channel-logout-uri] [--auto-redirect]
                              [--external-discovery-endpoint] [--active] [--login-mode]
                              [--client-logo-url] [--client-brand-color] [--use-tokens-cookie]
                              [--register-as-identity-provider] [--oidc-url] [--device-flow-client]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    Upsert: omit --item-id to register a new client, pass it to update an existing one.
    On create, the response's client_secret is shown once; list/get never return it.
    --client-type is not optional in practice: IAM derives tokenEndpointAuthMethod from it,
    so omitting it stores a browser/SPA client as confidential ("client_secret_post") and
    lets it request the client_credentials grant. Pass --client-type public for any
    PKCE/browser client.
    --register-as-identity-provider creates the linked identity provider in the same call.
    Its authorize/token/userinfo/jwks/issuer values are filled from the discovery document.
    When omitted, --external-discovery-endpoint defaults to
    <oidc-url>/<project>/.well-known/openid-configuration; pass it explicitly for an
    external provider or non-standard IAM base URL.
  blocks auth oidc-clients delete <clientId> [--dry-run] [--yes] [--json]
    Irreversible; revokes all tokens issued to the client.
  blocks auth oidc-clients rotate-secret <clientId> [--dry-run] [--yes] [--json]
    Generates a new client_secret, shown once; the old secret stops working immediately.

Data:
  blocks data validate [--json]
    Validate local blocks/data/schemas/*.json and blocks/data/rules.json before
    pushing. Local-only.

  blocks data schema list [--page <n>] [--page-size <n>] [--json]
    List project schemas via /data/v4/schemas using an impersonated project
    token. Read-only. Page defaults are 1/100; fails clearly on an unexpected
    response shape instead of treating it as an empty list.

  blocks data schema pull [--json]
    Download every project schema (paging through all of them) into
    blocks/data/schemas/*.json. Strips the API id, project identifiers, and
    platform-managed fields so the file is portable and re-pushable as-is.
    Writes local files only.

  blocks data schema push [--access user|public] [--dry-run] [--yes] [--json]
    Create or update project schemas via /data/v4/schemas/define. Mutating.
    Looks up the destination project's schema by name -- never trusts a local
    id/itemId, which may belong to another project -- and uses PUT with the
    destination id when found, POST otherwise. Warns when a local id is
    ignored; fails clearly instead of treating an empty response as success.
    New schemas get User access (signed-in users only) unless --access public,
    which opens read/write/edit/delete to anonymous callers; existing schemas
    keep their access. Output reports it as newSchemaAccess.

  blocks data rules pull [--json]
    Download data-access policies into blocks/data/rules.json in the CLI's
    portable format (schemaName, no itemId/schemaId). Writes local files only.

  blocks data rules deploy [--dry-run] [--yes] [--json]
    Apply schema security and data-access policies. Mutating; supports dry-run
    and confirmation. Resolves each policy's destination schema id and any
    existing policy id by name -- never reuses a source-project id. Security
    entries take a schemaName (resolved the same way) or a raw schemaId, and are
    checked (operation 0-3, policyType, accessLevel, fieldNames) before anything
    is sent, including on --dry-run. Fails before writing if a target schema is
    missing.

  blocks data reload [--dry-run] [--yes] [--json]
    Reload Data schema configuration so staged schema/rule changes become live.
    Mutating; calls POST /data/v4/schema-configurations/reload.

  blocks data sync [--access user|public] [--dry-run] [--yes] [--json]
    Composed flow: validate local schemas/rules, then data schema push ->
    data rules deploy -> data reload, so pushed changes actually go live in one
    step. Validation runs first and hard-fails before anything is sent if it
    finds errors. Prints 3 separate step outputs (one per underlying command),
    not one combined document. One confirmation covers the whole flow.
    --access is passed to the push (default user). Security entries that name a
    schemaName lock down schemas this same push creates.

  Data source configuration (/data/v4/configurations) - check this first; by default a
  project's Data Gateway runs on Blocks-managed storage and data config get is all you need.
  Only create/update a configuration if you're pointing the gateway at your own database.
    blocks data config get [--json]
    blocks data config create --connection-string <cs> [--database-name <name>]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    blocks data config update --item-id <id> [--connection-string] [--database-name]
                              [--collection-name-editable] [--collection-name-pattern]
                              [--enable-analytics] [--body '<json>'|--file <path>]
                              [--dry-run] [--yes] [--json]

  Raw Schema API (/data/v4/schemas* - beyond the file-oriented list/pull/push above):
    blocks data schema get <id> [--json]
      Non-JSON output also prints the schema's exact GraphQL operation names --
      generated names are naive string concatenation, not English
      pluralization (e.g. Company -> getCompanys/Companys, not Companies).
    blocks data schema get-by-name <schemaName> [--json]
      Full field-level detail by collection name (info-by-name).
    blocks data schema aggregation [--keyword] [--schema-name] [--collection-name]
                              [--schema-type <1|2>] [--page] [--page-size] [--sort-by]
                              [--sort-desc] [--json]
      Schemas plus an access-level summary (Public/User/Custom x Read/Write/Edit/Delete).
    blocks data schema change-logs [--json]
      Unadapted schema change logs; data reload clears these.
    blocks data schema delete <id> [--dry-run] [--yes] [--json]
      Irreversible.
    blocks data schema info list [--json]
      Entity-type schema collections with basic info.
      --schema-type: 1 Entity, 2 Dto. There is no 0.
    blocks data schema info save --schema-name <n> [--collection-name] [--schema-type <1|2>]
                              [--access user|public] [--body '<json>'|--file <path>]
                              [--dry-run] [--yes] [--json]
      Create schema metadata only (no fields yet) - pair with data schema fields.
      New schema gets User access unless --access public.
    blocks data schema info update --item-id <id> [--schema-name] [--collection-name]
                              [--schema-type <1|2>] [--body '<json>'|--file <path>]
                              [--dry-run] [--yes] [--json]
    blocks data schema fields --schema-id <schemaDefinitionItemId> [--deletable-fields a,b]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
      Add/update field definitions; the 'fields' array (name/type/isArray/isPIIData/
      isUniqueData/description) goes in --body/--file, e.g.
      --body '{"fields":[{"name":"email","type":"String"}]}'.
      type is case-sensitive: String, Int, Float, Boolean, DateTime, ID, GeoJson, or
      another schema's name. A non-array GeoJson field gets an automatic 2dsphere index.
    blocks data schema indexes list <schemaDefinitionItemId> [--json]
      User indexes (indexes, max 15) plus read-only systemIndexes (GeoJson 2dsphere).
    blocks data schema indexes create --schema-id <id> --fields name[:asc|desc],...
                              [--name <n>] [--unique] [--body '<json>'|--file <path>]
                              [--dry-run] [--yes] [--json]
      Entity schemas, scalar fields only; GeoJson fields are indexed automatically.
    blocks data schema indexes delete <indexItemId> [--dry-run] [--yes] [--json]
      Drops the MongoDB index. system:* ids (GeoJson) are refused.

  Data-access policies, single-item ops (beyond the file-oriented rules pull/deploy above):
    blocks data rules policy get <schemaName> [--json]
    blocks data rules policy delete <itemId> [--dry-run] [--yes] [--json]

  Data validation (/data/v4/data-validations* - field-level validation rules; no file-oriented
                    workflow exists for this yet, use these directly):
    blocks data validation list [--schema-id] [--field-name] [--keyword] [--page]
                              [--page-size] [--sort-by] [--sort-desc] [--json]
    blocks data validation get <validationId> [--json]
    blocks data validation by-schema <schemaId> [--json]
    blocks data validation by-schema-field <schemaId> <fieldName> [--json]
    blocks data validation save --schema-id <id> --field-name <name> [--item-id]
                              --body '<json>' (must include a "validations" array, e.g.
                              '{"validations":[{"type":1,"value":"^[0-9]+$","isActive":true}]}')
                              [--dry-run] [--yes] [--json]
      Upsert: omit --item-id to create, pass it to update.
    blocks data validation delete <validationId> [--dry-run] [--yes] [--json]

  Storage object tree (files, directories, discovery, trash, versions, and access):
    blocks data files get <fileId> [--version] [--configuration-name] [--json]
    blocks data files get-many <fileId...>|--file-ids a,b [--configuration-name] [--json]
    blocks data files info [--name] [--tenant-id] [--page] [--page-size] [--sort-by]
                              [--sort-desc] [--json]
    blocks data files upload --file <localPath> [--name] [--item-id] [--parent-id] [--tags]
                              [--access-modifier Public|Private] [--content-type]
                              [--configuration-name] [--module-name <1-11>] [--local-storage]
                              [--object-access-level Creator|Organization] [--inherits-parent-access]
                              [--dry-run] [--yes] [--json]
      Cloud: create file/version metadata, PUT bytes to the returned URL, and complete the
      upload when the storage configuration requires it. Local: one multipart request.
    blocks data files presigned-upload-url --name <fileName> [--item-id] [--parent-directory-id]
                              [--access-modifier Public|Private] [--configuration-name]
                              [--module-name <1-11>] [--meta-data] [--tags]
                              [--object-access-level Creator|Organization] [--inherits-parent-access]
                              [--size-in-bytes] [--content-type] [--checksum] [--checksum-algorithm]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
      Mutating cloud step 1: creates metadata/version and returns uploadUrl/fileId.
    blocks data files upload-to-url --url <presignedUrl> --file <localPath>
                              --content-type <type> [--blob-type BlockBlob] [--no-blob-type-header]
                              [--dry-run] [--yes] [--json]
      Step 2. Provider-direct PUT - no Blocks auth headers by design.
    blocks data files upload-to-local-storage --file <localPath> [--name] [--item-id]
                              [--parent-directory-id] [--tags] [--access-modifier Public|Private]
                              [--configuration-name] [--meta-data] [--additional-properties '<json>']
                              [--object-access-level Creator|Organization] [--inherits-parent-access]
                              [--dry-run] [--yes] [--json]
      One-call alternative to the two commands above, for local-storage-backed projects.
    blocks data files complete-upload <fileId> <fileVersionId> [--dry-run] [--yes] [--json]
      Step 3 when step 1 said uploadCompletionRequired: verify and promote the quarantined upload.
    blocks data files update-additional-info <itemId> --additional-properties '<json>'
                              [--dry-run] [--yes] [--json]
    blocks data files delete <fileId> [--configuration-name] [--event-queue-name]
                              [--permanent]
                              [--dry-run] [--yes] [--json]
      Defaults to moving the file to trash; --permanent removes bytes and metadata.
    blocks data files list [--parent-id] [--module-name <1-11>] [--type directory|file]
                              [--search] [--cursor] [--limit 1-200] [--json]
    blocks data files search <query> [--directory-id] [--type directory|file]
                              [--cursor] [--limit 1-200] [--json]
    blocks data files trash|shared [--type directory|file] [--cursor] [--limit] [--json]
    blocks data files restore <resourceId> [--dry-run] [--yes] [--json]
    blocks data files purge <resourceId> [--dry-run] [--yes] [--json]
    blocks data files directory-create <name> [--parent-id] [--module-name]
                              [--description] [--allowed-extensions pdf,docx]
                              [--dry-run] [--yes] [--json]
    blocks data files directory-get <directoryId> [--json]
    blocks data files directory-update <directoryId> [--name] [--description]
                              [--dry-run] [--yes] [--json]
    blocks data files directory-delete <directoryId> [--permanent]
                              [--dry-run] [--yes] [--json]
    blocks data files directory-move <directoryId> [--target-directory-id]
                              [--dry-run] [--yes] [--json]
    blocks data files versions <fileId> [--cursor] [--limit 1-100] [--json]
    blocks data files create-version <fileId> [--configuration-name]
                              [--dry-run] [--yes] [--json]
    blocks data files copy <fileId> --target-directory-id <id> [--copy-access-policies]
                              [--dry-run] [--yes] [--json]
    blocks data files move <fileId> --target-directory-id <id> [--dry-run] [--yes] [--json]
    blocks data files rename <fileId> --name <name> [--dry-run] [--yes] [--json]
    blocks data files access-list|access-resolve <resourceId> [--json]
    blocks data files access-grant <resourceId> --resource-type Directory|File
                              --principal-type User|Role|Everyone|Organization
                              [--principal-id] --permission View|Download|Edit|Delete|Manage|Owner
                              [--effect Allow|Deny] [--priority] [--expires-at]
                              [--dry-run] [--yes] [--json]
    blocks data files access-update <resourceId> --policy-id <id> <same policy flags>
    blocks data files access-revoke <resourceId> --policy-id <id> [--dry-run] [--yes] [--json]
    blocks data files inheritance <resourceId> --enabled=true|false [--dry-run] [--yes] [--json]
    blocks data files share <resourceId> --resource-type <type> --principal-type <type>
                              [--principal-id] --permission <permission> [--expires-at]
                              [--dry-run] [--yes] [--json]

Localization:
  blocks localization validate --module <name> --language <culture> [--file <path>] [--json]
    Validate a local i18n JSON dictionary. Supports nested JSON input and
    validates the flattened key/value set locally.

  blocks localization push --module <name> --language <culture> [--file <path>] [--route <route>] [--context <text>] [--dry-run] [--yes] [--json]
    Create or update Localization keys from a local i18n JSON dictionary via
    /localization/v4/Key/SaveKeys. Creates the module first when it is missing.

  blocks localization pull --module <name> --language <culture> [--out <path>] [--json]
    Download published cloud localization via
    /localization/v4/Key/GetCloudUilmFile and write a local JSON dictionary.

  Raw API (/localization/v4/* — project-scoped: requires a selected project, impersonated
            project token only). These call the Localization service endpoints directly,
            in addition to the file-oriented validate/push/pull commands above.

    blocks localization assistant translation-suggestion --source-text <text>
                              --destination-language <culture> [--current-language]
                              [--element-type] [--element-application-context]
                              [--element-detail-context] [--temperature] [--max-character-length]
                              [--glossary-ids a,b] [--module-id] [--destination-language-code]
                              [--body '<json>'|--file <path>] [--json]

    blocks localization config get-webhook [--json]
    blocks localization config save-webhook --url <url> --content-type <type>
                              --secret <s> --header-key <k> [--item-id <id>] [--is-disabled]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]

    blocks localization glossary save --name <n> [--item-id] [--language] [--type]
                              [--context] [--additional-note] [--is-global] [--module-ids a,b]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    blocks localization glossary list [--search] [--page-number] [--page-size]
                              [--is-global] [--module-id] [--json]
    blocks localization glossary get <itemId> [--json]
    blocks localization glossary suggested <itemId> [--max-results <n>] [--json]
    blocks localization glossary delete <itemId> [--dry-run] [--yes] [--json]

    blocks localization key save --key-name <n> --module-id <id> [--item-id] [--value]
                              [--culture] [--routes a,b] [--glossary-ids a,b] [--context]
                              [--is-new-key] [--is-partially-translated] [--should-publish]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    blocks localization key list [--key-search-text] [--search-key] [--module-ids a,b]
                              [--page-number] [--page-size] [--sort-by] [--sort-desc]
                              [--is-partially-translated] [--missing-languages a,b]
                              [--create-date-start] [--create-date-end]
                              [--last-update-date-start] [--last-update-date-end]
                              [--glossary-id] [--body '<json>'|--file <path>] [--json]
    blocks localization key get-by-names <keyName...>|--key-names a,b [--module-id] [--json]
    blocks localization key get <itemId> [--json]
    blocks localization key delete <itemId> [--dry-run] [--yes] [--json]
    blocks localization key delete-keys <itemId...>|--item-ids a,b [--dry-run] [--yes] [--json]
    blocks localization key get-timeline [--entity-id] [--user-id] [--page-number]
                              [--page-size] [--sort-by] [--sort-desc] [--create-date-start]
                              [--create-date-end] [--json]
    blocks localization key get-localization-timeline [--user-id] [--log-from]
                              [--log-from-values a,b] [--exclude-log-from-values a,b]
                              [--page-number] [--page-size] [--sort-by] [--sort-desc]
                              [--create-date-start] [--create-date-end] [--json]
    blocks localization key get-timeline-by-operation-id <operationId> [--page-number]
                              [--page-size] [--json]
    blocks localization key get-uilm-file --module <name> --language <culture> [--json]
    blocks localization key generate-uilm-file --module-id <id> [--guid]
                              [--dry-run] [--yes] [--json]
    blocks localization key translate-all --module-id <id> [--default-language]
                              [--message-co-relation-id] [--dry-run] [--yes] [--json]
    blocks localization key translate-key <keyId> --default-language <culture>
                              [--message-co-relation-id] [--dry-run] [--yes] [--json]
    blocks localization key translate-keys <keyId...>|--key-ids a,b --default-language <culture>
                              [--message-co-relation-id] [--project-key]
                              [--dry-run] [--yes] [--json]
    blocks localization key translate-and-export --module-id <id> [--default-language]
                              [--wait] [--poll-interval <seconds>] [--timeout <seconds>]
                              [--guid] [--output-type <0-5>] [--app-ids a,b] [--languages a,b]
                              [--reference-file-id] [--caller-tenant-id] [--start-date]
                              [--end-date] [--dry-run] [--yes] [--json]
      Composed flow: translate-all -> generate-uilm-file -> uilm-export. Without --wait,
      fires all 3 back to back (same as running them by hand). With --wait, polls
      GetTimelineByOperationId (using a generated messageCoRelationId) between translate
      and generate, since translation runs async and there's no documented explicit
      "done" field to check -- it stops once the timeline entry count settles across 2
      polls, or times out with a clear next-step message. Prints one output block per
      step, not a single combined document.
    blocks localization key uilm-import <fileId> [--message-co-relation-id]
                              [--dry-run] [--yes] [--json]
    blocks localization key uilm-export [--output-type <0-5>] [--app-ids a,b] [--languages a,b]
      --output-type: 0 Json (default), 1 Xml, 2 Text, 3 Xlsx, 4 Csv, 5 Xlf.
                              [--reference-file-id] [--caller-tenant-id] [--start-date]
                              [--end-date] [--message-co-relation-id] [--dry-run] [--yes] [--json]
    blocks localization key get-uilm-exported-files [--search] [--page-number] [--page-size]
                              [--create-date-start] [--create-date-end] [--json]
    blocks localization key get-language-file-generation-history [--page-number]
                              [--page-size] [--json]
    blocks localization key rollback <itemId> [--dry-run] [--yes] [--json]

    blocks localization language save --language-name <n> --language-code <c> [--item-id]
                              [--is-default] [--body '<json>'|--file <path>]
                              [--dry-run] [--yes] [--json]
    blocks localization language list [--json]
    blocks localization language list-for-tenant [--json]
    blocks localization language delete <languageName> [--dry-run] [--yes] [--json]
    blocks localization language set-default <languageName> [--dry-run] [--yes] [--json]

    blocks localization module save --module-name <n> [--item-id]
                              [--body '<json>'|--file <path>] [--dry-run] [--yes] [--json]
    blocks localization module list [--json]
    blocks localization module list-for-tenant [--json]
    blocks localization module tag-glossary <moduleId> --glossary-ids a,b
                              [--dry-run] [--yes] [--json]

Release:
  blocks release deploy [--repo <name|id>] [--domain <customDomain>]
                    [--with-secrets <dotenvFile>] [--wait] [--follow]
                    [--poll-interval <seconds>] [--timeout <seconds>]
                    [--dry-run] [--yes] [--json]
    Deploy the selected project's environment (Build/manual). Resolves the repo
    from --repo (name or id via Build/repos-list) or, when omitted, from the
    project's linked assets. Aborts if the connected branch isn't the
    environment's branch (the environment name; prod deploys from main).
    --with-secrets first syncs env vars from a dotenv file,
    --domain also sets the custom deployment domain, --wait polls the status
    field until a terminal value, --follow additionally streams build events
    to stderr. Final stdout is one verdict document. Mutating.

  blocks release setup [repo] [--hosting-provider <name|id>] [--region <name|id>]
                    [--machine-config <name|id>] [--wait] [--follow]
                    [--dry-run] [--yes] [--json]
    First-time deploy (Build/run-build): creates the deployment namespace and
    push webhook. Resolves hosting settings by name or id from Build/settings.
    Re-deploys belong to 'release deploy'. Mutating.

  blocks release status <buildId> [--wait] [--follow] [--json]
    Build status plus a stable verdict (succeeded/failed/running) derived from
    the status field. --wait polls to a terminal state; --follow also streams
    build events to stderr. Read-only.

  blocks release logs <buildId> [--follow] [--group Clone|Build|Deploy|Sast|Sca] [--json]
    Stored pipeline events of one build; --follow keeps streaming new events
    until the build is terminal. Read-only.

  blocks release builds list [repo] [--branch <b>] [--page <n>] [--page-size <n>] [--json]
    Paged builds of one repo (name or id; auto-picked when only one repo is
    registered). Read-only.

  blocks release repos list [--json]
  blocks release repo get <repo> [--json]
    Repositories registered in blocks-release for this project, and one repo's
    details with recent builds. Read-only.

  blocks release settings list [--json]
    Hosting providers, regions, and machine configs valid for 'release setup'.
    Read-only.

  blocks release domain set <domain> [--repo <name|id>] [--dry-run] [--yes] [--json]
    Set a repo's custom deployment domain (Build/repo-update). Mutating.

  blocks release git repos [--provider github] [--search <s>] [--page <n>] [--json]
  blocks release git branches <owner/repo> [--provider github] [--json]
    Browse the connected source-control account. Only 'github' is active today;
    other providers fail with provider_not_supported. Read-only.

  blocks release secrets sync [--file <dotenv>] [--repo <name|id>] [--prune]
                    [--dry-run] [--yes] [--json]
    Bulk env-var upsert from a dotenv file into the repo's secret set. Merge by
    default; --prune makes the file the whole set (listing removed key names
    first). Values are never displayed. Mutating.

  blocks release secrets list|audit [--repo <name|id>] [--json]
    Secret-set metadata and its audit trail. No key names or values. Read-only.

  blocks release secrets lock|unlock|delete|restore [--repo <name|id>]
                    [--dry-run] [--yes] [--json]
    Lifecycle of the repo's whole secret set. Delete is soft (restore undoes it).
    Mutating.

  blocks release reports get <buildId> --type sast|sca-container|sca-libraries|dast [--json]
    Security scan report for one build. Read-only.

  blocks release monitor list [--repo <name|id>] [--json]
    Monitoring/alerting entries for a deployed repo. Read-only.

  blocks release teardown <repo> [--dry-run] [--yes] [--json]
    DELETE a repo's live deployment: cancels in-flight builds and deletes the
    Kubernetes namespace. Requires the repo named explicitly; not undoable.
    Mutating.

GitHub account:
  blocks github connect [--timeout <seconds>] [--dry-run] [--json]
    Open the GitHub OAuth authorize page (same client id / scopes as the Blocks
    portal Connect GitHub button) and poll until Github/credential succeeds.
    Default timeout 300s. Mutating only on the GitHub/Blocks side -- stores
    nothing new locally.

  blocks github status [--json]
    Whether this Blocks account has a GitHub connection, and the GitHub login
    when connected. Read-only; never opens a browser.

Logic (the Blocks OS Logic area):
  blocks logic proxy list [--search <s>] [--active|--inactive] [--page <n>]
                          [--page-size <n>] [--json]
    List Proxies from /logic/v4/Proxies (verbatim). --page is 0-based.

  blocks logic proxy create (--name/--upstream/--methods | --file <path.json>)
                            [--enabled|--disabled] [--requests-per-minute <n>]
                            [--timeout-seconds <n>] [--dry-run] [--yes] [--json]
    Create a proxy (simple flags or full JSON file), then print the stored detail.

  blocks logic proxy get <proxy-id> [--json]
    Fetch one proxy. Unknown/foreign id returns {"data":null} (exit 0).

  blocks logic proxy update <proxy-id> (--name/--upstream/--methods/
                                        --requests-per-minute <n|default>/
                                        --timeout-seconds <n> | --file)
                                       [--dry-run] [--yes] [--json]
    Read-merge-write update (PUT). Mode A merges only supplied fields and keeps
    access, resilience and the rate limit; refused with PROXY_VERSION_CONFLICT
    if the proxy changed since it was read.

  blocks logic proxy enable <proxy-id> [--yes] [--json]
  blocks logic proxy disable <proxy-id> [--yes] [--json]
    Toggle Enabled via PATCH without changing other fields.

  blocks logic proxy delete <proxy-id> --yes [--json]
    Hard-delete a proxy. Requires confirmation (--yes).

  blocks logic proxy versions <proxy-id> [--page <n>] [--page-size <n>] [--json]
    Version history (newest first). Works even after the proxy was deleted.

  blocks logic proxy revert <proxy-id> <version-id> [--dry-run] [--yes] [--json]
    Revert configuration to a prior version (append-only history).

  blocks logic proxy test (<proxy-id> | --draft-file <path.json>) --method <verb>
                          [--path-suffix <s>] [--query <s>] [--body <s>]
                          [--content-type <s>] [--json]
    Exercise the proxy/draft against upstream without writing executions.

  blocks logic proxy executions <proxy-id> [--status-class all|2xx|4xx|5xx]
                                [--after-id <id>] [--page <n>] [--page-size <n>]
                                [--as-of <ISO>] [--json]
    Recent executions (rolling 24h). --after-id live-tails; --as-of pins paging.

  blocks logic proxy execution <proxy-id> <execution-id> [--json]
    One execution detail. Unknown/mismatch returns {"data":null} (exit 0).

  blocks logic proxy overview <proxy-id> [--json]
    Rolling-24h metrics overview (verbatim).

  blocks logic proxy openapi-preview (--spec-file <path> | --spec-url <url>)
                                     [--proxy-id <id>] [--json]
    Routes an OpenAPI document would produce. Read-only; send the chosen ones as
    routes via create/update --file.

  Functions (Blocks OS Function App; one TypeScript workspace per project, git-like
  drafts and commits, one deploy for all functions). Reads need
  blocks-logic::function::read, changes blocks-logic::function::manage.

  blocks logic function pull [--dir <d>] [--commit <id>|--live] [--force] [--json]
  blocks logic function push [--dir <d>] [--delete-missing] [--commit] [--message <m>]
                             [--force] [--dry-run] [--yes] [--json]
    Draft <-> local folder (default functions-app/). push sends only what
    differs, in batches (200 changes / 2 MiB), refuses files changed on the
    server and here since the pull (FN_CONFLICT) unless --force. Files: at most
    512 KiB each, 3 folders under functions/ and middleware/.

  blocks logic function files | diff [--from <c>] [--to <c|draft>] [--path <p>] [--summary]
  blocks logic function commit [--message <m>] [--yes]
  blocks logic function history [--path <p>] [--page <n>] [--page-size <n>]
  blocks logic function drop [--path <p>] [--yes]       Drop draft changes.
  blocks logic function merge [--yes]                   Merge the newest commit into the draft.
  blocks logic function conflicts <path>                Sides of a merge conflict.
  blocks logic function revert <commit-id> [--message <m>] [--yes]
  blocks logic function export [--version draft|live|<commit>] [--out <f.zip>] [--force]
  blocks logic function import <f.zip> [--conflicts mine|incoming|both]
                               [--remove-only-here] [--yes]   Review only without --yes.

  blocks logic function create <id> [--name <n>] [--visibility restricted|signed-in|public]
                               [--folder <a/b>] [--route "GET /path"]... [--yes]
    functions/<id>.ts + .blocks/functions/<id>.json. Restricted (default,
    stored as private) also creates the IAM permission fn::<id>::<8 random> with no roles.
    signed-in = any valid token, no permission; public = anyone with the project key.
  blocks logic function set <id> [--name] [--visibility] [--triggers http,action,websocket]
        [--route "M /p"]... [--clear-routes] [--tags a,b] [--actions a,b]
        [--skip-middleware a,b] [--rate-limit <n>|default] [--body-limit <n>|default]
        [--invalid-token refuse|anonymous] [--allow-impersonated-token[=false]]
        [--access-resource <res>] [--yes]
  blocks logic function settings <id> | delete <id> [--yes] | list [--draft]
  blocks logic function access show|roles|users <id> [--organization-id <o>]
  blocks logic function access grant|revoke <id> --role <slug> [--organization-id <o>] [--yes]

  blocks logic function deploy [--commit <id>] [--message <m>] [--no-wait]
                               [--timeout <s>] [--yes] [--json]
    Commits the draft when it changed, builds, waits, then records the live
    commit in Blocks OS. One deploy per project (409 FN_DEPLOY_IN_PROGRESS);
    builds per hour are capped (429 FN_DEPLOY_RATE_LIMIT).
  blocks logic function rollback [--no-wait] [--yes]
  blocks logic function deploys list | get <id> [--log] | cancel <id> [--yes] | wait <id>

  blocks logic function status | limits | rules | types [--out <dir>]
  blocks logic function pause|resume <id> | --all [--yes]
  blocks logic function switches [--websockets on|off] [--workflow-step on|off] [--yes]
  blocks logic function config list | set <key> <value> | unset <key> | status --names a --secrets b
  blocks logic function secrets list | allow <name> | remove <name>

  blocks logic function runs list [--function <id>] [--status ok|error] [--from] [--to] [--limit]
  blocks logic function runs get <request-id> | runs logs <request-id> [--after <seq>]
  blocks logic function logs [--function] [--level info|warn|error] [--kind log|call|app]
                             [--search <text>] [--from] [--to] [--before <cursor>] [--limit]
  blocks logic function stats [--function <id>] [--from] [--to] [--daily]
  blocks logic function events list [--status failed|...] [--function] [--page] [--page-size]
  blocks logic function events get|replay|delete <event-id> | events clear [--yes]

  blocks logic function invoke <id|route/path> [--method POST] [--path <p>] [--data '<json>']
        [--data-file <f>] [--query k=v]... [--header k=v]... [--as-impersonated] [--json]
        (no token by default; --as-impersonated sends your project token to the function: trusted functions only)
  blocks logic function url <id|route/path> [--path <p>]
  blocks logic function send-action <id> --action <name> [--payload '<json>'] [--yes]
  blocks logic function run-schedule <id> [--index <n>] [--yes]

  blocks logic scheduler create --name <n> --cron <expr> --url <url>
                                [--method <verb>] [--header k=v]... [--payload <s>]
                                [--signing-secret <s>] [--description <s>]
                                [--start-date <ISO>] [--end-date <ISO>]
                                [--file <path.json>] [--dry-run] [--yes] [--json]
    Create a cron-triggered webhook schedule.

  blocks logic scheduler update <schedule-id> [--name/--cron/--url/…] [--active|--inactive]
                                [--file <path.json>] [--dry-run] [--yes] [--json]
    Read-merge-write update (no GetById — list-and-filter).

  blocks logic scheduler delete <schedule-id> --yes [--json]
    Delete a schedule. Requires confirmation.

  blocks logic scheduler list [--search <s>] [--page <n>] [--page-size <n>] [--json]
    List schedules (signing secrets never echoed). --search is sent as
    SearchKey ("" when omitted).

Source control (GitHub, through the account connected via 'github connect' or the portal):
  blocks git status [--json]
    Connected repository, branch, uncommitted files, commits ahead/behind the
    last fetch. Local and read-only; exit 0 even when nothing is connected.

  blocks git init [--repo <owner/name>] [--name <n>] [--org <o>] [--public] [--branch <b>]
                  [--message <m>] [--dry-run] [--yes] [--json]
    Code exists here, not on GitHub: create the repository (private unless
    --public; --repo uses an existing empty one instead), git init if needed,
    commit, push, and record the binding in blocks.json. Refuses if a
    repository is already connected. Mutating.

  blocks git clone <owner/name> [--branch <b>] [--dir <path>] [--json]
    Code exists on GitHub, not here: clone it and write the binding plus the
    selected project into its blocks.json. Refuses a non-empty directory.

  blocks git connect <owner/name> --strategy keep-local|adopt-remote|merge
                     [--branch <b>] [--dry-run] [--yes] [--json]
    Code exists in both places and was never connected. The strategy is
    required and never guessed: keep-local overwrites the remote branch,
    adopt-remote overwrites this directory, merge joins the histories (a
    conflict aborts with merge_conflict and pushes nothing). Mutating.

  blocks git pull [--rebase] [--json]
  blocks git push [--message <m>] [--dry-run] [--yes] [--json]
    Everyday sync of the connected branch. pull refuses on uncommitted changes
    (working_tree_dirty) rather than stashing; push commits what changed and
    pushes, or reports nothingToPush. Studio runs push after each build.

  blocks git disconnect [--dry-run] [--yes] [--json]
    Forget the connected repository (blocks.json only); .git and GitHub are
    left untouched. Mutating.

Scaffold:
  blocks new web <name> [--app-domain <domain>] [--client-id <oidcClientId>] [--dry-run] [--yes]
                    [--x-blocks-key <tenantId>] [--blocks-api-url <url>] [--oidc-url <url>]
    Create a Vite React starter app that talks to Blocks exclusively through
    @seliseblocks/client (a single createBlocksClient() instance) using the SDK
    hosted IdP flow: blocksClient.auth.idp.redirectToProvider() on login click
    and blocksClient.auth.idp.callback() on /login/callback. Includes route
    guards (signed in only when IAM's auth/me answers 2xx with claims; any
    other answer or a network error means signed out, and a refused callback
    shows its error instead of navigating), auto-refresh through
    auth.oidc.refreshToken(), live
    auth/iam/localization SDK examples, a Profile landing page, environment
    config, and safe .gitignore defaults.
    Uses the selected project (see 'use') unless --x-blocks-key overrides it.
    --app-domain and --client-id are resolved from the project when omitted:
    if the project has one domain it's used automatically, otherwise you're
    prompted to choose; the OIDC client is picked from a list of the
    project's existing clients, or you can create a minimal one (display
    name + redirect URI, active, registered as a Blocks OIDC identity
    provider) on the spot, or skip and register one later from the portal or
    'auth oidc-clients save'.
    Non-interactive callers must provide --app-domain and --client-id or receive
    interactive_input_required.
    When a client id resolves, the command checks AuthController and may enable
    OIDC login. In non-interactive runs, pass --yes only after approving that
    possible tenant mutation; failure stops before scaffold files are written.
    --dry-run only reads: it prints the plan (target directory, the
    AuthController fields that would change, the OIDC client, the selection and
    blocks.json updates) and writes no files and changes nothing on the tenant.
    --client-id must be one of the project's OIDC clients
    (oidc_client_not_found otherwise).
    If --blocks-api-url is omitted, it is derived from the app domain:
    https://blocksapi.<registrable-domain> (for example, app domain
    https://dqrsf.slsblx.com uses https://blocksapi.slsblx.com). Pass a
    different Data/IAM/Localization/OS gateway URL explicitly only if your
    project uses a non-default one.
    --oidc-url defaults to https://iam.seliseblocks.com.
`);
}
