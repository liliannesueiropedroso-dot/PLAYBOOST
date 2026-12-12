import { ENGINE_VERSION } from '../config/featureFlags';
import { GameCategory, GameOrientation } from '../types/arcade';
import type { ProcessedZipBundle } from './zipBundleProcessor';

export interface StudioExportDraft {
  id: string;
  title: string;
  shortDescription: string;
  description: string;
  category: GameCategory;
  tags: string[];
  controls: string;
  orientation: GameOrientation;
  version: string;
  changelog: string;
  zipFileName: string;
  zipSizeBytes: number;
  htmlBundle: string;
  zipManifest: string[];
  scanWarnings: string[];
  madeWithNexus: boolean;
  engineVersion: string;
}

export interface StudioDraftInput {
  projectName?: string;
  mode?: '2d' | '3d';
  orientation?: 'horizontal' | 'vertical' | GameOrientation;
  filename?: string;
  zipSizeBytes: number;
  processed: ProcessedZipBundle;
  engineVersion?: string;
}

export interface ExternalStudioExportMessage {
  projectName: string;
  mode: '2d' | '3d';
  orientation: 'horizontal' | 'vertical';
  filename: string;
  zipBytes?: ArrayBuffer;
  zipBlob?: Blob;
  htmlContent?: string;
}

export function buildStudioExportDraft(input: StudioDraftInput): StudioExportDraft {
  const rawName = (input.projectName || input.processed.suggestedTitle || 'Proyecto Nexus').trim();
  const safeTitle =
    rawName.length >= 3 ? rawName.slice(0, 60) : `${rawName || 'Juego'} Play`.slice(0, 60);
  const mode = input.mode === '3d' ? '3d' : '2d';
  const orientation: GameOrientation =
    input.orientation === 'vertical' || input.orientation === 'portrait'
      ? 'portrait'
      : input.orientation === 'any'
      ? 'any'
      : 'landscape';
  const category: GameCategory = mode === '3d' ? '3D / Voxel' : 'Arcade';
  const versionLabel = input.engineVersion || ENGINE_VERSION;
  const safeFilename =
    (input.filename || `${safeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nexus-game'}.zip`).trim();

  return {
    id: `studio-draft-${Date.now().toString(36)}`,
    title: safeTitle,
    shortDescription: `Creado en ${versionLabel} (${mode === '3d' ? '3D WebGL' : '2D PixiJS'}).`,
    description: `Proyecto ${mode === '3d' ? '3D' : '2D'} diseñado y compilado directamente desde ${versionLabel} para Playboost. Configura su portada, capturas y tráiler antes de enviarlo.`,
    category,
    tags: ['nexus-engine', mode, 'html5', 'playboost'],
    controls: 'Teclado / Ratón / Controles táctiles integrados',
    orientation,
    version: '1.0.0',
    changelog: `Compilado desde ${versionLabel} (${input.processed.filesManifest.length} archivos).`,
    zipFileName: safeFilename,
    zipSizeBytes: input.zipSizeBytes,
    htmlBundle: input.processed.htmlContent,
    zipManifest: input.processed.filesManifest,
    scanWarnings: input.processed.scan.findings,
    madeWithNexus: true,
    engineVersion: versionLabel,
  };
}

export function decodeBase64ToArrayBuffer(base64: string): ArrayBuffer {
  const clean = base64.includes(',') ? base64.split(',').pop() || '' : base64;
  if (typeof atob === 'function') {
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  }
  const buf = Buffer.from(clean, 'base64');
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

export function parseExternalStudioMessage(data: unknown): ExternalStudioExportMessage | null {
  if (!data || typeof data !== 'object') return null;
  const msg = data as Record<string, unknown>;
  const source = typeof msg.source === 'string' ? msg.source : '';
  const type = typeof msg.type === 'string' ? msg.type : '';
  const isLegacyStudioMessage =
    (source === 'nexus-engine' || source === 'nexus-studio') &&
    (type === 'playboost:export-game' || type === 'nexus:export-to-playboost');
  const isPublisherMessage =
    source === 'nexus-engine-studio' && type === 'portal:publishPackage';
  const isStudioMessage = isLegacyStudioMessage || isPublisherMessage;

  if (!isStudioMessage) return null;

  const projectObj =
    msg.project && typeof msg.project === 'object'
      ? (msg.project as Record<string, unknown>)
      : {};
  const settingsObj =
    projectObj.settings && typeof projectObj.settings === 'object'
      ? (projectObj.settings as Record<string, unknown>)
      : {};

  const projectName =
    typeof projectObj.name === 'string' && projectObj.name.trim()
      ? projectObj.name.trim()
      : typeof msg.projectName === 'string' && msg.projectName.trim()
      ? msg.projectName.trim()
      : 'Proyecto Nexus';

  const mode = projectObj.mode === '3d' || msg.mode === '3d' ? '3d' : '2d';
  const orientation =
    settingsObj.orientation === 'vertical' || msg.orientation === 'vertical'
      ? 'vertical'
      : 'horizontal';
  const filename =
    typeof msg.filename === 'string' && msg.filename.trim()
      ? msg.filename.trim()
      : `${projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nexus-game'}.zip`;

  let zipBytes: ArrayBuffer | undefined;
  let zipBlob: Blob | undefined;
  if (typeof Blob !== 'undefined' && msg.blob instanceof Blob) {
    zipBlob = msg.blob;
  } else if (msg.zipBuffer instanceof ArrayBuffer) {
    zipBytes = msg.zipBuffer;
  } else if (ArrayBuffer.isView(msg.zipBuffer)) {
    const view = msg.zipBuffer as ArrayBufferView;
    zipBytes = view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) as ArrayBuffer;
  } else if (typeof msg.zipBase64 === 'string' && msg.zipBase64.trim().length > 0) {
    try {
      zipBytes = decodeBase64ToArrayBuffer(msg.zipBase64);
    } catch {
      return null;
    }
  }

  const htmlContent =
    typeof msg.htmlContent === 'string' && msg.htmlContent.trim().length >= 20
      ? msg.htmlContent
      : undefined;

  if (!zipBytes && !zipBlob && !htmlContent) return null;

  return {
    projectName,
    mode,
    orientation,
    filename,
    zipBytes,
    zipBlob,
    htmlContent,
  };
}

export function normalizeExternalEngineUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname === '0.0.0.0');
    if (!isHttps && !isLocalHttp) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
