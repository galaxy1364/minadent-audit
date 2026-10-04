const sharp = require("./node_modules/sharp");
const fs = require("fs");
async function convertSvg(svgFile, pngFile, size) {
  const svg = fs.readFileSync(svgFile, "utf8");
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(pngFile);
  console.log("Created " + pngFile);
}
async function main() {
  await convertSvg("public/favicon.svg", "public/icon-192.png", 192);
  await convertSvg("public/favicon.svg", "public/icon-512.png", 512);
  await convertSvg("public/favicon-maskable.svg", "public/icon-maskable-192.png", 192);
  await convertSvg("public/favicon-maskable.svg", "public/icon-maskable-512.png", 512);
  console.log("All icons created!");
}
main().catch(console.error);
