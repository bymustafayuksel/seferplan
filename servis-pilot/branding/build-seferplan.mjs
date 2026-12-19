import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';

const brandingDir = dirname(fileURLToPath(import.meta.url));
const webRoot = dirname(brandingDir);
const mobileAssetsDir = join(dirname(webRoot), 'servis-sofor-mobil', 'assets');

// Sistem 1: Endüstriyel Lacivert & Altın Kehribar
const palette = {
  navyBg: '#0B1120',
  navyInk: '#0F172A',
  lightBg: '#F4F6F9',
  ivory: '#F8FAFC',
  amberLight: '#D97706',
  amberWordLight: '#C26A04',
  amberDark: '#F59E0B',
};

// 2B · Tam S Omurga (Dengeli = 9.2 strokeWidth on 120x120)
const stdPin = 'M 31.33 66.08 A 35 35 0 1 1 88.67 66.08 L 63.6 101.8 Q 60 107 56.4 101.8 Z';
const curve2B = 'M 106 30 L 94 30 C 35 27, 35 41, 60 47 C 85 53, 85 67, 26 64 L 14 64';

function pinMarkGroup(topColor, bottomColor, idSuffix, transform = '') {
  return `<defs>
    <clipPath id="cp-${idSuffix}"><path d="${stdPin}"/></clipPath>
    <mask id="mk-${idSuffix}" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
      <rect x="0" y="0" width="120" height="120" fill="#FFFFFF"/>
      <path d="${curve2B}" fill="none" stroke="#000000" stroke-width="9.2" stroke-linecap="round"/>
    </mask>
  </defs>
  <g ${transform ? `transform="${transform}"` : ''}>
    <g clip-path="url(#cp-${idSuffix})" mask="url(#mk-${idSuffix})">
      <path d="${curve2B} L 0 0 L 120 0 Z" fill="${topColor}"/>
      <path d="${curve2B} L 0 120 L 120 120 Z" fill="${bottomColor}"/>
    </g>
  </g>`;
}

const standaloneMarkSvg = (top, bottom, id, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="${title}">${pinMarkGroup(top, bottom, id)}</svg>\n`;

// 1024x1024 square / rounded badge icon
const squareIconSvg = ({ bg, top, bottom, id, rounded = 0, scale = 7.4, title = 'SeferPlan uygulama simgesi' }) => {
  const offset = (1024 - 120 * scale) / 2;
  const bgRect = bg
    ? `<rect width="1024" height="1024" ${rounded ? `rx="${rounded}"` : ''} fill="${bg}"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" role="img" aria-label="${title}">${bgRect}${pinMarkGroup(
    top,
    bottom,
    id,
    `translate(${offset.toFixed(1)} ${offset.toFixed(1)}) scale(${scale})`
  )}</svg>\n`;
};

const lockupSvg = ({ bg, textMain, textAccent, top, bottom, id, title }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1480 340" role="img" aria-label="${title}">
  <rect width="1480" height="340" rx="36" fill="${bg}"/>
  ${pinMarkGroup(top, bottom, id, 'translate(48 26) scale(2.4)')}
  <text x="348" y="226" fill="${textMain}" font-family="Segoe UI, Inter, Arial, sans-serif" font-size="168" font-weight="800" letter-spacing="-6">Sefer<tspan fill="${textAccent}">Plan</tspan></text>
</svg>\n`;

// SVGs to write
const markLightSvg = standaloneMarkSvg(palette.navyInk, palette.amberLight, 'ml', 'SeferPlan amblemi');
const markDarkSvg = standaloneMarkSvg(palette.ivory, palette.amberDark, 'md', 'SeferPlan koyu tema amblemi');
const appBadgeRoundedSvg = squareIconSvg({
  bg: palette.navyBg,
  top: palette.ivory,
  bottom: palette.amberDark,
  id: 'abr',
  rounded: 224,
  scale: 7.2,
});
const appIconFullSvg = squareIconSvg({
  bg: palette.navyBg,
  top: palette.ivory,
  bottom: palette.amberDark,
  id: 'aif',
  rounded: 0,
  scale: 7.2,
});
const monoIconFullSvg = squareIconSvg({
  bg: palette.navyBg,
  top: '#FFFFFF',
  bottom: '#FFFFFF',
  id: 'mono',
  rounded: 0,
  scale: 7.2,
  title: 'SeferPlan tek renk simge',
});
const androidFgSvg = squareIconSvg({
  bg: null,
  top: palette.ivory,
  bottom: palette.amberDark,
  id: 'afg',
  scale: 5.5, // Android adaptive icon 66% safe zone
});
const androidMonoSvg = squareIconSvg({
  bg: null,
  top: '#FFFFFF',
  bottom: '#FFFFFF',
  id: 'amono',
  scale: 5.5,
});
const splashTransparentSvg = squareIconSvg({
  bg: null,
  top: palette.navyInk,
  bottom: palette.amberLight,
  id: 'spl',
  scale: 6.4,
});
const androidBgSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="${palette.navyBg}"/></svg>\n`;

const logoLightSvg = lockupSvg({
  bg: '#FFFFFF',
  textMain: palette.navyInk,
  textAccent: palette.amberWordLight,
  top: palette.navyInk,
  bottom: palette.amberLight,
  id: 'll',
  title: 'SeferPlan logosu, açık zemin',
});
const logoDarkSvg = lockupSvg({
  bg: palette.navyBg,
  textMain: palette.ivory,
  textAccent: palette.amberDark,
  top: palette.ivory,
  bottom: palette.amberDark,
  id: 'ld',
  title: 'SeferPlan logosu, koyu zemin',
});

// Write SVG assets
await Promise.all([
  writeFile(join(webRoot, 'app', 'icon.svg'), appBadgeRoundedSvg, 'utf8'),
  writeFile(join(webRoot, 'public', 'seferplan-icon.svg'), appBadgeRoundedSvg, 'utf8'),
  writeFile(join(webRoot, 'public', 'servisim-icon.svg'), appBadgeRoundedSvg, 'utf8'),
  writeFile(join(webRoot, 'public', 'seferplan-mark-light.svg'), markLightSvg, 'utf8'),
  writeFile(join(webRoot, 'public', 'seferplan-mark-dark.svg'), markDarkSvg, 'utf8'),
  writeFile(join(brandingDir, 'seferplan-app-icon.svg'), appIconFullSvg, 'utf8'),
  writeFile(join(brandingDir, 'seferplan-mono-icon.svg'), monoIconFullSvg, 'utf8'),
  writeFile(join(brandingDir, 'seferplan-logo-light.svg'), logoLightSvg, 'utf8'),
  writeFile(join(brandingDir, 'seferplan-logo-dark.svg'), logoDarkSvg, 'utf8'),
  writeFile(join(brandingDir, 'seferplan-mark.svg'), markLightSvg, 'utf8'),
  writeFile(join(mobileAssetsDir, 'seferplan-logo.svg'), appBadgeRoundedSvg, 'utf8'),
  writeFile(join(mobileAssetsDir, 'servisim-logo.svg'), appBadgeRoundedSvg, 'utf8'),
]);

// Rasterize PNGs cleanly using Playwright Headless Chromium
const browser = await chromium.launch();
try {
  async function renderPng(svgContent, width, height, outPath) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.setContent(
      `<!DOCTYPE html><html><head><style>*{margin:0;padding:0}html,body{width:${width}px;height:${height}px;overflow:hidden;background:transparent}svg{width:${width}px;height:${height}px;display:block}</style></head><body>${svgContent}</body></html>`
    );
    await page.screenshot({ path: outPath, omitBackground: true });
    await page.close();
  }

  await renderPng(appBadgeRoundedSvg, 192, 192, join(webRoot, 'public', 'icon-192.png'));
  await renderPng(appBadgeRoundedSvg, 512, 512, join(webRoot, 'public', 'icon-512.png'));
  await renderPng(appIconFullSvg, 180, 180, join(webRoot, 'public', 'apple-touch-icon.png'));

  await renderPng(appIconFullSvg, 1024, 1024, join(brandingDir, 'seferplan-app-icon.png'));
  await renderPng(monoIconFullSvg, 1024, 1024, join(brandingDir, 'seferplan-mono-icon.png'));
  await renderPng(markLightSvg, 1024, 1024, join(brandingDir, 'seferplan-mark.png'));
  await renderPng(logoLightSvg, 1480, 340, join(brandingDir, 'seferplan-logo-light.png'));
  await renderPng(logoDarkSvg, 1480, 340, join(brandingDir, 'seferplan-logo-dark.png'));

  // Mobile Expo assets
  await renderPng(appIconFullSvg, 1024, 1024, join(mobileAssetsDir, 'icon.png'));
  await renderPng(splashTransparentSvg, 1024, 1024, join(mobileAssetsDir, 'splash-icon.png'));
  await renderPng(androidFgSvg, 1024, 1024, join(mobileAssetsDir, 'android-icon-foreground.png'));
  await renderPng(androidBgSvg, 1024, 1024, join(mobileAssetsDir, 'android-icon-background.png'));
  await renderPng(androidMonoSvg, 1024, 1024, join(mobileAssetsDir, 'android-icon-monochrome.png'));
  await renderPng(appBadgeRoundedSvg, 48, 48, join(mobileAssetsDir, 'favicon.png'));
} finally {
  await browser.close();
}

console.log('SeferPlan 2B SVG + PNG marka varlıkları web ve mobil için üretildi.');
