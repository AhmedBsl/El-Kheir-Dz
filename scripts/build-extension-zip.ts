import fs from "node:fs";
import path from "node:path";
import archiver from "archiver";

/**
 * Packages chrome-extension/ into public/downloads/el-khair-dz-chrome-extension.zip
 * so it can be served from the /download hub (with its QR code) or shared directly.
 */

async function main() {
  const root = process.cwd();
  const srcDir = path.join(root, "chrome-extension");
  const outDir = path.join(root, "public", "downloads");
  const outFile = path.join(outDir, "el-khair-dz-chrome-extension.zip");

  if (!fs.existsSync(path.join(srcDir, "manifest.json"))) {
    throw new Error("chrome-extension/manifest.json introuvable — lancez d'abord npm run assets:icons.");
  }
  const iconsDir = path.join(srcDir, "icons");
  const requiredIcons = ["icon16.png", "icon32.png", "icon48.png", "icon128.png"];
  const missing = requiredIcons.filter((f) => !fs.existsSync(path.join(iconsDir, f)));
  if (missing.length > 0) {
    throw new Error(`Icônes d'extension manquantes (${missing.join(", ")}) — lancez npm run assets:icons.`);
  }

  fs.mkdirSync(outDir, { recursive: true });
  await new Promise<void>((resolve, reject) => {
    const output = fs.createWriteStream(outFile);
    const archive = archiver("zip", { zlib: { level: 9 } });
    output.on("close", () => {
      console.log(`✔ Archive créée : ${path.relative(root, outFile)} (${(archive.pointer() / 1024).toFixed(1)} Ko)`);
      resolve();
    });
    output.on("error", reject);
    archive.on("warning", (err) => {
      if (err.code === "ENOENT") console.warn("⚠", err.message);
      else reject(err);
    });
    archive.on("error", reject);
    archive.pipe(output);
    archive.glob("**/*", {
      cwd: srcDir,
      ignore: ["**/*.zip", "**/.DS_Store", "**/README.md"],
    });
    archive.finalize();
  });
}

main().catch((err) => {
  console.error("✖ Échec de création de l'archive :", err);
  process.exit(1);
});
