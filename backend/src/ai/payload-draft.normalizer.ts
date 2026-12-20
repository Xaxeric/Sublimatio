export type PayloadDraftType = 'image' | 'text';

/**
 * The only shape the AI endpoint is allowed to return. Every field is checked
 * by normalizePayloadDraft(), so the model output is never trusted as typed.
 */
export interface PayloadDraft {
  name: string;
  type: PayloadDraftType;
  content: string;
  device: string;
  totalTTL: number;
}

export const MIN_TTL_SECONDS = 15;
export const MAX_TTL_SECONDS = 86400;
export const DEFAULT_TTL_SECONDS = 300;

const FALLBACK_NAME = 'AI Draft Payload';
const FALLBACK_CONTENT = 'Draft content pending user review.';
const FALLBACK_DEVICE = 'AI Draft';
const MAX_NAME_LENGTH = 120;
const MAX_CONTENT_LENGTH = 5000;
const MAX_URL_LENGTH = 2048;
const MAX_DEVICE_LENGTH = 80;

/** Safe draft used whenever the raw value cannot be treated as an object. */
function fallbackDraft(): PayloadDraft {
  return {
    name: FALLBACK_NAME,
    type: 'text',
    content: FALLBACK_CONTENT,
    device: FALLBACK_DEVICE,
    totalTTL: DEFAULT_TTL_SECONDS,
  };
}

function cleanString(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

/** Map free-form model labels onto the two payload types the app supports. */
function coerceType(value: unknown): PayloadDraftType {
  if (typeof value !== 'string') return 'text';
  const type = value.trim().toLowerCase();
  if (
    type === 'image' ||
    type === 'photo' ||
    type === 'picture' ||
    type === 'upload' ||
    type === 'file' ||
    type === 'document'
  ) {
    return 'image';
  }
  return 'text';
}

function clampTtl(value: unknown): number {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(parsed)) return DEFAULT_TTL_SECONDS;
  const rounded = Math.round(parsed);
  return Math.min(MAX_TTL_SECONDS, Math.max(MIN_TTL_SECONDS, rounded));
}

function cleanUrl(value: unknown): string {
  const candidate = cleanString(value, MAX_URL_LENGTH);
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return candidate;
  } catch {
    return '';
  }
}

/**
 * Re-validates every field of a model-produced payload draft.
 *
 * Returns a complete, valid draft for any input, including garbage and
 * prompt-injection output. Unknown keys are dropped. Non-object input is
 * rejected as a whole and replaced with a safe fallback draft. A link or url
 * label becomes a text payload carrying the URL in its content.
 */
export function normalizePayloadDraft(raw: unknown): PayloadDraft {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallbackDraft();
  }

  const input = raw as Record<string, unknown>;

  const name = cleanString(input.name, MAX_NAME_LENGTH) || FALLBACK_NAME;
  const type = coerceType(input.type);
  let content = cleanString(input.content, MAX_CONTENT_LENGTH);
  const url = cleanUrl(input.url);

  if (url) {
    content = content ? `${content}\n${url}` : url;
  }
  if (!content) content = FALLBACK_CONTENT;

  const device = cleanString(input.device, MAX_DEVICE_LENGTH) || FALLBACK_DEVICE;

  return {
    name,
    type,
    content,
    device,
    totalTTL: clampTtl(input.totalTTL),
  };
}
