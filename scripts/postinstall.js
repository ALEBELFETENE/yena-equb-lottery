const { spawnSync } = require("node:child_process");

if (process.env.VERCEL === "1") {
  console.log("Skipping API Prisma generation during the Vercel frontend install.");
  process.exit(0);
}

const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const result = spawnSync(npmCommand, ["run", "prisma:generate", "-w", "apps/api"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});

if (result.error) {
  console.error("Failed to generate the Prisma client:", result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);
