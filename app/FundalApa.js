// Fundal cald, ca un desert la apus: dune estompate in nuante de nisip si maro
export default function FundalApa() {
  return (
    <div className="fundal-apa" aria-hidden="true">
      <svg viewBox="0 0 1200 1600" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
        <defs>
          <linearGradient id="fd-cer" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a1a10" />
            <stop offset="0.35" stopColor="#6b4022" />
            <stop offset="0.6" stopColor="#3a2414" />
            <stop offset="1" stopColor="#1a100a" />
          </linearGradient>
          <linearGradient id="fd-d1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e3a060" />
            <stop offset="0.5" stopColor="#b8692f" />
            <stop offset="1" stopColor="#5a3016" />
          </linearGradient>
          <linearGradient id="fd-d2" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c47a3c" />
            <stop offset="0.6" stopColor="#7a431d" />
            <stop offset="1" stopColor="#2e1a0d" />
          </linearGradient>
          <linearGradient id="fd-d3" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8a5128" />
            <stop offset="1" stopColor="#1f130b" />
          </linearGradient>
          <filter id="fd-blur"><feGaussianBlur stdDeviation="18" /></filter>
        </defs>
        <rect width="1200" height="1600" fill="url(#fd-cer)" />
        <g filter="url(#fd-blur)">
          <path className="fd-duna-a" d="M-200 520 C 150 380, 420 470, 700 400 S 1200 300, 1500 420 L 1500 1100 L -200 1100 Z" fill="url(#fd-d1)" opacity=".85" />
          <path className="fd-duna-b" d="M-200 820 C 200 700, 500 860, 820 760 S 1300 700, 1500 780 L 1500 1400 L -200 1400 Z" fill="url(#fd-d2)" opacity=".9" />
          <path d="M-200 1150 C 250 1050, 600 1180, 900 1100 S 1350 1060, 1500 1120 L 1500 1700 L -200 1700 Z" fill="url(#fd-d3)" />
          <path className="fd-duna-a" d="M-100 610 C 250 520, 520 600, 820 540" stroke="#f3c48a" strokeWidth="6" fill="none" opacity=".35" />
        </g>
      </svg>
      <div className="fd-vignieta" />
    </div>
  )
}
