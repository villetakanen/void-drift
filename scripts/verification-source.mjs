import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readlinkSync } from "node:fs";

export function fingerprint(git) {
  const hash = createHash("sha256");
  const files = git(
    "ls-files",
    "-z",
    "--cached",
    "--others",
    "--exclude-standard",
  )
    .split("\0")
    .filter(Boolean);
  for (const file of [...new Set(files)].sort()) {
    hash.update(file).update("\0");
    try {
      if (lstatSync(file).isSymbolicLink()) {
        hash.update("<symlink>").update(readlinkSync(file));
      } else {
        hash.update(readFileSync(file));
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      hash.update("<deleted>");
    }
  }
  return hash.digest("hex");
}
