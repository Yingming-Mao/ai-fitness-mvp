import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const source = await readFile('public/icon.svg', 'utf8');
const navy = '#111827';
const androidRes = 'android/app/src/main/res';
const iosAssets = 'ios/App/App/Assets.xcassets';

function raster(svg, size) {
  return sharp(Buffer.from(svg), { density: 600 }).resize(size, size);
}

for (const size of [180, 192, 512]) {
  await sharp('public/icon.svg').resize(size, size).png().toFile(`public/icon-${size}.png`);
}

// The adaptive icon gets its background from Android. Its glyph stays in the mask-safe area.
const glyph = source.replace(/<rect\b[^>]*\/>/, '');
const roundIcon = source.replace(/<rect\b[^>]*\/>/, `<circle cx="64" cy="64" r="64" fill="${navy}"/>`);
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [density, scale] of Object.entries(densities)) {
  const folder = `${androidRes}/mipmap-${density}`;
  await raster(source, 48 * scale).png().toFile(`${folder}/ic_launcher.png`);
  await raster(roundIcon, 48 * scale).png().toFile(`${folder}/ic_launcher_round.png`);
  const layerSize = 108 * scale;
  const foreground = await raster(glyph, Math.round(78 * scale)).png().toBuffer();
  await sharp({ create: { width: layerSize, height: layerSize, channels: 4, background: '#00000000' } })
    .composite([{ input: foreground }]).png().toFile(`${folder}/ic_launcher_foreground.png`);
}

await raster(source, 1024).flatten({ background: navy }).removeAlpha().png()
  .toFile(`${iosAssets}/AppIcon.appiconset/AppIcon-512@2x.png`);
const splashGlyph = await raster(glyph, 192).png().toBuffer();
await sharp({ create: { width: 1024, height: 1024, channels: 3, background: navy } })
  .composite([{ input: splashGlyph }]).removeAlpha().png().toFile(`${iosAssets}/Splash.imageset/splash.png`);
