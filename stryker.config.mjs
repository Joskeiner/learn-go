/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  packageManager: "npm",
  testRunner: "command",
  commandRunner: {
    command: "bun test",
  },
  mutate: [
    "src/**/*.ts",
  ],
  coverageAnalysis: "off",
  reporters: ["clear-text", "progress"],
  thresholds: {
    high: 90,
    low: 80,
    break: 80,
  },
  tempDirName: ".stryker-tmp",
};
