// Vitest runs plain unit tests: no TanStack Start plugin, so server functions
// stay the runtime objects the tests mock. The app build still uses vite.config.ts.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// These files run live database functions against shared pg_temp fixtures on the
// transaction pooler, so two of them running at once can drop each other's tables.
// They get their own project that runs one file at a time; everything else stays parallel.
const liveDbTests = [
  "src/test/event-points.test.ts",
  "src/test/financial-permissions.test.ts",
  "src/test/participant-attendance.test.ts",
  "src/test/selected-security-database.test.ts",
];

const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)) };

export default defineConfig({
  resolve: { alias },
  test: {
    environment: "node",
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.{ts,tsx}"],
          exclude: [...liveDbTests, "**/node_modules/**", "**/dist/**"],
        },
      },
      {
        resolve: { alias },
        test: {
          name: "live-db",
          environment: "node",
          include: liveDbTests,
          fileParallelism: false,
        },
      },
    ],
  },
});
