import { OpenAPIHono } from "@hono/zod-openapi";
import { allRouteMetadata } from "../../api/routes";
import { docsAuth } from "../../auth/docs-auth";
import { openApiConfig } from "../../api/config/openapi";

export async function generateHonoSpec() {
  const app = new OpenAPIHono();

  for (const route of allRouteMetadata) {
    app.openapi(route, (c) => c.json({}));
  }

  return app.getOpenAPI31Document(openApiConfig);
}

export async function generateAuthSpec() {
  // @ts-ignore - generateOpenAPISchema exists in the plugin API
  return await docsAuth.api.generateOpenAPISchema();
}
