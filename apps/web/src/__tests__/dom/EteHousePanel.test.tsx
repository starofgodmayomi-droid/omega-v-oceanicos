import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EteHousePanel } from '../../EteHousePanel';

describe('💧 ∆VRØ House panel', () => {
  it('renders the five-node dock and keeps Origin as the stillness default', () => {
    render(<EteHousePanel onClose={() => {}} />);

    const dock = screen.getByRole('navigation', { name: '💧 ∆VRØ five-node dock' });
    expect(within(dock).getAllByRole('button')).toHaveLength(5);
    expect(screen.getByText('Stillness is active')).toBeInTheDocument();
    expect(screen.getByText(/No external sync is authorized/)).toBeInTheDocument();
  });

  it('switches nodes locally and renders the R ↔ V lineage constellation', async () => {
    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Resonance Roots' }));
    expect(screen.getByRole('heading', { name: 'Resonance · Roots' })).toBeInTheDocument();
    expect(screen.getByText(/Ancestral voices, family memory/i)).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Ancestral roots linked to future vision/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Vitality Vision' }));
    expect(screen.getByRole('heading', { name: 'Vitality · Vision' })).toBeInTheDocument();
  });

  it('reports Origin as the only default external-sync state', async () => {
    const user = userEvent.setup();
    render(<EteHousePanel onClose={() => {}} />);

    await user.click(screen.getByRole('button', { name: 'Delta Learning' }));
    expect(screen.getByText('Return to stillness')).toBeInTheDocument();
    expect(screen.getByText(/Selecting a node remains local until human consent is explicit/i)).toBeInTheDocument();
  });
});
