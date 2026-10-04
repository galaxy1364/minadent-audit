import sharp from "./node_modules/sharp/index.js";
import fs from "node:fs";
async function convertSvg(svgFile, pngFile, size) {
  const svg = await fs.promises.readFile(svgFile, "utf8");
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
