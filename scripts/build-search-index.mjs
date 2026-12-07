// Builds the Pagefind search index from the finished HTML in dist/.
// Runs in `postbuild`, after every astro:build:done hook, so /ca/ pages already
// carry their localized links. Vercel deploys .vercel/output/static, not dist/,
// so the index is copied there too.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'dist/pagefind';
const VERCEL_STATIC = '.vercel/output/static';

execSync('npx pagefind --site dist', { stdio: 'inherit' });

if (existsSync(VERCEL_STATIC)) {
  cpSync(OUT, join(VERCEL_STATIC, 'pagefind'), { recursive: true });
} else if (process.env.VERCEL) {
  // Without this the deploy would ship a search box with no index behind it.
  throw new Error(`[search] ${VERCEL_STATIC} not found: the index would not be deployed`);
}

const bytes = readdirSync(OUT, { recursive: true })
  .map((f) => statSync(join(OUT, f)))
  .filter((s) => s.isFile())
  .reduce((sum, s) => sum + s.size, 0);
console.log(`[search] index size: ${(bytes / 1024 / 1024).toFixed(1)} MB`);
