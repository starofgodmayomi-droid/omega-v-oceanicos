import {
  processPersistentAsyncOutboxBatch,
  type AsyncOutboxBatchResult,
  type AsyncOutboxOptions,
} from '@omega-v/worker';
import { EteConsentStore } from './ete-consent-store.js';
import type { AsyncOutboxSqliteAdapter } from './async-outbox-sqlite-adapter.js';
import type { AsyncOutboxSqliteAdapterOptions } from './async-outbox-sqlite-adapter.js';

const MAX_IDENTIFIER_LENGTH = 128;

type EnqueueInput = Parameters<AsyncOutboxSqliteAdapter['enqueue']>[0];

export type EteAsyncOutboxServiceOptions = AsyncOutboxSqliteAdapterOptions
  & Pick<AsyncOutboxOptions, 'verifyEnvelope' | 'dispatch'>
  & {
    readonly authorizeBatch: (input: { readonly batchId: string }) => boolean | Promise<boolean>;
    readonly maxBatchSize?: number;
    readonly leaseDurationMs?: number;
  };

export type EteAsyncOutboxService = {
  enqueue(input: EnqueueInput): void;
  processBatch(input: { readonly batchId: string }): Promise<AsyncOutboxBatchResult>;
};

export function createEteAsyncOutboxService(
  store: EteConsentStore,
  options: EteAsyncOutboxServiceOptions,
): EteAsyncOutboxService {
  if (!store || typeof store.createAsyncOutboxAdapter !== 'function') {
    throw new Error('ASYNC_OUTBOX_CONSENT_STORE_REQUIRED');
  }
  if (typeof options?.authorizeBatch !== 'function'
    || typeof options.verifyEnvelope !== 'function'
    || typeof options.dispatch !== 'function') {
    throw new Error('ASYNC_OUTBOX_SERVICE_CALLBACKS_REQUIRED');
  }

  const {
    authorizeBatch,
    verifyEnvelope,
    dispatch,
    maxBatchSize,
    leaseDurationMs,
  } = options;
  const adapter = store.createAsyncOutboxAdapter({
    encryptionKey: options.encryptionKey,
    previousEncryptionKey: options.previousEncryptionKey,
    now: options.now,
  });
  return {
    enqueue(input) {
      adapter.enqueue(input);
    },
    async processBatch(input) {
      if (typeof input?.batchId !== 'string'
        || !input.batchId.trim()
        || input.batchId.length > MAX_IDENTIFIER_LENGTH) {
        throw new Error(`batchId must be a non-empty string of at most ${MAX_IDENTIFIER_LENGTH} characters`);
      }
      const batchId = input.batchId.trim();
      if (await authorizeBatch({ batchId }) !== true) {
        throw new Error('ASYNC_OUTBOX_DISPATCH_NOT_AUTHORIZED');
      }
      return processPersistentAsyncOutboxBatch({
        adapter,
        batchId,
        maxBatchSize,
        leaseDurationMs,
        verifyEnvelope,
        dispatch,
      });
    },
  };
}
