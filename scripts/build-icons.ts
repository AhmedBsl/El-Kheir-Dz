import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

/**
 * Generates the PWA icon set and the Chrome extension icons from a single
 * vector source (emerald tile, cream heart, gold pulse sparkle).
 */

const HEART =
  "M256 408 C 176 344, 92 288, 92 196 C 92 138, 138 98, 192 98 C 226 98, 250 116, 256 140 C 262 116, 286 98, 320 98 C 374 98, 420 138, 420 196 C 420 288, 336 344, 256 408 Z";
const PULSE = "140,236 192,236 214,276 240,192 264,264 284,236 308,236";
const SPARKLE = "M396 96 C 400 122, 410 132, 436 136 C 410 140, 400 150, 396 176 C 392 150, 382 140, 356 136 C 382 132, 392 122, 396 96 Z";

function logoSvg(opts: { maskable?: boolean } = {}) {
  const tile = opts.maskable ? "" : `<rect x="0" y="0" width="512" height="512" rx="116" fill="url(#bg)"/>`;
  const heart = opts.maskable
    ? `<g transform="translate(256 256) scale(0.74) translate(-256 -252)">`
    : `<g transform="translate(256 252) scale(0.92) translate(-256 -252)">`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#10b981"/>
      <stop offset="0.55" stop-color="#047857"/>
      <stop offset="1" stop-color="#064e3b"/>
    </linearGradient>
    <linearGradient id="pulse" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#f59e0b"/>
      <stop offset="0.5" stop-color="#b45309"/>
      <stop offset="1" stop-color="#f59e0b"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.35" r="0.75">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="heartClip"><path d="${HEART}"/></clipPath>
  </defs>
  ${tile}
  <rect x="0" y="0" width="512" height="512" rx="${opts.maskable ? 0 : 116}" fill="${opts.maskable ? "url(#bg)" : "transparent"}"/>
  <rect x="0" y="0" width="512" height="512" rx="${opts.maskable ? 0 : 116}" fill="url(#glow)"/>
  ${heart}
    <path d="${HEART}" fill="#fff7ed"/>
    <g clip-path="url(#heartClip)">
      <polyline points="${PULSE}" fill="none" stroke="url(#pulse)" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    <path d="${SPARKLE}" fill="#fbbf24" stroke="#fde68a" stroke-width="4" stroke-linejoin="round"/>
  </g>
</svg>`;
}

async function render(svg: string, size: number, outFile: string) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  await sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toFile(outFile);
  console.log(`  • ${path.relative(process.cwd(), outFile)} (${size}×${size})`);
}

async function main() {
  const root = process.cwd();
  const iconsDir = path.join(root, "public", "icons");
  const extDir = path.join(root, "chrome-extension", "icons");
  const standard = logoSvg();
  const maskable = logoSvg({ maskable: true });

  console.log("Icônes PWA :");
  await render(standard, 192, path.join(iconsDir, "icon-192.png"));
  await render(standard, 512, path.join(iconsDir, "icon-512.png"));
  await render(standard, 32, path.join(iconsDir, "icon-32.png"));
  await render(standard, 180, path.join(iconsDir, "apple-touch-icon.png"));
  await render(maskable, 512, path.join(iconsDir, "icon-maskable-512.png"));
  fs.writeFileSync(path.join(iconsDir, "logo.svg"), standard, "utf8");

  console.log("Icônes extension Chrome :");
  for (const size of [16, 32, 48, 128]) {
    await render(standard, size, path.join(extDir, `icon${size}.png`));
  }

  console.log("✔ Icônes générées.");
}

main().catch((err) => {
  console.error("✖ Échec de génération des icônes :", err);
  process.exit(1);
});
