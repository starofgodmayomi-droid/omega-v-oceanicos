const BASIN = new Set(['VERIFIED', 'OBSERVED', 'UNKNOWN', 'DIVERGENT']);

export function okunCompressLine(fold) {
  if (!fold || typeof fold !== 'object') {
    return {
      status: 'UNKNOWN',
      water: 'UNKNOWN',
      oil: 'UNKNOWN',
      execution: 'NOT_EXECUTED',
      moneyIncluded: false,
      digest: null,
      line: 'Compress : UNKNOWN · water UNKNOWN · oil UNKNOWN · money excluded · NOT_EXECUTED',
    };
  }
  const status = fold.status === 'COMPRESSED' || fold.status === 'DIVERGENT' || fold.status === 'UNKNOWN'
    ? fold.status
    : 'UNKNOWN';
  const water = BASIN.has(fold.water) ? fold.water : 'UNKNOWN';
  const oil = BASIN.has(fold.oil) ? fold.oil : 'UNKNOWN';
  const moneyIncluded = fold.moneyIncluded === true ? true : fold.moneyIncluded === false ? false : null;
  const execution = fold.execution === 'NOT_EXECUTED' ? 'NOT_EXECUTED' : 'UNKNOWN';
  const moneyText = moneyIncluded === false ? 'money excluded' : moneyIncluded === true ? 'money present' : 'money UNKNOWN';
  const digest = typeof fold.digest === 'string' && /^[a-f0-9]{64}$/.test(fold.digest) ? fold.digest : null;
  return {
    status,
    water,
    oil,
    execution,
    moneyIncluded,
    digest,
    line: `Compress : ${status} · water ${water} · oil ${oil} · ${moneyText} · ${execution}`,
  };
}
