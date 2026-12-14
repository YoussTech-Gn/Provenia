// One positive sample per catalog rule. Expected ids are the rule under test; the sample is the input.
import { verifiedStack } from "../../skills/provenia/scripts/lib/lint/engine.mjs";

const web = { platforms: ["web"], rtl: true, tier: "lite", stack: verifiedStack({ kind: "web-static", system: "other" }) };
const rn = { platforms: ["rn"], rtl: true, tier: "lite", stack: verifiedStack({ swap: "on", newArch: false, ui: "light" }), darkTokens: true };
const rn5 = { platforms: ["rn"], rtl: true, tier: "lite", stack: verifiedStack({ nativewind: "5.0.0-rc.2", major: 5, swap: "on", newArch: null }), darkTokens: true };

function one(file, source, opts = web) {
  return { files: [{ path: file, source }], opts };
}

const CASES = {
  "token-hardcoded-color": one("a.css", "a{color:#123456}"),
  "token-hardcoded-length": one("a.css", "a{margin:16px}"),
  "token-hardcoded-duration": one("a.css", "a{transition-duration:150ms}"),
  "token-hardcoded-easing": one("a.css", "a{transition-timing-function:cubic-bezier(0.2,0,0,1)}"),
  "token-tailwind-arbitrary": one("a.html", '<div class="p-[13px]"></div>'),
  "token-inline-style": one("a.html", '<div style="color:#123456"></div>'),
  "token-unknown-var": one("a.css", "a{color:var(--missing)}"),
  "token-parity": {
    files: [
      { path: "tokens.css", source: ":root{--ink:#111111;}" },
      { path: "tokens.json", source: '{"ink":"#222222"}' },
    ],
    opts: web,
  },
  "token-nearest": one("a.css", "a{color:#112234}", { ...web, tokens: [{ name: "ink", value: "#112233", file: "tokens.css", kind: "color" }] }),
  "opt-tabular-nums-missing": one("a.html", "<span>$12.00</span>"),
  "opt-dark-elevation-flat": one("a.css", ".dark{--surface:#111111;--surface-elevated:#0a0a0a}"),
  "opt-concentric-radius-drift": one("a.html", "<div style=\"border-radius:24px;padding:8px\"><div style=\"border-radius:20px\"></div></div>"),
  "opt-heading-wrap-balance": one("a.html", "<h1 style=\"font-size:2rem\">Title</h1>"),
  "rtl-physical-margin-padding": one("a.css", "a{margin-left:1px}"),
  "rtl-physical-border": one("a.css", "a{border-left-width:1px}"),
  "rtl-physical-radius": one("a.css", "a{border-top-left-radius:4px}"),
  "rtl-text-align-physical": one("a.css", "a{text-align:left}"),
  "rtl-float-physical": one("a.css", "a{float:left}"),
  "rtl-physical-inset": one("a.css", "a{left:8px}"),
  "rtl-tailwind-physical": one("a.html", '<div class="ml-4"></div>'),
  "rtl-translate-unmirrored": one("a.css", "a{transform:translateX(8px)}"),
  "rtl-missing-dir": one("a.html", "<html lang=\"ar\"><body>مرحبا</body></html>"),
  "rtl-arabic-letter-spacing": one("a.html", '<p style="letter-spacing:0.08em">مرحبا</p>'),
  "rtl-arabic-article-latin": one("a.html", "<p>الـ Apple</p>"),
  "rtl-mixed-digits": one("a.html", "<p>12 و ١٢</p>"),
  "rtl-tatweel": one("a.html", "<p>مرحـبا</p>"),
  "rtl-bidi-unisolated": one("a.html", "<p>مرحبا, hello</p>"),
  "rtl-latin-punct": one("a.html", "<p>مرحبا?</p>"),
  "slop-gradient-text": one("a.css", "h{background-image:linear-gradient(#000,#fff);-webkit-background-clip:text}"),
  "slop-hard-offset-shadow": one("a.css", "a{box-shadow:4px 4px 0 #111}"),
  "slop-glow-halo": one("a.css", "a{box-shadow:0 0 40px #7c3aed}"),
  "slop-colored-side-bar": one("a.css", "a{border-left:4px solid #7c3aed}"),
  "slop-tracked-uppercase-kicker": one("a.css", "a{letter-spacing:0.2em;text-transform:uppercase}"),
  "slop-glued-arrow": one("a.html", "<p>Continue→</p>"),
  "slop-middle-dot-metadata": one("a.html", "<p>Design · 2024</p>"),
  "slop-emoji-icons": one("a.html", "<button>🚀</button>"),
  "slop-purple-blue-gradient": one("a.css", "a{background-image:linear-gradient(#7c3aed,#2563eb)}"),
  "slop-placeholder-proof": one("a.html", "<p>Lorem</p>"),
  "copy-filler": one("a.html", "<p>a seamless product</p>"),
  "a11y-outline-removed": one("a.css", "button:focus{outline:none}"),
  "a11y-viewport-zoom-blocked": one("a.html", '<meta name="viewport" content="width=device-width, maximum-scale=1">'),
  "a11y-paste-blocked": one("a.html", '<input onpaste="event.preventDefault()">'),
  "a11y-img-alt-missing": one("a.html", "<img src=\"x\">"),
  "a11y-icon-button-name": one("a.html", "<button><svg></svg></button>"),
  "motion-transition-all": one("a.css", "a{transition:all 150ms}"),
  "motion-scale-zero": one("a.css", "@keyframes pop{from{transform:scale(0)}to{transform:scale(1)}}"),
  "motion-reduced-missing": one("a.css", "a{animation:pop 1s}@keyframes pop{from{opacity:0}to{opacity:1}}"),
  "motion-hover-unguarded": one("a.css", "a:hover{transform:scale(1.1)}"),
  "rtl-rn-physical": one("A.tsx", "import {StyleSheet,View} from \"react-native\";\nconst s=StyleSheet.create({b:{marginLeft:8}});\nexport function S(){return <View style={s.b}/>}", rn),
  "rtl-rn-text-align-physical": one("A.tsx", "import {StyleSheet,Text} from \"react-native\";\nconst s=StyleSheet.create({t:{textAlign:\"left\"}});\nexport function S(){return <Text style={s.t}>مرحبا</Text>}", rn),
  "rtl-rn-directional-icon": one("A.tsx", "export function S(){return <ChevronRight/>}", rn),
  "rtl-rn-force-in-prod": one("A.tsx", "export function S(){I18nManager.forceRTL(true)}", rn),
  "rtl-rn-supports-false": one("app.json", '{ "expo": { "plugins": [["expo-localization", { "supportsRTL": false }]] } }', rn),
  "rtl-rn-fontweight-custom-family": one("A.tsx", "import {StyleSheet,Text} from \"react-native\";\nconst s=StyleSheet.create({t:{fontFamily:\"Cairo\",fontWeight:\"700\"}});\nexport function S(){return <Text style={s.t}>مرحبا</Text>}", rn),
  "rtl-rn-font-gate": one("A.tsx", "export function S(){ useFonts({ Cairo }); return null }", rn),
  "nw-physical-class": one("A.tsx", "export function S(){return <View className=\"ml-4\"/>}", rn),
  "nw-text-start-unsupported": one("A.tsx", "export function S(){return <Text className=\"text-start\">مرحبا</Text>}", rn),
  "nw-text-align-physical": one("A.tsx", "export function S(){return <Text className=\"text-left\">مرحبا</Text>}", rn),
  "nw-rtl-variant-native": one("A.tsx", "export function S(){return <View className=\"rtl:flex-row\"/>}", rn),
  "nw-start-end-inset-newarch": one("A.tsx", "export function S(){return <View className=\"start-2\"/>}", rn),
  "nw-border-inline-physical-v4": one("A.tsx", "export function S(){return <View className=\"border-s-2\"/>}", rn),
  "nw-native-rejected-utility": one("A.tsx", "export function S(){return <View className=\"w-fit order-1\"/>}", rn5),
  "nw-color-no-dark-pair": one("A.tsx", "export function S(){return <View className=\"bg-white\"/>}", rn),
  "nw-config-mismatch": one("A.tsx", "export function S(){return null}", { ...rn, stack: verifiedStack({ configMismatch: "v4 project uses the v5 spelling" }) }),
  "mobile-touchable-legacy": one("A.tsx", "export function S(){return <TouchableOpacity/>}", rn),
  "mobile-safearea-rn-import": one("A.tsx", "import { SafeAreaView } from \"react-native\";\nexport function S(){return null}", rn),
  "mobile-safearea-magic-padding": one("A.tsx", "export function Screen(){return <View style={{paddingTop:44}}/>}", rn),
  "mobile-absolute-no-inset": one("A.tsx", "export function S(){return <View className=\"absolute bottom-0\"/>}", rn),
  "mobile-font-scaling-disabled": one("A.tsx", "export function S(){return <Text allowFontScaling={false}>مرحبا</Text>}", rn),
  "mobile-fixed-height-text": one("A.tsx", "export function S(){return <View className=\"h-10\"><Text>مرحبا</Text></View>}", rn),
  "mobile-touch-target-static": one("A.tsx", "export function S(){return <Pressable className=\"w-8 h-8\"><Text>ا</Text></Pressable>}", rn),
  "mobile-pressable-no-name": one("A.tsx", "export function S(){return <Pressable><Image/></Pressable>}", rn),
  "mobile-keyboard-unmanaged": one("A.tsx", "export function S(){return <TextInput/>}", rn),
  "mobile-alert-routine": one("A.tsx", "export function S(){Alert.alert(\"تم\")}", rn),
  "mobile-legacy-shadow": one("A.tsx", "import {StyleSheet} from \"react-native\";\nconst s=StyleSheet.create({c:{shadowColor:\"#000\"}});", rn),
  "mobile-second-styling-system": one("A.tsx", "import {View} from \"react-native\";\nimport x from \"styled-components/native\";\nexport function S(){return <View className=\"ms-4\"/>}", rn),
  "mobile-config-ui-style": one("A.tsx", "export function S(){return null}", rn),
  "mobile-tell-custom-header": one("A.tsx", "export function S(){ const o={headerShown:false}; return <Text>العنوان</Text> }", rn),
  "mobile-tell-wireframe-borders": one("A.tsx", "import {StyleSheet} from \"react-native\";\nconst s=StyleSheet.create({a:{borderWidth:1,borderColor:\"#dddddd\"},b:{borderWidth:1,borderColor:\"#eeeeee\"},c:{borderWidth:1,borderColor:\"#cccccc\"},d:{borderWidth:1,borderColor:\"#e5e7eb\"},e:{borderWidth:1,borderColor:\"#d1d5db\"},f:{borderWidth:1,borderColor:\"#f3f4f6\"},g:{borderWidth:1,borderColor:\"#e5e5e5\"},h:{borderWidth:1,borderColor:\"#dddddd\"}});", rn),
  "mobile-tell-uniform-padding": one("A.tsx", "import {StyleSheet} from \"react-native\";\nconst s=StyleSheet.create({a:{padding:16},b:{padding:16},c:{margin:16},d:{gap:16},e:{padding:16}});", rn),
  "mobile-tell-uniform-press-scale": one("A.tsx", "export function S(){return <View><Pressable className=\"active:scale-95\"/><Pressable className=\"active:scale-95\"/></View>}", rn),
  "mobile-tell-entrance-everywhere": one("A.tsx", "export function S(){return <View><FlatList entering={FadeIn}/><FlatList entering={FadeIn}/></View>}", rn),
  "mobile-continuous-corners": one("A.tsx", "import {StyleSheet,View} from \"react-native\";\nconst s=StyleSheet.create({c:{borderRadius:20}});\nexport function S(){return <View style={s.c}/>}", rn),
};

export function casesFor(id) {
  const found = CASES[id];
  if (!found) throw new Error(`no lint sample for ${id}`);
  return found;
}

export function ids() {
  return Object.keys(CASES);
}
