// Deterministic k-means++ over OKLab triples. No random/global state or input mutation.
const distance2 = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);
const order = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
export function mulberry32(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
export function nearest(point, centers) {
  let best = 0, distance = Infinity;
  centers.forEach((center, i) => { const d = distance2(point, center); if (d < distance) { best = i; distance = d; } });
  return best;
}
export function kmeans(points, { k = 8, seed = 1, maxIterations = 50, mergeDeltaE = 5 } = {}) {
  if (!Number.isInteger(k) || k < 1 || k > 256 || !Number.isInteger(maxIterations) || maxIterations < 1 || maxIterations > 50 || !Number.isFinite(mergeDeltaE) || mergeDeltaE < 0) throw new Error("invalid k-means options");
  if (!points.length || points.some((p) => p.length !== 3 || !p.every(Number.isFinite))) throw new Error("k-means requires finite OKLab triples");
  const random = mulberry32(seed), centers = [[...points[Math.floor(random() * points.length)]]];
  const distances = new Float64Array(points.length).fill(Infinity);
  while (centers.length < Math.min(k, points.length)) {
    let sum = 0;
    points.forEach((p, i) => { distances[i] = Math.min(distances[i], distance2(p, centers.at(-1))); sum += distances[i]; });
    if (!sum) break;
    let pick = random() * sum, index = points.length - 1;
    for (let i = 0; i < points.length; i++) { pick -= distances[i]; if (pick < 0) { index = i; break; } }
    centers.push([...points[index]]);
  }
  let counts;
  for (let iteration = 0; iteration < maxIterations; iteration++) {
    const sums = centers.map(() => [0, 0, 0]); counts = centers.map(() => 0);
    for (const p of points) { const i = nearest(p, centers); counts[i]++; for (let c = 0; c < 3; c++) sums[i][c] += p[c]; }
    let movement = 0;
    centers.forEach((center, i) => { if (!counts[i]) return; const next = sums[i].map((v) => v / counts[i]); movement += distance2(center, next); centers[i] = next; });
    if (movement <= 1e-20) break;
  }
  // Recount after the last centroid update, then merge the closest pair repeatedly.
  counts = centers.map(() => 0);
  for (const p of points) counts[nearest(p, centers)]++;
  const clusters = centers.map((center, i) => ({ center, count: counts[i] })).filter((c) => c.count).sort((a, b) => order(a.center, b.center));
  while (clusters.length > 1) {
    let pair, distance = (mergeDeltaE / 100) ** 2;
    for (let i = 0; i < clusters.length; i++) for (let j = i + 1; j < clusters.length; j++) {
      const d = distance2(clusters[i].center, clusters[j].center);
      if (d < distance) { distance = d; pair = [i, j]; }
    }
    if (!pair) break;
    const [i, j] = pair, a = clusters[i], b = clusters[j], count = a.count + b.count;
    a.center = a.center.map((v, c) => (v * a.count + b.center[c] * b.count) / count); a.count = count;
    clusters.splice(j, 1);
  }
  return clusters.sort((a, b) => b.count - a.count || order(a.center, b.center));
}
