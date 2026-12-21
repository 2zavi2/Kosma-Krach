// ─────────────────────────────────────────────────────────────────────────────
// Bloom-Schutz gegen NaN/Inf (three.js r170, UnrealBloomPass)
//
// Der UnrealBloomPass filtert nicht-finite Werte (NaN/Inf) aus dem HDR-Puffer
// nicht heraus: Der Helligkeits-Hochpass reicht sie weiter, die separierbare
// Blur-Kette (5 Mip-Stufen, Kacheln 3..11) verschmiert sie und der additive
// Blend schreibt sie zurück in den Hauptpuffer. Nach dem Tone-Mapping wird
// daraus ein großer, hartkantiger SCHWARZER RECHECK (three.js #35923, Chromium
// #328681369). Ein einziges NaN-Pixel (z. B. pow(-1e-7, 2.6) in einem eigenen
// Shader auf Apple-GPUs) reicht dafür aus.
//
// hardenBloomPass() impft alle vier Bloom-Shader mit einem Filter, der NaN/Inf
// erkennt (GLSL-ES-3.0 isnan/isinf) und endliche Werte auf einen sinnvollen
// HDR-Bereich begrenzt. Damit kann ein fehlerhaftes Pixel höchstens sich selbst
// betreffen und sich nie mehr über den Bloom zu einem schwarzen Fleck aufblähen.
// ─────────────────────────────────────────────────────────────────────────────

export const BLOOM_SANITIZE_GLSL = `
float kkClean(float x) {
  if (isnan(x) || isinf(x)) return 0.0;   // NaN/Inf abfangen
  return clamp(x, 0.0, 60000.0);          // negative Werte und Ausreißer begrenzen
}
vec3 kkClean3(vec3 c) { return vec3(kkClean(c.r), kkClean(c.g), kkClean(c.b)); }
`;

/**
 * Patches every ShaderMaterial of an UnrealBloomPass in place, so that no
 * NaN/Inf value can enter or spread through the bloom mip chain.
 * Materials are compiled lazily on first render. If a pattern of the installed
 * three.js version is not found, the pass is NOT marked as hardened, so the
 * call can be retried (e.g. after a three.js update).
 */
export function hardenBloomPass(pass, onWarn = (msg) => console.warn(msg)) {
  if (!pass || pass.userData?.kkBloomHardened) return pass;
  let allOk = true;

  const patch = (mat, edits, name) => {
    if (!mat || typeof mat.fragmentShader !== 'string') { allOk = false; onWarn(`[bloomGuard] Material ${name} fehlt`); return; }
    let src = mat.fragmentShader;
    if (!src.includes('kkClean3')) {
      const anchor = src.lastIndexOf('#include');
      if (anchor >= 0) {
        const lineEnd = src.indexOf('\n', anchor);
        src = lineEnd >= 0
          ? src.slice(0, lineEnd + 1) + BLOOM_SANITIZE_GLSL + src.slice(lineEnd + 1)
          : src + '\n' + BLOOM_SANITIZE_GLSL;
      } else {
        src = BLOOM_SANITIZE_GLSL + src;
      }
    }
    for (const [from, to] of edits) {
      if (!src.includes(from)) { allOk = false; onWarn(`[bloomGuard] Muster in ${name} nicht gefunden: ${from}`); continue; }
      src = src.replace(from, to);
    }
    mat.fragmentShader = src;
    mat.needsUpdate = true;
  };

  // 1) Helligkeits-Hochpass: NaN aus der Szene neutralisieren, bevor Bloom entsteht.
  patch(pass.materialHighPassFilter, [[
    'gl_FragColor = mix( outputColor, texel, alpha );',
    'vec4 kkOut = mix( outputColor, texel, alpha ); gl_FragColor = vec4( kkClean3( kkOut.rgb ), 1.0 );',
  ]], 'highPass');

  // 2) Separierbarer Blur: jedes Zwischenergebnis jeder Mip-Stufe absichern.
  for (const m of pass.separableBlurMaterials || []) {
    patch(m, [[
      'gl_FragColor = vec4(diffuseSum/weightSum, 1.0);',
      'gl_FragColor = vec4( kkClean3( diffuseSum / max( weightSum, 1e-6 ) ), 1.0 );',
    ]], 'blur');
  }

  // 3) Komposite: Summe der Mip-Stufen absichern.
  patch(pass.compositeMaterial, [[
    'gl_FragColor = bloomStrength * (',
    'vec4 kkBloom = bloomStrength * (',
  ], [
    'texture2D(blurTexture5, vUv) );',
    'texture2D(blurTexture5, vUv) ); gl_FragColor = vec4( kkClean3( kkBloom.rgb ), 1.0 );',
  ]], 'composite');

  // 4) Additives Mischen auf den HDR-Frame: nie NaN in den Hauptpuffer schreiben.
  patch(pass.blendMaterial, [[
    'gl_FragColor = opacity * texel;',
    'vec4 kkTex = opacity * texel; gl_FragColor = vec4( kkClean3( kkTex.rgb ), kkClean( kkTex.a ) );',
  ]], 'blend');

  if (allOk) pass.userData = { ...(pass.userData || {}), kkBloomHardened: true };
  return pass;
}
