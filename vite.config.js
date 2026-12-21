import { readFileSync, existsSync } from "node:fs";
import { defineConfig, loadEnv } from "vite";
import handler from "./api/data.js";
export default defineConfig(({ mode }) => {
  if (mode === "development") {
    Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
    if (existsSync("secrets/service-account.json"))
      process.env.GOOGLE_SERVICE_ACCOUNT_JSON = readFileSync(
        "secrets/service-account.json",
        "utf8",
      );
  }
  return {
    publicDir: false,
    server: {
      host: "127.0.0.1",
      fs: {
        deny: [
          ".env",
          ".env.*",
          "**/.git/**",
          "**/secrets/**",
          "**/template/**",
          "**/*.json",
          "**/*.{key,pem}",
        ],
      },
    },
    plugins: [
      {
        name: "local-sheets",
        configureServer(server) {
          server.middlewares.use("/api/data", async (req, res) => {
            try {
              let data = "";
              for await (const chunk of req) {
                data += chunk;
                if (data.length > 16384) {
                  res.statusCode = 413;
                  res.end();
                  return;
                }
              }
              req.body = data;
              await handler(req, res);
            } catch {
              res.statusCode = 500;
              res.end();
            }
          });
        },
      },
    ],
  };
});
