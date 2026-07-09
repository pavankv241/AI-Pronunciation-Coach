import { readFileSync, writeFileSync } from "node:fs";
import { marked } from "marked";

const md = readFileSync(new URL("../ARCHITECTURE.md", import.meta.url), "utf8");
const body = marked.parse(md);

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #1e293b;
    font-size: 11px;
    line-height: 1.5;
    margin: 0;
  }
  h1 { font-size: 22px; color: #0f172a; margin: 0 0 4px; border-bottom: 3px solid #4f46e5; padding-bottom: 8px; }
  h2 { font-size: 15px; color: #4f46e5; margin: 18px 0 6px; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; }
  h3 { font-size: 12.5px; color: #0f172a; margin: 12px 0 4px; }
  p { margin: 6px 0; }
  ul, ol { margin: 6px 0; padding-left: 20px; }
  li { margin: 2px 0; }
  strong { color: #0f172a; }
  code {
    font-family: "SF Mono", "Menlo", Consolas, monospace;
    background: #f1f5f9;
    padding: 1px 4px;
    border-radius: 3px;
    font-size: 10px;
    color: #be185d;
  }
  pre {
    background: #0f172a;
    color: #e2e8f0;
    padding: 10px 12px;
    border-radius: 6px;
    overflow: hidden;
    font-size: 8.5px;
    line-height: 1.35;
    white-space: pre;
  }
  pre code { background: none; color: inherit; padding: 0; font-size: inherit; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 10px; }
  th, td { border: 1px solid #cbd5e1; padding: 5px 8px; text-align: left; vertical-align: top; }
  th { background: #eef2ff; color: #3730a3; font-weight: 600; }
  tr:nth-child(even) td { background: #f8fafc; }
  h2, h3 { break-after: avoid; }
  table, pre { break-inside: avoid; }
</style>
</head>
<body>
${body}
</body>
</html>`;

writeFileSync(new URL("../ARCHITECTURE.html", import.meta.url), html);
console.log("HTML written");
