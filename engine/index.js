export {
  OMNITASK_ROOT,
  getPackageVersion,
  loadCore,
  loadWorkflows,
  loadAgents,
  loadSkills,
  loadPolicies,
  loadTemplates,
  loadSchemas,
} from "./core-loader.js";

export { parseYaml, stringifyYaml } from "./lib/yaml.js";
export { parseFrontmatter, buildFrontmatter, validateSkillMarkdown } from "./lib/frontmatter.js";
export { validateSchema } from "./lib/schema-validator.js";
export {
  sha256,
  exists,
  ensureDir,
  assertWithinRoot,
  readJsonSafe,
  readTextSafe,
  writeFileAtomic,
  backupFile,
  stripJsonComments,
  parseJsonc,
  slugify,
  redactSecrets,
} from "./lib/fs-safe.js";

export {
  inspectRepository,
  collectProjectContext,
  getGitSnapshot,
  compareDocumentation,
  inspectApiContracts,
} from "./context/index.js";

export {
  getOmnitaskDir,
  initProjectMemory,
  loadConfig,
  saveConfig,
  createTask,
  getTask,
  updateTask,
  listTasks,
  checkResumability,
  recordDecision,
} from "./task-state/index.js";

export {
  evaluateApprovalGate,
  runProjectChecks,
  verifyTaskCompletion,
} from "./verification/index.js";

export {
  createExecutionPlan,
  generateAuditReport,
  generateSyncReport,
  generateTaskReport,
} from "./reporting/index.js";
