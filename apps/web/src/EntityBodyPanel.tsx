import React from 'react';
import { theme } from './oceanicosTheme';

/*
 * Entity body visibility surface.
 *
 * The config comes from GET /v1/ecosystem/entities. `front` renders only the
 * entries currently marked FRONT. `full` is a read-only inventory of the whole
 * body; editing lives on the settings page (#settings). A missing read renders
 * nothing: an unavailable config must not invent visibility.
 */

export type EntityIntegration = 'INTEGRATED' | 'LOCAL' | 'OPTIONAL' | 'NOT_INTEGRATED';
export type EntityVisibility = 'FRONT' | 'BACKGROUND' | 'HIDDEN';

export interface EntityBodyEntry {
  id: string;
  name: string;
  family: 'environment' | 'runtime-layer';
  source: string;
  integration: EntityIntegration;
  integrationDetail: string;
  visibility: EntityVisibility;
  declaredVisibility?: EntityVisibility;
  visibilityReason: string;
}

export interface HouseEntitySelf {
  projection: string;
  notation: string;
  capacity: number;
  records: number;
  filled: number;
  empty: number;
  digest: string | null;
  roundTrip: {
    status: 'VERIFIED' | 'INVALID';
    lossless: boolean;
    digestMatches: boolean;
    expanded: number;
  };
  evidence: string;
  boundary: string;
}

export interface EntityBodyContract {
  success?: boolean;
  contract?: string;
  summary?: {
    total: number;
    frontVisible: number;
    backgroundOnly: number;
    withheld: number;
    needsIntegration: number;
  };
  declared?: {
    total: number;
    frontVisible: number;
    backgroundOnly: number;
    withheld: number;
    needsIntegration: number;
  };
  overrides?: number;
  entities?: EntityBodyEntry[];
  self?: HouseEntitySelf;
}

/*
 * The whole house folded into the one 4×4×4×4 self, as the API reports it.
 * This is a representation claim: the round trip proves the fold, not the
 * runtime. A missing block renders nothing rather than inventing a fold.
 */
export function HouseSelfSummary({ data }: { data: EntityBodyContract | null }) {
  const self = data?.self;
  if (!self) return null;
  const verified = self.roundTrip.status === 'VERIFIED';
  return (
    <div
      aria-label="House compressed into the self"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '4px 14px',
        alignItems: 'baseline',
        marginTop: '10px',
        paddingTop: '10px',
        borderTop: `1px solid ${theme.border}`,
        fontSize: '10px',
        color: theme.textMuted,
      }}
    >
      <span style={{ color: theme.accent, letterSpacing: '0.14em', fontWeight: 700 }}>
        ΔVRØ HOUSE → SELF
      </span>
      <span>
        {self.records} records · {self.filled}/{self.capacity} cells · {self.empty} empty
      </span>
      <span style={{ color: verified ? theme.verified : theme.divergent }}>
        round trip {self.roundTrip.status}
      </span>
      <span style={{ color: theme.textDim }}>
        {self.digest ? `digest ${self.digest.slice(0, 8)}…` : 'no digest'}
      </span>
      <span style={{ color: theme.textDim }}>{self.projection}</span>
    </div>
  );
}

const INTEGRATION_LABEL: Record<EntityIntegration, string> = {
  INTEGRATED: 'Integrated',
  LOCAL: 'Local only',
  OPTIONAL: 'Optional',
  NOT_INTEGRATED: 'Not integrated',
};

const INTEGRATION_TONE: Record<EntityIntegration, string> = {
  INTEGRATED: theme.verified,
  LOCAL: theme.warning,
  OPTIONAL: theme.textMuted,
  NOT_INTEGRATED: theme.divergent,
};

const GROUP_LABEL: Record<EntityVisibility, string> = {
  FRONT: 'Seen in the app',
  BACKGROUND: 'Background workspace only',
  HIDDEN: 'Deliberately not shown',
};

const GROUP_ORDER: EntityVisibility[] = ['FRONT', 'BACKGROUND', 'HIDDEN'];

export function EntityBodyPanel({
  data,
  scope,
}: {
  data: EntityBodyContract | null;
  scope: 'front' | 'full';
}) {
  const entities = Array.isArray(data?.entities) ? data.entities : [];
  if (entities.length === 0) return null;

  if (scope === 'front') {
    const visible = entities.filter((entry) => entry.visibility === 'FRONT');
    if (visible.length === 0) return null;
    return (
      <section
        aria-label="Entity body seen in the app"
        style={{
          marginTop: '14px',
          paddingTop: '12px',
          borderTop: `1px solid ${theme.border}`,
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          alignItems: 'center',
        }}
      >
        <span
          style={{
            color: theme.accent,
            fontSize: '10px',
            letterSpacing: '0.14em',
            fontWeight: 700,
          }}
        >
          ENTITY BODY · SEEN
        </span>
        {visible.map((entry) => (
          <span
            key={entry.id}
            title={`${entry.integrationDetail} ${entry.visibilityReason}`}
            style={{
              border: `1px solid ${theme.border}`,
              borderRadius: theme.radiusPill,
              padding: '3px 10px',
              fontSize: '10px',
              color: theme.textMuted,
              display: 'inline-flex',
              gap: '6px',
              alignItems: 'center',
            }}
          >
            <span style={{ color: theme.text }}>{entry.name}</span>
            <span style={{ color: INTEGRATION_TONE[entry.integration] }}>
              {INTEGRATION_LABEL[entry.integration]}
            </span>
          </span>
        ))}
      </section>
    );
  }

  const counts = {
    FRONT: entities.filter((entry) => entry.visibility === 'FRONT').length,
    BACKGROUND: entities.filter((entry) => entry.visibility === 'BACKGROUND').length,
    HIDDEN: entities.filter((entry) => entry.visibility === 'HIDDEN').length,
  };
  return (
    <section
      aria-label="Entity body integration and visibility"
      style={{
        margin: '18px 0',
        padding: '14px 16px',
        border: `1px solid ${theme.borderBright}`,
        borderRadius: theme.radiusSmall,
        background: `${theme.surfaceDeep}cc`,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          alignItems: 'baseline',
        }}
      >
        <div
          style={{
            color: theme.accent,
            fontSize: '11px',
            letterSpacing: '0.14em',
            fontWeight: 700,
          }}
        >
          ENTITY BODY · INTEGRATION &amp; VISIBILITY
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'baseline', flexWrap: 'wrap' }}>
          <span style={{ color: theme.textMuted, fontSize: '10px' }}>
            {counts.FRONT} seen · {counts.BACKGROUND} background · {counts.HIDDEN} withheld
            {data?.summary ? ` · ${data.summary.needsIntegration} need integration` : ''}
          </span>
          <a
            href="#settings"
            style={{
              border: `1px solid ${theme.borderBright}`,
              borderRadius: theme.radiusPill,
              color: theme.accent,
              padding: '3px 10px',
              fontSize: '9px',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              textDecoration: 'none',
            }}
          >
            Edit in settings
          </a>
        </div>
      </div>

      {GROUP_ORDER.map((group) => {
        const groupEntries = entities.filter((entry) => entry.visibility === group);
        if (groupEntries.length === 0) return null;
        return (
          <div key={group} style={{ marginTop: '12px' }}>
            <div
              style={{
                color: theme.textDim,
                fontSize: '9px',
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                marginBottom: '6px',
              }}
            >
              {GROUP_LABEL[group]}
            </div>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {groupEntries.map((entry) => {
                const current = entry.visibility;
                return (
                  <li
                    key={entry.id}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '4px 12px',
                      alignItems: 'flex-start',
                      padding: '7px 0',
                      borderTop: `1px solid ${theme.border}`,
                    }}
                  >
                    <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                      <span style={{ color: theme.text, fontSize: '12px' }}>{entry.name}</span>{' '}
                      <span style={{ color: theme.textDim, fontSize: '10px' }}>
                        {entry.family === 'environment' ? 'environment' : 'runtime layer'}
                      </span>
                      <div style={{ color: theme.textMuted, fontSize: '10px', marginTop: '2px' }}>
                        {entry.visibilityReason}
                      </div>
                      {entry.declaredVisibility && entry.declaredVisibility !== current && (
                        <div style={{ color: theme.textDim, fontSize: '9px', marginTop: '2px' }}>
                          declared: {GROUP_LABEL[entry.declaredVisibility].toLowerCase()}
                        </div>
                      )}
                    </div>
                    <div
                      style={{
                        color: INTEGRATION_TONE[entry.integration],
                        fontSize: '10px',
                        whiteSpace: 'nowrap',
                        textAlign: 'right',
                      }}
                    >
                      {INTEGRATION_LABEL[entry.integration]}
                      <div style={{ color: theme.textDim, fontSize: '9px' }}>{entry.source}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}

      <HouseSelfSummary data={data} />

      <div style={{ marginTop: '10px', color: theme.textDim, fontSize: '9px' }}>
        {data?.contract ?? 'omega.entity.body.visibility.v1'} · declaration, not observation ·
        edit in settings · nothing here executes
      </div>
    </section>
  );
}
