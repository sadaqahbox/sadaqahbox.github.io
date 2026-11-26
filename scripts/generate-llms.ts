import { OpenAPIHono } from "@hono/zod-openapi";
import { createMarkdownFromOpenApi } from "@scalar/openapi-to-markdown";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { allRouteMetadata } from "../src/api/routes";
import { openApiConfig } from "../src/api/config/openapi";
import { docsAuth } from "../src/auth/docs-auth";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");

async function generateHonoSpec() {
  const app = new OpenAPIHono();
  for (const route of allRouteMetadata) {
    app.openapi(route, (c) => c.json({}));
  }
  return app.getOpenAPI31Document(openApiConfig);
}

async function generateAuthSpec() {
  // @ts-ignore - generateOpenAPISchema exists in the plugin API
  return await docsAuth.api.generateOpenAPISchema();
}

async function generate() {
  console.log("📝 Generating LLM documentation...");

  const [honoSpec, authSpec] = await Promise.all([
    generateHonoSpec(),
    generateAuthSpec(),
  ]);

  let fullMarkdown = await createMarkdownFromOpenApi(honoSpec as any);
  const authMarkdown = await createMarkdownFromOpenApi(authSpec as any);
  fullMarkdown += "\n\n---\n\n" + authMarkdown;

  fullMarkdown = fullMarkdown
    .replace(/\u00a0/g, " ")
    .replace(/\u2014/g, " - ")
    .replace(/\u2013/g, "-")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2026/g, "...");

  const summary = `# SadaqahBox

SadaqahBox is a modern application designed to facilitate charitable giving and management.

## Documentation
- [Comprehensive API Documentation](/llms-full.txt) - Detailed API references for all endpoints.
- [Public Documentation](/api/docs) - Interactive Scalar API reference.

## Key Features
- **Charity Management**: Efficiently manage charitable organizations and projects.
- **Donation Tracking**: Real-time tracking and reporting of donations.
- **Secure Authentication**: Robust authentication system using better-auth.

## API Overview
The API is built with Hono and follows OpenAPI standards. All endpoints are under \`/api\`.
`;

  try {
    await fs.access(PUBLIC_DIR);
  } catch {
    await fs.mkdir(PUBLIC_DIR, { recursive: true });
  }

  await fs.writeFile(path.join(PUBLIC_DIR, "llms.txt"), summary);
  await fs.writeFile(path.join(PUBLIC_DIR, "llms-full.txt"), fullMarkdown);

  console.log("✓ Generated public/llms.txt");
  console.log("✓ Generated public/llms-full.txt");
}

generate().catch((err) => {
  console.error("❌ Error generating LLM documentation:", err);
  process.exit(1);
});
