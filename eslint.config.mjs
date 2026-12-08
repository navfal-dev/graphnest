import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// The graph core, editor and data source must stay portable to the Tauri desktop app (HANDOFF §3, §4).
const serverOnly = [
  { group: ["next", "next/*"], message: "Keep Next.js out of portable code (HANDOFF §4)." },
  { group: ["@/server", "@/server/*", "@/app/*", "@/components/*"], message: "Portable code can't import app or server code." },
  { group: ["server-only", "pg", "drizzle-orm", "drizzle-orm/*", "better-auth", "better-auth/*"], message: "Server-only module." },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/editor/**", "src/data-source/**"],
    rules: { "no-restricted-imports": ["error", { patterns: serverOnly }] },
  },
  {
    files: ["src/core/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...serverOnly,
            { group: ["react", "react-dom", "react/*", "zustand", "@/editor/*", "@/data-source/*"], message: "src/core is pure TypeScript." },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
