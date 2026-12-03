// Fundal cu dune estompate; culorile vin din zona: apa (albastru), gaz (portocaliu), curent (verde)
export default function FundalApa() {
  return (
    <div className="fundal-apa" aria-hidden="true">
      <svg viewBox="0 0 1200 1600" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
        <defs>
          <linearGradient id="fd-cer" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--c1)' }} />
            <stop offset="0.35" style={{ stopColor: 'var(--c2)' }} />
            <stop offset="0.6" style={{ stopColor: 'var(--c3)' }} />
            <stop offset="1" style={{ stopColor: 'var(--c4)' }} />
          </linearGradient>
          <linearGradient id="fd-d1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--d1a)' }} />
            <stop offset="0.5" style={{ stopColor: 'var(--d1b)' }} />
            <stop offset="1" style={{ stopColor: 'var(--d1c)' }} />
          </linearGradient>
          <linearGradient id="fd-d2" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--d2a)' }} />
            <stop offset="0.6" style={{ stopColor: 'var(--d2b)' }} />
            <stop offset="1" style={{ stopColor: 'var(--d2c)' }} />
          </linearGradient>
          <linearGradient id="fd-d3" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--d3a)' }} />
            <stop offset="1" style={{ stopColor: 'var(--d3b)' }} />
          </linearGradient>
          <filter id="fd-blur"><feGaussianBlur stdDeviation="18" /></filter>
        </defs>
        <rect width="1200" height="1600" fill="url(#fd-cer)" />
        <g filter="url(#fd-blur)">
          <path className="fd-duna-a" d="M-200 520 C 150 380, 420 470, 700 400 S 1200 300, 1500 420 L 1500 1100 L -200 1100 Z" fill="url(#fd-d1)" opacity=".85" />
          <path className="fd-duna-b" d="M-200 820 C 200 700, 500 860, 820 760 S 1300 700, 1500 780 L 1500 1400 L -200 1400 Z" fill="url(#fd-d2)" opacity=".9" />
          <path d="M-200 1150 C 250 1050, 600 1180, 900 1100 S 1350 1060, 1500 1120 L 1500 1700 L -200 1700 Z" fill="url(#fd-d3)" />
          <path className="fd-duna-a" d="M-100 610 C 250 520, 520 600, 820 540" style={{ stroke: 'var(--linie)' }} strokeWidth="6" fill="none" opacity=".35" />
        </g>
      </svg>
      <div className="fd-vignieta" />
    </div>
  )
}
