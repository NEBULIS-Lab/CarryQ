import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// mujoco-react 8.x exposes a scene URL but no mesh resolver. Adapt only
// its parallel asset loop. XML and missing meshes keep its original fetch.
function liveMeshResolver() {
  return {
    name: "carryq-live-mesh-resolver",
    enforce: "pre",
    transform(code, id) {
      if (!id.split("?")[0].endsWith("/mujoco-react/dist/index.js")) return null;
      const loop = "assetFiles.map(async (fname) => {";
      if (!code.includes(loop)) this.error("Check the mesh loader against the installed mujoco-react version");
      return code.replace(loop, loop + `
        const packed = await config.loadAssetBytes?.(fname);
        if (packed) return { fname, buffer: packed };
      `);
    },
  };
}

export default defineConfig({
  plugins: [liveMeshResolver(), react()],
  base: process.env.CARRYQ_BASE || "/CarryQ/",
  optimizeDeps: { exclude: ["mujoco-react"] },
  resolve: {
    dedupe: [
      "react",
      "react-dom",
      "three",
      "@react-three/fiber",
      "@react-three/drei",
    ],
  },
  build: { outDir: "../docs", emptyOutDir: false, sourcemap: false },
});
