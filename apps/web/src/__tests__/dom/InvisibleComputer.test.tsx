import { describe, expect, it } from '@jest/globals';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InvisibleComputer, OmegaConsole } from '../../InvisibleComputer';
import { installFetch, json } from './harness';

describe('Invisible Computer external-model consent', () => {
  it('runs a fixed local action and renders its output and JSON evidence', async () => {
    const fetchMock = installFetch({
      '/api/v1/local-actions': () => json({ success: true, enabled: true, actions: [] }),
      '/api/v1/local-actions/runs': () => json({ success: true, runs: [] }),
      '/api/v1/local-actions/repo-status/run': () =>
        json({
          success: true,
          run: {
            id: 'run-1',
            actionId: 'repo-status',
            label: 'Repository status',
            status: 'SUCCEEDED',
            durationMs: 8,
            exitCode: 0,
            output: '## agent/local-workflow-actions',
            outputTruncated: false,
          },
        }),
    });
    const user = userEvent.setup();
    render(<OmegaConsole />);

    await user.type(screen.getByLabelText('API read token'), 'read-test');
    await user.type(screen.getByLabelText('API admin token'), 'admin-test');
    await user.click(screen.getByRole('button', { name: 'Connect' }));
    const checkStatus = await screen.findByRole('button', { name: 'Check Status' });
    await waitFor(() => expect(checkStatus).toBeEnabled());
    await user.click(checkStatus);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/v1/local-actions/repo-status/run', {
        method: 'POST',
        headers: { authorization: 'Bearer admin-test' },
      });
    });
    expect(await screen.findByText('## agent/local-workflow-actions')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'State' }));
    expect(screen.getByRole('complementary', { name: 'JSON state inspector' })).toHaveClass('is-open');
    expect(screen.getByText(/"Evidence"/)).toBeInTheDocument();
  });

  it('opens the command drawer and inserts a prompt starter', async () => {
    installFetch({});
    const user = userEvent.setup();
    render(<InvisibleComputer />);

    await user.click(screen.getByRole('button', { name: /prompts/i }));

    expect(screen.getByRole('button', { name: /prompts/i })).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Build' }));
    expect(screen.getByRole('textbox', { name: 'What shall we make real?' })).toHaveValue('Build and test ');
  });

  it('preserves UNKNOWN when local-action availability cannot be observed', async () => {
    installFetch({
      '/api/v1/local-actions': () => json({ error: 'READ_ACCESS_REQUIRED' }, 401),
    });
    render(<InvisibleComputer />);

    expect(await screen.findByText('LOCAL ACTIONS · UNKNOWN')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check Status' })).toBeDisabled();
  });

  it('keeps provider use off by default and sends the selected value with execution', async () => {
    const fetchMock = installFetch({
      '/api/execute': () =>
        json({
          status: 'VERIFIED',
          intent: 'Explain a bounded test',
          response: 'A bounded local test response.',
          evidence_hash: 'a'.repeat(64),
          reason: null,
          matched_patterns: [],
          steps: [],
          contract: null,
          memory: null,
          engine: 'local-deterministic',
        }),
    });
    const user = userEvent.setup();
    render(<InvisibleComputer />);

    const optIn = screen.getByRole('checkbox', { name: /send this intent to the server-configured external model/i });
    expect(optIn).not.toBeChecked();
    await user.type(screen.getByRole('textbox', { name: 'What shall we make real?' }), 'Explain a bounded test');
    await user.click(screen.getByRole('button', { name: '[Execute]' }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/execute',
        expect.objectContaining({ body: JSON.stringify({ intent: 'Explain a bounded test', useExternalModel: false }) })
      );
    });

    await user.click(optIn);
    await user.clear(screen.getByRole('textbox', { name: 'What shall we make real?' }));
    await user.type(screen.getByRole('textbox', { name: 'What shall we make real?' }), 'Explain another bounded test');
    await user.click(screen.getByRole('button', { name: '[Execute]' }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/execute',
        expect.objectContaining({ body: JSON.stringify({ intent: 'Explain another bounded test', useExternalModel: true }) })
      );
    });
  });

  it('captures only observed API evidence and labels the witness as unsigned', async () => {
    const fetchMock = installFetch({
      '/api/execute': () =>
        json({
          status: 'UNKNOWN',
          intent: 'Check an inconclusive result',
          response: null,
          evidence_hash: null,
          reason: 'Evidence was incomplete.',
          matched_patterns: [],
          steps: [],
          contract: null,
          memory: null,
          engine: 'local-deterministic',
        }),
    });
    const user = userEvent.setup();
    render(<OmegaConsole />);

    const witness = screen.getByRole('button', { name: '[Witness]' });
    expect(witness).toBeDisabled();
    await user.type(
      screen.getByRole('textbox', { name: 'What shall we make real?' }),
      'Check an inconclusive result'
    );
    await user.click(screen.getByRole('button', { name: '[Execute]' }));
    await waitFor(() => expect(witness).toBeEnabled());
    await user.click(witness);

    expect(screen.getByText(/Witness snapshot captured · UNKNOWN/)).toBeInTheDocument();
    expect(screen.getByText(/no evidence hash · unsigned/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'State' }));
    expect(screen.getByText(/"status": "UNKNOWN"/)).toBeInTheDocument();
    expect(screen.getByText(/"attestation": "NOT_REQUESTED"/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/attest'))).toBe(false);
  });

  it('opens a remembered row and renders the verdict the API recomputed', async () => {
    const record = {
      id: 'mem-00000001',
      timestamp: '2026-12-28T20:00:00.000Z',
      intent: 'Explain a bounded test',
      evidence_hash: 'a'.repeat(64),
      status: 'VERIFIED',
      contract_id: 'con-0001',
    };
    const fetchMock = installFetch({
      '/api/kai/memory?limit=5': () => json({ success: true, total: 1, records: [record] }),
      '/api/kai/memory/mem-00000001': () =>
        json({
          success: true,
          record,
          contract: {
            id: 'con-0001',
            intent: 'Explain a bounded test',
            authority_level: 'AUTONOMOUS',
            expected_outcome: 'A bounded local test response.',
          },
        }),
      '/api/kai/memory/mem-00000001/reconcile': () =>
        json({
          success: true,
          status: 'DIVERGENT',
          memory_id: 'mem-00000001',
          evidence_hash: 'a'.repeat(64),
          contract_id: 'con-0001',
          checks: [
            {
              id: 'PREIMAGE_SUPPLIED',
              label: 'The observed output was supplied for recomputation',
              passed: true,
              detail: '19 characters',
            },
            {
              id: 'DIGEST_MATCHES',
              label: 'SHA-256 of the output matches the remembered digest',
              passed: false,
              detail: 'digest recomputed from the supplied output',
            },
          ],
          reason: 'The supplied output does not hash to the remembered digest.',
          evaluated_at: '2026-12-28T20:01:00.000Z',
        }),
    });
    const user = userEvent.setup();
    render(<OmegaConsole />);

    await user.click(await screen.findByRole('button', { name: 'Inspect memory mem-0000' }));
    expect(await screen.findByRole('region', { name: 'KAI memory inspector' })).toBeInTheDocument();
    expect(await screen.findByText('AUTONOMOUS · A bounded local test response.')).toBeInTheDocument();
    expect(screen.getByText(/MEMORY ≠ PROOF/)).toBeInTheDocument();

    await user.type(screen.getByLabelText('Memory preimage'), 'A different answer.');
    await user.click(screen.getByRole('button', { name: 'Reconcile' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/kai/memory/mem-00000001/reconcile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ output: 'A different answer.' }),
      });
    });
    expect(await screen.findByText('DIVERGENT')).toBeInTheDocument();
    expect(screen.getByText(/does not hash to the remembered digest/)).toBeInTheDocument();
  });

  it('displays Brain telemetry, model_error notes, and refreshes KAI memory on EXECUTE_CYCLE stream frames', async () => {
    let streamSource: { onmessage: ((evt: MessageEvent) => void) | null } | null = null;
    class MockEventSource {
      onmessage: ((evt: MessageEvent) => void) | null = null;
      constructor(url: string) {
        if (url.endsWith('/v1/stream')) streamSource = this;
      }
      close() {}
    }

    let memCount = 0;
    installFetch({
      '/api/v1/llm/health': () =>
        json({
          success: true,
          status: 'VERIFIED',
          model: 'qwen2.5:0.5b',
          detail: 'qwen2.5:0.5b · port 11434 active (cold runner)',
        }),
      '/api/kai/memory?limit=5': () => {
        memCount += 1;
        return json({ total: memCount > 1 ? 9 : 8, records: [] });
      },
      '/api/execute': () =>
        json({
          status: 'UNKNOWN',
          intent: 'Test stalled external brain call',
          response: null,
          evidence_hash: null,
          reason: 'OMEGA could not verify output.',
          matched_patterns: [],
          steps: [],
          contract: null,
          memory: null,
          engine: 'llm:qwen2.5:0.5b',
          model_error: 'MODEL_TIMEOUT_25000MS',
        }),
    });

    const previous = globalThis.EventSource;
    globalThis.EventSource = MockEventSource as unknown as typeof EventSource;
    try {
      const user = userEvent.setup();
      render(<OmegaConsole />);

      expect(
        await screen.findByText(/Brain \(VERIFIED\): qwen2\.5:0\.5b · port 11434 active \(cold runner\)/i)
      ).toBeInTheDocument();
      expect(await screen.findByText(/ledger memory 8/i)).toBeInTheDocument();

      await user.type(screen.getByRole('textbox', { name: 'What shall we make real?' }), 'Test stalled external brain call');
      await user.click(screen.getByRole('button', { name: '[Execute]' }));

      expect(await screen.findByText(/Model note: MODEL_TIMEOUT_25000MS/i)).toBeInTheDocument();

      act(() => {
        streamSource?.onmessage?.({
          data: JSON.stringify({
            event: 'EXECUTE_CYCLE',
            data: { status: 'VERIFIED', engine: 'local-deterministic', hashPrefix: '1234567890ab' },
          }),
        } as MessageEvent);
      });

      expect(await screen.findByText(/ledger memory 9/i)).toBeInTheDocument();
    } finally {
      globalThis.EventSource = previous;
    }
  });
});
