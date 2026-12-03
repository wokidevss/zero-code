import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" so the Electron shell can load dist/index.html from disk.
export default defineConfig({ base: "./", plugins: [react()], server: { port: 5273, strictPort: true } });
