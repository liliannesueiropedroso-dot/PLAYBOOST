export {
  compileProjectToHtml5Zip,
  loadBundledPixiScript,
  loadBundledThreeScript,
  type CompiledHtml5Package,
} from './export/html5/html5Compiler';
export { PORTAL_TARGETS, type Html5CompileOptions, type PortalTargetId, type PortalTargetSpec } from './export/html5/portalSdks';
export { exportProjectToZip } from './export/zipExporter';
export { validateExportManifest } from './project/validation/projectValidator';
export { normalizeProjectData } from './project/serialization/projectSerializer';
