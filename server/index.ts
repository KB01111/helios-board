import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createAgentCloudDispatcher } from './agentCloud';
import {
  ReadOnlyGitHubAdapter,
  parseAllowedRepos,
  writeNodeAdapterResponse,
} from './githubAdapter';

const PORT = Number.parseInt(process.env.PORT ?? '8787', 10) || 8787;
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const adapter = new ReadOnlyGitHubAdapter({
  githubToken: process.env.GITHUB_TOKEN,
  allowedRepos: parseAllowedRepos(process.env.HELIOS_ALLOWED_REPOS),
  apiAuthToken: process.env.HELIOS_API_AUTH_TOKEN,
});

const agentCloud = createAgentCloudDispatcher(process.env, {
  verifyBaseBranch: async (repo, branch) => (await adapter.getVerifiedDefaultBranch(repo)) === branch,
});

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function serveStatic(reqUrl: string, res: http.ServerResponse): void {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Frontend dist/ not built. Run npm run build first.' }));
    return;
  }

  const parsed = new URL(reqUrl, 'http://localhost');
  const safePath = path.normalize(parsed.pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const reqUrl = req.url ?? '/';
  if (reqUrl.startsWith('/api/agent-cloud/')) {
    await agentCloud.handle(req, res);
    return;
  }
  if (reqUrl.startsWith('/api/')) {
    await writeNodeAdapterResponse(req, res, adapter);
    return;
  }
  serveStatic(reqUrl, res);
});

server.on('close', () => agentCloud.stop());
server.on('error', (err) => {
  agentCloud.stop();
  console.error('[Helios Board] Server failed:', err.message);
  process.exitCode = 1;
});
const shutdown = () => {
  agentCloud.stop();
  server.close();
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
server.listen(PORT, '127.0.0.1', () => {
  agentCloud.start();
  console.log(
    `[Helios Board] Server listening on http://127.0.0.1:${PORT} (GitHub configured: ${adapter.isConfigured()})`,
  );
});
