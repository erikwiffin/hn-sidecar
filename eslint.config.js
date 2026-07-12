import js from "@eslint/js";
import boundaries from "eslint-plugin-boundaries";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["dist", "src/__generated__"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    plugins: { boundaries },
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    settings: {
      // Resolve the `@/` alias (from tsconfig `paths`) so boundaries can map
      // aliased imports like `@/content/...` to real files. Without this the
      // rule silently never fires on aliased cross-tree imports.
      "import/resolver": { typescript: { alwaysTryTypes: true } },
      "boundaries/include": ["src/**/*"],
      "boundaries/elements": [
        { type: "background", pattern: "src/background" },
        { type: "content", pattern: "src/content" },
        { type: "sidepanel", pattern: "src/sidepanel" },
        { type: "shared", pattern: "src/shared" },
      ],
    },
    rules: {
      // Allow-list: each tree may import only from itself and `shared`;
      // `shared` is a dependency-free leaf. Anything else is disallowed.
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          policies: [
            {
              from: { element: { types: "background" } },
              allow: { to: { element: { types: { anyOf: ["background", "shared"] } } } },
            },
            {
              from: { element: { types: "content" } },
              allow: { to: { element: { types: { anyOf: ["content", "shared"] } } } },
            },
            {
              from: { element: { types: "sidepanel" } },
              allow: { to: { element: { types: { anyOf: ["sidepanel", "shared"] } } } },
            },
            {
              from: { element: { types: "shared" } },
              allow: { to: { element: { types: "shared" } } },
            },
          ],
        },
      ],
    },
  },
]);
