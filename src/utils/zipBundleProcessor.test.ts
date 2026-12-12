import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { createSampleProject, exportProjectToZip } from '@nexus/engine';
import {
  processUploadedGameZip,
  reassembleHtmlChunks,
  splitHtmlIntoChunks,
} from './zipBundleProcessor';

test('extracts nested HTML5 ZIP, inlines CSS/JS, and resolves relative image assets', async () => {
  const zip = new JSZip();
  zip.file(
    'my-game/index.html',
    '<!doctype html><html><head><title>Orbital Dash</title><link rel="stylesheet" href="css/app.css"></head><body><img id="hero" src="assets/ship.png"><script src="js/main.js"></script></body></html>',
  );
  zip.file('my-game/css/app.css', 'body { background: #101018; }');
  zip.file('my-game/js/main.js', 'window.gameBoot = true;');
  zip.file('my-game/assets/ship.png', new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));

  const buf = await zip.generateAsync({ type: 'uint8array' });
  const result = await processUploadedGameZip(buf);

  assert.equal(result.sourceKind, 'html5-zip');
  assert.equal(result.suggestedTitle, 'Orbital Dash');
  assert.equal(result.scan.scanStatus, 'passed');
  assert.match(result.htmlContent, /window\.gameBoot = true;/);
  assert.match(result.htmlContent, /background: #101018;/);
  assert.match(result.htmlContent, /window\.__PLAYBOOST_ZIP_ASSETS__/);
  assert.ok(result.filesManifest.includes('my-game/assets/ship.png'));
});

test('flags dangerous JS in user scripts while ignoring vendor runtimes', async () => {
  const zip = new JSZip();
  zip.file(
    'index.html',
    '<!doctype html><html><head><title>Vendor Test</title></head><body><script src="js/pixi.min.js"></script><script src="js/game.js"></script></body></html>',
  );
  zip.file('js/pixi.min.js', 'var x = new Function("return 1");');
  zip.file('js/game.js', 'eval("alert(1)");');

  const buf = await zip.generateAsync({ type: 'uint8array' });
  const result = await processUploadedGameZip(buf);

  assert.equal(result.scan.scanStatus, 'flagged');
  assert.ok(result.scan.findings.some((f) => f.includes('eval()')));
  assert.ok(!result.scan.findings.some((f) => f.includes('Function()')));
});

test('compiles editable .nexus.zip project via @nexus/engine/compiler', async () => {
  const { readFileSync } = await import('node:fs');
  const pixiCode = readFileSync('public/vendor/pixi.min.js', 'utf8');
  const sample = await createSampleProject();
  const { blob } = await exportProjectToZip(sample.project, sample.assetBlobs);
  const buf = new Uint8Array(await blob.arrayBuffer());

  const result = await processUploadedGameZip(buf, { vendorScripts: { pixi: pixiCode } });
  assert.equal(result.sourceKind, 'nexus-project-zip');
  assert.equal(result.madeWithNexus, true);
  assert.equal(result.suggestedTitle, sample.project.name);
  assert.equal(result.scan.scanStatus, 'passed');
  assert.match(result.htmlContent, /window\.NexusPortal/);
  assert.ok(!result.htmlContent.includes('src="js/pixi.min.js"'));
});

test('inlines JS containing special dollar replacement sequences without corrupting HTML', async () => {
  const zip = new JSZip();
  zip.file(
    'index.html',
    '<!doctype html><html><head><title>Dollar Safe</title></head><body><script src="js/pixi.min.js"></script><script src="js/after.js"></script></body></html>',
  );
  zip.file('js/pixi.min.js', "var re=/a/; var s=\"$' $& $$ $` $1\";");
  zip.file('js/after.js', 'window.afterLoaded = true;');
  const buf = await zip.generateAsync({ type: 'uint8array' });
  const result = await processUploadedGameZip(buf);
  assert.ok(!result.htmlContent.includes('src="js/pixi.min.js"'));
  assert.ok(result.htmlContent.includes('window.afterLoaded = true;'));
  assert.ok(result.htmlContent.includes("$' $& $$ $` $1"));
});

test('rejects invalid ZIP missing index.html and project.json', async () => {
  const zip = new JSZip();
  zip.file('readme.txt', 'solo texto');
  const buf = await zip.generateAsync({ type: 'uint8array' });

  await assert.rejects(() => processUploadedGameZip(buf), /index\.html/i);
});

test('splits and reassembles large HTML bundles losslessly across chunks', () => {
  const big = 'A'.repeat(1_550_000);
  const chunks = splitHtmlIntoChunks(big, 700_000);
  assert.equal(chunks.length, 3);
  assert.equal(reassembleHtmlChunks(chunks), big);
});

test('preserves defer script execution order, CSS url() assets, and ES module importmap', async () => {
  const zip = new JSZip();
  zip.file(
    'build/index.html',
    '<!doctype html><html><head><title>Defer & Module</title><link rel="stylesheet" href="styles/ui.css"><script defer src="js/boot.js"></script><script type="module" src="js/entry.js"></script></head><body><div id="root"></div><img id="logo" src="img/logo.png"></body></html>',
  );
  zip.file('build/styles/ui.css', '.hero { background-image: url("../img/logo.png"); }');
  zip.file('build/js/boot.js', 'window.domReadyCheck = !!document.getElementById("root");');
  zip.file('build/js/entry.js', 'import { ping } from "./chunk.js"; window.modPing = ping();');
  zip.file('build/js/chunk.js', 'export function ping() { return "ok"; }');
  zip.file('build/img/logo.png', new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));

  const buf = await zip.generateAsync({ type: 'uint8array' });
  const result = await processUploadedGameZip(buf);

  assert.match(result.htmlContent, /data-playboost-shim="storage"/);
  assert.match(result.htmlContent, /data-playboost-shim="assets"/);
  assert.match(result.htmlContent, /<script type="importmap">/);
  assert.match(result.htmlContent, /background-image:\s*url\("data:image\/png;base64,/);
  assert.match(result.htmlContent, /id="logo"\s+src="data:image\/png;base64,/);
  const rootPos = result.htmlContent.indexOf('<div id="root"></div>');
  const deferPos = result.htmlContent.indexOf('window.domReadyCheck = !!document.getElementById("root");');
  assert.ok(rootPos > -1 && deferPos > rootPos, 'deferred script must be placed after body DOM nodes');
  assert.match(result.htmlContent, /__PLAYBOOST_PARENT_ORIGIN__/);
  assert.match(result.htmlContent, /segs\.slice\(s\)\.join\('\/'\)/);
  assert.match(result.htmlContent, /dataUrlToResponse/);
});

test('compiles editable 3D .nexus.zip project using bundled Three.js runtime', async () => {
  const { readFileSync } = await import('node:fs');
  const threeCode = readFileSync('public/vendor/three.min.js', 'utf8');
  const sample = await createSampleProject();
  sample.project.mode = '3d';
  const { blob } = await exportProjectToZip(sample.project, sample.assetBlobs);
  const buf = new Uint8Array(await blob.arrayBuffer());

  const result = await processUploadedGameZip(buf, { vendorScripts: { three: threeCode } });
  assert.equal(result.sourceKind, 'nexus-project-zip');
  assert.equal(result.madeWithNexus, true);
  assert.equal(result.scan.scanStatus, 'passed');
  assert.match(result.htmlContent, /data-playboost-shim="storage"/);
  assert.match(result.htmlContent, /window\.NexusPortal/);
  assert.ok(!result.htmlContent.includes('src="js/three.min.js"'));
});

test('prepareSandboxedGameHtml injects storage shim, parent origin, and repairs legacy vendor scripts', async () => {
  const { prepareSandboxedGameHtml } = await import('./gameRuntimeHtml');
  const legacyHtml =
    '<!doctype html><html><head><title>Legacy</title><script src="js/pixi.min.js"></script></head><body><canvas id="c"></canvas></body></html>';
  const prepared = prepareSandboxedGameHtml(
    legacyHtml,
    'game-123',
    { pixi: 'window.PIXI = { VERSION: "7.0" };' },
    'http://localhost:3000',
  );
  assert.match(prepared, /__PLAYBOOST_STORAGE_SHIM__/);
  assert.match(prepared, /__PLAYBOOST_PARENT_ORIGIN__="http:\/\/localhost:3000"/);
  assert.match(prepared, /__NEXUS_PORTAL__/);
  assert.match(prepared, /window\.PIXI = \{ VERSION: "7\.0" \};/);
  assert.ok(!prepared.includes('src="js/pixi.min.js"'));
});

test('does not corrupt src="..." strings inside inlined script JSON while rewriting real HTML tags', async () => {
  const zip = new JSZip();
  zip.file(
    'index.html',
    '<!doctype html><html><head><title>Safe JS Strings</title></head><body><img id="icon" src="assets/logo.png"><script src="js/game-data.js"></script></body></html>',
  );
  zip.file(
    'js/game-data.js',
    'window.__NEXUS_GAME_DATA__ = { widgetHtml: "<img src=\\"assets/logo.png\\">" };',
  );
  zip.file('assets/logo.png', new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));

  const buf = await zip.generateAsync({ type: 'uint8array' });
  const result = await processUploadedGameZip(buf);

  assert.match(result.htmlContent, /id="icon"\s+src="data:image\/png;base64,/);
  assert.ok(result.htmlContent.includes('widgetHtml: "<img src=\\"assets/logo.png\\">"'));
});

test('resolves external Three.js ESM importmap and relative module imports into data URLs', async () => {
  const zip = new JSZip();
  zip.file(
    'index.html',
    '<!doctype html><html><head><title>ESM 3D</title><script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script></head><body><script type="module" src="js/main.js"></script></body></html>',
  );
  zip.file('vendor/three.module.js', 'export const REVISION = "187";');
  zip.file('js/helper.js', 'export const ok = true;');
  zip.file('js/main.js', 'import { REVISION } from "three"; import { ok } from "./helper.js"; window.res = [REVISION, ok];');

  const buf = await zip.generateAsync({ type: 'uint8array' });
  const result = await processUploadedGameZip(buf);

  const importMapMatches = result.htmlContent.match(/<script type="importmap">/g) || [];
  assert.equal(importMapMatches.length, 1);
  assert.match(result.htmlContent, /"three":"data:application\/javascript;base64,/);
  assert.match(result.htmlContent, /@playboost-asset\/js\/helper\.js/);
  assert.match(result.htmlContent, /from "@playboost-asset\/js\/helper\.js"/);
});

test('splitHtmlIntoChunks bounds every chunk by UTF-8 byte length for multi-byte content', () => {
  const multiByte = '🚀áéíóú🎮'.repeat(50_000);
  const chunks = splitHtmlIntoChunks(multiByte, 120_000);
  assert.ok(chunks.length > 1);
  const encoder = new TextEncoder();
  for (const chunk of chunks) {
    assert.ok(encoder.encode(chunk).length <= 120_000);
  }
  assert.equal(reassembleHtmlChunks(chunks), multiByte);
});

test('prepareSandboxedGameHtml repairs truncated Three.js inlined script and supports about:srcdoc/ URL base', async () => {
  const { detectVendorRepairNeeds, prepareSandboxedGameHtml } = await import('./gameRuntimeHtml');
  const brokenHtml =
    '<!doctype html><html><head><title>Broken 3D</title><script data-inlined="js/three.min.js">console.log("broken")</script></head><body></body></html>';
  assert.equal(detectVendorRepairNeeds(brokenHtml).needsThree, true);
  const repaired = prepareSandboxedGameHtml(
    brokenHtml,
    'game-3d',
    { three: 'window.THREE = { WebGLRenderer: function(){} };' },
    'http://localhost:3000',
  );
  assert.match(repaired, /window\.THREE = \{ WebGLRenderer: function\(\)\{\} \};/);
  assert.match(repaired, /indexOf\('about:srcdoc'\)\s*===\s*0/);
});

test('deduplicates Nexus 3D binary GLB/FBX assets and game.json when js/nexus-offline-assets.js is inlined', async () => {
  const { readFileSync } = await import('node:fs');
  const { compileProjectToHtml5Zip } = await import('@nexus/engine/compiler');
  const threeCode = readFileSync('public/vendor/three.min.js', 'utf8');
  const sample = await createSampleProject();
  sample.project.mode = '3d';

  const bigGlbPayload = new Uint8Array(180_000);
  bigGlbPayload.fill(0x47);
  const bigFbxPayload = new Uint8Array(180_000);
  bigFbxPayload.fill(0x46);

  sample.project.assets.push(
    {
      id: 'asset_glb_hero',
      name: 'hero_mesh',
      filename: 'Aj.glb',
      mimeType: 'model/gltf-binary',
      kind: 'model3d',
      format: 'glb',
      size: bigGlbPayload.byteLength,
      width: 0,
      height: 0,
      thumbnailDataUrl: '',
      createdAt: 1000,
    },
    {
      id: 'asset_fbx_run',
      name: 'fast_run',
      filename: 'Fast_Run.fbx',
      mimeType: 'application/octet-stream',
      kind: 'model3d',
      format: 'fbx',
      size: bigFbxPayload.byteLength,
      width: 0,
      height: 0,
      thumbnailDataUrl: '',
      createdAt: 1000,
    },
  );
  sample.assetBlobs.set('asset_glb_hero', new Blob([bigGlbPayload], { type: 'model/gltf-binary' }));
  sample.assetBlobs.set('asset_fbx_run', new Blob([bigFbxPayload], { type: 'application/octet-stream' }));

  const compiled = await compileProjectToHtml5Zip(
    sample.project,
    sample.assetBlobs,
    {
      portal: 'playboost',
      scaleMode: 'letterbox',
      touchControls: true,
      showFullscreenButton: true,
      offlineAssets: true,
    },
    undefined,
    threeCode,
  );

  const zipBytes = new Uint8Array(await compiled.blob.arrayBuffer());
  const result = await processUploadedGameZip(zipBytes, { vendorScripts: { three: threeCode } });

  assert.equal(result.madeWithNexus, true);
  assert.match(result.htmlContent, /data-inlined="js\/nexus-offline-assets\.js"/);
  assert.match(result.htmlContent, /data-inlined="js\/three\.min\.js"/);
  assert.match(result.htmlContent, /data-inlined="js\/nexus-3d-runtime\.js"/);
  assert.match(result.htmlContent, /<\/body>/);
  assert.match(result.htmlContent, /hydrateNexusMaps/);
  assert.match(result.htmlContent, /WrappedRequest/);

  // Deduplicated assetsMap must NOT store a second copy of the binary GLB/FBX assets or data/game.json
  const glbB64 = Buffer.from(bigGlbPayload).toString('base64');
  const firstHit = result.htmlContent.indexOf(glbB64);
  const secondHit = firstHit >= 0 ? result.htmlContent.indexOf(glbB64, firstHit + glbB64.length) : -1;
  assert.ok(firstHit > -1, 'GLB payload must exist once inside js/nexus-offline-assets.js');
  assert.equal(secondHit, -1, 'GLB payload must not be duplicated into assetsMap');
  assert.ok(!result.htmlContent.includes('"data/game.json":"data:'), 'data/game.json must be hydrated from __NEXUS_GAME_DATA__');
});

test('splits 25 MB 3D bundles within 64 chunks without truncation and rejects oversized >42 MB submissions', async () => {
  const { MAX_COMPILED_HTML_CHUNKS, HTML_CHUNK_UTF8_BYTES } = await import('./zipBundleProcessor');
  const { validateGameSubmission } = await import('./moderation');

  const large25Mb = 'X'.repeat(25 * 1024 * 1024);
  const chunks = splitHtmlIntoChunks(large25Mb, HTML_CHUNK_UTF8_BYTES);
  assert.ok(chunks.length <= MAX_COMPILED_HTML_CHUNKS, `Expected <= 64 chunks, got ${chunks.length}`);
  assert.equal(reassembleHtmlChunks(chunks), large25Mb);

  const tooHuge45Mb = 'Y'.repeat(45 * 1024 * 1024);
  const check = validateGameSubmission({
    title: 'Mega World 3D',
    description: 'Juego 3D masivo con modelos pesados para prueba de limite.',
    category: '3D / Voxel',
    version: '1.0.0',
    thumbnailUrl: 'data:image/jpeg;base64,AAAA',
    sourceCode: tooHuge45Mb,
  });
  assert.equal(check.valid, false);
  assert.ok(check.errors.some((e) => e.includes('límite de almacenamiento')));
});


