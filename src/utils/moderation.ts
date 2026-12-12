import { GAME_CATEGORIES, GameCategory, StaticScanResult } from '../types/arcade';

const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  '$': 's',
  '!': 'i',
};

const BANNED_TERMS = [
  'idiota',
  'estupido',
  'imbecil',
  'mierda',
  'puta',
  'pendejo',
  'cabron',
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'scam',
  'malware',
  'phishing',
];

export function normalizeModerationText(input: string): string {
  const stripped = input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/([a-z0-9])!([a-z0-9])/g, '$1i$2');

  let replaced = '';
  for (const ch of stripped) {
    if (ch === '!') {
      replaced += ' ';
    } else {
      replaced += LEET_MAP[ch] ?? ch;
    }
  }
  return replaced.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function checkProfanityAndSpam(input: string): {
  allowed: boolean;
  reason?: string;
} {
  const trimmed = input.trim();
  if (!trimmed) {
    return { allowed: false, reason: 'El texto no puede estar vacío.' };
  }
  if (trimmed.length > 500) {
    return { allowed: false, reason: 'Máximo 500 caracteres permitidos.' };
  }
  if (/(https?:\/\/|www\.)\S+/i.test(trimmed)) {
    return {
      allowed: false,
      reason: 'No se permiten enlaces externos en comentarios para evitar spam.',
    };
  }
  if (/(.)\1{7,}/i.test(trimmed)) {
    return { allowed: false, reason: 'Mensaje detectado como repetición o spam.' };
  }

  const normalized = normalizeModerationText(trimmed);
  const words = normalized.split(' ');
  for (const term of BANNED_TERMS) {
    if (words.includes(term) || normalized.includes(` ${term} `) || normalized === term) {
      return {
        allowed: false,
        reason: 'Tu mensaje contiene lenguaje bloqueado por la moderación automática.',
      };
    }
  }

  return { allowed: true };
}

export function checkRateLimit(
  lastActionMs: number | null,
  nowMs: number,
  cooldownMs = 5000,
): { allowed: boolean; waitSeconds: number } {
  if (lastActionMs === null) {
    return { allowed: true, waitSeconds: 0 };
  }
  const elapsed = nowMs - lastActionMs;
  if (elapsed >= cooldownMs) {
    return { allowed: true, waitSeconds: 0 };
  }
  return {
    allowed: false,
    waitSeconds: Math.ceil((cooldownMs - elapsed) / 1000),
  };
}

export function scanGameSource(sourceSnippet: string): StaticScanResult {
  const findings: string[] = [];
  const rules: { regex: RegExp; label: string }[] = [
    { regex: /\beval\s*\(/i, label: 'Uso de eval() no permitido en sandbox' },
    { regex: /new\s+Function\s*\(/i, label: 'Constructor dinámico Function() detectado' },
    { regex: /document\.cookie/i, label: 'Acceso a document.cookie prohibido' },
    { regex: /window\.parent\.(document|localStorage)/i, label: 'Intento de acceso al DOM del padre' },
    { regex: /coinhive|cryptonight|webminer/i, label: 'Posible script de minería detectado' },
    { regex: /fetch\s*\(\s*['"]https?:\/\/(?!(localhost|127\.0\.0\.1))/i, label: 'Llamada de red externa detectada' },
  ];

  for (const rule of rules) {
    if (rule.regex.test(sourceSnippet)) {
      findings.push(rule.label);
    }
  }

  return {
    passed: findings.length === 0,
    findings,
    scanStatus: findings.length === 0 ? 'passed' : 'flagged',
  };
}

export const VALID_CATEGORIES: GameCategory[] = [...GAME_CATEGORIES];

export const MAX_ZIP_BYTES = 100 * 1024 * 1024;
export const MAX_COMPILED_HTML_STORAGE_BYTES = 64 * 650_000;
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_TRAILER_BYTES = 50 * 1024 * 1024;

export function validateGameSubmission(input: {
  title: string;
  description: string;
  category: string;
  version: string;
  thumbnailUrl?: string;
  zipSizeBytes?: number;
  sourceCode: string;
}): {
  valid: boolean;
  errors: string[];
  scan: StaticScanResult;
} {
  const errors: string[] = [];
  const title = input.title.trim();
  const desc = input.description.trim();
  const version = input.version.trim();

  if (title.length < 3 || title.length > 60) {
    errors.push('El título debe tener entre 3 y 60 caracteres.');
  }
  if (desc.length < 20 || desc.length > 2000) {
    errors.push('La descripción debe tener entre 20 y 2000 caracteres.');
  }
  if (!VALID_CATEGORIES.includes(input.category as GameCategory)) {
    errors.push('Selecciona una categoría válida.');
  }
  if (version.length < 1 || version.length > 20) {
    errors.push('La versión debe tener entre 1 y 20 caracteres.');
  }
  if (input.thumbnailUrl !== undefined && !input.thumbnailUrl.trim()) {
    errors.push('La imagen de portada 16:9 es obligatoria.');
  }
  if (input.zipSizeBytes !== undefined && input.zipSizeBytes > MAX_ZIP_BYTES) {
    errors.push('El paquete ZIP no puede superar los 100 MB.');
  }
  const compiledHtmlBytes = new TextEncoder().encode(input.sourceCode).length;
  if (compiledHtmlBytes > MAX_COMPILED_HTML_STORAGE_BYTES) {
    const sizeMb = (compiledHtmlBytes / (1024 * 1024)).toFixed(1);
    const maxMb = (MAX_COMPILED_HTML_STORAGE_BYTES / (1024 * 1024)).toFixed(1);
    errors.push(
      `El build HTML5 compilado ocupa ${sizeMb} MB y supera el límite de almacenamiento (${maxMb} MB). Reduce el peso de modelos 3D o texturas.`,
    );
  }

  const titleCheck = checkProfanityAndSpam(title);
  if (!titleCheck.allowed) {
    errors.push(`Título: ${titleCheck.reason}`);
  }
  const descCheck = checkProfanityAndSpam(desc);
  if (!descCheck.allowed) {
    errors.push(`Descripción: ${descCheck.reason}`);
  }

  const scan = scanGameSource(input.sourceCode);
  return {
    valid: errors.length === 0,
    errors,
    scan,
  };
}
