import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ENGINE_VERSION, SDK_VERSION } from '../config/featureFlags';
import { db } from '../firebase';
import {
  AuditLogRecord,
  BentoSize,
  CommentRecord,
  DeveloperProfile,
  GameAgeRating,
  GameBadge,
  GameCategory,
  GameOrientation,
  GameRecord,
  GameVersionRecord,
  ReactionType,
  ReportRecord,
  UserAccount,
} from '../types/arcade';
import { slugifyTitle } from '../utils/catalog';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';
import { computeSha256Hex } from '../utils/mediaProcessor';
import {
  HTML_CHUNK_UTF8_BYTES,
  MAX_COMPILED_HTML_BYTES,
  MAX_COMPILED_HTML_CHUNKS,
  reassembleHtmlChunks,
  splitHtmlIntoChunks,
} from '../utils/zipBundleProcessor';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function mapGameDoc(id: string, data: Record<string, unknown>): GameRecord {
  return {
    id,
    slug: String(data.slug || id),
    title: String(data.title || ''),
    shortDescription: data.shortDescription ? String(data.shortDescription) : undefined,
    description: String(data.description || ''),
    category: (data.category as GameCategory) || 'Arcade',
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    controls: data.controls ? String(data.controls) : undefined,
    orientation: (data.orientation as GameOrientation) || 'landscape',
    ageRating: (data.ageRating as GameAgeRating) || 'all',
    languages: Array.isArray(data.languages) ? data.languages.map(String) : ['Español'],
    engineVersion: data.engineVersion ? String(data.engineVersion) : ENGINE_VERSION,
    sdkVersion: data.sdkVersion ? String(data.sdkVersion) : SDK_VERSION,
    thumbnailUrl: String(data.thumbnailUrl || ''),
    screenshots: Array.isArray(data.screenshots) ? data.screenshots.map(String) : [],
    trailerUrl: data.trailerUrl ? String(data.trailerUrl) : undefined,
    runtimeKey: String(data.runtimeKey || 'studio-custom'),
    developerId: String(data.developerId || ''),
    developerName: String(data.developerName || 'Developer'),
    status: (data.status as GameRecord['status']) || 'draft',
    rejectionReason: data.rejectionReason ? String(data.rejectionReason) : undefined,
    badge: (data.badge as GameRecord['badge']) || 'none',
    bentoSize: (data.bentoSize as BentoSize) || '1x1',
    madeWithNexus: Boolean(data.madeWithNexus),
    fpsVerified: Boolean(data.fpsVerified),
    zipManifest: Array.isArray(data.zipManifest) ? data.zipManifest.map(String) : undefined,
    scanFindings: Array.isArray(data.scanFindings) ? data.scanFindings.map(String) : undefined,
    version: String(data.version || '1.0.0'),
    scanStatus: (data.scanStatus as GameRecord['scanStatus']) || 'passed',
    playsCount: Number(data.playsCount || 0),
    likesCount: Number(data.likesCount || 0),
    ratingSum: Number(data.ratingSum || 0),
    ratingCount: Number(data.ratingCount || 0),
    commentsCount: Number(data.commentsCount || 0),
    avgFps: Number(data.avgFps ?? 60),
    avgLoadMs: Number(data.avgLoadMs ?? 280),
    avgDurationSec: Number(data.avgDurationSec ?? 0),
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
    publishedAtMs: data.publishedAt ? toMillis(data.publishedAt) : undefined,
  };
}

function mapCommentDoc(id: string, data: Record<string, unknown>): CommentRecord {
  const rawReactions = (data.reactions as Record<string, unknown>) || {};
  return {
    id,
    gameId: String(data.gameId || ''),
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Jugador'),
    authorAvatar: data.authorAvatar ? String(data.authorAvatar) : undefined,
    authorBadges: Array.isArray(data.authorBadges) ? data.authorBadges.map(String) : [],
    text: String(data.text || ''),
    parentId: data.parentId ? String(data.parentId) : undefined,
    isFeatured: Boolean(data.isFeatured),
    reactions: {
      like: Number(rawReactions.like || 0),
      love: Number(rawReactions.love || 0),
      wow: Number(rawReactions.wow || 0),
      fire: Number(rawReactions.fire || 0),
      laugh: Number(rawReactions.laugh || 0),
    },
    status: (data.status as CommentRecord['status']) || 'active',
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function mapVersionDoc(id: string, data: Record<string, unknown>): GameVersionRecord {
  return {
    id,
    gameId: String(data.gameId || ''),
    developerId: String(data.developerId || ''),
    version: String(data.version || '1.0.0'),
    hash: String(data.hash || ''),
    sizeBytes: Number(data.sizeBytes || 0),
    scanStatus: (data.scanStatus as 'passed' | 'flagged') || 'passed',
    reviewStatus: (data.reviewStatus as 'pending' | 'approved' | 'rejected') || 'pending',
    changelog: data.changelog ? String(data.changelog) : undefined,
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function fetchPublishedGames(): Promise<GameRecord[]> {
  const path = 'games';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapGameDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
    return [];
  }
}

export async function fetchDeveloperGames(developerId: string): Promise<GameRecord[]> {
  const path = 'games';
  try {
    const q = query(
      collection(db, path),
      where('developerId', '==', developerId),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapGameDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchGameByIdOrSlug(idOrSlug: string): Promise<GameRecord | null> {
  try {
    const directSnap = await getDoc(doc(db, 'games', idOrSlug));
    if (directSnap.exists()) {
      return mapGameDoc(directSnap.id, directSnap.data() as Record<string, unknown>);
    }
    const q = query(
      collection(db, 'games'),
      where('slug', '==', idOrSlug),
      where('status', '==', 'published'),
      limit(1),
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return mapGameDoc(d.id, d.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function fetchGameBundle(gameId: string): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'game_bundles', gameId));
    if (!snap.exists()) return null;
    const data = snap.data();
    const chunkCount = Number(data.chunkCount || 1);
    if (chunkCount > 1) {
      const chunkSnaps = await Promise.all(
        Array.from({ length: chunkCount }, (_, i) =>
          getDoc(doc(db, 'game_bundles', gameId, 'chunks', `chunk_${i}`)),
        ),
      );
      if (chunkSnaps.some((s) => !s.exists() || typeof s.data()?.content !== 'string')) {
        return null;
      }
      const chunks = chunkSnaps.map((s) => String(s.data()?.content ?? ''));
      const joined = reassembleHtmlChunks(chunks);
      if (joined.trim().length > 0) return joined;
    }
    return data.htmlContent ? String(data.htmlContent) : null;
  } catch {
    return null;
  }
}

function validateAndChunkHtmlBundle(rawHtml: string): {
  htmlFull: string;
  sizeBytes: number;
  chunks: string[];
} {
  const htmlFull = rawHtml.trim();
  if (htmlFull.length < 20) {
    throw new Error(
      'Debes subir un paquete ZIP HTML5 válido o compilar el juego desde Nexus Engine antes de publicar.',
    );
  }
  const sizeBytes = new TextEncoder().encode(htmlFull).length;
  const chunks = splitHtmlIntoChunks(htmlFull, HTML_CHUNK_UTF8_BYTES);
  if (chunks.length > MAX_COMPILED_HTML_CHUNKS) {
    const sizeMb = (sizeBytes / (1024 * 1024)).toFixed(1);
    const maxMb = (MAX_COMPILED_HTML_BYTES / (1024 * 1024)).toFixed(1);
    throw new Error(
      `El paquete HTML5 compilado pesa ${sizeMb} MB y supera el límite máximo de ${maxMb} MB (${MAX_COMPILED_HTML_CHUNKS} bloques). Reduce o comprime los modelos 3D/texturas antes de publicar.`,
    );
  }
  return { htmlFull, sizeBytes, chunks };
}

async function saveGameBundle(
  gameId: string,
  developerId: string,
  htmlContent: string,
  hash: string,
  sizeBytes: number,
  precomputedChunks?: string[],
): Promise<void> {
  const chunks = precomputedChunks || splitHtmlIntoChunks(htmlContent, HTML_CHUNK_UTF8_BYTES);
  const chunkCount = Math.max(1, chunks.length);
  if (chunkCount > MAX_COMPILED_HTML_CHUNKS) {
    const maxMb = (MAX_COMPILED_HTML_BYTES / (1024 * 1024)).toFixed(1);
    throw new Error(`El paquete compilado excede el máximo de ${maxMb} MB permitidos en almacenamiento.`);
  }
  try {
    let ownerDeveloperId = developerId;
    try {
      const existingBundle = await getDoc(doc(db, 'game_bundles', gameId));
      if (existingBundle.exists() && existingBundle.data()?.developerId) {
        ownerDeveloperId = String(existingBundle.data().developerId);
      }
    } catch {
      // Proceed with caller developerId when checking existing bundle is restricted
    }

    if (chunkCount > 1) {
      const BATCH_SIZE = 6;
      for (let offset = 0; offset < chunks.length; offset += BATCH_SIZE) {
        const batchSlice = chunks.slice(offset, offset + BATCH_SIZE);
        await Promise.all(
          batchSlice.map((content, localIdx) => {
            const index = offset + localIdx;
            return setDoc(doc(db, 'game_bundles', gameId, 'chunks', `chunk_${index}`), {
              gameId,
              developerId: ownerDeveloperId,
              index,
              content,
            });
          }),
        );
      }
    }

    await setDoc(doc(db, 'game_bundles', gameId), {
      gameId,
      developerId: ownerDeveloperId,
      htmlContent: chunkCount === 1 ? chunks[0] || htmlContent : '',
      chunkCount,
      hash,
      sizeBytes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `game_bundles/${gameId}`);
  }
}

export async function fetchGameVersions(
  gameId: string,
  developerId?: string,
): Promise<GameVersionRecord[]> {
  try {
    const q = developerId
      ? query(
          collection(db, 'game_versions'),
          where('developerId', '==', developerId),
          limit(60),
        )
      : query(
          collection(db, 'game_versions'),
          where('gameId', '==', gameId),
          limit(30),
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapVersionDoc(d.id, d.data() as Record<string, unknown>))
      .filter((v) => v.gameId === gameId)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    return [];
  }
}

export async function fetchAllGamesForAdmin(): Promise<GameRecord[]> {
  const path = 'games';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapGameDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function clampUtf8(input: string, maxBytes: number): string {
  const encoder = new TextEncoder();
  if (encoder.encode(input).length <= maxBytes) return input;
  let end = input.length;
  while (end > 0 && encoder.encode(input.slice(0, end)).length > maxBytes) {
    end -= Math.max(1, Math.floor((encoder.encode(input.slice(0, end)).length - maxBytes) / 2));
  }
  return input.slice(0, Math.max(0, end));
}

export async function createGameDraftFromStudio(
  account: UserAccount,
  input: {
    title: string;
    shortDescription: string;
    description: string;
    category: GameCategory;
    tags: string[];
    controls: string;
    orientation: GameOrientation;
    ageRating: GameAgeRating;
    languages: string[];
    thumbnailUrl: string;
    screenshots: string[];
    trailerUrl?: string;
    version: string;
    changelog: string;
    htmlContent: string;
    scanStatus: 'passed' | 'flagged';
    status?: 'draft' | 'pending_review' | 'published';
    madeWithNexus?: boolean;
    zipManifest?: string[];
    scanFindings?: string[];
  },
): Promise<GameRecord> {
  const gameId = `game-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const versionId = `ver-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const cleanTitle = clampUtf8(input.title.trim(), 60);
  const cleanShort = clampUtf8(input.shortDescription.trim(), 180);
  const cleanDesc = clampUtf8(input.description.trim(), 2000);
  const cleanTags = input.tags
    .map((t) => clampUtf8(t.trim(), 24))
    .filter(Boolean)
    .slice(0, 6);
  const cleanLangs = input.languages
    .map((l) => clampUtf8(l.trim(), 16))
    .filter(Boolean)
    .slice(0, 8);
  const cleanShots = input.screenshots.filter((s) => Boolean(s) && s.length <= 350000).slice(0, 5);
  const targetStatus = input.status || 'draft';

  const { htmlFull, sizeBytes, chunks } = validateAndChunkHtmlBundle(input.htmlContent);
  const hash = await computeSha256Hex(htmlFull);

  const rawDevName = account.username.trim();
  const safeDevName = clampUtf8(rawDevName.length >= 2 ? rawDevName : 'Developer Playboost', 40);
  const safeSlug = `${slugifyTitle(cleanTitle).slice(0, 60)}-${gameId.slice(-4)}`.slice(0, 80);
  const safeVersion = clampUtf8(input.version.trim() || '1.0.0', 20) || '1.0.0';
  const safeTrailer = input.trailerUrl?.trim() ? clampUtf8(input.trailerUrl.trim(), 595000) : '';
  const cleanManifest = (input.zipManifest || []).map((f) => clampUtf8(f, 200)).slice(0, 60);
  const cleanFindings = (input.scanFindings || []).map((f) => clampUtf8(f, 200)).slice(0, 20);

  const gamePayload = {
    id: gameId,
    slug: safeSlug,
    title: cleanTitle,
    ...(cleanShort ? { shortDescription: cleanShort } : {}),
    description: cleanDesc,
    category: input.category,
    tags: cleanTags,
    ...(input.controls.trim() ? { controls: clampUtf8(input.controls.trim(), 300) } : {}),
    orientation: input.orientation,
    ageRating: input.ageRating,
    languages: cleanLangs.length > 0 ? cleanLangs : ['Español'],
    engineVersion: clampUtf8(ENGINE_VERSION, 24),
    sdkVersion: clampUtf8(SDK_VERSION, 24),
    thumbnailUrl: input.thumbnailUrl.slice(0, 345000),
    ...(cleanShots.length > 0 ? { screenshots: cleanShots } : {}),
    ...(safeTrailer ? { trailerUrl: safeTrailer } : {}),
    runtimeKey: input.madeWithNexus ? 'nexus-engine-1.2' : 'html5-zip-bundle',
    developerId: account.uid,
    developerName: safeDevName,
    status: targetStatus,
    badge: 'Nuevo' as const,
    bentoSize: '1x1' as BentoSize,
    madeWithNexus: Boolean(input.madeWithNexus),
    fpsVerified: false,
    ...(cleanManifest.length > 0 ? { zipManifest: cleanManifest } : {}),
    ...(cleanFindings.length > 0 ? { scanFindings: cleanFindings } : {}),
    version: safeVersion,
    scanStatus: input.scanStatus,
    playsCount: 0,
    likesCount: 0,
    ratingSum: 0,
    ratingCount: 0,
    commentsCount: 0,
    avgFps: 60,
    avgLoadMs: 220,
    avgDurationSec: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    ...(targetStatus === 'published' ? { publishedAt: serverTimestamp() } : {}),
  };

  await saveGameBundle(gameId, account.uid, htmlFull, hash, sizeBytes, chunks);

  try {
    await setDoc(doc(db, 'games', gameId), gamePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `games/${gameId}`);
  }

  try {
    await setDoc(doc(db, 'game_versions', versionId), {
      id: versionId,
      gameId,
      developerId: account.uid,
      version: safeVersion,
      hash,
      sizeBytes,
      scanStatus: input.scanStatus,
      reviewStatus: 'pending',
      ...(input.changelog.trim() ? { changelog: clampUtf8(input.changelog.trim(), 500) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `game_versions/${versionId}`);
  }

  return {
    ...gamePayload,
    screenshots: cleanShots,
    languages: gamePayload.languages,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}

export async function updateDeveloperGame(
  account: UserAccount,
  gameId: string,
  updates: {
    title: string;
    shortDescription: string;
    description: string;
    category: GameCategory;
    tags: string[];
    controls: string;
    orientation: GameOrientation;
    ageRating: GameAgeRating;
    languages: string[];
    thumbnailUrl: string;
    screenshots: string[];
    trailerUrl?: string;
    version: string;
    scanStatus: 'passed' | 'flagged';
    status: 'draft' | 'pending_review' | 'published';
    newHtmlBundle?: string;
    changelog?: string;
    madeWithNexus?: boolean;
    zipManifest?: string[];
    scanFindings?: string[];
  },
): Promise<void> {
  const path = `games/${gameId}`;
  const cleanShots = updates.screenshots.filter(Boolean).slice(0, 5).map((s) => s.slice(0, 345000));
  const cleanLangs = updates.languages.map((l) => l.trim().slice(0, 16)).filter(Boolean).slice(0, 8);

  const patch: Record<string, unknown> = {
    title: clampUtf8(updates.title.trim(), 60),
    shortDescription: clampUtf8(updates.shortDescription.trim(), 180),
    description: clampUtf8(updates.description.trim(), 2000),
    category: updates.category,
    tags: updates.tags.map((t) => clampUtf8(t.trim(), 24)).filter(Boolean).slice(0, 6),
    controls: clampUtf8(updates.controls.trim(), 300),
    orientation: updates.orientation,
    ageRating: updates.ageRating,
    languages: cleanLangs.length > 0 ? cleanLangs.map((l) => clampUtf8(l, 16)) : ['Español'],
    thumbnailUrl: updates.thumbnailUrl.slice(0, 345000),
    screenshots: cleanShots,
    trailerUrl: clampUtf8((updates.trailerUrl || '').trim(), 595000),
    version: clampUtf8(updates.version.trim() || '1.0.0', 20) || '1.0.0',
    scanStatus: updates.scanStatus,
    status: updates.status,
    ...(typeof updates.madeWithNexus === 'boolean' ? { madeWithNexus: updates.madeWithNexus } : {}),
    ...(updates.zipManifest ? { zipManifest: updates.zipManifest.map((f) => clampUtf8(f, 200)).slice(0, 60) } : {}),
    ...(updates.scanFindings ? { scanFindings: updates.scanFindings.map((f) => clampUtf8(f, 200)).slice(0, 20) } : {}),
    updatedAt: serverTimestamp(),
    ...(updates.status === 'published' ? { publishedAt: serverTimestamp() } : {}),
  };

  const hasNewBundle = Boolean(updates.newHtmlBundle && updates.newHtmlBundle.trim().length >= 20);
  const validatedBundle = hasNewBundle
    ? validateAndChunkHtmlBundle(updates.newHtmlBundle!)
    : null;

  if (validatedBundle) {
    const { htmlFull, sizeBytes, chunks } = validatedBundle;
    const hash = await computeSha256Hex(htmlFull);
    const versionId = `ver-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    await saveGameBundle(gameId, account.uid, htmlFull, hash, sizeBytes, chunks);

    try {
      await setDoc(doc(db, 'game_versions', versionId), {
        id: versionId,
        gameId,
        developerId: account.uid,
        version: String(patch.version),
        hash,
        sizeBytes,
        scanStatus: updates.scanStatus,
        reviewStatus: 'pending',
        ...(updates.changelog?.trim() ? { changelog: clampUtf8(updates.changelog.trim(), 500) } : {}),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `game_versions/${versionId}`);
    }
  }

  try {
    await updateDoc(doc(db, 'games', gameId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function writeAuditLog(
  admin: UserAccount,
  action: string,
  targetType: 'game' | 'report' | 'user',
  targetId: string,
  details?: string,
): Promise<void> {
  const id = `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  await setDoc(doc(db, 'audit_logs', id), {
    id,
    actorId: admin.uid,
    actorEmail: admin.email.slice(0, 254),
    action: action.slice(0, 80),
    targetType,
    targetId: targetId.slice(0, 128),
    ...(details ? { details: details.slice(0, 300) } : {}),
    createdAt: serverTimestamp(),
  });
}

export async function reviewGameStatus(
  game: GameRecord,
  decision: 'published' | 'rejected',
  rejectionReason?: string,
  adminAccount?: UserAccount,
): Promise<void> {
  const path = `games/${game.id}`;
  try {
    const patch: Record<string, unknown> = {
      status: decision,
      updatedAt: serverTimestamp(),
    };
    if (decision === 'published') {
      patch.publishedAt = serverTimestamp();
      patch.rejectionReason = '';
    } else if (rejectionReason) {
      patch.rejectionReason = rejectionReason.slice(0, 300);
    }
    await updateDoc(doc(db, 'games', game.id), patch);

    // Sync latest pending version reviewStatus if exists
    const versions = await fetchGameVersions(game.id);
    const latestPending = versions.find((v) => v.reviewStatus === 'pending');
    if (latestPending) {
      await updateDoc(doc(db, 'game_versions', latestPending.id), {
        reviewStatus: decision === 'published' ? 'approved' : 'rejected',
      });
    }

    if (adminAccount) {
      await writeAuditLog(
        adminAccount,
        decision === 'published' ? 'game_approved' : 'game_rejected',
        'game',
        game.id,
        decision === 'published'
          ? `Publicado: ${game.title} (v${game.version})`
          : `Rechazado: ${game.title} — ${rejectionReason || 'Sin motivo'}`,
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateGameBentoAdmin(
  game: GameRecord,
  bentoSize: BentoSize,
  badge: GameBadge,
  fpsVerified: boolean,
  adminAccount: UserAccount,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'games', game.id), {
      bentoSize,
      badge,
      fpsVerified,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      adminAccount,
      'game_bento_updated',
      'game',
      game.id,
      `${game.title}: Bento ${bentoSize}, Badge ${badge}, 60FPS=${String(fpsVerified)}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `games/${game.id}`);
  }
}

export async function deleteGameAdmin(game: GameRecord, adminAccount: UserAccount): Promise<void> {
  try {
    await deleteDoc(doc(db, 'games', game.id));
    await writeAuditLog(adminAccount, 'game_deleted', 'game', game.id, `Eliminado: ${game.title}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `games/${game.id}`);
  }
}

export async function fetchGameComments(gameId: string): Promise<CommentRecord[]> {
  const path = `games/${gameId}/comments`;
  try {
    const q = query(
      collection(db, 'games', gameId, 'comments'),
      where('status', '==', 'active'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCommentDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Missing or insufficient permissions')) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
    return [];
  }
}

export async function postGameComment(
  game: GameRecord,
  account: UserAccount,
  text: string,
  parentId?: string,
): Promise<{ persisted: boolean; comment: CommentRecord }> {
  const id = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const cleanText = text.trim().slice(0, 500);
  const newComment: CommentRecord = {
    id,
    gameId: game.id,
    authorId: account.uid,
    authorName: account.username.slice(0, 40),
    authorAvatar: account.avatarUrl,
    authorBadges: account.badges.slice(0, 4),
    text: cleanText,
    ...(parentId ? { parentId } : {}),
    isFeatured: false,
    reactions: { like: 0, love: 0, wow: 0, fire: 0, laugh: 0 },
    status: 'active',
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };

  const commentPath = `games/${game.id}/comments/${id}`;
  try {
    await setDoc(doc(db, 'games', game.id, 'comments', id), {
      id,
      gameId: game.id,
      authorId: account.uid,
      authorName: account.username.slice(0, 40),
      ...(account.avatarUrl ? { authorAvatar: account.avatarUrl.slice(0, 500) } : {}),
      authorBadges: account.badges.slice(0, 4),
      text: cleanText,
      ...(parentId ? { parentId: parentId.slice(0, 128) } : {}),
      isFeatured: false,
      reactions: { like: 0, love: 0, wow: 0, fire: 0, laugh: 0 },
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'games', game.id), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    return { persisted: true, comment: newComment };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, commentPath);
  }
}

export async function reactToComment(
  gameId: string,
  comment: CommentRecord,
  reaction: ReactionType,
): Promise<void> {
  const path = `games/${gameId}/comments/${comment.id}`;
  try {
    await updateDoc(doc(db, 'games', gameId, 'comments', comment.id), {
      reactions: {
        ...comment.reactions,
        [reaction]: comment.reactions[reaction] + 1,
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleGameLike(
  game: GameRecord,
  uid: string,
  currentlyLiked: boolean,
): Promise<boolean> {
  const gameRef = doc(db, 'games', game.id);
  const likeRef = doc(db, 'games', game.id, 'likes', uid);
  const path = `games/${game.id}/likes/${uid}`;
  try {
    if (currentlyLiked) {
      await deleteDoc(likeRef);
      await updateDoc(gameRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      return false;
    } else {
      await setDoc(likeRef, { userId: uid, createdAt: serverTimestamp() });
      await updateDoc(gameRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitGameRating(
  game: GameRecord,
  uid: string,
  score: number,
  previousScore: number | null,
): Promise<void> {
  const clamped = Math.max(1, Math.min(5, Math.round(score)));
  const gameRef = doc(db, 'games', game.id);
  const ratingRef = doc(db, 'games', game.id, 'ratings', uid);
  const path = `games/${game.id}/ratings/${uid}`;
  try {
    await setDoc(ratingRef, {
      userId: uid,
      score: clamped,
      updatedAt: serverTimestamp(),
    });
    const deltaSum = previousScore ? clamped - previousScore : clamped;
    const deltaCount = previousScore ? 0 : 1;
    await updateDoc(gameRef, {
      ratingSum: increment(deltaSum),
      ratingCount: increment(deltaCount),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordGamePlay(game: GameRecord): Promise<void> {
  try {
    await updateDoc(doc(db, 'games', game.id), {
      playsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Guest users cannot increment playsCount due to auth rules; ignore cleanly
  }
}

export async function fetchUserGameInteraction(
  gameId: string,
  uid: string,
): Promise<{ liked: boolean; rating: number | null }> {
  try {
    const [likeSnap, ratingSnap] = await Promise.all([
      getDoc(doc(db, 'games', gameId, 'likes', uid)),
      getDoc(doc(db, 'games', gameId, 'ratings', uid)),
    ]);
    return {
      liked: likeSnap.exists(),
      rating: ratingSnap.exists() ? Number(ratingSnap.data().score) : null,
    };
  } catch {
    return { liked: false, rating: null };
  }
}

export async function fetchDeveloperProfile(developerId: string): Promise<DeveloperProfile | null> {
  const path = `users_public/${developerId}`;
  try {
    const snap = await getDoc(doc(db, 'users_public', developerId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid),
      username: String(d.username),
      avatarUrl: d.avatarUrl ? String(d.avatarUrl) : undefined,
      bio: d.bio ? String(d.bio) : 'Creador de experiencias HTML5 en Playboost.',
      accountType: (d.accountType as 'player' | 'developer') || 'developer',
      isVerifiedDev: Boolean(d.isVerifiedDev),
      badges: Array.isArray(d.badges) ? d.badges.map(String) : [],
      followersCount: Number(d.followersCount || 0),
      totalPlays: Number(d.totalPlays || 0),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPublicCreators(): Promise<DeveloperProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users_public'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        username: String(data.username || 'Creador'),
        avatarUrl: data.avatarUrl ? String(data.avatarUrl) : undefined,
        bio: data.bio ? String(data.bio) : 'Creador en Playboost',
        accountType: (data.accountType as 'player' | 'developer') || 'player',
        isVerifiedDev: Boolean(data.isVerifiedDev),
        badges: Array.isArray(data.badges) ? data.badges.map(String) : [],
        followersCount: Number(data.followersCount || 0),
        totalPlays: Number(data.totalPlays || 0),
      };
    });
  } catch {
    return [];
  }
}

export async function fetchIsFollowingDeveloper(
  followerId: string,
  developerId: string,
): Promise<boolean> {
  try {
    const q = query(
      collection(db, 'follows'),
      where('followerId', '==', followerId),
      where('developerId', '==', developerId),
      limit(1),
    );
    const snap = await getDocs(q);
    return !snap.empty;
  } catch {
    return false;
  }
}

export async function toggleFollowDeveloper(
  followerId: string,
  developerId: string,
  currentlyFollowing: boolean,
): Promise<boolean> {
  const followId = `${followerId}_${developerId}`;
  const followRef = doc(db, 'follows', followId);
  const path = `follows/${followId}`;
  try {
    if (currentlyFollowing) {
      await deleteDoc(followRef);
    } else {
      await setDoc(followRef, {
        followerId,
        developerId,
        createdAt: serverTimestamp(),
      });
    }
    const devRef = doc(db, 'users_public', developerId);
    const devSnap = await getDoc(devRef);
    if (devSnap.exists()) {
      await updateDoc(devRef, {
        followersCount: increment(currentlyFollowing ? -1 : 1),
        updatedAt: serverTimestamp(),
      });
    }
    return !currentlyFollowing;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitModerationReport(input: {
  targetType: 'game' | 'comment';
  targetId: string;
  gameId: string;
  reporterId: string;
  reason: string;
  details?: string;
}): Promise<ReportRecord> {
  const id = `rep-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `reports/${id}`;
  try {
    await setDoc(doc(db, 'reports', id), {
      id,
      targetType: input.targetType,
      targetId: input.targetId,
      gameId: input.gameId,
      reporterId: input.reporterId,
      reason: input.reason.trim().slice(0, 100),
      ...(input.details?.trim() ? { details: input.details.trim().slice(0, 400) } : {}),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      targetType: input.targetType,
      targetId: input.targetId,
      gameId: input.gameId,
      reporterId: input.reporterId,
      reason: input.reason.trim(),
      details: input.details?.trim(),
      status: 'open',
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchOpenReports(): Promise<ReportRecord[]> {
  const path = 'reports';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        targetType: (data.targetType as 'game' | 'comment') || 'game',
        targetId: String(data.targetId || ''),
        gameId: String(data.gameId || ''),
        reporterId: String(data.reporterId || ''),
        reason: String(data.reason || ''),
        details: data.details ? String(data.details) : undefined,
        status: (data.status as ReportRecord['status']) || 'open',
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function resolveReportStatus(
  reportId: string,
  status: 'resolved' | 'dismissed',
  adminAccount?: UserAccount,
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (adminAccount) {
      await writeAuditLog(
        adminAccount,
        `report_${status}`,
        'report',
        reportId,
        `Estado actualizado a ${status}`,
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUsersForAdmin(): Promise<DeveloperProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users_public'), limit(100)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        username: String(data.username || 'Usuario'),
        avatarUrl: data.avatarUrl ? String(data.avatarUrl) : undefined,
        bio: data.bio ? String(data.bio) : '',
        accountType: (data.accountType as 'player' | 'developer') || 'player',
        isVerifiedDev: Boolean(data.isVerifiedDev),
        badges: Array.isArray(data.badges) ? data.badges.map(String) : [],
        followersCount: Number(data.followersCount || 0),
        totalPlays: Number(data.totalPlays || 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users_public');
  }
}

export async function toggleVerifiedDeveloper(
  uid: string,
  nextVerified: boolean,
  adminAccount: UserAccount,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users_public', uid), {
      isVerifiedDev: nextVerified,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog(
      adminAccount,
      nextVerified ? 'dev_verified' : 'dev_unverified',
      'user',
      uid,
      `isVerifiedDev=${String(nextVerified)}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users_public/${uid}`);
  }
}

export async function fetchAuditLogs(): Promise<AuditLogRecord[]> {
  try {
    const q = query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        actorId: String(data.actorId || ''),
        actorEmail: String(data.actorEmail || ''),
        action: String(data.action || ''),
        targetType: (data.targetType as 'game' | 'report' | 'user') || 'game',
        targetId: String(data.targetId || ''),
        details: data.details ? String(data.details) : undefined,
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'audit_logs');
  }
}
