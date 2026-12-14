// Self-contained page functions. The same source runs through either CDP backend.
export function layoutProbe(options = {}) {
  const doc = globalThis.document;
  const style = (el) => globalThis.getComputedStyle(el);
  const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; };
  const ownText = (el) => Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
  const selector = (el) => {
    const parts = [];
    while (el?.nodeType === 1) {
      const tag = el.tagName.toLowerCase();
      const siblings = el.parentElement ? Array.from(el.parentElement.children).filter((n) => n.tagName === el.tagName) : [el];
      parts.unshift(`${tag}:nth-of-type(${siblings.indexOf(el) + 1})`);
      el = el.parentElement;
    }
    return parts.join(" > ");
  };
  // `line-height: normal` has no numeric computed value: measure the used line box instead.
  // Single line: content-box height / font size. Several lines: mean pitch of line tops / font size.
  const measureNormalLineHeight = (el, s) => {
    const fontSize = parseFloat(s.fontSize);
    if (!(fontSize > 0) || typeof doc.createRange !== "function") return { ratio: NaN, method: "unmeasurable" };
    const range = doc.createRange();
    const tops = [];
    for (const node of Array.from(el.childNodes).filter((n) => n.nodeType === 3 && n.textContent.trim())) {
      range.selectNodeContents(node);
      for (const box of Array.from(range.getClientRects())) if (box.height > 0) tops.push(Math.round(box.top * 2) / 2);
    }
    const lines = [...new Set(tops)].sort((a, b) => a - b).filter((top, i, all) => i === 0 || top - all[i - 1] > 1);
    if (lines.length > 1) {
      const pitch = (lines.at(-1) - lines[0]) / (lines.length - 1);
      return { ratio: pitch / fontSize, method: "line-pitch" };
    }
    const content = el.clientHeight - parseFloat(s.paddingTop || 0) - parseFloat(s.paddingBottom || 0);
    if (lines.length === 1 && content > 0 && content <= fontSize * 3 && !/^inline/.test(s.display)) return { ratio: content / fontSize, method: "single-line-height" };
    return { ratio: NaN, method: "unmeasurable" };
  };
  const all = Array.from(doc.querySelectorAll("*"));
  const visible = all.filter((el) => {
    const r = rect(el), s = style(el);
    for (let node = el; node; node = node.parentElement) if (Number(style(node).opacity) === 0) return false;
    return r.width > 0 && r.height > 0 && s.display !== "none" && s.visibility !== "hidden" && s.visibility !== "collapse";
  });
  const result = [];
  const add = (id, offenders, extra = {}, { lead = false, blocking = true, reason } = {}) => {
    result.push({ id, status: reason ? "SKIPPED" : offenders.length ? "FAIL" : "PASS", blocking: !lead && blocking, certainty: lead ? "lead" : "certain", ...(reason ? { reason } : {}), evidence: { ...extra, offenders } });
  };
  const width = doc.documentElement.clientWidth;
  const overflowing = visible.filter((el) => { const r = rect(el); return r.right > width + 1 || r.x < -1; });
  const deepest = overflowing.filter((el) => !overflowing.some((other) => other !== el && el.contains(other)));
  const clippedRoots = [doc.documentElement, doc.body].filter((el) => el && /hidden|clip/.test(style(el).overflowX) && (el.scrollWidth > el.clientWidth + 1 || deepest.length));
  const rootOverflow = doc.documentElement.scrollWidth > width + 1;
  add("render-overflow-x", rootOverflow || clippedRoots.length ? deepest.map((el) => ({ selector: selector(el), ...rect(el) })) : [], { scrollWidth: doc.documentElement.scrollWidth, clientWidth: width, clippedRoots: clippedRoots.map(selector), rootOverflow });
  // Root overflow may come from pseudo-elements, without an offending element box.
  if ((rootOverflow || clippedRoots.length) && !deepest.length) result.at(-1).status = "FAIL";
  add("render-clipped-text", visible.filter((el) => {
    const s = style(el);
    return (el.textContent?.trim() || ownText(el)) && (/hidden|clip/.test(`${s.overflowX} ${s.overflowY}`)) && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) && s.textOverflow !== "ellipsis" && !(parseInt(s.webkitLineClamp, 10) > 0);
  }).map((el) => ({ selector: selector(el), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight })));
  const interactive = visible.filter((el) => el.matches("a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[tabindex]") && !el.disabled && !el.closest("[inert]"));
  const inlineLink = (el) => el.matches("a[href]") && style(el).display === "inline" && !!el.parentElement && /\S/.test(ownText(el.parentElement));
  const small = interactive.filter((el) => { const r = rect(el); return (r.width < 24 || r.height < 24) && !inlineLink(el); });
  const crowded = small.filter((el) => {
    const r = rect(el), x = r.x + r.width / 2, y = r.y + r.height / 2;
    return interactive.some((other) => {
      if (other === el || other.contains(el) || el.contains(other)) return false;
      const b = rect(other);
      if (small.includes(other)) return Math.hypot(x - b.x - b.width / 2, y - b.y - b.height / 2) < 24;
      const dx = x - Math.max(b.x, Math.min(x, b.right)), dy = y - Math.max(b.y, Math.min(y, b.bottom));
      return Math.hypot(dx, dy) < 12;
    });
  });
  add("render-target-wcag", crowded.map((el) => ({ selector: selector(el), ...rect(el) })));
  add("render-target-provenia", interactive.filter((el) => { const r = rect(el); return r.width < 44 || r.height < 44; }).map((el) => ({ selector: selector(el), ...rect(el) })), {}, { blocking: false });
  const overlaps = [];
  for (let i = 0; i < interactive.length; i++) for (let j = i + 1; j < interactive.length; j++) {
    const a = interactive[i], b = interactive[j];
    if (a.contains(b) || b.contains(a)) continue;
    const ar = rect(a), br = rect(b);
    const area = Math.max(0, Math.min(ar.right, br.right) - Math.max(ar.x, br.x)) * Math.max(0, Math.min(ar.bottom, br.bottom) - Math.max(ar.y, br.y));
    if (area > 4) overlaps.push({ selectors: [selector(a), selector(b)], area });
  }
  add("render-overlap", overlaps);
  // sRGB alpha compositing, then WCAG relative luminance.
  const color = (text) => {
    if (!text || text === "transparent") return [0, 0, 0, 0];
    const m = text.match(/^rgba?\(([^)]+)\)$/);
    if (!m) return null;
    const parts = m[1].replace(/,/g, " ").replace("/", " ").split(/\s+/).filter(Boolean);
    if (parts.length < 3) return null;
    return parts.slice(0, 3).map((p) => parseFloat(p) * (p.endsWith("%") ? 2.55 : 1)).concat(parts[3] === undefined ? 1 : parseFloat(parts[3]) / (parts[3].endsWith("%") ? 100 : 1));
  };
  const over = (top, bottom) => {
    const alpha = top[3] + bottom[3] * (1 - top[3]);
    return [0, 1, 2].map((i) => alpha ? (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / alpha : 0).concat(alpha);
  };
  const luminance = (rgba) => rgba.slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  let textCount = 0;
  for (const el of visible.filter((el) => ownText(el))) {
    textCount++;
    const s = style(el), path = selector(el);
    let variable = s.textShadow && s.textShadow !== "none";
    const chain = [];
    for (let node = el; node; node = node.parentElement) {
      const cs = style(node);
      if ((cs.backgroundImage && cs.backgroundImage !== "none") || (cs.filter && cs.filter !== "none") || (cs.backdropFilter && cs.backdropFilter !== "none") || (cs.mixBlendMode && cs.mixBlendMode !== "normal")) variable = true;
      chain.push(cs);
    }
    const layers = chain.map((cs) => color(cs.backgroundColor));
    const fg = color(s.color);
    if (variable || !fg || layers.some((c) => !c)) {
      add("render-contrast-text", [], { selector: path }, { reason: "variable-background" }); continue;
    }
    // Compute the two pixel paths separately so group opacity affects foreground
    // and background together, against the actual ancestor layers.
    let background = layers[0];
    let foreground = over(fg, background);
    for (let i = 0; i < chain.length; i++) {
      const opacity = Number(chain[i].opacity || 1);
      background = [...background.slice(0, 3), background[3] * opacity];
      foreground = [...foreground.slice(0, 3), foreground[3] * opacity];
      if (i + 1 < chain.length) { background = over(background, layers[i + 1]); foreground = over(foreground, layers[i + 1]); }
    }
    background = over(background, [255, 255, 255, 1]); foreground = over(foreground, [255, 255, 255, 1]);
    const a = luminance(background), b = luminance(foreground);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const large = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && (parseFloat(s.fontWeight) >= 700 || s.fontWeight === "bold"));
    add("render-contrast-text", ratio < (large ? 3 : 4.5) ? [{ selector: path, ratio, threshold: large ? 3 : 4.5 }] : [], { selector: path, ratio, foreground, background });
  }
  if (!textCount) result.push({ id: "render-contrast-text", status: "NOT_APPLICABLE", blocking: false, certainty: "certain", reason: "no-visible-text", evidence: {} });
  add("render-font-load-failed", Array.from(doc.fonts ?? []).filter((face) => face.status === "error").map((face) => ({ family: face.family, status: face.status })));
  add("render-broken-images", Array.from(doc.images).filter((image) => image.complete && image.naturalWidth === 0).map((el) => ({ selector: selector(el), source: el.getAttribute("src")?.split(/[?#]/)[0] })));
  const arabic = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/u;
  const arabicLetters = (text) => [...text].filter((c) => arabic.test(c) && /\p{L}/u.test(c));
  const textElements = visible.filter((el) => ownText(el));
  // The UA default family (what font-family computes to with no author rule): `all: initial` on a
  // probe element. A text element whose family equals it has no author-set font.
  let uaFamily = null;
  if (doc.body && typeof doc.createElement === "function") {
    const probe = doc.createElement("span");
    probe.style.setProperty("all", "initial");
    doc.body.append(probe);
    uaFamily = style(probe).fontFamily;
    probe.remove();
  }
  const fontNodes = textElements.map((el) => ({ selector: selector(el), family: style(el).fontFamily, authorFont: uaFamily == null ? null : style(el).fontFamily !== uaFamily, arabic: arabicLetters(ownText(el)).length > 0, mixed: /[A-Za-z]/.test(ownText(el)) }));
  if (options.rtl) {
    const arabicElements = textElements.filter((el) => arabicLetters(ownText(el)).length);
    add("render-rtl-ltr-leak", arabicElements.filter((el) => style(el).direction === "ltr").map((el) => ({ selector: selector(el), direction: style(el).direction })));
    const sentinel = [];
    const typography = [];
    const unknownLineHeight = [];
    for (const el of arabicElements) {
      const s = style(el), r = rect(el), path = selector(el);
      if (arabicLetters(ownText(el)).length >= 3 && el.parentElement && r.width >= rect(el.parentElement).width / 2 && !/^(inline|contents)$/.test(s.display)) {
        const errors = [];
        if (s.direction !== "rtl" || s.textAlign === "left" || (s.textAlign === "start" && s.direction === "ltr")) errors.push("direction-or-alignment");
        const range = doc.createRange();
        const textNodes = Array.from(el.childNodes).filter((n) => n.nodeType === 3 && n.textContent.trim());
        const boxes = [];
        for (const node of textNodes) { range.selectNodeContents(node); boxes.push(...Array.from(range.getClientRects())); }
        const singleLine = boxes.length && boxes.every((box) => Math.abs(box.top - boxes[0].top) <= 2);
        const inkRight = boxes.length ? Math.max(...boxes.map((box) => box.right)) : null;
        const contentRight = r.right - parseFloat(s.paddingRight || 0) - parseFloat(s.borderRightWidth || 0);
        if (singleLine && ["start", "right"].includes(s.textAlign) && Math.abs(inkRight - contentRight) > 2) errors.push("ink-edge");
        if (errors.length) sentinel.push({ selector: path, errors, inkRight, contentRight });
      }
      const errors = [];
      if (s.letterSpacing !== "normal" && parseFloat(s.letterSpacing) !== 0) errors.push("letter-spacing");
      if (s.textTransform !== "none") errors.push("text-transform");
      if (/italic|oblique/.test(s.fontStyle)) errors.push("font-style");
      const display = /^H[1-6]$/.test(el.tagName) || parseFloat(s.fontSize) >= 24;
      const threshold = display ? options.arabic?.displayLineHeight ?? 1.25 : options.arabic?.bodyLineHeight ?? 1.5;
      let ratio = parseFloat(s.lineHeight) / parseFloat(s.fontSize), method = "computed";
      if (!Number.isFinite(ratio) && s.lineHeight === "normal") ({ ratio, method } = measureNormalLineHeight(el, s));
      if (!Number.isFinite(ratio)) unknownLineHeight.push({ selector: path, lineHeight: s.lineHeight });
      if (Number.isFinite(ratio) && ratio < threshold) errors.push("line-height");
      if (errors.length) typography.push({ selector: path, errors, lineHeightRatio: Number.isFinite(ratio) ? ratio : null, threshold, method });
    }
    add("render-rtl-sentinel", sentinel);
    add("render-arabic-typography", typography);
    if (unknownLineHeight.length) add("render-arabic-typography", [], { elements: unknownLineHeight }, { reason: "line-height-unmeasurable" });
  }
  return { checks: result, fontNodes, elementCount: visible.length };
}

export function mirrorBoxes() {
  const boxes = [];
  for (const el of document.querySelectorAll("*")) {
    if (boxes.length >= 300) break;
    if (el.matches("img,video,canvas,svg,[dir],[data-provenia-no-mirror]") || el.closest("svg,[data-provenia-no-mirror]")) continue;
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (r.width < 24 || r.height < 24 || s.visibility === "hidden" || Number(s.opacity) === 0) continue;
    const path = [];
    for (let node = el; node?.parentElement; node = node.parentElement) path.unshift(Array.from(node.parentElement.children).indexOf(node));
    boxes.push({ path: path.join("/"), x: r.x, width: r.width });
  }
  return { direction: getComputedStyle(document.documentElement).direction, boxes };
}

export function compareMirror({ baseline, flipped, width }) {
  const other = new Map(flipped.boxes.map((b) => [b.path, b]));
  return baseline.boxes.flatMap((box) => {
    const match = other.get(box.path);
    if (!match) return [];
    const rtl = baseline.direction === "rtl" ? box : match;
    const ltr = baseline.direction === "rtl" ? match : box;
    const deviation = Math.abs(rtl.x - (width - ltr.x - ltr.width));
    return deviation > Math.max(4, width * 0.01) ? [{ path: box.path, deviation, rtl, ltr }] : [];
  });
}

export function focusSnapshot() {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return null;
  const s = getComputedStyle(el), r = el.getBoundingClientRect();
  const appearance = (style) => [style.outlineStyle, style.outlineWidth, style.outlineColor, style.boxShadow, style.borderTop, style.borderRight, style.borderBottom, style.borderLeft, style.backgroundColor, style.backgroundImage];
  const focused = appearance(s);
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  const hit = document.elementFromPoint(x, y);
  const obscured = hit !== el && !el.contains(hit);
  el.blur();
  const blurred = appearance(getComputedStyle(el));
  el.focus({ preventScroll: true });
  const path = [];
  for (let node = el; node?.parentElement; node = node.parentElement) path.unshift(Array.from(node.parentElement.children).indexOf(node));
  return { selector: path.join("/"), tag: el.tagName.toLowerCase(), id: el.id, focused, blurred, obscured, rect: { x: r.x, y: r.y, width: r.width, height: r.height } };
}
