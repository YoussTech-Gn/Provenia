// Language tokenizers with no AST library. Comments are blanked (length preserved) so line/column
// stay aligned. Dynamic expressions are counted and not interpreted.
import { classify } from "./classnames.mjs";
import { blankComments, locator, readString, skipWs, splitClasses } from "./util.mjs";

const CLASS_FNS = new Set(["cn", "clsx", "twMerge", "cva", "tv"]);
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

export function tokenize(filename, source) {
  const ext = filename.replace(/.*\./, "").toLowerCase();
  const loc = locator(source);
  const masked = blankComments(source);
  const model = empty(filename, source, masked);
  if (["css", "scss", "less"].includes(ext)) parseCss(masked, loc, model, []);
  else if (["html", "htm", "vue", "svelte", "astro"].includes(ext)) parseMarkup(masked, loc, model, false);
  else if (ext === "json") model.config = safeJson(source);
  else parseProgram(masked, loc, model);
  model.reducedMotion = /prefers-reduced-motion/.test(masked);
  model.animations = model.declarations.some((d) => d.keyframe || d.property === "animation" || d.property.startsWith("animation-"))
    || /withTiming\s*\(|entering\s*=|exiting\s*=|FadeIn|SlideIn/.test(masked);
  return model;
}

function empty(filename, source, masked) {
  return {
    filename,
    source,
    masked,
    declarations: [],
    classes: [],
    texts: [],
    elements: [],
    styleObjects: [],
    imports: [],
    dynamicClassNames: 0,
    config: null,
    reducedMotion: false,
    animations: false,
  };
}

function safeJson(source) {
  try { return JSON.parse(source); } catch { return null; }
}

function parseCss(source, loc, model, atStack) {
  const blocks = extractBlocks(source, 0, source.length);
  walkCss(source, loc, model, blocks, atStack);
}

function walkCss(source, loc, model, blocks, atStack) {
  for (const block of blocks) {
    const prelude = block.prelude.trim();
    const at = prelude.startsWith("@") ? [...atStack, prelude] : atStack;
    const keyframe = keyframeSelector(prelude);
    if (block.inner.length) walkCss(source, loc, model, block.inner, prelude.startsWith("@") ? at : atStack);
    const decls = declarationsIn(source, block.bodyStart, block.bodyEnd, block.inner);
    for (const d of decls) {
      model.declarations.push({
        ...d,
        line: loc(d.index).line,
        column: loc(d.index).column,
        selector: prelude.startsWith("@") ? "" : prelude,
        at,
        keyframe,
      });
    }
  }
}

function keyframeSelector(prelude) {
  const p = prelude.trim().toLowerCase();
  if (p === "from" || p === "0%" || p === "to" || p === "100%") return p;
  return null;
}

function extractBlocks(source, start, end) {
  const blocks = [];
  let i = start;
  let preludeStart = start;
  while (i < end) {
    const c = source[i];
    if (c === "'" || c === '"') { i = readString(source, i).end; continue; }
    if (c === "{") {
      const bodyEnd = findBrace(source, i);
      const inner = extractBlocks(source, i + 1, bodyEnd);
      blocks.push({ prelude: source.slice(preludeStart, i), bodyStart: i + 1, bodyEnd, inner });
      i = bodyEnd + 1;
      preludeStart = i;
      continue;
    }
    i++;
  }
  return blocks;
}

function findBrace(source, open) {
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    const c = source[i];
    if (c === "'" || c === '"') { i = readString(source, i).end - 1; continue; }
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return source.length - 1;
}

function declarationsIn(source, start, end, holes) {
  let body = source.slice(start, end);
  const shift = start;
  for (const hole of holes) {
    const a = hole.preludeStart ?? hole.bodyStart - 1;
    const from = Math.max(0, (hole.prelude.length ? source.lastIndexOf(hole.prelude, hole.bodyStart) : hole.bodyStart - 1) - shift);
    void a;
    void from;
  }
  // Blank nested blocks so their bodies are not split as declarations of the parent.
  const chars = [...body];
  for (const hole of holes) {
    const relOpen = hole.bodyStart - 1 - shift;
    const relClose = hole.bodyEnd - shift;
    for (let k = Math.max(0, relOpen); k <= relClose && k < chars.length; k++) {
      if (chars[k] !== "\n") chars[k] = " ";
    }
    // Also blank the prelude of the nested rule (selector text before the brace).
    let p = Math.max(0, relOpen - 1);
    while (p > 0 && chars[p] !== ";" && chars[p] !== "{" && chars[p] !== "}") p--;
    for (let k = p + 1; k < relOpen && k < chars.length; k++) if (chars[k] !== "\n") chars[k] = " ";
  }
  body = chars.join("");
  const decls = [];
  let bufStart = 0;
  let i = 0;
  while (i < body.length) {
    if (body[i] === "'" || body[i] === '"') { i = readString(body, i).end; continue; }
    if (body[i] === ";") {
      pushDecl(body.slice(bufStart, i), start + bufStart, decls);
      bufStart = i + 1;
    }
    i++;
  }
  pushDecl(body.slice(bufStart), start + bufStart, decls);
  return decls;
}

function pushDecl(text, index, decls) {
  const m = /^\s*([-\w]+)\s*:\s*([\s\S]*)$/.exec(text);
  if (!m) return;
  const property = m[1].toLowerCase();
  const value = m[2].trim();
  if (!property || !value) return;
  decls.push({ property, value, index: index + m.index + (m[0].length - m[0].trimStart().length) });
}

function parseMarkup(source, loc, model, jsx) {
  const roots = [];
  const stack = [{ tag: "#root", children: roots, attrs: [], inSvg: false, sample: false, waiver: null, isolated: false }];
  let i = 0;
  while (i < source.length) {
    if (source.startsWith("<!--", i)) {
      const end = source.indexOf("-->", i + 4);
      i = end < 0 ? source.length : end + 3;
      continue;
    }
    if (source.startsWith("<!doctype", i) || source.startsWith("<!DOCTYPE", i)) {
      const end = source.indexOf(">", i);
      i = end < 0 ? source.length : end + 1;
      continue;
    }
    if (source[i] === "<" && source[i + 1] === "/") {
      const m = /^<\/\s*([A-Za-z][\w:.-]*)\s*>/.exec(source.slice(i));
      if (m && stack.length > 1) {
        stack.pop();
        i += m[0].length;
        continue;
      }
    }
    if (source[i] === "<" && /[A-Za-z]/.test(source[i + 1] ?? "")) {
      const parsed = readTag(source, i, loc, jsx);
      if (parsed) {
        const parent = stack.at(-1);
        const el = finishElement(parsed, parent, loc);
        parent.children.push(el);
        model.elements.push(el);
        absorbElement(el, model, loc);
        const tag = el.tag.toLowerCase();
        if (tag === "style") {
          const close = source.indexOf("</style", parsed.end);
          if (close > parsed.end) {
            parseCss(source.slice(parsed.end, close), shiftLoc(loc, parsed.end), model, []);
            i = source.indexOf(">", close) + 1;
            continue;
          }
        }
        if (tag === "script") {
          const close = source.indexOf("</script", parsed.end);
          if (close > parsed.end) {
            parseProgram(source.slice(parsed.end, close), shiftLoc(loc, parsed.end), model);
            i = source.indexOf(">", close) + 1;
            continue;
          }
        }
        if (!parsed.selfClosing && !VOID.has(tag)) {
          stack.push(el);
          el.children = [];
        }
        i = parsed.end;
        continue;
      }
    }
    const next = indexOfAny(source, i, ["<", "{"]);
    const text = source.slice(i, next);
    if (text.trim()) {
      const parent = stack.at(-1);
      model.texts.push({
        text: decode(text),
        line: loc(i).line,
        column: loc(i).column,
        tag: parent.tag,
        isolated: parent.isolated,
        sample: parent.sample,
        waiver: parent.waiver,
        inSvg: parent.inSvg,
      });
    }
    i = next === i ? i + 1 : next;
  }
  for (const sheet of model.styleObjects) void sheet;
}

function shiftLoc(loc, offset) {
  return (index) => loc(index + offset);
}

function indexOfAny(source, i, marks) {
  let best = source.length;
  for (const m of marks) {
    const at = source.indexOf(m, i);
    if (at >= 0 && at < best) best = at;
  }
  return best;
}

function readTag(source, i, loc, jsx) {
  const m = /^<([A-Za-z][\w:.-]*)/.exec(source.slice(i));
  if (!m) return null;
  const tag = m[1];
  let j = i + m[0].length;
  const attrs = [];
  let selfClosing = false;
  while (j < source.length) {
    j = skipWs(source, j);
    if (source[j] === "/" && source[j + 1] === ">") { selfClosing = true; j += 2; break; }
    if (source[j] === ">") { j++; break; }
    const name = /^[@:A-Za-z_][\w:.-]*/.exec(source.slice(j));
    if (!name) { j++; continue; }
    const nameAt = j;
    j += name[0].length;
    j = skipWs(source, j);
    let value = "";
    let kind = "boolean";
    let valueIndex = null;
    if (source[j] === "=") {
      j = skipWs(source, j + 1);
      if (source[j] === "'" || source[j] === '"') {
        const s = readString(source, j);
        valueIndex = j + 1;
        value = s.value;
        kind = "string";
        j = s.end;
      } else if (jsx && source[j] === "{") {
        const expr = readBraces(source, j);
        value = source.slice(j + 1, expr.end - 1);
        valueIndex = j + 1;
        kind = "expr";
        j = expr.end;
      } else {
        const bare = /^[^\s>]+/.exec(source.slice(j));
        value = bare ? bare[0] : "";
        kind = "string";
        j += value.length;
      }
    }
    attrs.push({ name: name[0], value, kind, line: loc(nameAt).line, column: loc(nameAt).column, index: nameAt, valueIndex });
  }
  return { tag, attrs, selfClosing, end: j, index: i };
}

function readBraces(source, i) {
  let depth = 0;
  let j = i;
  while (j < source.length) {
    const c = source[j];
    if (c === "'" || c === '"') { j = readString(source, j).end; continue; }
    if (c === "`") { j = skipTemplate(source, j); continue; }
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) return { end: j + 1 };
    }
    j++;
  }
  return { end: source.length };
}

function skipTemplate(source, i) {
  let j = i + 1;
  while (j < source.length) {
    if (source[j] === "\\") { j += 2; continue; }
    if (source[j] === "`") return j + 1;
    if (source[j] === "$" && source[j + 1] === "{") { j = readBraces(source, j + 1).end; continue; }
    j++;
  }
  return source.length;
}

function finishElement(parsed, parent, loc) {
  const sample = parent.sample || parsed.attrs.some((a) => a.name === "data-sample");
  const waiverAttr = parsed.attrs.find((a) => a.name === "data-filler-ok");
  const waiver = waiverAttr?.value || parent.waiver;
  const dir = parsed.attrs.find((a) => a.name === "dir");
  const styleAttr = parsed.attrs.find((a) => a.name === "style");
  const isolated = parent.isolated || parsed.tag.toLowerCase() === "bdi" || Boolean(dir) || /unicode-bidi\s*:\s*isolate/.test(styleAttr?.value ?? "");
  const inSvg = parent.inSvg || parsed.tag.toLowerCase() === "svg";
  return {
    tag: parsed.tag,
    line: loc(parsed.index).line,
    column: loc(parsed.index).column,
    attrs: parsed.attrs,
    parentTag: parent.tag,
    inSvg,
    sample,
    waiver,
    isolated,
    selfClosing: parsed.selfClosing,
    parentIndex: parent.index ?? null,
    text: "",
    childTags: [],
    classes: [],
    index: parsed.index,
  };
}

function absorbElement(el, model, loc) {
  const classAttr = el.attrs.find((a) => a.name === "class" || a.name === "className");
  if (classAttr) {
    const extracted = classAttr.kind === "expr"
      ? classesFromExpr(classAttr.value, () => { model.dynamicClassNames++; })
      : splitClasses(classAttr.value).map(classify);
    for (const info of extracted) {
      model.classes.push({ ...info, line: classAttr.line, column: classAttr.column, group: el.index, tag: el.tag });
      el.classes.push(info.raw);
    }
  }
  const style = el.attrs.find((a) => a.name === "style");
  if (style && style.kind === "string" && !el.inSvg) {
    const decls = inlineDeclarations(style.value, style.index ?? 0);
    if (decls.length) {
      model.styleObjects.push({ origin: "inline", line: style.line, column: style.column, group: el.index, properties: decls.map((d) => ({ key: d.property, value: d.value, raw: d.value, kind: "string", dynamic: false, line: style.line, column: style.column })) });
      for (const d of decls) model.declarations.push({ ...d, line: style.line, column: style.column, selector: el.tag, at: [], keyframe: null, inline: true });
    }
  } else if (style && style.kind === "expr") {
    const trimmed = style.value.trim();
    if (trimmed.startsWith("{")) {
      try {
        // Offsets inside `trimmed` are relative to the attribute value: shift them to file positions.
        const base = (style.valueIndex ?? 0) + (style.value.length - style.value.trimStart().length);
        const obj = parseObject(trimmed, 0, style.valueIndex == null ? loc : shiftLoc(loc, base));
        const properties = flattenProps(obj.props);
        model.styleObjects.push({ origin: "inline", line: style.line, column: style.column, group: el.index, properties });
      } catch { /* dynamic style */ }
    } else if (!/^[\w$.]+$/.test(trimmed)) model.dynamicClassNames += 0;
  }
  for (const attr of el.attrs) {
    if (["alt", "title", "placeholder", "aria-label", "accessibilityLabel", "label"].includes(attr.name) && attr.kind === "string" && attr.value.trim()) {
      model.texts.push({ text: attr.value, line: attr.line, column: attr.column, tag: el.tag, isolated: el.isolated, sample: el.sample, waiver: el.waiver, inSvg: el.inSvg, attr: attr.name });
    }
  }
}

function inlineDeclarations(value, index) {
  const decls = [];
  for (const part of value.split(";")) pushDecl(part, index, decls);
  return decls;
}

function classesFromExpr(raw, countDynamic) {
  const text = raw.trim();
  if ((text.startsWith("'") && text.endsWith("'")) || (text.startsWith('"') && text.endsWith('"'))) {
    return splitClasses(text.slice(1, -1)).map(classify);
  }
  if (text.startsWith("`")) return templateClasses(text, countDynamic);
  const call = /^([A-Za-z_][\w]*)\s*\(/.exec(text);
  if (call && CLASS_FNS.has(call[1])) return callClasses(text, countDynamic);
  countDynamic();
  return [];
}

function templateClasses(text, countDynamic) {
  let out = [];
  let buf = "";
  let dynamic = false;
  for (let i = 1; i < text.length; i++) {
    if (text[i] === "`") break;
    if (text[i] === "\\") { buf += text[i + 1] ?? ""; i++; continue; }
    if (text[i] === "$" && text[i + 1] === "{") {
      dynamic = true;
      const end = readBraces(text, i + 1).end;
      i = end - 1;
      continue;
    }
    buf += text[i];
  }
  if (dynamic) countDynamic();
  if (buf.trim()) out = splitClasses(buf).map(classify);
  return out;
}

function callClasses(text, countDynamic) {
  const open = text.indexOf("(");
  const args = splitArgs(text.slice(open + 1, findClose(text, open, "(", ")")));
  const found = [];
  for (const arg of args) {
    const t = arg.trim();
    if (!t) continue;
    if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) {
      found.push(...splitClasses(t.slice(1, -1)).map(classify));
    } else if (t.startsWith("`")) found.push(...templateClasses(t, countDynamic));
    else if (t.startsWith("{")) found.push(...objectClassStrings(t, countDynamic));
    else countDynamic();
  }
  return found;
}

function objectClassStrings(text, countDynamic) {
  const found = [];
  const re = /:\s*(['"])([\s\S]*?)\1/g;
  let m;
  let saw = false;
  while ((m = re.exec(text))) {
    saw = true;
    found.push(...splitClasses(m[2]).map(classify));
  }
  if (!saw) countDynamic();
  return found;
}

function splitArgs(body) {
  const args = [];
  let start = 0;
  let depth = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === "'" || c === '"') { i = readString(body, i).end - 1; continue; }
    if (c === "`") { i = skipTemplate(body, i) - 1; continue; }
    if (c === "(" || c === "{" || c === "[") depth++;
    else if (c === ")" || c === "}" || c === "]") depth--;
    else if (c === "," && depth === 0) {
      args.push(body.slice(start, i));
      start = i + 1;
    }
  }
  args.push(body.slice(start));
  return args;
}

function findClose(source, open, left, right) {
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "'" || source[i] === '"') { i = readString(source, i).end - 1; continue; }
    if (source[i] === left) depth++;
    else if (source[i] === right) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return source.length - 1;
}

function parseProgram(source, loc, model) {
  collectImports(source, loc, model);
  extractStyleSheets(source, loc, model);
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    if (c === "'" || c === '"') { i = readString(source, i).end; continue; }
    if (c === "`") { i = skipTemplate(source, i); continue; }
    if (c === "/" && source[i + 1] === "/") { i = source.indexOf("\n", i); if (i < 0) break; continue; }
    if (c === "<" && canStartJsx(source, i) && /^<[A-Za-z>]/.test(source.slice(i, i + 2)) || (c === "<" && source[i + 1] === ">" && canStartJsx(source, i))) {
      if (source[i + 1] === ">") {
        i += 2;
        continue;
      }
      const parsed = readTag(source, i, loc, true);
      if (parsed) {
        const el = finishElement(parsed, { tag: "#root", sample: false, waiver: null, isolated: false, inSvg: false }, loc);
        el.children = [];
        model.elements.push(el);
        absorbElement(el, model, loc);
        if (!parsed.selfClosing) i = consumeJsxChildren(source, parsed.end, loc, model, el);
        else i = parsed.end;
        continue;
      }
    }
    i++;
  }
  linkText(model);
  linkStyleRefs(source, model);
}

function canStartJsx(source, i) {
  let j = i - 1;
  while (j >= 0 && /\s/.test(source[j])) j--;
  if (j < 0) return true;
  const c = source[j];
  if ("([{:;,=?!&|~<>".includes(c)) return true;
  const id = /[A-Za-z]+$/.exec(source.slice(0, j + 1));
  return Boolean(id && ["return", "throw", "yield", "case"].includes(id[0]));
}

function consumeJsxChildren(source, i, loc, model, parent) {
  while (i < source.length) {
    if (source.startsWith("</", i)) {
      const m = /^<\/\s*([A-Za-z][\w.]*)\s*>/.exec(source.slice(i));
      if (m) {
        parent.childTags = parent.children.map((c) => c.tag);
        return i + m[0].length;
      }
    }
    if (source[i] === "<" && /[A-Za-z]/.test(source[i + 1] ?? "")) {
      const parsed = readTag(source, i, loc, true);
      if (parsed) {
        const el = finishElement(parsed, parent, loc);
        el.children = [];
        parent.children.push(el);
        model.elements.push(el);
        absorbElement(el, model, loc);
        i = parsed.selfClosing ? parsed.end : consumeJsxChildren(source, parsed.end, loc, model, el);
        continue;
      }
    }
    if (source[i] === "{") {
      const expr = readBraces(source, i);
      const inner = source.slice(i + 1, expr.end - 1);
      if (/^['"]/.test(inner.trim())) {
        const s = readString(inner, skipWs(inner, 0));
        if (s.value.trim()) model.texts.push({ text: s.value, line: loc(i).line, column: loc(i).column, tag: parent.tag, isolated: parent.isolated, sample: parent.sample, waiver: parent.waiver, inSvg: false });
      }
      i = expr.end;
      continue;
    }
    const next = indexOfAny(source, i, ["<", "{"]);
    const text = source.slice(i, next);
    if (text.trim()) {
      model.texts.push({ text: decode(text), line: loc(i).line, column: loc(i).column, tag: parent.tag, isolated: parent.isolated, sample: parent.sample, waiver: parent.waiver, inSvg: parent.inSvg });
      parent.text = `${parent.text} ${text.trim()}`.trim();
    }
    if (next === source.length) return next;
    i = next;
  }
  return i;
}

function linkText(model) {
  for (const el of model.elements) {
    const own = model.texts.filter((t) => t.tag === el.tag && t.line >= el.line && t.line <= el.line + 8 && !t.attr);
    if (!el.text && own.length) el.text = own.map((t) => t.text).join(" ").trim();
  }
}

function linkStyleRefs(source, model) {
  const sheets = new Map();
  for (const obj of model.styleObjects) {
    if (obj.origin !== "sheet") continue;
    for (const key of obj.keys ?? []) sheets.set(key, obj.properties);
  }
  for (const el of model.elements) {
    const style = el.attrs.find((a) => a.name === "style" && a.kind === "expr");
    if (!style) continue;
    const ref = /^\s*(?:styles|s)\.([A-Za-z_][\w]*)\s*$/.exec(style.value);
    if (!ref) continue;
    const props = sheets.get(ref[1]);
    if (props) el.boundStyle = props;
  }
  void source;
}

function collectImports(source, loc, model) {
  const re = /import\s+(type\s+)?([\s\S]*?)\s+from\s+["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(source))) {
    const clause = m[2];
    const names = [];
    const braced = /\{([^}]*)\}/.exec(clause);
    if (braced) names.push(...braced[1].split(",").map((p) => p.trim().split(/\s+as\s+/).pop()).filter(Boolean));
    const def = clause.replace(/\{[^}]*\}/, "").split(",")[0].trim();
    if (def && !def.startsWith("*")) names.push(def.replace(/\s+.*/, ""));
    model.imports.push({ names, from: m[3], line: loc(m.index).line, column: loc(m.index).column });
  }
}

function extractStyleSheets(source, loc, model) {
  const needle = "StyleSheet.create";
  let i = 0;
  while ((i = source.indexOf(needle, i)) !== -1) {
    if (i > 0 && /[\w$]/.test(source[i - 1])) { i += needle.length; continue; }
    let j = skipWs(source, i + needle.length);
    if (source[j] !== "(") { i += needle.length; continue; }
    j = skipWs(source, j + 1);
    if (source[j] !== "{") { i += needle.length; continue; }
    const obj = parseObject(source, j, loc);
    const keys = obj.props.filter((p) => p.kind === "object").map((p) => p.key);
    const groups = obj.props.filter((p) => p.kind === "object");
    if (groups.length === 0) {
      model.styleObjects.push({ origin: "sheet", line: loc(i).line, column: loc(i).column, keys: ["default"], properties: flattenProps(obj.props) });
    }
    for (const g of groups) {
      model.styleObjects.push({ origin: "sheet", line: g.line, column: g.column, keys: [g.key], properties: flattenProps(g.props ?? []) });
    }
    i = obj.end;
  }
}

export function parseObject(source, i, loc) {
  if (source[i] !== "{") return { end: i, props: [] };
  const props = [];
  i++;
  while (i < source.length) {
    i = skipWs(source, i);
    if (source[i] === "}" || i >= source.length) return { end: Math.min(source.length, i + 1), props };
    const keyAt = i;
    let key = "";
    if (source[i] === "'" || source[i] === '"') {
      const s = readString(source, i);
      key = s.value;
      i = s.end;
    } else {
      const m = /^[A-Za-z_$][\w$]*/.exec(source.slice(i));
      if (!m) { i++; continue; }
      key = m[0];
      i += key.length;
    }
    i = skipWs(source, i);
    if (source[i] !== ":") continue;
    i = skipWs(source, i + 1);
    const val = readValue(source, i, loc);
    props.push({ key, ...val, line: loc(keyAt).line, column: loc(keyAt).column });
    i = skipWs(source, val.end);
    if (source[i] === ",") i++;
  }
  return { end: i, props };
}

function readValue(source, i, loc) {
  if (i >= source.length) return { kind: "dynamic", value: null, raw: "", end: i, dynamic: true };
  const c = source[i];
  if (c === "'" || c === '"') {
    const s = readString(source, i);
    return { kind: "string", value: s.value, raw: s.value, end: s.end, dynamic: false };
  }
  if (c === "`") {
    const end = skipTemplate(source, i);
    return { kind: "string", value: source.slice(i, end), raw: source.slice(i, end), end, dynamic: source.slice(i, end).includes("${") };
  }
  if (c === "{") {
    const o = parseObject(source, i, loc);
    return { kind: "object", value: null, raw: source.slice(i, o.end), end: o.end, props: o.props, dynamic: false };
  }
  if (c === "[") {
    const items = [];
    let j = i + 1;
    while (j < source.length) {
      j = skipWs(source, j);
      if (source[j] === "]") return { kind: "array", value: null, raw: source.slice(i, j + 1), end: j + 1, items, dynamic: false };
      const v = readValue(source, j, loc);
      items.push(v);
      j = skipWs(source, v.end);
      if (source[j] === ",") j++;
      else if (source[j] !== "]") return { kind: "dynamic", value: null, raw: source.slice(i, j), end: j, dynamic: true, items };
    }
    return { kind: "array", value: null, raw: source.slice(i), end: source.length, items, dynamic: true };
  }
  if (c === "-" || c === "+" || (c >= "0" && c <= "9") || c === ".") {
    const m = /^[-+]?(?:\d+\.?\d*|\.\d+)/.exec(source.slice(i));
    if (m) return { kind: "number", value: Number(m[0]), raw: m[0], end: i + m[0].length, dynamic: false };
  }
  if (/[A-Za-z_$]/.test(c)) {
    const m = /^[A-Za-z_$][\w$.]*/.exec(source.slice(i));
    const word = m[0];
    const after = skipWs(source, i + word.length);
    if (source[after] === "(") {
      const end = findClose(source, after, "(", ")") + 1;
      return { kind: "call", value: word, raw: source.slice(i, end), end, dynamic: true };
    }
    return { kind: "ident", value: word, raw: word, end: i + word.length, dynamic: true };
  }
  return { kind: "dynamic", value: null, raw: "", end: i + 1, dynamic: true };
}

function flattenProps(props, acc = []) {
  for (const p of props) {
    if (p.kind === "object" && p.props) flattenProps(p.props, acc);
    else if (p.kind === "array" && p.items) {
      // Keep the array (fontVariant: ['tabular-nums']) and still flatten object items.
      acc.push(p);
      for (const item of p.items) if (item.props) flattenProps(item.props, acc);
    } else acc.push(p);
  }
  return acc;
}

function decode(text) {
  return text.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}
