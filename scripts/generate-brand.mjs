import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "extension", "package.json"));
const { Resvg } = require("@resvg/resvg-js");
const check = process.argv.includes("--check");

const large = readFileSync(path.join(root, "brand", "icon.svg"), "utf8");
const small = readFileSync(path.join(root, "brand", "icon-small.svg"), "utf8");

const states = {
  on: { muted: false, dot: null },
  off: { muted: true, dot: null },
  sharing: { muted: false, dot: "#22C55E" },
  error: { muted: false, dot: "#F59E0B" },
};

function variant(svg, state, viewBox) {
  let out = svg;
  if (state.muted) out = out.replace("#7C72FF", "#A1A1AA").replace("#4F46E5", "#71717A");
  if (state.dot) {
    const r = viewBox * 0.19;
    const ring = viewBox * 0.07;
    const c = viewBox - r - ring / 2;
    out = out.replace(
      "</svg>",
      `  <circle cx="${c}" cy="${c}" r="${r}" fill="${state.dot}" stroke="#FFFFFF" stroke-width="${ring}"/>\n</svg>`,
    );
  }
  return out;
}

function render(svg, size) {
  return new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng();
}

function source(size) {
  return size <= 24 ? { svg: small, box: 16 } : { svg: large, box: 128 };
}

function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.png)]);
}

const outputs = new Map();
for (const size of [16, 32, 48, 128]) {
  const { svg, box } = source(size);
  outputs.set(`extension/public/icons/icon${size}.png`, render(variant(svg, states.on, box), size));
}
for (const [name, state] of Object.entries(states)) {
  for (const size of [16, 32]) {
    const { svg, box } = source(size);
    outputs.set(`extension/public/icons/action-${name}-${size}.png`, render(variant(svg, state, box), size));
  }
}
outputs.set(
  "installer/shareguard.ico",
  ico(
    [16, 24, 32, 48, 64, 256].map((size) => {
      const { svg, box } = source(size);
      return { size, png: render(variant(svg, states.on, box), size) };
    }),
  ),
);

const stale = [];
for (const [file, bytes] of outputs) {
  const full = path.join(root, file);
  if (check) {
    if (!existsSync(full) || !readFileSync(full).equals(bytes)) stale.push(file);
  } else {
    writeFileSync(full, bytes);
    console.log(`wrote ${file}`);
  }
}
if (stale.length > 0) {
  console.error(`Brand images are out of date. Run node scripts/generate-brand.mjs:\n${stale.join("\n")}`);
  process.exit(1);
}
