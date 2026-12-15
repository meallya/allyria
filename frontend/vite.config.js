import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
    plugins: [react(), tailwindcss()],
    server: {
        proxy: {
            "/api": "http://127.0.0.1:8000",
            "/login": {
                target: "http://127.0.0.1:8000",
                bypass: (request) => request.method === "GET" ? "/index.html" : undefined,
            },
            "/logout": "http://127.0.0.1:8000",
            "/sanctum": "http://127.0.0.1:8000",
        },
    },
});
