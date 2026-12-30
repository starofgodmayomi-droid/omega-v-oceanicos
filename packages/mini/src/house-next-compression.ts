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
