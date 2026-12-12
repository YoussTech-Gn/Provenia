import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { cli, temporary, png, expected, root } from "./measurement-helpers.mjs";
import { encodePng } from "../skills/provenia/scripts/lib/png.mjs";
import { kmeans, mulberry32 } from "../skills/provenia/scripts/lib/kmeans.mjs";
import { srgbToOklab, parseColor } from "../skills/provenia/scripts/lib/color.mjs";
import { stableStringify } from "../skills/provenia/scripts/lib/hash.mjs";
import { validate, loadSchema } from "../skills/provenia/scripts/lib/schema.mjs";

test("flat region is measured, hard/antialiased edges inferred; output is deterministic", () => {
  for (const name of ["flat.png", "edge.png", "antialias.png"]) {
    const args = [png(name), "--ref", "T1", "--color", `a=${expected.flat.region.join(",")}`, "--json"];
    const a = cli("measure-image", args), b = cli("measure-image", args);
    assert.equal(a.status, 0, a.stderr); assert.deepEqual(validate(a.envelope, loadSchema("envelope")), []);
    assert.equal(stableStringify(a.envelope.measurements), stableStringify(b.envelope.measurements));
    const m = a.envelope.measurements[0];
    assert.equal(m.n, expected.flat.n);
    assert.equal(m.source.ref, "T1");
    if (name === "flat.png") { assert.equal(m.class, "MEASURED"); assert.equal(m.value, expected.flat.color); assert.equal(m.uncertainty.p90DeltaE, 0); }
    else { assert.equal(m.class, "INFERRED"); assert.equal(m.reason, "region-not-flat"); assert.ok(m.uncertainty.p90DeltaE > 3); }
  }
});
test("palette yields generated split shares, mask union changes denominator, shares sum", () => {
  const args = [png("split.png"), "--ref", "P1", "--palette", "--k", "3", "--json"];
  const a = cli("measure-image", args), b = cli("measure-image", args);
  assert.equal(a.status, 0, a.stderr); assert.deepEqual(a.envelope.measurements, b.envelope.measurements);
  const m = a.envelope.measurements[0]; assert.equal(m.denominator, expected.split.denominator);
  const colors = Object.fromEntries(m.value.map((c) => [c.color, c.share]));
  expected.split.colors.forEach((color, i) => assert.equal(colors[color], 100 * expected.split.counts[i] / expected.split.denominator));
  assert.equal(m.value.reduce((n, c) => n + c.share, 0), 100);
  const masked = cli("measure-image", [...args, "--mask", "0,0,50,100", "--mask", "0,0,20,100"]);
  assert.equal(masked.status, 0, masked.stderr);
  const mm = masked.envelope.measurements[0];
  assert.equal(mm.denominator, expected.split.denominator - expected.split.counts[0]);
  assert.ok(mm.value.every((c) => c.approximate && c.denominator === mm.denominator));
  assert.equal(mm.value.reduce((n, c) => n + c.share, 0), 100);
});
test("area shares use a declared global denominator and exclude mask union", () => {
  const r = cli("measure-image", [png("split.png"), "--ref", "A1", "--area", "green=0,0,50,100", "--mask", "0,0,10,100", "--json"]);
  assert.equal(r.status, 0, r.stderr); const m = r.envelope.measurements[0];
  assert.equal(m.count, 40 * 100); assert.equal(m.denominator, 90 * 100);
  assert.ok(Math.abs(m.value - 100 * m.count / m.denominator) < 1e-9);
  assert.equal(m.denominatorDefinition, "all unmasked image pixels");
});
test("boxes and rhythm preserve pixels and omit CSS until scale is declared", () => {
  const repeat = `row=${expected.boxes.map((v) => v.join(",")).join(";")}`;
  const args = [png("boxes.png"), "--ref", "B1", "--box", `first=${expected.boxes[0].join(",")}`, "--repeat", repeat, "--json"];
  const unknown = cli("measure-image", args); assert.equal(unknown.status, 0, unknown.stderr);
  assert.ok(unknown.envelope.limits.includes("scale unknown"));
  const [box, rhythm] = unknown.envelope.measurements;
  assert.deepEqual(box.value.image, expected.boxes[0]); assert.equal(box.value.css, undefined);
  assert.equal(rhythm.value.image.median, expected.gap); assert.equal(rhythm.value.css, undefined);
  const scaled = cli("measure-image", [...args, "--scale", "0.5", "--annotate"]);
  const byWidth = cli("measure-image", [...args, "--css-width", "100"]);
  assert.equal(scaled.status, 0, scaled.stderr);
  assert.deepEqual(scaled.envelope.measurements, byWidth.envelope.measurements);
  assert.equal(scaled.envelope.measurements[1].value.css.median, expected.gap / 2);
  assert.deepEqual(scaled.envelope.measurements[1].value.css.residuals["8"], expected.boxes.slice(1).map(() => 0));
  const svg = readFileSync(join(scaled.out, "annotations.svg"), "utf8");
  assert.match(svg, /data:image\/png;base64,/); assert.match(svg, /row-5/);
});
test("vertical repeats sort by coordinate and negative gaps retain overlaps", () => {
  const r = cli("measure-image", [png("flat.png"), "--ref", "V1", "--repeat", "v=10,30,10,20;10,10,10,25;10,60,10,10", "--json"]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.envelope.measurements[0].value.axis, "y");
  assert.deepEqual(r.envelope.measurements[0].value.image.gaps, [30 - 10 - 25, 60 - 30 - 20]);
});
test("missing capability writes skipped envelope and exits 3 for non-PNG", () => {
  const path = join(temporary(), "image.jpg"); writeFileSync(path, Buffer.from([255, 216, 255]));
  const r = cli("measure-image", [path, "--ref", "J1", "--backend", "none", "--json"]);
  assert.equal(r.status, 3, r.stderr); assert.equal(r.envelope.checks[0].status, "SKIPPED");
  assert.equal(r.envelope.checks[0].reason, "format-needs-browser"); assert.equal(r.envelope.measurements.length, 0);
  assert.ok(existsSync(join(r.out, "measure-image.json")));
});
test("invalid flags, regions, insets, masks, scales and alpha reject with usage exit", () => {
  const base = [png("flat.png"), "--ref", "R1"];
  for (const extra of [["--color", "a=0,0,5,5"], ["--color", "a=79,0,10,10"], ["--color", "a=0.5,0,10,10"], ["--inset", "-1"], ["--scale", "0"], ["--scale", "1", "--css-width", "80"], ["--k", "0"], ["--repeat", "a=0,0,10,10"], ["--mask", "0,0,80,80"], ["--palette", "--k", "NaN"]]) {
    const r = cli("measure-image", [...base, ...extra]); assert.equal(r.status, 2, `${extra}: ${r.stderr}`);
  }
  assert.equal(cli("measure-image", [png("flat.png")]).status, 2);
  const transparent = join(temporary(), "alpha.png"), data = Buffer.alloc(8 * 8 * 4, 128);
  writeFileSync(transparent, encodePng({ width: 8, height: 8, data }));
  const r = cli("measure-image", [transparent, "--ref", "A", "--color", "a=0,0,8,8"]);
  assert.equal(r.status, 2); assert.match(r.stderr, /backdrop required/);
});
test("k-means seed is local, order stable, merges near centroids and rejects bad inputs", () => {
  const points = expected.split.colors.flatMap((hex, i) => Array.from({ length: expected.split.counts[i] / 100 }, () => srgbToOklab(parseColor(hex))));
  const original = structuredClone(points), a = kmeans(points, { k: 8 });
  assert.deepEqual(kmeans(points, { k: 8 }), a); assert.deepEqual(points, original);
  assert.equal(a.length, expected.split.colors.length); assert.ok(a[0].count >= a[1].count);
  const r1 = mulberry32(1), r2 = mulberry32(1); for (let i = 0; i < 100; i++) assert.equal(r1(), r2());
  assert.equal(kmeans([[0.5, 0, 0], [0.51, 0, 0]], { k: 2 }).length, 1);
  for (const points of [[], [[NaN, 0, 0]], [[0, 0]]]) assert.throws(() => kmeans(points));
});

test("rare palette families go to other and fixed stride respects the sample cap", () => {
  const path = join(temporary(), "rare.png"), width = 100, height = 100;
  const data = Buffer.alloc(width * height * 4, 255), rareCount = 40;
  for (let p = 0; p < rareCount; p++) data.set([0, 0, 0, 255], p * 4);
  writeFileSync(path, encodePng({ width, height, data }));
  const rare = cli("measure-image", [path, "--ref", "rare", "--palette", "--k=2", "--json"]);
  assert.equal(rare.status, 0, rare.stderr);
  const other = rare.envelope.measurements[0].value.find((c) => c.color === "other");
  assert.equal(other.sampledCount, rareCount); assert.equal(other.share, rareCount * 100 / (width * height));
  const large = join(temporary(), "large.png"), w = 500, h = 500;
  writeFileSync(large, encodePng({ width: w, height: h, data: Buffer.alloc(w * h * 4, 255) }));
  const r = cli("measure-image", [large, "--ref", "large", "--palette", "--k", "1", "--json"]);
  assert.equal(r.status, 0, r.stderr);
  const m = r.envelope.measurements[0];
  assert.ok(m.sampled <= 200000); assert.equal(m.stride, Math.ceil(w * h / 200000));
  assert.equal(m.denominator, w * h); assert.equal(m.value[0].share, 100);
});

test("masked transparent pixels are excluded and output-file mode writes SVG beside JSON", () => {
  const dir = temporary(), path = join(dir, "alpha.png"), width = 10, height = 10;
  const data = Buffer.alloc(width * height * 4, 255); data[3] = 0;
  writeFileSync(path, encodePng({ width, height, data }));
  const r = cli("measure-image", [path, "--ref", "alpha", "--mask", "0,0,1,1", "--palette", "--json"]);
  assert.equal(r.status, 0, r.stderr); assert.equal(r.envelope.measurements[0].denominator, width * height - 1);
  const output = join(dir, "measurements.json");
  const file = spawnSync(process.execPath, [join(root, "skills/provenia/scripts/provenia.mjs"), "measure-image", path, "--ref", "file", "--box", "a=0,0,10,10", "--out", output, "--annotate", "--quiet"], { encoding: "utf8" });
  assert.equal(file.status, 0, file.stderr); assert.equal(file.stdout, "");
  assert.ok(existsSync(output)); assert.ok(existsSync(join(dir, "annotations.svg")));
  const invalid = join(dir, "broken.png"); writeFileSync(invalid, "broken");
  assert.equal(cli("measure-image", [invalid, "--ref", "bad"]).status, 2);
});
