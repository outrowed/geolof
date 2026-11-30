import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ command, isPreview }) => ({
    plugins: [react()],
    define: {
        __GEOLOF_DESIGN_SYSTEM__: JSON.stringify(
            command === "serve" && !isPreview,
        ),
    },
    server: {
        host: "127.0.0.1",
        port: 5273,
        strictPort: true,
        proxy: {
            "/api/v1": {
                target: "http://localhost:3100",
                changeOrigin: true,
            },
        },
    },
    build: {
        outDir: "dist/client",
        emptyOutDir: true,
    },
}));
