// build.mjs - generate index.html from web/ + src/bookshop.c
//
//   node scripts/build.mjs
//
// Inlines the stylesheet, the app and the syntax-highlighted C source into a
// single self-contained index.html, so the page works from a file:// path or
// from GitHub Pages. No runtime dependencies.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

/* ------------------------------------------------------------------ escape */

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* --------------------------------------------------------------- highlight */

const KEYWORDS =
  "auto|break|case|char|const|continue|default|do|double|else|enum|extern|" +
  "float|for|goto|if|inline|int|long|register|restrict|return|short|signed|" +
  "sizeof|static|struct|switch|typedef|union|unsigned|void|volatile|while|" +
  "FILE|NULL|size_t|stdin|stdout|stderr|fopen|fclose|fread|fwrite|printf|" +
  "scanf|snprintf|getchar|fread|fwrite";

const TOKEN_RE = new RegExp(
  "\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*" + // comments
    '|"(?:\\\\.|[^"\\\\])*"' + // string literals
    "|'(?:\\\\.|[^'\\\\])*'" + // char literals
    "|^[ \\t]*#[^\\n]*" + // preprocessor lines
    "|\\b(?:" + KEYWORDS + ")\\b" + // keywords / stdlib
    "|\\b\\d+(?:\\.\\d+)?\\b", // numbers
  "gm"
);

function highlight(code) {
  let out = "";
  let last = 0;
  let m;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(code)) !== null) {
    out += esc(code.slice(last, m.index));
    const t = m[0];
    let cls;
    if (t.startsWith("/*") || t.startsWith("//")) cls = "c";
    else if (t.trimStart().startsWith("#")) cls = "p";
    else if (t.startsWith('"') || t.startsWith("'")) cls = "s";
    else if (/^\d/.test(t)) cls = "n";
    else cls = "k";
    out += '<span class="tok-' + cls + '">' + esc(t) + "</span>";
    last = m.index + t.length;
    if (t.length === 0) TOKEN_RE.lastIndex++;
  }
  out += esc(code.slice(last));
  return out;
}

/* ---------------------------------------------------------------- generate */

const css = read("web/styles.css");
const js = read("web/app.js");
const code = read("src/bookshop.c").replace(/\r\n/g, "\n").replace(/\s+$/, "");
const hl = highlight(code);

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bookshop Management System &mdash; run the C program in your browser</title>
<meta name="description" content="A menu-driven bookshop inventory, billing and sales application written in C99, with an interactive browser version you can run.">
<style>
${css}</style>
</head>
<body>

<header class="hero">
  <div class="eyebrow">CS-115 Computer Programming &middot; Complex Engineering Problem</div>
  <h1>Bookshop Management System</h1>
  <p class="lede">
    A menu-driven inventory, billing and sales-reporting application written in
    <strong>C</strong>. Choose <strong>Run</strong> to use it right here in the browser,
    or <strong>Source</strong> to read the C code.
  </p>
  <div class="meta">
    <span class="pill">C99 &middot; single file</span>
    <span class="pill">struct &amp; arrays</span>
    <span class="pill">binary file storage</span>
    <span class="pill">9 menu options</span>
  </div>
</header>

<div class="tabs">
  <button type="button" data-view="run" class="active">Run</button>
  <button type="button" data-view="source">Source</button>
</div>

<main>
  <section id="view-run">
    <div class="app">
      <div class="terminal">
        <div class="bar">
          <span class="dot r"></span><span class="dot y"></span><span class="dot g"></span>
          <span class="title">bookshop &mdash; console</span>
        </div>
        <pre id="screen" class="screen" aria-live="polite"></pre>
        <form id="inputline" class="inputline" autocomplete="off">
          <span class="caret">&gt;</span>
          <input id="cmd" type="text" spellcheck="false" autocomplete="off"
                 placeholder="type here and press Enter" aria-label="Program input">
          <button type="submit">Send</button>
        </form>
        <div id="quick" class="quick"></div>
      </div>

      <aside class="panel">
        <div class="stat"><b id="stat-books">0</b><span>books in stock</span></div>
        <div class="stat"><b id="stat-sales">Rs. 0.00</b><span>cumulative sales</span></div>
        <button id="reset-data" type="button" class="ghost">Clear saved data</button>
        <p class="hint">
          This page runs the same menu logic as <code>src/bookshop.c</code>, in the
          browser. Your data stays in this browser, like the <code>books.dat</code>
          and <code>saves.dat</code> files the C program writes to disk.
        </p>
      </aside>
    </div>
  </section>

  <section id="view-source" hidden>
    <pre class="source"><code class="c">${hl}</code></pre>
  </section>
</main>

<footer>
  MIT licensed &middot; <a href="src/bookshop.c">src/bookshop.c</a> &middot;
  <a href="https://github.com/basilkhan94/Bookshop-Management-System">view on GitHub</a>
</footer>

<script>
${js}</script>
</body>
</html>
`;

fs.writeFileSync(path.join(root, "index.html"), html, "utf8");
fs.writeFileSync(path.join(root, ".nojekyll"), "", "utf8");

console.log("wrote index.html (" + Math.round(html.length / 1024) + " KB)");
console.log("C source embedded: " + code.split("\n").length + " lines");
