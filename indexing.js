const fs = require("fs");
const path = require("path");
const MarkdownIt = require("markdown-it");

const ROOT_FOLDER = __dirname;

// Folders
const UKE_SONGS = path.join(__dirname, "ukulele", "songs");
const UKE_TABS  = path.join(__dirname, "ukulele", "tabs");

const GUITAR_SONGS = path.join(__dirname, "guitar", "songs");
const GUITAR_TABS  = path.join(__dirname, "guitar", "tabs");

const TOOLS = path.join(__dirname, "tools");

const md = new MarkdownIt();



// Extract title from HTML file
function extractTitle(filePath) {
  const content = fs.readFileSync(filePath, "utf8");
  const match = content.match(/<h1[^>]*>(.*?)<\/h1>/i);
  return match ? match[1].trim() : path.basename(filePath, ".html");
}


function listHtml(folder, urlPrefix) {
  if (!fs.existsSync(folder)) return ["_No songs found._"];

  const files = fs.readdirSync(folder)
    .filter(f => f.endsWith(".html"));

  if (files.length === 0) return ["_No songs found._"];

  // Build objects with file + title
  const songs = files.map(file => {
    const fullPath = path.join(folder, file);
    const title = extractTitle(fullPath);

    return {
      file,
      title
    };
  });

  // Sort by title
  songs.sort((a, b) =>
    a.title.localeCompare(b.title)
  );

  // Generate a minimalist 3-column table: name (linked), source, composer
  const rows = songs.map(song => {
    const t = parseTitle(song.title);
    return `| [${esc(t.name)}](${urlPrefix}/${song.file}) | ${esc(t.source)} | ${esc(t.composer)} |`;
  });
  return [
    "| Nom | Source | Compositeur |",
    "| --- | --- | --- |",
    ...rows
  ];
}

// "Aline (Uku heaven) - Christophe" -> { name, source, composer }
function parseTitle(title) {
  const m = title.match(/^(.*?)\s*(?:\(([^)]*)\))?\s*-\s*(.+)$/);
  if (m) {
    return { name: m[1].trim(), source: (m[2] || "").trim(), composer: m[3].trim() };
  }
  return { name: title, source: "", composer: "" };
}

function esc(text) {
  return text.replace(/\|/g, "\\|");
}

function listPdf(folder, urlPrefix) {
  if (!fs.existsSync(folder)) return [];

  const files = fs.readdirSync(folder)
    .filter(f => f.endsWith(".pdf"))
    .sort();

  // Same minimalist 3-column table as songs, parsed from the PDF file name
  const rows = files.map(pdf => {
    const title = path.basename(pdf, ".pdf").replace(/_/g, " ");
    const t = parseTitle(title);
    const url = encodeURI(`${urlPrefix}/${pdf}`);
    return `| [${esc(t.name)}](${url}) | ${esc(t.source)} | ${esc(t.composer)} |`;
  });
  return [
    "| Nom | Source | Compositeur |",
    "| --- | --- | --- |",
    ...rows
  ];
}

function listTools(folder, urlPrefix) {
  if (!fs.existsSync(folder)) return [];

  return fs.readdirSync(folder)
    .filter(f => f.endsWith(".html"))
    .map(file => ({
      file,
      title: extractTitle(path.join(folder, file))
    }))
    .sort((a,b) => a.title.localeCompare(b.title))
    .map(tool => `- [${tool.title}](${urlPrefix}/${tool.file})`);
}

function buildIndex() {

  const mdLines = ["# Songbook 💀︎🎸", ""];

  // 🎸 Uku Songs
  mdLines.push("## Uku songs", "");
  mdLines.push(...listHtml(UKE_SONGS, "ukulele/songs"), "");

  // 📄 Uku Tabs
  mdLines.push("## Uku tabs", "");
  mdLines.push(...listPdf(UKE_TABS, "ukulele/tabs"), "");

  // 🎸 Guitar Songs
  mdLines.push("## Guitar songs", "");
  mdLines.push(...listHtml(GUITAR_SONGS, "guitar/songs"), "");

  // 📄 Guitar Tabs
  mdLines.push("## Guitar tabs", "");
  mdLines.push(...listPdf(GUITAR_TABS, "guitar/tabs"), "");

  mdLines.push("## Tools", "");
  mdLines.push(...listTools(TOOLS, "tools"), "");

  const siteCSS =
  fs.readFileSync(
    path.join(ROOT_FOLDER, "styles.css"),
    "utf8"
  );

  // HTML output
  const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="manifest" href="/manifest.webmanifest">
  <title>Dancing Skeletons Ukulele Secret Society</title>
  <style>
    body { 
      font-family: system-ui, Arial, sans-serif;
      padding: 1rem;
      line-height: 1.6;
      column-gap: 2em;
    }
    h2 { margin-top: 2rem; color: #333; }
    a { color: darkblue; text-decoration: none; }
    a:hover { text-decoration: underline; }
    table { border-collapse: collapse; margin-bottom: 1rem; }
    th { text-align: left; font-weight: 600; padding: 0.15rem 1.5rem 0.15rem 0; border-bottom: 1px solid #ccc; }
    td { padding: 0.15rem 1.5rem 0.15rem 0; vertical-align: top; }
  </style>
</head>
<body>

${md.render(mdLines.join("\n"))}


<script src="/sw-register.js" defer></script>
</body>
</html>`;

  const htmlPath = path.join(ROOT_FOLDER, "index.html");
  fs.writeFileSync(htmlPath, htmlContent, "utf8");

  // Inject the current styles.css into every tool page that has a siteCSS
  // line, so live previews are styled exactly like generated song pages
  // (works offline on file://)
  const toolsDir = path.join(ROOT_FOLDER, "tools");
  if (fs.existsSync(toolsDir)) {
    for (const f of fs.readdirSync(toolsDir)) {
      if (!f.endsWith(".html")) continue;
      const p = path.join(toolsDir, f);
      const src = fs.readFileSync(p, "utf8");
      if (!/^window\.siteCSS = /m.test(src)) continue;
      fs.writeFileSync(
        p,
        src.replace(/^window\.siteCSS = .*$/m, () => "window.siteCSS = " + JSON.stringify(siteCSS) + ";"),
        "utf8"
      );
    }
  }

  // Inject build version + precache list into sw.js (idempotent regexes)
  const swPath = path.join(ROOT_FOLDER, "sw.js");
  if (fs.existsSync(swPath)) {
    const htmlPages = [];
    for (const dir of [UKE_SONGS, GUITAR_SONGS, TOOLS]) {
      if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir)) {
        if (f.endsWith(".html")) {
          htmlPages.push(path.relative(ROOT_FOLDER, path.join(dir, f)).split(path.sep).join("/"));
        }
      }
    }
    let sw = fs.readFileSync(swPath, "utf8");
    sw = sw
      .replace(/const CACHE = 'dusc-[^']*';/, () => "const CACHE = 'dusc-" + Date.now() + "';")
      .replace(/\/\*__PRECACHE_URLS__\*\/\[[^\]]*\]/, () => JSON.stringify(htmlPages));
    fs.writeFileSync(swPath, sw, "utf8");
    console.log("sw.js: " + htmlPages.length + " pages precached");
  }

  console.log("✅ Index created");
}

buildIndex();