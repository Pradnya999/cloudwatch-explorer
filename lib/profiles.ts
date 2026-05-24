import fs from "fs";
import path from "path";
import os from "os";

// Reads profile names from ~/.aws/credentials and ~/.aws/config.
// Returns deduplicated list, always starting with "default" if present.
export function listProfiles(): string[] {
  const files = [
    path.join(os.homedir(), ".aws", "credentials"),
    path.join(os.homedir(), ".aws", "config"),
  ];

  const profiles = new Set<string>();

  for (const file of files) {
    if (!fs.existsSync(file)) continue;
    const content = fs.readFileSync(file, "utf-8");
    for (const line of content.split("\n")) {
      // credentials file: [profile-name]
      // config file:      [profile profile-name] or [default]
      const match = line.match(/^\[(?:profile )?(.+?)\]/);
      if (match) profiles.add(match[1].trim());
    }
  }

  const sorted = Array.from(profiles).sort((a, b) => {
    if (a === "default") return -1;
    if (b === "default") return 1;
    return a.localeCompare(b);
  });

  return sorted.length > 0 ? sorted : ["default"];
}
