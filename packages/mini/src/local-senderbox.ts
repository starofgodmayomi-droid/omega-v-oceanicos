import { createHash } from 'node:crypto';

export const LOCAL_SENDERBOX_LAW = 'omega.local-senderbox.v1' as const;
export const LOCAL_SENDERBOX_TRANSPORT = 'LOCAL_ONLY' as const;
export const LOCAL_SENDERBOX_DELIVERY = 'NOT_EXECUTED' as const;
export const MAX_SENDERBOX_DRAFTS = 64;
export const MAX_DRAFT_ID_LENGTH = 64;
export const MAX_RECIPIENT_LABEL_LENGTH = 120;
export const MAX_SUBJECT_LENGTH = 200;
export const MAX_BODY_LENGTH = 20_000;

export type LocalSenderboxIssueCode =
  | 'INVALID_INPUT'
  | 'INVALID_DRAFT_ID'
  | 'INVALID_RECIPIENT_LABEL'
  | 'INVALID_SUBJECT'
  | 'INVALID_BODY'
  | 'DRAFT_CAPACITY_REACHED'
  | 'DRAFT_ID_CONFLICT';

export type LocalSenderboxIssue = {
  readonly code: LocalSenderboxIssueCode;
  readonly field: string;
  readonly message: string;
};

export type LocalSenderboxDraftInput = {
  readonly draftId: string;
  readonly recipientLabel: string;
  readonly subject?: string;
  readonly body: string;
  readonly createdAt?: string;
};

export type LocalSenderboxDraft = {
  readonly law: typeof LOCAL_SENDERBOX_LAW;
  readonly transport: typeof LOCAL_SENDERBOX_TRANSPORT;
  readonly delivery: typeof LOCAL_SENDERBOX_DELIVERY;
  readonly draftId: string;
  readonly recipientLabel: string;
  readonly subject: string;
  readonly body: string;
  readonly createdAt: string;
  readonly digest: string;
};

export type LocalSenderboxCreateResult =
  | {
      readonly status: 'CREATED' | 'IDEMPOTENT';
      readonly draft: LocalSenderboxDraft;
      readonly issues: readonly [];
    }
  | {
      readonly status: 'INVALID';
      readonly draft: null;
      readonly issues: readonly LocalSenderboxIssue[];
    }
  | {
      readonly status: 'REJECTED';
      readonly draft: null;
      readonly issues: readonly [LocalSenderboxIssue];
    };

export type LocalSenderboxDeliveryResult = {
  readonly status: typeof LOCAL_SENDERBOX_DELIVERY;
  readonly transport: typeof LOCAL_SENDERBOX_TRANSPORT;
  readonly draftId: string;
  readonly reason: 'NO_TRANSPORT_IMPLEMENTED';
};

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');
const issue = (
  code: LocalSenderboxIssueCode,
  field: string,
  message: string,
): LocalSenderboxIssue => ({ code, field, message });
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const hasControlCharacters = (value: string): boolean => /[\u0000-\u001f\u007f]/u.test(value);
const safeDraftId = (value: string): boolean =>
  value.length <= MAX_DRAFT_ID_LENGTH && /^[a-z0-9][a-z0-9._-]*$/u.test(value);
const validTimestamp = (value: string): boolean => {
  if (value.length > 64) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
};

const draftDigest = (draft: Omit<LocalSenderboxDraft, 'digest'>): string =>
  sha256(
    JSON.stringify({
      body: draft.body,
      createdAt: draft.createdAt,
      draftId: draft.draftId,
      law: draft.law,
      recipientLabel: draft.recipientLabel,
      subject: draft.subject,
      transport: draft.transport,
      delivery: draft.delivery,
    }),
  );

const freezeDraft = (input: LocalSenderboxDraftInput): LocalSenderboxDraft => {
  const draftWithoutDigest: Omit<LocalSenderboxDraft, 'digest'> = {
    law: LOCAL_SENDERBOX_LAW,
    transport: LOCAL_SENDERBOX_TRANSPORT,
    delivery: LOCAL_SENDERBOX_DELIVERY,
    draftId: input.draftId,
    recipientLabel: input.recipientLabel.trim(),
    subject: (input.subject ?? '').trim(),
    body: input.body,
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
  return Object.freeze({ ...draftWithoutDigest, digest: draftDigest(draftWithoutDigest) });
};

const parseInput = (value: unknown):
  | { readonly input: LocalSenderboxDraftInput }
  | { readonly issues: readonly LocalSenderboxIssue[] } => {
  if (!isRecord(value)) {
    return { issues: [issue('INVALID_INPUT', '$', 'draft must be an object')] };
  }
  const issues: LocalSenderboxIssue[] = [];
  if (typeof value.draftId !== 'string' || !safeDraftId(value.draftId)) {
    issues.push(
      issue(
        'INVALID_DRAFT_ID',
        '$.draftId',
        `draftId must use lowercase safe characters and be at most ${MAX_DRAFT_ID_LENGTH} characters`,
      ),
    );
  }
  if (
    typeof value.recipientLabel !== 'string' ||
    value.recipientLabel.trim().length === 0 ||
    value.recipientLabel.length > MAX_RECIPIENT_LABEL_LENGTH ||
    hasControlCharacters(value.recipientLabel)
  ) {
    issues.push(
      issue(
        'INVALID_RECIPIENT_LABEL',
        '$.recipientLabel',
        `recipientLabel must be non-empty, control-character-free, and at most ${MAX_RECIPIENT_LABEL_LENGTH} characters`,
      ),
    );
  }
  if (
    value.subject !== undefined &&
    (typeof value.subject !== 'string' ||
      value.subject.length > MAX_SUBJECT_LENGTH ||
      hasControlCharacters(value.subject))
  ) {
    issues.push(
      issue(
        'INVALID_SUBJECT',
        '$.subject',
        `subject must be control-character-free and at most ${MAX_SUBJECT_LENGTH} characters`,
      ),
    );
  }
  if (
    typeof value.body !== 'string' ||
    value.body.trim().length === 0 ||
    value.body.length > MAX_BODY_LENGTH ||
    hasControlCharacters(value.body)
  ) {
    issues.push(
      issue(
        'INVALID_BODY',
        '$.body',
        `body must be non-empty, control-character-free, and at most ${MAX_BODY_LENGTH} characters`,
      ),
    );
  }
  if (value.createdAt !== undefined && (typeof value.createdAt !== 'string' || !validTimestamp(value.createdAt))) {
    issues.push(
      issue('INVALID_INPUT', '$.createdAt', 'createdAt must be a canonical ISO-8601 timestamp when supplied'),
    );
  }
  if (issues.length > 0) return { issues: Object.freeze(issues) };
  return {
    input: {
      draftId: value.draftId as string,
      recipientLabel: value.recipientLabel as string,
      subject: value.subject as string | undefined,
      body: value.body as string,
      createdAt: value.createdAt as string | undefined,
    },
  };
};

/**
 * Local-only draft storage. It intentionally has no mailbox client, network call,
 * callback, or send implementation. Delivery remains NOT_EXECUTED by contract.
 */
export class LocalSenderbox {
  private readonly drafts = new Map<string, LocalSenderboxDraft>();

  public createDraft(value: unknown): LocalSenderboxCreateResult {
    const parsed = parseInput(value);
    if ('issues' in parsed) {
      return { status: 'INVALID', draft: null, issues: parsed.issues };
    }
    const existing = this.drafts.get(parsed.input.draftId);
    if (existing) {
      // A retry that omits createdAt must compare against the first accepted
      // timestamp rather than generating a new timestamp and falsely
      // becoming a content conflict.
      const candidate = freezeDraft(
        parsed.input.createdAt === undefined
          ? { ...parsed.input, createdAt: existing.createdAt }
          : parsed.input,
      );
      if (candidate.digest === existing.digest) {
        return { status: 'IDEMPOTENT', draft: existing, issues: Object.freeze([]) };
      }
      return {
        status: 'REJECTED',
        draft: null,
        issues: Object.freeze([
          issue('DRAFT_ID_CONFLICT', '$.draftId', 'draftId already names a different local draft'),
        ]),
      };
    }
    if (this.drafts.size >= MAX_SENDERBOX_DRAFTS) {
      return {
        status: 'REJECTED',
        draft: null,
        issues: Object.freeze([
          issue('DRAFT_CAPACITY_REACHED', '$', `at most ${MAX_SENDERBOX_DRAFTS} drafts can be held in memory`),
        ]),
      };
    }
    const draft = freezeDraft(parsed.input);
    this.drafts.set(draft.draftId, draft);
    return { status: 'CREATED', draft, issues: Object.freeze([]) };
  }

  public getDraft(draftId: string): LocalSenderboxDraft | null {
    return this.drafts.get(draftId) ?? null;
  }

  public listDrafts(): readonly LocalSenderboxDraft[] {
    return Object.freeze([...this.drafts.values()]);
  }

  public deliveryStatus(draftId: string): LocalSenderboxDeliveryResult {
    return {
      status: LOCAL_SENDERBOX_DELIVERY,
      transport: LOCAL_SENDERBOX_TRANSPORT,
      draftId,
      reason: 'NO_TRANSPORT_IMPLEMENTED',
    };
  }
}
