import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendRoot = fileURLToPath(new URL(".", import.meta.url));
const contractsRoot = path.resolve(frontendRoot, "../contracts");

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, contractsRoot, "");

  return {
    plugins: [react()],
    envDir: contractsRoot,
    envPrefix: "VITE_",
    define: {
      "import.meta.env.VITE_WALLETCONNECT_PROJECT_ID": JSON.stringify(
        env.VITE_WALLETCONNECT_PROJECT_ID,
      ),
    },
    server: {
      fs: {
        allow: [path.resolve(frontendRoot, "..")],
      },
    },
  };
});
