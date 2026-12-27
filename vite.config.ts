import { execFileSync } from "node:child_process";
import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Only the phone build ships the pinned browser modules. Read Git blobs, never
// run the SDK checkout's scripts or include untracked files in the build.
function phoneSDK(): Plugin {
  const revision = "08ad2c496161f45fec3d245393fb7943b12c342d"; // v0.41.6
  const cwd = process.env.CONTROLLER_PLUS_SDK || path.resolve(__dirname, "../sdk");
  const git = (...args: string[]) => execFileSync("git", ["--no-replace-objects", ...args], { cwd });
  return {
    name: "saltwake-phone",
    enforce: "post",
    generateBundle() {
      const files = git("ls-tree", "--name-only", revision, "src/").toString().trim().split("\n");
      for (const file of ["LICENSE.md", ...files.filter(f => f.endsWith(".mjs"))]) {
        this.emitFile({ type: "asset", fileName: `controller-plus/${file}`, source: git("cat-file", "blob", `${revision}:${file}`) });
      }
    },
  };
}

export default defineConfig(({ mode, command }) => ({
  plugins: [react(), tailwindcss(), viteSingleFile(), mode === "phone" && phoneSDK()],
  define: {
    __PHONE_RELAY__: JSON.stringify(command === "build" && mode === "phone" &&
      (process.env.PHONE_LOOPBACK === "1" ? "loopback" : "https://controller.plus")),
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    outDir: "dist",
    assetsDir: "",
    sourcemap: false,
    minify: "esbuild",
    cssMinify: true,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        manualChunks: undefined,
      },
    },
  },
  base: "./",
}));
