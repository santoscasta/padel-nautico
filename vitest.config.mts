import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    coverage: {
      include: [
        "src/lib/{domain,service,view}/**/*.ts",
        "src/lib/store/{rows,memory-store,pg-store,memory-social,pg-social}.ts",
        "src/lib/auth/*.ts",
        "src/lib/{env,safe-path}.ts",
      ],
      exclude: ["**/__tests__/**"],
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "./coverage",
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
      },
    },
    environment: "node",
    // Las pruebas de base de datos arrancan un Postgres entero: en GitHub rozan los 5 s del límite normal.
    testTimeout: 20_000,
    exclude: ["**/node_modules/**", "**/.next/**", "**/.claude/**", "e2e/**"],
  },
});
