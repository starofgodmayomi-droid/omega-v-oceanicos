import React from 'react';
import { theme } from './oceanicosTheme';
import {
  HouseSelfSummary,
  type EntityBodyContract,
  type EntityIntegration,
  type EntityVisibility,
} from './EntityBodyPanel';

/*
 * Settings page for the entity visibility config.
 *
 * This is the editing surface: every entity in the body is listed with its
 * integration state and a Seen / Background / Hidden control. The declared
 * config from GET /v1/ecosystem/entities stays the default; changes are
 * written to the local ledger through App. Nothing here executes.
 */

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

const VISIBILITY_LABEL: Record<EntityVisibility, string> = {
  FRONT: 'Seen',
  BACKGROUND: 'Background',
  HIDDEN: 'Hidden',
};

const GROUP_LABEL: Record<EntityVisibility, string> = {
  FRONT: 'seen in the app',
  BACKGROUND: 'background workspace only',
  HIDDEN: 'deliberately not shown',
};

const OPTIONS: EntityVisibility[] = ['FRONT', 'BACKGROUND', 'HIDDEN'];

export type EntityVisibilitySaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const STATUS_TEXT: Record<EntityVisibilitySaveStatus, string> = {
  idle: '',
  saving: 'Saving…',
  saved: 'Saved to the local ledger',
  error: 'Save failed — try again',
};

export function EntityVisibilitySettings({
  data,
  status,
  onVisibilityChange,
  onReset,
}: {
  data: EntityBodyContract | null;
  status: EntityVisibilitySaveStatus;
  onVisibilityChange: (id: string, visibility: EntityVisibility) => void;
  onReset: () => void;
}) {
  const entities = Array.isArray(data?.entities) ? data.entities : [];
  const counts = {
    FRONT: entities.filter((entry) => entry.visibility === 'FRONT').length,
    BACKGROUND: entities.filter((entry) => entry.visibility === 'BACKGROUND').length,
    HIDDEN: entities.filter((entry) => entry.visibility === 'HIDDEN').length,
  };
  const hasOverrides = (data?.overrides ?? 0) > 0;
  const families: Array<{ id: 'environment' | 'runtime-layer'; label: string }> = [
    { id: 'environment', label: 'Environments' },
    { id: 'runtime-layer', label: 'Runtime layers' },
  ];

  return (
    <section aria-label="Entity visibility settings" style={{ paddingBottom: '24px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '12px',
          alignItems: 'baseline',
          flexWrap: 'wrap',
          marginBottom: '8px',
        }}
      >
        <div>
          <div
            style={{
              color: theme.accent,
              fontSize: '11px',
              letterSpacing: '0.2em',
              fontWeight: 800,
            }}
          >
            SETTINGS
          </div>
          <h1 style={{ margin: '6px 0 0', fontSize: '24px', fontWeight: 600, color: theme.text }}>
            Entity visibility
          </h1>
        </div>
        <a
          href="#"
          style={{
            border: `1px solid ${theme.borderBright}`,
            borderRadius: theme.radiusPill,
            color: theme.accent,
            padding: '6px 14px',
            fontSize: '11px',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            textDecoration: 'none',
          }}
        >
          ← Back to app
        </a>
      </div>

      <p style={{ margin: '0 0 14px', color: theme.textMuted, fontSize: '12px', lineHeight: 1.6 }}>
        Choose what the app shows. <strong style={{ color: theme.text }}>Seen</strong> appears in the
        front view, <strong style={{ color: theme.text }}>Background</strong> stays in the workspace,
        and <strong style={{ color: theme.text }}>Hidden</strong> is never rendered. The declaration
        remains the default.
      </p>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: '10px',
          alignItems: 'center',
          flexWrap: 'wrap',
          padding: '10px 14px',
          border: `1px solid ${theme.borderBright}`,
          borderRadius: theme.radiusSmall,
          background: `${theme.surfaceDeep}cc`,
        }}
      >
        <div style={{ color: theme.textMuted, fontSize: '11px' }}>
          {counts.FRONT} seen · {counts.BACKGROUND} background · {counts.HIDDEN} withheld
          {data?.summary ? ` · ${data.summary.needsIntegration} need integration` : ''}
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <span
            role="status"
            aria-live="polite"
            style={{
              color: status === 'error' ? theme.divergent : theme.textDim,
              fontSize: '10px',
            }}
          >
            {STATUS_TEXT[status]}
          </span>
          {hasOverrides && (
            <button
              type="button"
              onClick={onReset}
              disabled={status === 'saving'}
              style={{
                background: 'transparent',
                border: `1px solid ${theme.borderBright}`,
                borderRadius: theme.radiusPill,
                color: theme.accent,
                padding: '5px 12px',
                fontSize: '9px',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                cursor: status === 'saving' ? 'not-allowed' : 'pointer',
                opacity: status === 'saving' ? 0.6 : 1,
              }}
            >
              Reset to declared
            </button>
          )}
        </div>
      </div>

      <HouseSelfSummary data={data} />

      {entities.length === 0 ? (
        <p style={{ marginTop: '16px', color: theme.textMuted, fontSize: '12px' }}>
          The entity body is unavailable right now. Reopen this page once the API answers.
        </p>
      ) : (
        families.map((family) => {
          const familyEntries = entities.filter((entry) => entry.family === family.id);
          if (familyEntries.length === 0) return null;
          return (
            <div key={family.id} style={{ marginTop: '18px' }}>
              <div
                style={{
                  color: theme.textDim,
                  fontSize: '9px',
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  marginBottom: '6px',
                }}
              >
                {family.label}
              </div>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {familyEntries.map((entry) => {
                  const current = entry.visibility;
                  return (
                    <li
                      key={entry.id}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '6px 14px',
                        alignItems: 'flex-start',
                        padding: '10px 0',
                        borderTop: `1px solid ${theme.border}`,
                      }}
                    >
                      <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                        <div style={{ color: theme.text, fontSize: '13px' }}>{entry.name}</div>
                        <div style={{ color: theme.textMuted, fontSize: '10px', marginTop: '2px' }}>
                          {entry.visibilityReason}
                        </div>
                        <div style={{ color: theme.textDim, fontSize: '9px', marginTop: '3px' }}>
                          {INTEGRATION_LABEL[entry.integration]} · {entry.source} · currently{' '}
                          {GROUP_LABEL[current]}
                          {entry.declaredVisibility && entry.declaredVisibility !== current
                            ? ` · declared ${GROUP_LABEL[entry.declaredVisibility]}`
                            : ''}
                        </div>
                      </div>
                      <div
                        role="group"
                        aria-label={`Visibility for ${entry.name}`}
                        style={{
                          display: 'inline-flex',
                          border: `1px solid ${theme.border}`,
                          borderRadius: theme.radiusPill,
                          overflow: 'hidden',
                          marginTop: '2px',
                        }}
                      >
                        {OPTIONS.map((option) => {
                          const active = current === option;
                          return (
                            <button
                              key={option}
                              type="button"
                              aria-pressed={active}
                              onClick={() => onVisibilityChange(entry.id, option)}
                              style={{
                                background: active ? theme.accent : 'transparent',
                                color: active ? theme.bg : theme.textMuted,
                                border: 'none',
                                padding: '5px 10px',
                                fontSize: '10px',
                                letterSpacing: '0.04em',
                                cursor: 'pointer',
                              }}
                            >
                              {VISIBILITY_LABEL[option]}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })
      )}

      <div style={{ marginTop: '16px', color: theme.textDim, fontSize: '9px' }}>
        {data?.contract ?? 'omega.entity.body.visibility.v1'} · declaration, not observation ·
        stored in the local ledger · nothing here executes
      </div>
    </section>
  );
}
