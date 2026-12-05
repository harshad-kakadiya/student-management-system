import { REGISTER_BRAND } from '../../config/brand.js';

/**
 * Pure-code (SVG) letterhead for the attendance register.
 * Fixed 1024 x 168 canvas -> scales identically at any width, in print and when
 * rasterised for the PDF. Only the school logo is a bitmap (REGISTER_BRAND.logoUrl).
 */
export const HEADER_W = 1024;
export const HEADER_H = 168;

export const HEADER_FONT = "'League Spartan', 'Segoe UI', Arial, sans-serif";

const DEFAULT_NAVY = '#192B50';
const DEFAULT_GOLD = '#D2962D';

/** Catmull-Rom -> cubic bezier path segments (does not emit the leading M). */
function smooth(pts, tension = 0.5) {
  let d = '';
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1[0] + ((p2[0] - p0[0]) * tension) / 3;
    const c1y = p1[1] + ((p2[1] - p0[1]) * tension) / 3;
    const c2x = p2[0] - ((p3[0] - p1[0]) * tension) / 3;
    const c2y = p2[1] - ((p3[1] - p1[1]) * tension) / 3;
    d += `C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2[0]},${p2[1]} `;
  }
  return d;
}

// Inner (navy | gold) and outer (gold | paper) edges of the top-left swoosh.
const SWOOSH_INNER = [
  [160, 7], [148, 8], [132, 12], [119, 16], [108, 20], [98, 24], [87, 28], [79, 32], [70, 36],
  [63, 40], [56, 44], [49, 48], [44, 52], [38, 56], [33, 60], [29, 64], [24, 68], [21, 72],
  [17, 76], [14, 80], [11, 84], [9, 88], [7, 92], [5, 98],
];
const SWOOSH_OUTER = [
  [262, 7], [227, 8], [204, 12], [186, 16], [169, 20], [152, 24], [137, 28], [124, 32],
  [112, 36], [100, 40], [90, 44], [79, 48], [70, 52], [61, 56], [53, 60], [46, 64], [39, 68],
  [33, 72], [27, 76], [22, 80], [18, 84], [14, 88], [11, 92], [6, 99],
];

const swooshNavyD = `M0,0 H${SWOOSH_INNER[0][0]} L${SWOOSH_INNER[0][0]},${SWOOSH_INNER[0][1]} ${smooth(SWOOSH_INNER)} L0,${SWOOSH_INNER[SWOOSH_INNER.length - 1][1]} Z`;

const swooshGoldD = (() => {
  const outerRev = [...SWOOSH_OUTER].reverse();
  const innerFwd = SWOOSH_INNER;
  // inner (top -> bottom), then outer (bottom -> top)
  return `M${innerFwd[0][0]},${innerFwd[0][1]} ${smooth(innerFwd)} L${outerRev[0][0]},${outerRev[0][1]} ${smooth(outerRev)} Z`;
})();

// Title bar outline (wings 124-155, centre tab 108-157, pill ends).
const BAR_L = 27;
const BAR_R = 994;
const barPath = (dy = 0) => {
  const t = 124 + dy;
  const b = 155 + dy;
  const ct = 108 + dy;
  const cb = 157 + dy;
  const r = (b - t) / 2;
  return [
    `M${BAR_L + r},${t}`,
    `H218 C239,${t} 239,${ct} 260,${ct}`,
    `H761 C782,${ct} 782,${t} 803,${t}`,
    `H${BAR_R - r} A${r},${r} 0 0 1 ${BAR_R - r},${b}`,
    `H803 C782,${b} 782,${cb} 761,${cb}`,
    `H260 C239,${cb} 239,${b} 218,${b}`,
    `H${BAR_L + r} A${r},${r} 0 0 1 ${BAR_L + r},${t} Z`,
  ].join(' ');
};

function Leaf({ x, y, len, w, rot, mirror }) {
  const cx = mirror ? 730 - x : x;
  const a = mirror ? -rot : rot;
  const h = len / 2;
  return (
    <path
      d={`M0,${-h} C${w},${-h / 2} ${w},${h / 2} 0,${h} C${-w},${h / 2} ${-w},${-h / 2} 0,${-h}Z`}
      transform={`translate(${cx} ${y}) rotate(${a})`}
      fill="url(#rh-leaf)"
    />
  );
}

const LEAVES = [
  [184, 104, 73, 14, -5],
  [156, 132, 52, 11.5, -12],
  [203, 140, 39, 10, 14],
  [145, 185, 84, 20, -27],
  [194, 172, 52, 14, -38],
  [188, 213, 47, 12, -36],
  [233, 249, 66, 18, -13],
  [272, 279, 34, 10, 8],
  [165, 243, 78, 19, -62],
  [199, 305, 79, 14, -85],
  [246, 329, 69, 16, -75],
  [220, 365, 133, 11, -80],
];

function Emblem() {
  return (
    <svg x="870" y="15" width="140" height="90" viewBox="0 0 840 540" overflow="hidden">
      <g>
        {[false, true].map((mirror) => (
          <g key={mirror ? 'r' : 'l'}>
            <path
              d={
                mirror
                  ? 'M363,391 C400,372 440,345 480,308 C510,280 540,255 565,215 C580,190 580,160 570,120'
                  : 'M367,391 C330,372 290,345 250,308 C220,280 190,255 165,215 C150,190 150,160 160,120'
              }
              fill="none"
              stroke="#E3A93A"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {LEAVES.map((l) => (
              <Leaf key={`${mirror}-${l.join('-')}`} x={l[0]} y={l[1]} len={l[2]} w={l[3]} rot={l[4]} mirror={mirror} />
            ))}
          </g>
        ))}
        {/* open book */}
        <path d="M118,388 C190,366 300,362 366,396 L366,405 C300,381 200,383 118,388Z" fill="#1A2E5A" />
        <path d="M612,388 C540,366 430,362 364,396 L364,405 C430,381 530,383 612,388Z" fill="#1A2E5A" />
        {/* graduation cap */}
        <path d="M283,186 L370,232 L370,270 L283,243Z" fill="#1F3664" />
        <path d="M370,232 L440,196 L440,238 L370,270Z" fill="#11203F" />
        <path d="M370,90 L520,160 L370,232 L212,160Z" fill="url(#rh-cap)" />
        <path d="M450,196 L456,200 L452,268 L446,266Z" fill="#E9ECF3" opacity="0.8" />
      </g>
    </svg>
  );
}

function CalendarIcon() {
  return (
    <g
      transform="translate(282.4 119.8) scale(1.12 1)"
      fill="none"
      stroke="#fff"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 2v4" />
      <path d="M16 2v4" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
      <path d="M8 14h.01" />
      <path d="M12 14h.01" />
      <path d="M16 14h.01" />
      <path d="M8 18h.01" />
      <path d="M12 18h.01" />
      <path d="M16 18h.01" />
    </g>
  );
}

export default function RegisterHeader({
  brand = REGISTER_BRAND,
  font = HEADER_FONT,
  titleStyle = {},
  logoHref,
  width = '100%',
  height,
  className = '',
  svgRef,
}) {
  const logo = logoHref || brand.logoUrl;
  const isDefaultLogo = brand.logoUrl === REGISTER_BRAND.logoUrl;
  const fullName = [brand.namePrimary, brand.nameSecondary].filter(Boolean).join(' ');
  // ~26px per character at the default size; compress very long names so they stay between divider and emblem.
  const nameTextLength = fullName.length * 26.2 > 380 ? 380 : undefined;
  const NAVY = brand.colors?.navy || DEFAULT_NAVY;
  const GOLD_TEXT = brand.colors?.gold || DEFAULT_GOLD;
  const [tagA, tagB] = String(brand.tagline || '').split('•').map((s) => s.trim());
  const hasDot = tagB !== undefined;

  return (
    <svg
      ref={svgRef}
      className={`register-header-svg ${className}`.trim()}
      viewBox={`0 0 ${HEADER_W} ${HEADER_H}`}
      width={width}
      height={height}
      xmlns="http://www.w3.org/2000/svg"
      xmlnsXlink="http://www.w3.org/1999/xlink"
      role="img"
      aria-label={`${brand.namePrimary} ${brand.nameSecondary} — ${brand.reportTitle}`}
      style={{ display: 'block' }}
    >
      <defs>
        <clipPath id="rh-card">
          <rect x="5" y="7" width="1010" height="400" rx="9" />
        </clipPath>
        <clipPath id="rh-logo">
          <circle cx="319.5" cy="55" r="35.5" />
        </clipPath>
        <filter id="rh-card-shadow" x="-2%" y="-10%" width="104%" height="130%">
          <feDropShadow dx="0" dy="0.6" stdDeviation="2.4" floodColor="#14234A" floodOpacity="0.13" />
        </filter>
        <filter id="rh-logo-white" colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="linear" slope="1.09" />
            <feFuncG type="linear" slope="1.09" />
            <feFuncB type="linear" slope="1.09" />
          </feComponentTransfer>
        </filter>
        <filter id="rh-soft" x="-20%" y="-20%" width="140%" height="160%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#14234A" floodOpacity="0.2" />
        </filter>
        <filter id="rh-bar-shadow" x="-3%" y="-20%" width="106%" height="190%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#0F1E3C" floodOpacity="0.1" />
        </filter>
        <filter id="rh-swoosh-shadow" x="-10%" y="-10%" width="125%" height="125%">
          <feDropShadow dx="1" dy="2" stdDeviation="2.4" floodColor="#14234A" floodOpacity="0.16" />
        </filter>

        <radialGradient
          id="rh-shade-left"
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(50 112) scale(230 80)"
        >
          <stop offset="0" stopColor="#EBEFF6" />
          <stop offset="0.35" stopColor="#F1F4F9" />
          <stop offset="0.7" stopColor="#F7F9FC" />
          <stop offset="1" stopColor="#FAFBFD" stopOpacity="0" />
        </radialGradient>
        <radialGradient
          id="rh-shade-right"
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(960 104) scale(120 40)"
        >
          <stop offset="0" stopColor="#F2F4F8" />
          <stop offset="1" stopColor="#FAFBFD" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rh-wave" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        <linearGradient id="rh-navy-swoosh" gradientUnits="userSpaceOnUse" x1="60" y1="40" x2="150" y2="0">
          <stop offset="0" stopColor="#152748" />
          <stop offset="0.5" stopColor="#1B3560" />
          <stop offset="1" stopColor="#2B4E85" />
        </linearGradient>
        <linearGradient id="rh-gold-swoosh" gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="230" y2="0">
          <stop offset="0" stopColor="#F0C877" />
          <stop offset="0.13" stopColor="#EEBE66" />
          <stop offset="0.22" stopColor="#EFB24B" />
          <stop offset="0.4" stopColor="#E79C1C" />
          <stop offset="0.52" stopColor="#EDAE33" />
          <stop offset="0.65" stopColor="#FCCA55" />
          <stop offset="0.82" stopColor="#EEB641" />
          <stop offset="0.87" stopColor="#EBB03F" />
          <stop offset="0.97" stopColor="#F0BE55" stopOpacity="0.6" />
          <stop offset="1" stopColor="#F2C55F" stopOpacity="0" />
        </linearGradient>

        <linearGradient id="rh-bar" gradientUnits="userSpaceOnUse" x1={BAR_L} y1="0" x2={BAR_R} y2="0">
          <stop offset="0" stopColor="#2E4772" />
          <stop offset="0.09" stopColor="#253B63" />
          <stop offset="0.17" stopColor="#1E3055" />
          <stop offset="0.25" stopColor="#152646" />
          <stop offset="0.3" stopColor="#122444" />
          <stop offset="0.5" stopColor="#12243F" />
          <stop offset="0.7" stopColor="#122444" />
          <stop offset="0.75" stopColor="#152646" />
          <stop offset="0.83" stopColor="#1E3055" />
          <stop offset="0.91" stopColor="#253B63" />
          <stop offset="1" stopColor="#2E4772" />
        </linearGradient>
        <linearGradient id="rh-bar-gold" gradientUnits="userSpaceOnUse" x1={BAR_L} y1="0" x2={BAR_R} y2="0">
          <stop offset="0" stopColor="#E8BD55" />
          <stop offset="0.22" stopColor="#EABF58" />
          <stop offset="0.25" stopColor="#D49C49" />
          <stop offset="0.75" stopColor="#D49C49" />
          <stop offset="0.78" stopColor="#EABF58" />
          <stop offset="1" stopColor="#E8BD55" />
        </linearGradient>

        <linearGradient id="rh-hair" gradientUnits="userSpaceOnUse" x1="860" y1="0" x2="1015" y2="0">
          <stop offset="0" stopColor="#EBC873" stopOpacity="0.1" />
          <stop offset="0.5" stopColor="#EBC873" stopOpacity="0.45" />
          <stop offset="0.8" stopColor="#E9BF63" stopOpacity="0.95" />
          <stop offset="1" stopColor="#E9BF63" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="rh-bar-vert" gradientUnits="userSpaceOnUse" x1="0" y1="124" x2="0" y2="155">
          <stop offset="0" stopColor="#000A28" stopOpacity="0.11" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.055" />
        </linearGradient>
        <linearGradient id="rh-ends-fade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1024" y2="0">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.1" stopColor="#fff" />
          <stop offset="0.215" stopColor="#000" />
          <stop offset="0.785" stopColor="#000" />
          <stop offset="0.9" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <mask id="rh-bar-ends" maskUnits="userSpaceOnUse" x="0" y="100" width="1024" height="70">
          <rect x="0" y="100" width="1024" height="70" fill="url(#rh-ends-fade)" />
        </mask>
        <linearGradient id="rh-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F3C253" />
          <stop offset="1" stopColor="#DB9A2B" />
        </linearGradient>
        <linearGradient id="rh-cap" gradientUnits="userSpaceOnUse" x1="212" y1="160" x2="520" y2="130">
          <stop offset="0" stopColor="#223E73" />
          <stop offset="0.5" stopColor="#1C3567" />
          <stop offset="1" stopColor="#162B55" />
        </linearGradient>
      </defs>

      {/* card */}
      <rect x="5" y="7" width="1010" height="400" rx="9" fill="#FAFBFD" filter="url(#rh-card-shadow)" />
      <g clipPath="url(#rh-card)">
        <rect x="5" y="7" width="1010" height="400" fill="url(#rh-shade-left)" />
        <rect x="5" y="7" width="1010" height="400" fill="url(#rh-shade-right)" />
        <path d="M600,168 C700,128 820,92 1015,80 V168Z" fill="url(#rh-wave)" opacity="0.55" />
        <path
          d="M40,78 C100,84 135,96 160,112"
          fill="none"
          stroke="#EBC873"
          strokeWidth="0.9"
          opacity="0.7"
        />
        <path
          d="M860,63 C895,70 915,80 935,88 C955,96 975,102 1000,104 L1015,104"
          fill="none"
          stroke="url(#rh-hair)"
          strokeWidth="0.9"
        />

        {/* swoosh */}
        <path d={swooshGoldD} fill="url(#rh-gold-swoosh)" filter="url(#rh-swoosh-shadow)" />
        <path d={swooshNavyD} fill="url(#rh-navy-swoosh)" />
      </g>

      {/* logo */}
      <circle cx="319.5" cy="55" r="36" fill="#fff" filter="url(#rh-soft)" />
      <image
        href={logo}
        xlinkHref={logo}
        x="283.5"
        y="19"
        width="72"
        height="72"
        preserveAspectRatio="xMidYMid meet"
        clipPath="url(#rh-logo)"
        filter={isDefaultLogo ? 'url(#rh-logo-white)' : undefined}
      />
      <circle cx="319.5" cy="55" r="36" fill="none" stroke="#D9DDE6" strokeWidth="1.6" />
      <path d="M295.5,26 A38,38 0 0 1 343.5,26" fill="none" stroke={NAVY} strokeWidth="2.6" />

      {/* divider */}
      <rect x="376" y="25" width="1.7" height="60" fill="#8C8E9B" />

      {/* brand name */}
      <text
        x="572"
        y="55"
        textAnchor="middle"
        fontFamily={font}
        fontWeight="700"
        fontSize="45.45"
        letterSpacing="1.93"
        wordSpacing="-6"
        textLength={nameTextLength}
        lengthAdjust={nameTextLength ? 'spacingAndGlyphs' : undefined}
      >
        <tspan fill={NAVY}>{brand.nameSecondary ? `${brand.namePrimary} ` : brand.namePrimary}</tspan>
        <tspan fill={GOLD_TEXT}>{brand.nameSecondary}</tspan>
      </text>

      {/* tagline */}
      <rect x="408" y="77" width="25" height="2.4" fill="#E2AE4A" />
      <rect x="705" y="76.6" width="26" height="2.4" fill="#E2AE4A" />
      {hasDot ? (
        <>
          <text x="544.1" y="82" textAnchor="end" fontFamily={font} fontWeight="600" fontSize="12.88" letterSpacing="2.11" fill={NAVY}>
            {tagA}
          </text>
          <circle cx="552.5" cy="77.8" r="2.2" fill="#1D2A44" />
          <text x="564.5" y="82" textAnchor="start" fontFamily={font} fontWeight="600" fontSize="12.88" letterSpacing="2.34" fill={NAVY}>
            {tagB}
          </text>
        </>
      ) : (
        <text x="568.5" y="82" textAnchor="middle" fontFamily={font} fontWeight="600" fontSize="12.88" letterSpacing="1.85" fill={NAVY}>
          {tagA}
        </text>
      )}

      {/* emblem */}
      <Emblem />

      {/* title bar */}
      <path d={barPath(3)} fill="url(#rh-bar-gold)" filter="url(#rh-bar-shadow)" />
      <path d={barPath(0)} fill="url(#rh-bar)" />
      <g mask="url(#rh-bar-ends)">
        <path d={barPath(0)} fill="url(#rh-bar-vert)" />
      </g>
      <CalendarIcon />
      <rect x="324" y="122" width="2" height="21" fill="#B59D79" />
      <text
        x="540.2"
        y="140"
        textAnchor="middle"
        fontFamily={titleStyle.font || font}
        fontWeight={titleStyle.weight || 800}
        fontSize={titleStyle.size || 24.24}
        letterSpacing={titleStyle.ls ?? 1.2}
        fill="#fff"
      >
        {brand.reportTitle}
      </text>
    </svg>
  );
}














