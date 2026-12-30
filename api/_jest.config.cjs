module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/_tests"],
  setupFiles: ["<rootDir>/_tests/env.ts"],
  setupFilesAfterEnv: ["<rootDir>/_tests/setup.ts"],
  testMatch: ["**/*.test.ts"],
};
