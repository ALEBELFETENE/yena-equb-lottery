module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/_tests"],
  setupFiles: ["<rootDir>/_tests/env.ts"],
  testMatch: ["**/*.test.ts"],
  testPathIgnorePatterns: ["<rootDir>/_tests/e2e.test.ts"],
};
