/**
 * Generates crisp, reliable local SVG data-URL visuals for company logos,
 * covers, product previews, office gallery scenes, and certification documents
 * so every image renders cleanly without external network failures.
 */

const PALETTES = [
  { bg: '#0F4C81', fg: '#FFFFFF', accent: '#FFC93C' },
  { bg: '#0B3D68', fg: '#FFFFFF', accent: '#FFC93C' },
  { bg: '#1D4ED8', fg: '#FFFFFF', accent: '#FDE047' },
  { bg: '#0A2E4D', fg: '#FFFFFF', accent: '#FFC93C' },
  { bg: '#1E40AF', fg: '#FFFFFF', accent: '#FACC15' },
  { bg: '#155E75', fg: '#FFFFFF', accent: '#FFC93C' }
];

function encodeSvg(svg) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function getPalette(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PALETTES[Math.abs(hash) % PALETTES.length];
}

export function createLogoSvg(name = 'TN') {
  const words = name.trim().split(/\s+/);
  const initials = words.length > 1
    ? `${words[0][0]}${words[1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase();
  const pal = getPalette(name);

  return encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
      <rect width="160" height="160" rx="20" fill="${pal.bg}"/>
      <rect x="10" y="10" width="140" height="140" rx="14" fill="none" stroke="${pal.accent}" stroke-width="3" stroke-opacity="0.65"/>
      <text x="80" y="94" text-anchor="middle" font-family="Poppins, Inter, Arial, sans-serif" font-size="52" font-weight="700" fill="${pal.fg}">${initials}</text>
      <circle cx="130" cy="30" r="8" fill="${pal.accent}"/>
    </svg>
  `);
}

export function createBannerSvg(title = 'KovaiGrowth', subtitle = '', seed = '') {
  const pal = getPalette(seed || title || subtitle);

  return encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
      <defs>
        <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#082947"/>
          <stop offset="60%" stop-color="${pal.bg}"/>
          <stop offset="100%" stop-color="#165B99"/>
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#bgGrad)"/>
      <g opacity="0.11" fill="#FFFFFF">
        <rect x="70" y="250" width="90" height="200" rx="8"/>
        <rect x="176" y="200" width="110" height="250" rx="8"/>
        <rect x="520" y="185" width="120" height="265" rx="8"/>
        <rect x="656" y="235" width="85" height="215" rx="8"/>
      </g>
      <g transform="translate(340, 145)" opacity="0.28">
        <circle cx="60" cy="60" r="56" fill="#FFFFFF" fill-opacity="0.14" stroke="#FFFFFF" stroke-width="4"/>
        <path d="M60 22C42.3 22 28 36.2 28 53.8C28 77.6 60 100 60 100C60 100 92 77.6 92 53.8C92 36.2 77.7 22 60 22Z" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linejoin="round"/>
        <path d="M44 64L55 53L63 60L76 45" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="76" cy="45" r="5" fill="#FFC93C"/>
      </g>
    </svg>
  `);
}

export function createProductSvg(productName = 'Industrial Product', category = 'Equipment') {
  const pal = getPalette(productName + category);
  const safeName = productName.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 28);
  const safeCat = category.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 24);

  return encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" width="520" height="340" viewBox="0 0 520 340">
      <rect width="520" height="340" fill="#F5F7FA"/>
      <rect x="24" y="24" width="472" height="292" rx="12" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
      <circle cx="260" cy="145" r="64" fill="${pal.bg}" fill-opacity="0.1"/>
      <rect x="218" y="105" width="84" height="80" rx="10" fill="${pal.bg}"/>
      <circle cx="260" cy="145" r="22" fill="${pal.accent}"/>
      <text x="260" y="248" text-anchor="middle" font-family="Poppins, Inter, Arial, sans-serif" font-size="19" font-weight="600" fill="#0F172A">${safeName}</text>
      <text x="260" y="276" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="13" fill="#64748B">${safeCat}</text>
    </svg>
  `);
}

export function createCertificateSvg(certName = 'ISO 9001:2015', issuer = 'Certification Authority', number = 'TN-ISO-001') {
  const safeCert = certName.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 32);
  const safeIssuer = issuer.replace(/&/g, '&amp;').replace(/</g, '&lt;').slice(0, 36);
  const safeNum = number.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  return encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" width="560" height="380" viewBox="0 0 560 380">
      <rect width="560" height="380" fill="#FFFFFF"/>
      <rect x="16" y="16" width="528" height="348" rx="8" fill="none" stroke="#0F4C81" stroke-width="4"/>
      <rect x="26" y="26" width="508" height="328" rx="4" fill="none" stroke="#FFC93C" stroke-width="2"/>
      <text x="280" y="76" text-anchor="middle" font-family="Poppins, Arial, sans-serif" font-size="14" font-weight="700" fill="#0F4C81" letter-spacing="2">CERTIFICATE OF COMPLIANCE</text>
      <line x1="120" y1="94" x2="440" y2="94" stroke="#E2E8F0" stroke-width="2"/>
      <text x="280" y="156" text-anchor="middle" font-family="Poppins, Arial, sans-serif" font-size="24" font-weight="700" fill="#0F172A">${safeCert}</text>
      <text x="280" y="198" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="15" fill="#475569">Issued by: ${safeIssuer}</text>
      <text x="280" y="236" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="600" fill="#0F4C81">Certificate No: ${safeNum}</text>
      <circle cx="465" cy="285" r="34" fill="#FFC93C" fill-opacity="0.3" stroke="#E8B122" stroke-width="2"/>
      <text x="465" y="290" text-anchor="middle" font-family="Poppins, Arial, sans-serif" font-size="11" font-weight="700" fill="#6B4A05">VERIFIED</text>
      <line x1="76" y1="298" x2="230" y2="298" stroke="#94A3B8" stroke-width="1.5"/>
      <text x="153" y="318" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12" fill="#64748B">Authorized Signatory</text>
    </svg>
  `);
}
