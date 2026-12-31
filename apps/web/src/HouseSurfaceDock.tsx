export type HouseSurface =
  | 'conversation'
  | 'dashboard'
  | 'presence'
  | 'belville'
  | 'browser'
  | 'ete'
  | 'oneui';

type Props = {
  active: HouseSurface;
  onChange: (surface: HouseSurface) => void;
};

const SURFACES: Array<{ id: HouseSurface; label: string; shortLabel: string }> = [
  { id: 'conversation', label: 'Conversation', shortLabel: 'Chat' },
  { id: 'ete', label: '💧 ∆VRØ House', shortLabel: 'House' },
  { id: 'dashboard', label: 'Full stack', shortLabel: 'Full stack' },
  { id: 'presence', label: 'Presence AI', shortLabel: 'Presence' },
  { id: 'belville', label: 'Belville', shortLabel: 'Belville' },
  { id: 'browser', label: 'Reality browser', shortLabel: 'Browser' },
  { id: 'oneui', label: 'One UI mirror', shortLabel: 'One UI' },
];

export function HouseSurfaceDock({ active, onChange }: Props) {
  return (
    <nav className="house-surface-dock" aria-label="House entity faces">
      <div className="house-dock-brand" aria-label="AVRØ HOUSE unified entity">
        <span className="house-dock-mark" aria-hidden="true">Ω∞</span>
        <span className="house-dock-name">HOUSE</span>
      </div>
      <div className="house-dock-faces">
        {SURFACES.map((surface) => (
          <button
            key={surface.id}
            type="button"
            id={`house-face-${surface.id}`}
            className="house-dock-face"
            data-active={active === surface.id}
            aria-current={active === surface.id ? 'page' : undefined}
            onClick={() => onChange(surface.id)}
            title={surface.label}
          >
            <span className="house-dock-face-label">{surface.label}</span>
            <span className="house-dock-face-short" aria-hidden="true">{surface.shortLabel}</span>
          </button>
        ))}
      </div>
      <div className="house-dock-summary">
        <span>{SURFACES.length} SURFACES</span>
      </div>
    </nav>
  );
}
