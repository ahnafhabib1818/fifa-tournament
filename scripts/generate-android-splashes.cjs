const { createRequire } = require("node:module");
const path = require("node:path");

const requireFromCapacitorAssets = createRequire(require.resolve("@capacitor/assets"));
const sharp = requireFromCapacitorAssets("sharp");
const root = path.resolve(__dirname, "..");
const source = path.join(root, "assets", "splash.png");
const resourceRoot = path.join(root, "android", "app", "src", "main", "res");
const background = "#002d1a";

const variants = [
  ["drawable/splash.png", 320, 480],
  ["drawable-port-ldpi/splash.png", 240, 320],
  ["drawable-port-mdpi/splash.png", 320, 480],
  ["drawable-port-hdpi/splash.png", 480, 800],
  ["drawable-port-xhdpi/splash.png", 720, 1280],
  ["drawable-port-xxhdpi/splash.png", 960, 1600],
  ["drawable-port-xxxhdpi/splash.png", 1280, 1920],
  ["drawable-land-ldpi/splash.png", 320, 240],
  ["drawable-land-mdpi/splash.png", 480, 320],
  ["drawable-land-hdpi/splash.png", 800, 480],
  ["drawable-land-xhdpi/splash.png", 1280, 720],
  ["drawable-land-xxhdpi/splash.png", 1600, 960],
  ["drawable-land-xxxhdpi/splash.png", 1920, 1280],
];

async function main() {
  for (const [relativePath, width, height] of variants) {
    const output = path.join(resourceRoot, relativePath);
    await sharp(source)
      .resize(width, height, { fit: "contain", background, position: "centre" })
      .png()
      .toFile(output);
    console.log(`${relativePath}: ${width}x${height} (full image preserved)`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
