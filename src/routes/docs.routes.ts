import { Router } from 'express';
import { openApiSpec } from '../config/openapi';

export const docsRouter = Router();

docsRouter.get('/openapi.json', (_req, res) => {
  res.json(openApiSpec);
});

docsRouter.get('/', (_req, res) => {
  const rows = Object.entries(openApiSpec.paths)
    .flatMap(([path, methods]) =>
      Object.entries(methods).map(([method, meta]) => {
        const summary = (meta as { summary?: string }).summary ?? '';
        const tag = (meta as { tags?: string[] }).tags?.[0] ?? '';
        return `<tr><td><code>${method.toUpperCase()}</code></td><td><code>${path}</code></td><td>${tag}</td><td>${summary}</td></tr>`;
      }),
    )
    .join('');

  res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Logistics Route Optimization API Docs</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 960px; margin: 2rem auto; padding: 0 1rem; color: #1f2937; }
    h1 { margin-bottom: 0.25rem; }
    p { color: #4b5563; }
    table { width: 100%; border-collapse: collapse; margin-top: 1.5rem; }
    th, td { text-align: left; padding: 0.6rem 0.75rem; border-bottom: 1px solid #e5e7eb; }
    th { background: #f3f4f6; }
    code { background: #f3f4f6; padding: 0.1rem 0.35rem; border-radius: 4px; }
  </style>
</head>
<body>
  <h1>${openApiSpec.info.title}</h1>
  <p>${openApiSpec.info.description}</p>
  <p>Raw OpenAPI 3.0 JSON: <a href="/docs/openapi.json"><code>/docs/openapi.json</code></a></p>
  <table>
    <thead><tr><th>Method</th><th>Path</th><th>Tag</th><th>Description</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`);
});
