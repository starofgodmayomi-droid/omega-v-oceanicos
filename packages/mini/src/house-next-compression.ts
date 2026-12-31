export type HouseNextCompression = {
  asked: 'what to compress next';
  lastCompression: {
    id: 'water|oil';
    status: 'COMPRESSED' | 'UNKNOWN' | 'DIVERGENT';
    moneyIncluded: false;
  };
  next: {
    id: 'none';
    status: 'NOT_EXECUTED';
    reason: string;
  };
  doNotCompress: readonly ['money-into-water-oil', 'single-basin', 'broker-orders'];
  execution: 'NOT_EXECUTED';
  ledgerMutation: false;
};

export type HouseCheck = {
  name: string;
  status: 'queued' | 'in_progress' | 'completed';
  conclusion: 'success' | 'failure' | 'cancelled' | 'skipped' | 'timed_out' | 'neutral' | null;
};

export type HouseAdmission = {
  compress: 'REFUSE';
  merge: 'HOLD' | 'REFUSE' | 'READY';
  reason: string;
  githubMerge: 'NOT_EXECUTED';
  ledgerMutation: false;
};

function refused(reason: string): HouseAdmission {
  return {
    compress: 'REFUSE',
    merge: 'REFUSE',
    reason,
    githubMerge: 'NOT_EXECUTED',
    ledgerMutation: false,
  };
}

/**
 * The house admits a fold or a merge. It does not perform either one.
 * Money, a single basin, and broker orders are refused.
 * A refusal record may become READY only after every supplied check has succeeded.
 * Missing or unfinished checks stay HOLD.
 */
export function decideHouseAdmission(input: {
  pairStatus: 'COMPRESSED' | 'UNKNOWN' | 'DIVERGENT';
  moneyIncluded: boolean;
  singleBasin: boolean;
  brokerOrders: boolean;
  checks?: readonly HouseCheck[];
}): HouseAdmission {
  if (input.moneyIncluded) return refused('Money is not compressed into the water|oil pair.');
  if (input.singleBasin) return refused('A single basin stays UNKNOWN and is not compressed.');
  if (input.brokerOrders) return refused('Broker orders are not a house fold.');
  if (input.pairStatus !== 'COMPRESSED') {
    return {
      compress: 'REFUSE',
      merge: 'HOLD',
      reason: 'The water|oil pair is not compressed, so there is nothing to merge.',
      githubMerge: 'NOT_EXECUTED',
      ledgerMutation: false,
    };
  }
  const checks = input.checks ?? [];
  if (checks.length === 0) {
    return {
      compress: 'REFUSE',
      merge: 'HOLD',
      reason: 'No new fold. Merge stays HOLD until the required checks are observed.',
      githubMerge: 'NOT_EXECUTED',
      ledgerMutation: false,
    };
  }
  const failed = checks.find((check) => check.status === 'completed' && check.conclusion !== 'success');
  if (failed) {
    return refused(`Check ${failed.name} concluded ${failed.conclusion ?? 'empty'}. The record is not admitted.`);
  }
  const unfinished = checks.find((check) => check.status !== 'completed' || check.conclusion !== 'success');
  if (unfinished) {
    return {
      compress: 'REFUSE',
      merge: 'HOLD',
      reason: `Check ${unfinished.name} is ${unfinished.status}. The house does not merge ahead of it.`,
      githubMerge: 'NOT_EXECUTED',
      ledgerMutation: false,
    };
  }
  return {
    compress: 'REFUSE',
    merge: 'READY',
    reason: 'No new fold. Every supplied check succeeded. This answer does not merge the branch.',
    githubMerge: 'NOT_EXECUTED',
    ledgerMutation: false,
  };
}

/**
 * Fold the house's answer after a water|oil read.
 * The caller supplies that read. This function does not invent a basin,
 * include money, or start a broker session.
 */
export function foldHouseNextCompression(pair: {
  status: 'COMPRESSED' | 'UNKNOWN' | 'DIVERGENT';
  moneyIncluded: false;
}): HouseNextCompression {
  return {
    asked: 'what to compress next',
    lastCompression: {
      id: 'water|oil',
      status: pair.status,
      moneyIncluded: false,
    },
    next: {
      id: 'none',
      status: 'NOT_EXECUTED',
      reason:
        pair.status === 'COMPRESSED'
          ? 'Water and oil are already one local digest. Do not compress money into that pair. A single basin stays UNKNOWN. Broker orders stay unrun. No further fold is admitted from this read.'
          : 'The water|oil pair is not compressed, so there is no next fold to take.',
    },
    doNotCompress: ['money-into-water-oil', 'single-basin', 'broker-orders'],
    execution: 'NOT_EXECUTED',
    ledgerMutation: false,
  };
}
