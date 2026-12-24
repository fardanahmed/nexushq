import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';

// Run after a build: every local file a page asks for has to be in the build.
test(
  'the built pages point only at files that exist',
  { skip: !existsSync('dist/client') },
  () => {
    for (const page of globSync('dist/client/**/*.html')) {
      const html = readFileSync(page, 'utf8');
      for (const [, path] of html.matchAll(
        /(?:url\(|src="|href=")["']?([^"')\s]+\.(?:woff2|js|css|svg|png|webp))/g
      )) {
        // Vercel serves its own analytics script, it is never in the build.
        if (/^https?:|^\/_vercel\//.test(path)) continue;
        assert.ok(
          path.startsWith('/') && existsSync(`dist/client${path}`),
          `${page} asks for ${path}`
        );
      }
    }
  }
);

test(
  'nothing in the build has the old name, only the About page tells of it',
  { skip: !existsSync('dist/client') },
  () => {
    const found = globSync(
      'dist/**/*.{html,js,mjs,css,svg,txt,xml,webmanifest}'
    )
      .filter((file) =>
        /NexusHQ|nexushq\.tech|fardanahmed\/nexushq/.test(
          readFileSync(file, 'utf8')
        )
      )
      .map((file) => file.replaceAll('\\', '/'));
    assert.deepEqual(found, ['dist/client/about/index.html']);
  }
);
