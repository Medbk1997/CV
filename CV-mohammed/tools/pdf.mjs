// Génère cv.pdf à partir de cv.html et vérifie qu'il tient sur UNE page.
// Usage (dans CV-mohammed/) : npm run pdf
// Utilise Google Chrome s'il est installé (polices Windows, dont Verdana pour le nom),
// sinon le Chromium de Playwright (le nom s'affiche alors dans une police de remplacement).
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';

const server = spawn(process.execPath, ['tools/serve.mjs'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
let browser;
try {
  try { browser = await chromium.launch({ channel: 'chrome' }); }
  catch { console.warn('Chrome introuvable : utilisation de Chromium (police du nom différente).'); browser = await chromium.launch(); }
  const page = await browser.newPage();
  await page.goto('http://localhost:8000/cv.html', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMedia({ media: 'print' });
  const over = await page.evaluate(() => [...document.querySelectorAll('#page .side, #page .main')]
    .map((el) => el.scrollHeight - el.clientHeight).filter((d) => d > 1));
  if (over.length) throw new Error(`Le contenu déborde de la page A4 (${over.join(', ')} px) : raccourcissez le texte.`);
  await page.pdf({ path: 'cv.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true });
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync('cv.pdf')) }).promise;
  if (doc.numPages !== 1) throw new Error(`cv.pdf fait ${doc.numPages} pages au lieu d'une.`);
  console.log('cv.pdf généré : 1 page A4.');
} finally {
  await browser?.close();
  server.kill();
}
