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
    high: 99,
    low: 98,
    break: 98,
  },
  tempDirName: ".stryker-tmp",
};
