// Generates one single-page A4 two-column PDF per song HTML page,
// into <instrument>/songs_pdf/<song>.pdf, using a headless browser.
//
// Usage:  node make_pdfs.js            (all songs)
//         node make_pdfs.js let_it_be  (only matching names)
//
// Requires chromium/chrome or firefox on the machine.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const INSTRUMENTS = ['ukulele', 'guitar'];
const filter = process.argv[2] || '';

function findBrowser() {
  const candidates = [
    'chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable', 'firefox'
  ];
  for (const c of candidates) {
    try {
      execFileSync('which', [c], { stdio: 'pipe' });
      return c;
    } catch (_) { /* try next */ }
  }
  return null;
}

const browser = findBrowser();
if (!browser) {
  console.error('No headless browser found (chromium, google-chrome or firefox).');
  process.exit(1);
}
console.log('Using browser:', browser);

function printToPdf(browser, url, out) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (browser === 'firefox') {
    execFileSync(browser, ['--headless', '--print-to-pdf=' + out, url], { stdio: 'inherit' });
  } else {
    // --virtual-time-budget lets async renderers (verovio, webcomponents) finish
    execFileSync(browser, [
      '--headless', '--disable-gpu', '--no-sandbox',
      '--print-to-pdf=' + out,
      '--no-pdf-header-footer',
      '--virtual-time-budget=20000',
      url
    ], { stdio: 'inherit' });
  }
}

let count = 0, failed = 0;
for (const inst of INSTRUMENTS) {
  const songsDir = path.join(root, inst, 'songs');
  const pdfDir = path.join(root, inst, 'songs_pdf');
  if (!fs.existsSync(songsDir)) continue;
  for (const f of fs.readdirSync(songsDir).filter(f => f.endsWith('.html'))) {
    if (filter && !f.includes(filter)) continue;
    const url = 'file://' + path.join(songsDir, f) + '?pdf=1';
    const out = path.join(pdfDir, f.replace(/\.html$/, '.pdf'));
    try {
      printToPdf(browser, url, out);
      count++;
      console.log('OK  ', inst + '/songs_pdf/' + path.basename(out));
    } catch (e) {
      failed++;
      console.error('FAIL', f, e.message);
    }
  }
}
console.log(`Done: ${count} PDF(s) generated, ${failed} failed.`);
