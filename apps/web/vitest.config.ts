import { defineConfig } from "vitest/config";
import vue from "@vitejs/plugin-vue";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      "~": fileURLToPath(new URL("./app", import.meta.url)),
      // vue-router is a Nuxt transitive pnpm doesn't expose here; pages that
      // import it explicitly resolve to an inert test stub instead.
      "vue-router": fileURLToPath(new URL("./app/__tests__/stubs/vue-router.ts", import.meta.url)),
      "@": fileURLToPath(new URL("./app", import.meta.url)),
      // Nuxt's virtual "#app" module, for components that import it explicitly.
      "#app": fileURLToPath(new URL("./app/__tests__/stubs/nuxt-app.ts", import.meta.url)),
    },
  },
  test: {
    environment: "happy-dom",
    include: ["app/__tests__/**/*.test.ts"],
    // Wall-clock time, not work: the first mount of a large page takes under a
    // second alone and passed the 5 s default when every suite ran at once, on
    // CI and locally (2026-12-23). A test that hangs still fails.
    testTimeout: 20_000,
  },
});
