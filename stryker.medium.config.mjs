/**
 * Stryker de ui-medium (agente B): muta solo los módulos .ts de B.
 * El comando ejecuta la suite completa (verde) con bun test.
 * @type {import('@stryker-mutator/api/core').PartialStrykerOptions}
 */
export default {
  packageManager: "npm",
  testRunner: "command",
  commandRunner: {
    command: "bun test",
  },
  mutate: [
    "src/learning/**/*.ts",
    // Los datos de muestra son literales sin lógica: los validan los
    // adaptadores (tests/adapters/content.test.ts) y la compilación.
    "!src/learning/adapters/content/data/**",
    "src/ui/quiz-flow.ts",
    "src/ui/diagnostic-page.ts",
    "src/ui/quiz-controller.ts",
    "src/ui/results-view.ts",
    "src/ui/home-controller.ts",
    "src/ui/header-scroll.ts",
    "src/ui/routes.ts",
  ],
  coverageAnalysis: "off",
  reporters: ["clear-text", "progress"],
  thresholds: { high: 90, low: 80, break: 80 },
  tempDirName: ".stryker-tmp",
  timeoutMS: 60000,
  concurrency: 4,
};
