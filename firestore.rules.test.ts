import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

test('firestore.rules uses rules_version 2 and default-deny safety net', () => {
  assert.match(rules, /rules_version\s*=\s*'2'/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('firestore.rules authorizes only reinatorrez001@gmail.com as bootstrapped admin', () => {
  assert.match(rules, /reinatorrez001@gmail\.com/);
  assert.equal(/pedrosolilianne@gmail\.com/.test(rules), false);
});

test('firestore.rules covers every collection in firebase-blueprint.json', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.length >= 11);
  assert.match(rules, /match \/users_public\/\{userId\}/);
  assert.match(rules, /match \/users_private\/\{userId\}/);
  assert.match(rules, /match \/games\/\{gameId\}/);
  assert.match(rules, /match \/game_bundles\/\{gameId\}/);
  assert.match(rules, /match \/game_versions\/\{versionId\}/);
  assert.match(rules, /match \/comments\/\{commentId\}/);
  assert.match(rules, /match \/likes\/\{userId\}/);
  assert.match(rules, /match \/ratings\/\{userId\}/);
  assert.match(rules, /match \/follows\/\{followId\}/);
  assert.match(rules, /match \/reports\/\{reportId\}/);
  assert.match(rules, /match \/audit_logs\/\{logId\}/);
});

test('firestore.rules enforces email_verified, PII isolation, and no blanket open writes', () => {
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.equal(/allow read, write: if true/.test(rules), false);
  assert.equal(/allow list: if true/.test(rules), false);
  assert.match(rules, /incoming\(\)\.role in \['player', 'developer'\]/);
  assert.match(rules, /incoming\(\)\.status in \['draft', 'pending_review'\]/);
});
