import './ExperienceSwitcher.css';

export type Experience = 'vibe' | 'dashboard';

type Props = {
  active: Experience;
  onChange: (experience: Experience) => void;
};

export function ExperienceSwitcher({ active, onChange }: Props) {
  return (
    <nav className="experience-switcher" aria-label="ÃVRØ HOUSE workspace navigation">
      <div className="experience-switcher__identity" aria-label="ÃVRØ HOUSE · one interface">
        <span className="experience-switcher__mark" aria-hidden="true">Ã</span>
        <span className="experience-switcher__brand-copy">
          <strong>ÃVRØ HOUSE</strong>
          <small>ONE INTERFACE · ONE BODY</small>
        </span>
      </div>
      <div className="experience-switcher__views" role="group" aria-label="House workspaces">
        <button
          id="experience-mode-vibe"
          type="button"
          aria-label="Vibe OS"
          aria-current={active === 'vibe' ? 'page' : undefined}
          data-active={active === 'vibe'}
          onClick={() => onChange('vibe')}
        >
          <span className="experience-switcher__view-mark" aria-hidden="true">◌</span>
          <span>CONVERSE</span>
        </button>
        <button
          id="experience-mode-dashboard"
          type="button"
          aria-label="Full system dashboard"
          aria-current={active === 'dashboard' ? 'page' : undefined}
          data-active={active === 'dashboard'}
          onClick={() => onChange('dashboard')}
        >
          <span className="experience-switcher__view-mark" aria-hidden="true">⌘</span>
          <span>COMMAND CENTER</span>
        </button>
      </div>
    </nav>
  );
}
