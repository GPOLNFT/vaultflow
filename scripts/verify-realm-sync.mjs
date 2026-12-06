import fs from "node:fs";
import path from "node:path";

const gnoPath = path.resolve(process.cwd(), "realm/vaultflow.gno");
const tsPath = path.resolve(process.cwd(), "src/lib/realmSource.ts");

const gnoSource = fs.readFileSync(gnoPath, "utf8").replace(/\r\n/g, "\n");
const expectedTs = `// AUTO-GENERATED SINGLE SOURCE OF TRUTH FROM realm/vaultflow.gno\nexport const GNOMOD_TOML = \`module = "gno.land/r/gpolnft/vaultflow"\ngno = "0.9"\n\`;\n\nexport const VAULTFLOW_GNO_SOURCE = ${JSON.stringify(gnoSource)};\n`;

if (process.argv.includes("--write")) {
  fs.writeFileSync(tsPath, expectedTs, "utf8");
  console.log("OK: Regenerated src/lib/realmSource.ts from realm/vaultflow.gno.");
  process.exit(0);
}

const currentTs = fs.readFileSync(tsPath, "utf8").replace(/\r\n/g, "\n");
if (currentTs !== expectedTs) {
  console.error("ERROR: realm/vaultflow.gno and src/lib/realmSource.ts are OUT OF SYNC! Run: node scripts/verify-realm-sync.mjs --write");
  process.exit(1);
}

console.log("OK: realm/vaultflow.gno and src/lib/realmSource.ts are 100% byte-for-byte synchronized.");
