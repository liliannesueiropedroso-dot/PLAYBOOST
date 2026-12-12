export {
  NEXUS_ENGINE_PHASE,
  NEXUS_FORMAT_VERSION,
  NEXUS_PROJECT_FORMAT,
  createSceneForProject,
  isValidProjectRecord,
  type CommandBarHistoryEntry,
  type ExportedProjectManifest,
  type NexusPluginPackage,
  type NexusProject,
  type NexusProjectSummary,
  type NexusScriptAsset,
  type PrefabDefinition,
  type ProjectAssetMeta,
  type ProjectFolder,
  type ProjectSettings,
} from './project/models/project';
export {
  buildAssetArchivePath,
  normalizeProjectData,
  serializeProjectToManifest,
} from './project/serialization/projectSerializer';
export {
  validateExportManifest,
  validateProjectData,
  type ValidationIssue,
  type ValidationResult,
} from './project/validation/projectValidator';
export { createSampleProject } from './project/sample/sampleProject';
export { buildProjectFromTemplate, type CreateProjectInput } from './project/templates/projectTemplates';

