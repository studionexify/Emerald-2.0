// Inline the artifact build into one HTML body .
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const dir = "dist-artifact/assets";
const files = readdirSync(dir);
const js = files.filter((f) => f.endsWith(".js")).map((f) => readFileSync(`${dir}/${f}`, "utf8")).join("\n").replace(/<\/script/gi, "<\\/script");
// One file has no /public beside it: the studio logo on documents travels inside the page.
const logo = `data:image/png;base64,${readFileSync("public/nexify-logo.png").toString("base64")}`;
const fonts = Object.fromEntries(readdirSync("public/fonts").map((f) => [f, readFileSync(`public/fonts/${f}`).toString("base64")]));
const page = `const STUDIO_LOGO="${logo}";globalThis.__fonts=${JSON.stringify(fonts)};\n` + js.replace(/(["'`])(?:\/|\.\/|\$\{\w+\})nexify-logo\.png\1/g, "STUDIO_LOGO");
if (page.includes("nexify-logo.png")) throw new Error("a logo reference was not inlined");
const css = files.filter((f) => f.endsWith(".css")).map((f) => readFileSync(`${dir}/${f}`, "utf8")).join("\n").replace(/<\/style/gi, "<\\/style");
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Emerald</title>
<meta name="claude:search" content="Emerald: the 3D-print studio app. Orders board, quotations, invoices, filament store, printers, pricing calculator, shop retail and accounts, with demo data.">
<style>${css}</style>
</head>
<body>
<div id="app"></div>
<script type="module">${page}</script>
</body>
</html>
`;
writeFileSync(process.argv[2] ?? "dist-artifact/emerald.html", html);
console.log("wrote", (html.length / 1024).toFixed(1), "KB from", files.join(", "));
