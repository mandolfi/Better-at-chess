// The GitHub snapshot push used to publish this repo only carries UTF-8
// text files, so the PWA PNG icons are stored base64-encoded and decoded
// here before every build.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const name of ["icon-192.png", "icon-512.png"]) {
  const encoded = join(root, "public", `${name}.b64`);
  if (existsSync(encoded)) {
    writeFileSync(join(root, "public", name), Buffer.from(readFileSync(encoded, "utf8").trim(), "base64"));
  }
}
