import JSZip from 'jszip';
import {
  compileProjectToHtml5Zip,
  loadBundledPixiScript,
  loadBundledThreeScript,
  normalizeProjectData,
  validateExportManifest,
} from '@nexus/engine/compiler';
import { StaticScanResult } from '../types/arcade';
import { buildSandboxedStorageShim } from './gameRuntimeHtml';
import { scanGameSource } from './moderation';

export interface ProcessedZipBundle {
  htmlContent: string;
  filesManifest: string[];
  totalBytes: number;
  sourceKind: 'html5-zip' | 'nexus-project-zip';
  madeWithNexus: boolean;
  suggestedTitle?: string;
  scan: StaticScanResult;
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.htm': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.fbx': 'application/octet-stream',
  '.obj': 'text/plain',
  '.mtl': 'text/plain',
  '.hdr': 'application/octet-stream',
  '.exr': 'application/octet-stream',
  '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.atlas': 'text/plain',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
};

const VENDOR_JS_REGEX =
  /(^|\/)(pixi|three|phaser|babylon|kaplay|kaboom|box2d|matter|howler|p5|jquery|nexus-runtime|nexus-3d-runtime|portal-sdk|game-data|nexus-offline-assets)([.-][^/]*)?\.js$/i;

function getExtension(filepath: string): string {
  const clean = filepath.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx).toLowerCase() : '';
}

function getMimeType(filepath: string): string {
  return MIME_TYPES[getExtension(filepath)] || 'application/octet-stream';
}

function normalizeRelativePath(baseDir: string, target: string): string {
  const stripped = target.split('?')[0].split('#')[0].trim();
  const joined = stripped.startsWith('/') ? stripped.slice(1) : baseDir ? `${baseDir}/${stripped}` : stripped;
  const parts = joined.split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

function resolveZipEntry(
  entryLookup: Map<string, JSZip.JSZipObject>,
  baseDir: string,
  refPath: string,
): { targetPath: string; fileObj: JSZip.JSZipObject } | null {
  const normalized = normalizeRelativePath(baseDir, refPath);
  const direct = entryLookup.get(normalized);
  if (direct) return { targetPath: normalized, fileObj: direct };

  const cleanRef = refPath.split('?')[0].split('#')[0].trim().replace(/^\.?\//, '');
  if (baseDir) {
    const withBase = normalizeRelativePath(baseDir, cleanRef);
    const hit = entryLookup.get(withBase);
    if (hit) return { targetPath: withBase, fileObj: hit };
  }
  const rootHit = entryLookup.get(cleanRef);
  if (rootHit) return { targetPath: cleanRef, fileObj: rootHit };
  return null;
}

function uint8ToBase64(bytes: Uint8Array): string {
  if (typeof btoa === 'function') {
    const chunkSize = 0x8000;
    let bin = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      bin += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)));
    }
    return btoa(bin);
  }
  const buf = (globalThis as { Buffer?: { from: (arr: Uint8Array) => { toString: (enc: string) => string } } }).Buffer;
  return buf ? buf.from(bytes).toString('base64') : '';
}

function escapeInlineScript(js: string): string {
  return js.replace(/<\/script/gi, '<\\/script');
}

function rewriteModuleSpecifiers(
  code: string,
  fileDir: string,
  entryLookup: Map<string, JSZip.JSZipObject>,
  baseDir: string,
): string {
  const rewriteRef = (specifier: string): string => {
    if (!specifier || (!specifier.startsWith('./') && !specifier.startsWith('../') && !specifier.startsWith('/'))) {
      return specifier;
    }
    const resolved =
      resolveZipEntry(entryLookup, fileDir || baseDir, specifier) ||
      resolveZipEntry(entryLookup, baseDir, specifier);
    if (!resolved || !/\.(m?js)$/i.test(resolved.targetPath)) return specifier;
    return `@playboost-asset/${resolved.targetPath}`;
  };

  return code
    .replace(
      /\b(from\s+)(['"])([^'"]+)\2/g,
      (_m, prefix: string, q: string, spec: string) => `${prefix}${q}${rewriteRef(spec)}${q}`,
    )
    .replace(
      /\b(import\s*\(\s*)(['"])([^'"]+)\2(\s*\))/g,
      (_m, prefix: string, q: string, spec: string, suffix: string) =>
        `${prefix}${q}${rewriteRef(spec)}${q}${suffix}`,
    )
    .replace(
      /\b(import\s+)(['"])([^'"]+)\2/g,
      (_m, prefix: string, q: string, spec: string) => `${prefix}${q}${rewriteRef(spec)}${q}`,
    );
}

function rewriteStaticHtmlAttrsOutsideCode(
  html: string,
  assetsMap: Record<string, string>,
  baseDir: string,
): string {
  const blockRegex = /(<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>)/gi;
  const parts = html.split(blockRegex);
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i]
      .replace(
        /\b(src|poster)=["']([^"']+)["']/gi,
        (full, attr: string, val: string) => {
          if (!val || val.startsWith('data:') || val.startsWith('blob:') || /^(https?:)?\/\//i.test(val)) {
            return full;
          }
          const norm = normalizeRelativePath(baseDir, val);
          const mapped = assetsMap[norm] || assetsMap[val.replace(/^\.?\//, '')];
          return mapped ? `${attr}="${mapped}"` : full;
        },
      )
      .replace(
        /(<link\b[^>]*rel=["'][^"']*icon[^"']*["'][^>]*\bhref=["'])([^"']+)(["'][^>]*>)/gi,
        (full, before: string, val: string, after: string) => {
          if (!val || val.startsWith('data:') || val.startsWith('blob:') || /^(https?:)?\/\//i.test(val)) {
            return full;
          }
          const norm = normalizeRelativePath(baseDir, val);
          const mapped = assetsMap[norm] || assetsMap[val.replace(/^\.?\//, '')];
          return mapped ? `${before}${mapped}${after}` : full;
        },
      );
  }
  return parts.join('');
}

function buildImportMapTag(
  assetsMap: Record<string, string>,
  basePrefix: string,
  baseDir: string,
  existingImportMaps: Array<{ imports?: Record<string, string>; scopes?: Record<string, Record<string, string>> }>,
): string {
  const imports: Record<string, string> = {};
  const scopes: Record<string, Record<string, string>> = {};

  const resolveMapTarget = (target: string): string | null => {
    if (!target || target.startsWith('data:') || target.startsWith('blob:') || /^(https?:)?\/\//i.test(target)) {
      return null;
    }
    const norm = normalizeRelativePath(baseDir, target);
    return assetsMap[norm] || assetsMap[target.replace(/^\.?\//, '')] || null;
  };

  for (const existing of existingImportMaps) {
    if (existing.imports && typeof existing.imports === 'object') {
      for (const [specifier, target] of Object.entries(existing.imports)) {
        if (typeof target !== 'string') continue;
        if (specifier.endsWith('/') && target.endsWith('/')) {
          const dirPrefix = normalizeRelativePath(baseDir, target);
          const cleanDir = dirPrefix ? `${dirPrefix}/` : '';
          for (const [assetKey, dataUrl] of Object.entries(assetsMap)) {
            if (!/\.(m?js)$/i.test(assetKey)) continue;
            if (!cleanDir || assetKey.startsWith(cleanDir)) {
              const relSub = cleanDir ? assetKey.slice(cleanDir.length) : assetKey;
              imports[`${specifier}${relSub}`] = dataUrl;
            }
          }
          continue;
        }
        const mapped = resolveMapTarget(target);
        imports[specifier] = mapped || target;
      }
    }
    if (existing.scopes && typeof existing.scopes === 'object') {
      for (const [scopeKey, scopeMap] of Object.entries(existing.scopes)) {
        if (!scopeMap || typeof scopeMap !== 'object') continue;
        const resolvedScope: Record<string, string> = {};
        for (const [spec, target] of Object.entries(scopeMap)) {
          if (typeof target !== 'string') continue;
          resolvedScope[spec] = resolveMapTarget(target) || target;
        }
        scopes[scopeKey] = resolvedScope;
      }
    }
  }

  for (const [key, dataUrl] of Object.entries(assetsMap)) {
    if (!/\.(m?js)$/i.test(key)) continue;
    const clean = key.replace(/^\.?\//, '');
    imports[`@playboost-asset/${clean}`] = dataUrl;
    imports[clean] = dataUrl;
    imports[`./${clean}`] = dataUrl;
    imports[`/${clean}`] = dataUrl;
    if (basePrefix && clean.startsWith(basePrefix)) {
      const stripped = clean.slice(basePrefix.length);
      imports[`@playboost-asset/${stripped}`] = dataUrl;
      imports[stripped] = dataUrl;
      imports[`./${stripped}`] = dataUrl;
      imports[`/${stripped}`] = dataUrl;
    }
  }

  if (Object.keys(imports).length === 0 && Object.keys(scopes).length === 0) return '';
  const payload = Object.keys(scopes).length > 0 ? { imports, scopes } : { imports };
  const serialized = JSON.stringify(payload).replace(/<\/script/gi, '<\\/script');
  return `<script type="importmap">\n${serialized}\n</script>`;
}

function buildAssetResolverShim(assetsMap: Record<string, string>, basePrefix: string): string {
  const serializedMap = JSON.stringify(assetsMap).replace(/<\/script/gi, '<\\/script');
  const serializedPrefix = JSON.stringify(basePrefix);
  const serializedKeys = JSON.stringify(Object.keys(assetsMap)).replace(/<\/script/gi, '<\\/script');
  return `<script data-playboost-shim="assets">
(function(){
  var map = ${serializedMap};
  var keys = ${serializedKeys};
  var basePrefix = ${serializedPrefix};
  window.__PLAYBOOST_ZIP_ASSETS__ = map;
  var lowerLookup = {};
  for (var ki = 0; ki < keys.length; ki++) {
    lowerLookup[keys[ki].toLowerCase()] = keys[ki];
  }

  function registerMapKey(key, dataUrl) {
    if (!key || !dataUrl) return;
    var clean = String(key).replace(/^\\.\\//, '').replace(/^\\//, '');
    if (!clean) return;
    if (!map[clean]) {
      keys.push(clean);
      lowerLookup[clean.toLowerCase()] = clean;
    }
    map[clean] = dataUrl;
  }

  var nexusGameDataHydrated = false;
  var nexusOfflineHydrated = false;
  function hydrateNexusMaps() {
    var gd = window.__NEXUS_GAME_DATA__;
    if (gd && !nexusGameDataHydrated) {
      try {
        if (!map['data/game.json'] && (!basePrefix || !map[basePrefix + 'data/game.json'])) {
          var gdUrl = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(gd));
          registerMapKey('data/game.json', gdUrl);
          if (basePrefix) registerMapKey(basePrefix + 'data/game.json', gdUrl);
        }
        nexusGameDataHydrated = true;
      } catch (_) {}
    }
    var oa = window.__NEXUS_OFFLINE_ASSETS__;
    if (gd && oa && !nexusOfflineHydrated && Array.isArray(gd.assets)) {
      for (var ai = 0; ai < gd.assets.length; ai++) {
        var asset = gd.assets[ai];
        if (asset && asset.path && asset.id && oa[asset.id]) {
          registerMapKey(asset.path, oa[asset.id]);
          if (basePrefix) registerMapKey(basePrefix + asset.path, oa[asset.id]);
        }
      }
      nexusOfflineHydrated = true;
    }
  }

  function lookupCandidate(candidate) {
    hydrateNexusMaps();
    if (!candidate) return null;
    if (map[candidate]) return map[candidate];
    if (basePrefix && map[basePrefix + candidate]) return map[basePrefix + candidate];
    var parts = (basePrefix + candidate).split('/');
    var stack = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!p || p === '.') continue;
      if (p === '..') stack.pop();
      else stack.push(p);
    }
    var normalized = stack.join('/');
    if (map[normalized]) return map[normalized];
    var lc = candidate.toLowerCase();
    if (lowerLookup[lc]) return map[lowerLookup[lc]];
    return null;
  }

  function resolveAssetUrl(input) {
    var raw = typeof input === 'string'
      ? input.trim()
      : (typeof URL !== 'undefined' && input instanceof URL ? input.href : '');
    if (!raw) return input;
    if (raw.startsWith('data:') || raw.startsWith('blob:')) {
      return raw;
    }

    var parentOrigin = '';
    try {
      parentOrigin =
        window.__PLAYBOOST_PARENT_ORIGIN__ ||
        (window.location && window.location.ancestorOrigins && window.location.ancestorOrigins[0]) ||
        '';
      if (!parentOrigin && document.referrer) {
        parentOrigin = new URL(document.referrer).origin;
      }
    } catch (_) {}

    var sameParentHost = false;
    if (raw.startsWith('about:srcdoc')) {
      raw = raw.slice('about:srcdoc'.length);
      sameParentHost = true;
    } else if (/^https?:\\/\\//i.test(raw)) {
      var origin = '';
      try { origin = window.location.origin; } catch (_) {}
      if (raw.startsWith('https://playboost-sandbox.local/')) {
        raw = raw.slice('https://playboost-sandbox.local/'.length);
        sameParentHost = true;
      } else if (parentOrigin && parentOrigin !== 'null' && raw.startsWith(parentOrigin + '/')) {
        raw = raw.slice(parentOrigin.length + 1);
        sameParentHost = true;
      } else if (parentOrigin && parentOrigin !== 'null' && raw === parentOrigin) {
        raw = '';
        sameParentHost = true;
      } else if (origin && origin !== 'null' && raw.startsWith(origin)) {
        raw = raw.slice(origin.length);
        sameParentHost = true;
      } else {
        return input;
      }
    } else if (raw.startsWith('//')) {
      return input;
    } else {
      sameParentHost = true;
    }

    var noHash = raw.split('#')[0].split('?')[0].replace(/^\\.\\//, '').replace(/^\\//, '');
    try { noHash = decodeURIComponent(noHash); } catch (_) {}

    var hit = lookupCandidate(noHash);
    if (hit) return hit;

    // Strip any host SPA route prefix (e.g. game/<id>/..., developer/games/new/..., category/.../...)
    if (sameParentHost && noHash.indexOf('/') !== -1) {
      var segs = noHash.split('/');
      for (var s = 1; s < segs.length; s++) {
        var sub = segs.slice(s).join('/');
        hit = lookupCandidate(sub);
        if (hit) return hit;
      }
    }

    // Fallback suffix match when loaders flatten or prepend nested directories
    var suffix = '/' + noHash;
    for (var j = 0; j < keys.length; j++) {
      if (keys[j].endsWith(suffix) || noHash.endsWith('/' + keys[j])) {
        return map[keys[j]];
      }
    }
    return input;
  }
  window.__PLAYBOOST_RESOLVE_ASSET__ = resolveAssetUrl;

  function dataUrlToResponse(dataUrl) {
    var commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    var meta = dataUrl.slice(5, commaIdx);
    var payload = dataUrl.slice(commaIdx + 1);
    var isBase64 = /;base64$/i.test(meta);
    var mime = meta.replace(/;base64$/i, '') || 'application/octet-stream';
    var bytes;
    if (isBase64) {
      var bin = atob(payload);
      bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else {
      bytes = new TextEncoder().encode(decodeURIComponent(payload));
    }
    return new Response(bytes, { status: 200, headers: { 'Content-Type': mime } });
  }

  if (typeof window.Request === 'function') {
    var OrigRequest = window.Request;
    var WrappedRequest = function(input, init) {
      if (typeof input === 'string') {
        var mappedUrl = resolveAssetUrl(input);
        return new OrigRequest(typeof mappedUrl === 'string' ? mappedUrl : input, init);
      }
      if (input && typeof URL !== 'undefined' && input instanceof URL) {
        var mappedHref = resolveAssetUrl(input.href);
        return new OrigRequest(typeof mappedHref === 'string' ? mappedHref : input.href, init);
      }
      return new OrigRequest(input, init);
    };
    WrappedRequest.prototype = OrigRequest.prototype;
    try { window.Request = WrappedRequest; } catch (_) {}
  }

  if (typeof window.fetch === 'function') {
    var origFetch = window.fetch.bind(window);
    window.fetch = function(resource, init) {
      var url = typeof resource === 'string'
        ? resource
        : (typeof URL !== 'undefined' && resource instanceof URL ? resource.href : (resource && resource.url) || '');
      var mapped = resolveAssetUrl(url);
      if (typeof mapped === 'string' && mapped.startsWith('data:')) {
        var res = dataUrlToResponse(mapped);
        if (res) return Promise.resolve(res);
        return origFetch(mapped, init);
      }
      return origFetch(resource, init);
    };
  }

  if (typeof XMLHttpRequest !== 'undefined') {
    var origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(method, url) {
      var mapped = resolveAssetUrl(url);
      return origOpen.apply(this, [method, mapped].concat(Array.prototype.slice.call(arguments, 2)));
    };
  }

  function patchPropDescriptor(Proto, prop) {
    if (!Proto) return;
    var desc = Object.getOwnPropertyDescriptor(Proto, prop);
    if (desc && desc.set && desc.configurable) {
      Object.defineProperty(Proto, prop, {
        get: desc.get,
        set: function(v) { return desc.set.call(this, resolveAssetUrl(v)); },
        configurable: true,
        enumerable: true,
      });
    }
  }
  try {
    patchPropDescriptor(typeof HTMLImageElement !== 'undefined' && HTMLImageElement.prototype, 'src');
    patchPropDescriptor(typeof HTMLAudioElement !== 'undefined' && HTMLAudioElement.prototype, 'src');
    patchPropDescriptor(typeof HTMLVideoElement !== 'undefined' && HTMLVideoElement.prototype, 'src');
    patchPropDescriptor(typeof HTMLVideoElement !== 'undefined' && HTMLVideoElement.prototype, 'poster');
    patchPropDescriptor(typeof HTMLSourceElement !== 'undefined' && HTMLSourceElement.prototype, 'src');
    patchPropDescriptor(typeof SVGImageElement !== 'undefined' && SVGImageElement.prototype, 'href');
    var origSetAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function(name, value) {
      var lower = String(name || '').toLowerCase();
      if ((lower === 'src' || lower === 'poster' || (lower === 'href' && this.tagName === 'LINK')) && typeof value === 'string') {
        var mapped = resolveAssetUrl(value);
        return origSetAttr.call(this, name, typeof mapped === 'string' ? mapped : value);
      }
      return origSetAttr.call(this, name, value);
    };
  } catch (e) {}
})();
</script>`;
}

async function rewriteCssUrls(
  cssText: string,
  cssDir: string,
  entryLookup: Map<string, JSZip.JSZipObject>,
  baseDir: string,
): Promise<string> {
  const urlMatches = Array.from(cssText.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi));
  let out = cssText;
  for (const m of urlMatches) {
    const full = m[0];
    const ref = m[2]?.trim();
    if (!ref || ref.startsWith('data:') || ref.startsWith('blob:') || /^(https?:)?\/\//i.test(ref)) {
      continue;
    }
    const resolved = resolveZipEntry(entryLookup, cssDir || baseDir, ref) || resolveZipEntry(entryLookup, baseDir, ref);
    if (resolved) {
      const bytes = await resolved.fileObj.async('uint8array');
      const dataUrl = `data:${getMimeType(resolved.targetPath)};base64,${uint8ToBase64(bytes)}`;
      out = out.replace(full, () => `url("${dataUrl}")`);
    }
  }
  return out;
}

async function extractHtml5ZipToBundle(
  zip: JSZip,
  options?: { madeWithNexus?: boolean; suggestedTitle?: string; sourceKind?: 'html5-zip' | 'nexus-project-zip' },
): Promise<ProcessedZipBundle> {
  const entries = Object.values(zip.files).filter(
    (entry) => !entry.dir && !entry.name.startsWith('__MACOSX/') && !entry.name.endsWith('.DS_Store'),
  );
  const filesManifest = entries.map((e) => e.name).sort();

  const htmlCandidates = entries
    .filter((e) => /(^|\/)index\.html?$/i.test(e.name))
    .sort((a, b) => a.name.split('/').length - b.name.split('/').length);

  const entryHtml =
    htmlCandidates[0] ||
    entries
      .filter((e) => /\.html?$/i.test(e.name))
      .sort((a, b) => a.name.split('/').length - b.name.split('/').length)[0];

  if (!entryHtml) {
    throw new Error(
      'El archivo ZIP no contiene un index.html (ni un project.json de Nexus Engine). Exporta tu juego como build HTML5 completo.',
    );
  }

  const baseDir = entryHtml.name.includes('/')
    ? entryHtml.name.slice(0, entryHtml.name.lastIndexOf('/'))
    : '';
  const entryLookup = new Map<string, JSZip.JSZipObject>();
  for (const e of entries) {
    entryLookup.set(e.name, e);
  }

  const rawHtml = await entryHtml.async('string');
  const inlinedTargets = new Set<string>([entryHtml.name]);
  const userScanSegments: string[] = [rawHtml];

  const cssRegex = /<link\b[^>]*rel=["']?stylesheet["']?[^>]*href=["']([^"']+)["'][^>]*\/?>/gi;
  const cssAltRegex = /<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']?stylesheet["']?[^>]*\/?>/gi;

  const replaceCssMatches = async (htmlInput: string, regex: RegExp): Promise<string> => {
    const matches = Array.from(htmlInput.matchAll(regex));
    let out = htmlInput;
    for (const m of matches) {
      const fullTag = m[0];
      const href = m[1];
      if (!href || /^(https?:)?\/\//i.test(href) || href.startsWith('data:')) continue;
      const found = resolveZipEntry(entryLookup, baseDir, href);
      if (found) {
        inlinedTargets.add(found.targetPath);
        const cssText = await found.fileObj.async('string');
        const cssDir = found.targetPath.includes('/')
          ? found.targetPath.slice(0, found.targetPath.lastIndexOf('/'))
          : '';
        const withUrls = await rewriteCssUrls(cssText, cssDir, entryLookup, baseDir);
        const safeCss = withUrls.replace(/<\/style/gi, '<\\/style');
        out = out.replace(
          fullTag,
          () => `<style data-inlined="${found.targetPath}">\n${safeCss}\n</style>`,
        );
      }
    }
    return out;
  };

  let processedHtml = await replaceCssMatches(rawHtml, cssRegex);
  processedHtml = await replaceCssMatches(processedHtml, cssAltRegex);

  // Also rewrite relative url(...) inside inline <style> blocks
  const styleBlockMatches = Array.from(processedHtml.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi));
  for (const sm of styleBlockMatches) {
    if (sm[1]?.includes('data-inlined=')) continue;
    const rewrittenCss = await rewriteCssUrls(sm[2], baseDir, entryLookup, baseDir);
    if (rewrittenCss !== sm[2]) {
      processedHtml = processedHtml.replace(sm[0], () => `<style${sm[1]}>${rewrittenCss}</style>`);
    }
  }

  const basePrefix = baseDir ? `${baseDir}/` : '';
  let hasNexusGameDataJs = false;
  const nexusOfflineIds = new Set<string>();

  const deferredScripts: string[] = [];
  const scriptRegex = /<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi;
  const scriptMatches = Array.from(processedHtml.matchAll(scriptRegex));
  for (const m of scriptMatches) {
    const fullTag = m[0];
    const attrsBefore = m[1] || '';
    const src = m[2];
    const attrsAfter = m[3] || '';
    if (!src || /^(https?:)?\/\//i.test(src) || src.startsWith('data:')) continue;
    const found = resolveZipEntry(entryLookup, baseDir, src);
    if (found) {
      inlinedTargets.add(found.targetPath);
      const rawJsText = await found.fileObj.async('string');
      const relTarget =
        basePrefix && found.targetPath.startsWith(basePrefix)
          ? found.targetPath.slice(basePrefix.length)
          : found.targetPath;
      if (/^js\/game-data\.js$/i.test(relTarget)) {
        hasNexusGameDataJs = true;
      } else if (/^js\/nexus-offline-assets\.js$/i.test(relTarget)) {
        try {
          const jsonPart = rawJsText
            .replace(/^\s*(?:var\s+|window\.)?__NEXUS_OFFLINE_ASSETS__\s*=\s*/, '')
            .replace(/;\s*$/, '');
          const parsedOffline = JSON.parse(jsonPart) as Record<string, unknown>;
          if (parsedOffline && typeof parsedOffline === 'object') {
            for (const [assetId, val] of Object.entries(parsedOffline)) {
              if (typeof val === 'string' && val.startsWith('data:')) {
                nexusOfflineIds.add(assetId);
              }
            }
          }
        } catch {
          // If offline asset manifest cannot be parsed, keep standard embedding safely
        }
      }
      if (!VENDOR_JS_REGEX.test(found.targetPath)) {
        userScanSegments.push(rawJsText);
      }
      const combinedAttrs = `${attrsBefore} ${attrsAfter}`;
      const typeAttrMatch = combinedAttrs.match(/\btype=["']([^"']+)["']/i);
      const isModule = typeAttrMatch?.[1]?.toLowerCase() === 'module';
      const isDeferred = !isModule && /\bdefer\b/i.test(combinedAttrs);
      const jsDir = found.targetPath.includes('/')
        ? found.targetPath.slice(0, found.targetPath.lastIndexOf('/'))
        : '';
      const jsText = isModule ? rewriteModuleSpecifiers(rawJsText, jsDir, entryLookup, baseDir) : rawJsText;
      const typeAttr = typeAttrMatch ? ` type="${typeAttrMatch[1]}"` : '';
      const inlineTag = `<script${typeAttr} data-inlined="${found.targetPath}">\n${escapeInlineScript(jsText)}\n</script>`;
      if (isDeferred) {
        deferredScripts.push(inlineTag);
        processedHtml = processedHtml.replace(fullTag, () => '');
      } else {
        processedHtml = processedHtml.replace(fullTag, () => inlineTag);
      }
    }
  }

  // Rewrite relative imports in already-inline <script type="module"> blocks
  processedHtml = processedHtml.replace(
    /(<script\b[^>]*\btype=["']module["'][^>]*>)([\s\S]*?)(<\/script>)/gi,
    (full, openTag: string, body: string, closeTag: string) => {
      if (openTag.includes('data-inlined=')) return full;
      return `${openTag}${rewriteModuleSpecifiers(body, baseDir, entryLookup, baseDir)}${closeTag}`;
    },
  );

  // Extract & remove any existing <script type="importmap"> so we can merge with local data URLs
  const existingImportMaps: Array<{
    imports?: Record<string, string>;
    scopes?: Record<string, Record<string, string>>;
  }> = [];
  processedHtml = processedHtml.replace(
    /<script\b[^>]*\btype=["']importmap["'][^>]*>([\s\S]*?)<\/script>/gi,
    (_full, jsonBody: string) => {
      try {
        const parsed = JSON.parse(jsonBody);
        if (parsed && typeof parsed === 'object') {
          existingImportMaps.push(parsed);
        }
      } catch {
        // Ignore malformed inline importmap
      }
      return '';
    },
  );

  if (deferredScripts.length > 0) {
    const block = deferredScripts.join('\n');
    if (/<\/body>/i.test(processedHtml)) {
      processedHtml = processedHtml.replace(/<\/body>/i, () => `${block}\n</body>`);
    } else {
      processedHtml = `${processedHtml}\n${block}`;
    }
  }

  // Deduplicate Nexus assets & data/game.json already embedded in js/game-data.js + js/nexus-offline-assets.js
  let nexusGameJsonPath: string | null = null;
  const nexusDedupedPaths = new Set<string>();
  if (hasNexusGameDataJs || nexusOfflineIds.size > 0) {
    const gameJsonEntry = resolveZipEntry(entryLookup, baseDir, 'data/game.json');
    if (gameJsonEntry) {
      try {
        const gameJsonObj = JSON.parse(await gameJsonEntry.fileObj.async('string')) as {
          assets?: Array<{ id?: string; path?: string }>;
        };
        if (hasNexusGameDataJs) {
          nexusGameJsonPath = gameJsonEntry.targetPath;
        }
        if (nexusOfflineIds.size > 0 && Array.isArray(gameJsonObj.assets)) {
          for (const asset of gameJsonObj.assets) {
            if (!asset?.id || !asset?.path || !nexusOfflineIds.has(asset.id)) continue;
            const resolvedAsset = resolveZipEntry(entryLookup, baseDir, asset.path);
            if (resolvedAsset) {
              nexusDedupedPaths.add(resolvedAsset.targetPath);
            }
          }
        }
      } catch {
        // Fallback: keep entries in assetsMap if game.json cannot be parsed
      }
    }
  }

  const assetsMap: Record<string, string> = {};
  const hasModuleUsage =
    existingImportMaps.length > 0 || /<script\b[^>]*\btype=["']module["'][^>]*>/i.test(processedHtml);
  for (const entry of entries) {
    if (inlinedTargets.has(entry.name)) continue;
    if (entry.name === nexusGameJsonPath || nexusDedupedPaths.has(entry.name)) continue;
    const mime = getMimeType(entry.name);
    let dataUrl: string;
    if (hasModuleUsage && /\.(m?js)$/i.test(entry.name)) {
      const modText = await entry.async('string');
      const modDir = entry.name.includes('/') ? entry.name.slice(0, entry.name.lastIndexOf('/')) : '';
      const rewrittenMod = rewriteModuleSpecifiers(modText, modDir, entryLookup, baseDir);
      const bytes = new TextEncoder().encode(rewrittenMod);
      dataUrl = `data:${mime};base64,${uint8ToBase64(bytes)}`;
    } else {
      const bytes = await entry.async('uint8array');
      dataUrl = `data:${mime};base64,${uint8ToBase64(bytes)}`;
    }
    assetsMap[entry.name] = dataUrl;
    if (baseDir && entry.name.startsWith(`${baseDir}/`)) {
      assetsMap[entry.name.slice(baseDir.length + 1)] = dataUrl;
    }
  }

  // Rewrite static HTML src/poster/icon attributes outside inline <script>/<style> code blocks
  if (Object.keys(assetsMap).length > 0) {
    processedHtml = rewriteStaticHtmlAttrsOutsideCode(processedHtml, assetsMap, baseDir);
  }

  const storageShim = buildSandboxedStorageShim();
  const hasBinaryAssets = Object.keys(assetsMap).length > 0;
  const needsAssetShim =
    hasBinaryAssets || Boolean(nexusGameJsonPath) || nexusDedupedPaths.size > 0;
  const importMapTag =
    hasBinaryAssets || existingImportMaps.length > 0
      ? buildImportMapTag(assetsMap, basePrefix, baseDir, existingImportMaps)
      : '';
  const assetShim = needsAssetShim ? buildAssetResolverShim(assetsMap, basePrefix) : '';
  const headInjection = [importMapTag, storageShim, assetShim].filter(Boolean).join('\n');

  if (headInjection) {
    if (/<head[^>]*>/i.test(processedHtml)) {
      processedHtml = processedHtml.replace(/<head([^>]*)>/i, (_m, attrs) => `<head${attrs}>\n${headInjection}`);
    } else if (/<html[^>]*>/i.test(processedHtml)) {
      processedHtml = processedHtml.replace(
        /<html([^>]*)>/i,
        (_m, attrs) => `<html${attrs}><head>\n${headInjection}\n</head>`,
      );
    } else {
      processedHtml = `${headInjection}\n${processedHtml}`;
    }
  }

  const titleMatch = rawHtml.match(/<title[^>]*>([^<]+)<\/title>/i);
  const detectedTitle = options?.suggestedTitle || titleMatch?.[1]?.trim() || undefined;
  const detectedNexus =
    options?.madeWithNexus ??
    filesManifest.some((name) => /nexus-runtime\.js|nexus-3d-runtime\.js|nexus-offline-assets\.js/i.test(name));

  const scan = scanGameSource(userScanSegments.join('\n'));
  const totalBytes = new TextEncoder().encode(processedHtml).length;

  return {
    htmlContent: processedHtml,
    filesManifest: filesManifest.slice(0, 40),
    totalBytes,
    sourceKind: options?.sourceKind || 'html5-zip',
    madeWithNexus: detectedNexus,
    suggestedTitle: detectedTitle,
    scan,
  };
}

export async function processUploadedGameZip(
  fileOrBytes: File | ArrayBuffer | Uint8Array,
  options?: { vendorScripts?: { pixi?: string; three?: string } },
): Promise<ProcessedZipBundle> {
  const zip = await JSZip.loadAsync(fileOrBytes);
  const projectJsonEntry = Object.values(zip.files).find(
    (entry) => !entry.dir && !entry.name.startsWith('__MACOSX/') && /(^|\/)project\.json$/i.test(entry.name),
  );

  if (projectJsonEntry) {
    const rawJson = await projectJsonEntry.async('string');
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new Error('El archivo project.json dentro del ZIP no contiene JSON válido.');
    }

    const validation = validateExportManifest(parsed);
    if (!validation.valid) {
      throw new Error(`Proyecto Nexus inválido: ${validation.errors[0] || 'estructura incorrecta'}`);
    }

    const manifest = parsed as { project: Parameters<typeof normalizeProjectData>[0]; assets?: Array<{ id: string; path: string }> };
    const normalized = normalizeProjectData(manifest.project);
    const assetBlobs = new Map<string, Blob>();
    const baseDir = projectJsonEntry.name.includes('/')
      ? projectJsonEntry.name.slice(0, projectJsonEntry.name.lastIndexOf('/'))
      : '';

    for (const asset of manifest.assets || []) {
      const targetPath = baseDir ? `${baseDir}/${asset.path}` : asset.path;
      const zipAsset = zip.file(targetPath) || zip.file(asset.path);
      if (zipAsset) {
        const bytes = await zipAsset.async('uint8array');
        assetBlobs.set(asset.id, new Blob([bytes.buffer as ArrayBuffer], { type: getMimeType(asset.path) }));
      }
    }

    const [pixiText, threeText] = await Promise.all([
      normalized.mode !== '3d'
        ? options?.vendorScripts?.pixi ?? loadBundledPixiScript()
        : Promise.resolve(null),
      normalized.mode === '3d'
        ? options?.vendorScripts?.three ?? loadBundledThreeScript()
        : Promise.resolve(null),
    ]);

    const compiled = await compileProjectToHtml5Zip(
      normalized,
      assetBlobs,
      {
        portal: 'web',
        scaleMode: 'letterbox',
        touchControls: true,
        showFullscreenButton: true,
        offlineAssets: true,
      },
      pixiText,
      threeText,
    );

    const compiledZip = await JSZip.loadAsync(await compiled.blob.arrayBuffer());
    return extractHtml5ZipToBundle(compiledZip, {
      madeWithNexus: true,
      suggestedTitle: normalized.name,
      sourceKind: 'nexus-project-zip',
    });
  }

  return extractHtml5ZipToBundle(zip, { sourceKind: 'html5-zip' });
}

function utf8CharByteLength(codePoint: number): number {
  if (codePoint <= 0x7f) return 1;
  if (codePoint <= 0x7ff) return 2;
  if (codePoint <= 0xffff) return 3;
  return 4;
}

export const HTML_CHUNK_UTF8_BYTES = 650_000;
export const MAX_COMPILED_HTML_CHUNKS = 64;
export const MAX_COMPILED_HTML_BYTES = HTML_CHUNK_UTF8_BYTES * MAX_COMPILED_HTML_CHUNKS;

export function splitHtmlIntoChunks(html: string, maxUtf8Bytes = HTML_CHUNK_UTF8_BYTES): string[] {
  if (!html) return [];
  const limit = Math.max(1024, maxUtf8Bytes);
  const chunks: string[] = [];
  let start = 0;
  let byteCount = 0;
  let i = 0;

  while (i < html.length) {
    const code = html.codePointAt(i) ?? 0;
    const step = code > 0xffff ? 2 : 1;
    const charBytes = utf8CharByteLength(code);
    if (byteCount + charBytes > limit && i > start) {
      chunks.push(html.slice(start, i));
      start = i;
      byteCount = 0;
    }
    byteCount += charBytes;
    i += step;
  }

  if (start < html.length) {
    chunks.push(html.slice(start));
  }
  return chunks;
}

export function reassembleHtmlChunks(chunks: string[]): string {
  return chunks.join('');
}
