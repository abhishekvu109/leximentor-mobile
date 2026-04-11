/**
 * LexiMentor Icon Generator
 * Run: node generate-icon.js
 * Requires: npm install sharp --save-dev
 */
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const assetsDir = path.join(__dirname, 'assets');

// ─── Main app icon (1024x1024) ────────────────────────────────────────────────
const iconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4F46E5"/>
      <stop offset="100%" stop-color="#6D28D9"/>
    </linearGradient>
    <linearGradient id="bar1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="rgba(255,255,255,0.9)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0.5)"/>
    </linearGradient>
  </defs>

  <!-- Background -->
  <rect width="1024" height="1024" fill="url(#bg)"/>

  <!-- Subtle decorative circles -->
  <circle cx="950" cy="100" r="220" fill="rgba(255,255,255,0.06)"/>
  <circle cx="80"  cy="960" r="260" fill="rgba(255,255,255,0.06)"/>

  <!-- ── Bar chart (5 bars) ── -->
  <!-- Bar 1 -->
  <rect x="148" y="630" width="108" height="230" rx="20" fill="rgba(255,255,255,0.45)"/>
  <!-- Bar 2 -->
  <rect x="298" y="490" width="108" height="370" rx="20" fill="rgba(255,255,255,0.65)"/>
  <!-- Bar 3 (tallest / highlight) -->
  <rect x="448" y="340" width="108" height="520" rx="20" fill="white"/>
  <!-- Bar 4 -->
  <rect x="598" y="440" width="108" height="420" rx="20" fill="rgba(255,255,255,0.65)"/>
  <!-- Bar 5 -->
  <rect x="748" y="560" width="108" height="300" rx="20" fill="rgba(255,255,255,0.45)"/>

  <!-- ── Trend line over bars ── -->
  <polyline
    points="202,610 352,470 502,320 652,420 802,540"
    stroke="#A5B4FC"
    stroke-width="22"
    fill="none"
    stroke-linecap="round"
    stroke-linejoin="round"/>

  <!-- Trend dots -->
  <circle cx="202" cy="610" r="18" fill="white"/>
  <circle cx="352" cy="470" r="18" fill="white"/>
  <circle cx="502" cy="320" r="22" fill="white" stroke="#A5B4FC" stroke-width="6"/>
  <circle cx="652" cy="420" r="18" fill="white"/>
  <circle cx="802" cy="540" r="18" fill="white"/>

  <!-- ── "LM" wordmark at top ── -->
  <text
    x="512" y="240"
    font-family="Arial Black, Arial, sans-serif"
    font-size="148"
    font-weight="900"
    fill="white"
    text-anchor="middle"
    letter-spacing="8">LM</text>

  <!-- Thin underline below text -->
  <rect x="350" y="258" width="324" height="8" rx="4" fill="rgba(255,255,255,0.5)"/>
</svg>`;

// ─── Adaptive icon foreground (1024x1024, content in center 72% safe zone) ───
// Android clips adaptive icons to various shapes; keep all content within ~720px centered area
const adaptiveSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
    <linearGradient id="bar" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="rgba(255,255,255,0.95)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0.6)"/>
    </linearGradient>
  </defs>

  <!-- No background — set in app.json backgroundColor -->

  <!-- ── Bar chart (safe zone: x 152–872, y 152–872) ── -->
  <rect x="182" y="668" width="96" height="192" rx="18" fill="rgba(255,255,255,0.5)"/>
  <rect x="314" y="548" width="96" height="312" rx="18" fill="rgba(255,255,255,0.7)"/>
  <rect x="446" y="408" width="96" height="452" rx="18" fill="white"/>
  <rect x="578" y="500" width="96" height="360" rx="18" fill="rgba(255,255,255,0.7)"/>
  <rect x="710" y="596" width="96" height="264" rx="18" fill="rgba(255,255,255,0.5)"/>

  <!-- Trend line -->
  <polyline
    points="230,648 362,528 494,388 626,480 758,576"
    stroke="#A5B4FC"
    stroke-width="20"
    fill="none"
    stroke-linecap="round"
    stroke-linejoin="round"/>

  <!-- Trend dots -->
  <circle cx="230" cy="648" r="15" fill="white"/>
  <circle cx="362" cy="528" r="15" fill="white"/>
  <circle cx="494" cy="388" r="20" fill="white" stroke="#A5B4FC" stroke-width="6"/>
  <circle cx="626" cy="480" r="15" fill="white"/>
  <circle cx="758" cy="576" r="15" fill="white"/>

  <!-- "LM" -->
  <text
    x="512" y="312"
    font-family="Arial Black, Arial, sans-serif"
    font-size="132"
    font-weight="900"
    fill="white"
    text-anchor="middle"
    letter-spacing="8">LM</text>

  <rect x="370" y="328" width="284" height="7" rx="3.5" fill="rgba(255,255,255,0.5)"/>
</svg>`;

// ─── Splash icon (transparent bg, centered logo for splash screen) ────────────
const splashSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <!-- Soft glowing circle background -->
  <circle cx="512" cy="512" r="380" fill="rgba(255,255,255,0.12)"/>
  <circle cx="512" cy="512" r="300" fill="rgba(255,255,255,0.10)"/>

  <!-- Small chart bars -->
  <rect x="282" y="610" width="72" height="160" rx="14" fill="rgba(255,255,255,0.55)"/>
  <rect x="382" y="510" width="72" height="260" rx="14" fill="rgba(255,255,255,0.75)"/>
  <rect x="482" y="400" width="72" height="370" rx="14" fill="white"/>
  <rect x="582" y="480" width="72" height="290" rx="14" fill="rgba(255,255,255,0.75)"/>
  <rect x="682" y="570" width="72" height="200" rx="14" fill="rgba(255,255,255,0.55)"/>

  <!-- Trend line -->
  <polyline
    points="318,590 418,490 518,380 618,460 718,550"
    stroke="#A5B4FC" stroke-width="18" fill="none"
    stroke-linecap="round" stroke-linejoin="round"/>

  <circle cx="318" cy="590" r="14" fill="white"/>
  <circle cx="418" cy="490" r="14" fill="white"/>
  <circle cx="518" cy="380" r="18" fill="white" stroke="#A5B4FC" stroke-width="5"/>
  <circle cx="618" cy="460" r="14" fill="white"/>
  <circle cx="718" cy="550" r="14" fill="white"/>

  <!-- LM -->
  <text x="512" y="330"
    font-family="Arial Black, Arial, sans-serif"
    font-size="120" font-weight="900"
    fill="white" text-anchor="middle" letter-spacing="8">LM</text>
  <rect x="378" y="344" width="268" height="6" rx="3" fill="rgba(255,255,255,0.5)"/>

  <!-- App name below chart -->
  <text x="512" y="860"
    font-family="Arial, sans-serif"
    font-size="56" font-weight="700"
    fill="rgba(255,255,255,0.85)"
    text-anchor="middle"
    letter-spacing="4">LexiMentor</text>
</svg>`;

async function generate() {
  console.log('Generating icons...');

  // Main icon
  await sharp(Buffer.from(iconSvg)).resize(1024, 1024).png().toFile(path.join(assetsDir, 'icon.png'));
  console.log('✓ icon.png');

  // Adaptive icon foreground (transparent bg)
  await sharp(Buffer.from(adaptiveSvg)).resize(1024, 1024).png().toFile(path.join(assetsDir, 'adaptive-icon.png'));
  console.log('✓ adaptive-icon.png');

  // Splash icon
  await sharp(Buffer.from(splashSvg)).resize(1024, 1024).png().toFile(path.join(assetsDir, 'splash-icon.png'));
  console.log('✓ splash-icon.png');

  // Favicon (web)
  await sharp(Buffer.from(iconSvg)).resize(48, 48).png().toFile(path.join(assetsDir, 'favicon.png'));
  console.log('✓ favicon.png');

  console.log('\nAll icons generated! Run: npx expo run:android --variant release');
}

generate().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
