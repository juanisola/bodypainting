import { readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'dist-standalone';
const OUTPUT = 'emilia-jugable.html';
const MIME_TYPES = { '.webp': 'image/webp', '.png': 'image/png' };

/** convierte un archivo compilado en una url de datos. */
async function toDataUrl(path) {
  const content = await readFile(join(DIST, path));
  return `data:${MIME_TYPES[extname(path)]};base64,${content.toString('base64')}`;
}

/** las mallas bajan a la mitad con gzip y el juego las reconoce al abrirlas; asi el archivo no pasa de 25 mb. */
function zipModels(code) {
  return code.replace(/(data:model\/gltf-binary;base64,)([A-Za-z0-9+/=]+)/g, (_, head, body) =>
    head + gzipSync(Buffer.from(body, 'base64'), { level: 9 }).toString('base64'));
}

/** reemplaza cada coincidencia con el resultado de una funcion asincrona. */
async function replaceAsync(text, pattern, replacer) {
  const replacements = await Promise.all([...text.matchAll(pattern)].map((match) => replacer(match)));
  return text.replace(pattern, () => replacements.shift());
}

/**
 * los modulos externos no cargan desde file://, por eso todo queda en un unico html.
 * modelos, texturas y fuentes ya llegan incrustados por el modo standalone de vite.
 */
async function buildStandalone() {
  let html = await readFile(join(DIST, 'index.html'), 'utf8');
  html = html.replace(/\s*<link rel="(?:manifest|apple-touch-icon)"[^>]*>/g, '');
  html = await replaceAsync(html, /<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, async ([, path]) =>
    `<style>${await readFile(join(DIST, path), 'utf8')}</style>`);
  html = await replaceAsync(html, /<script type="module"[^>]*src="\.\/([^"]+)"><\/script>/g, async ([, path]) => {
    const code = zipModels(await readFile(join(DIST, path), 'utf8'));
    return `<script type="module">${code.replaceAll('</script', '<\\/script')}</script>`;
  });
  html = await replaceAsync(html, /(src|href)="\.\/(icons\/[^"]+)"/g, async ([, attribute, path]) => `${attribute}="${await toDataUrl(path)}"`);
  await writeFile(OUTPUT, html);
}

await buildStandalone();
