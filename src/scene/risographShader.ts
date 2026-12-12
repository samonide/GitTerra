import * as THREE from 'three';

/**
 * Custom Swiss Risograph Poster post-processing shader pass.
 * Performs archival tritone/quadtone ink separation (Vermilion, Cobalt, Warm Charcoal
 * over clean warm cream cotton paper), fine rotated halftone dot screening (~1.6x finer),
 * strict luminance/chroma paper gating so empty sky/backdrop never shows blue moiré,
 * lifted charcoal blacks, subtle dual-drum misregistration, and fine cotton paper grain.
 */
export const RisographShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1440, 900) },
    uPaperColor: { value: new THREE.Color('#F4EFE4') },
    uVermilionColor: { value: new THREE.Color('#D9462F') },
    uCobaltColor: { value: new THREE.Color('#2347A6') },
    uCharcoalColor: { value: new THREE.Color('#26262B') },
    uDotScale: { value: 1.95 },
    uGrainStrength: { value: 0.036 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform vec3 uPaperColor;
    uniform vec3 uVermilionColor;
    uniform vec3 uCobaltColor;
    uniform vec3 uCharcoalColor;
    uniform float uDotScale;
    uniform float uGrainStrength;

    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float rotatedHalftone(vec2 fragPx, float angle, float cellSize, float density) {
      float c = cos(angle);
      float s = sin(angle);
      vec2 rot = mat2(c, -s, s, c) * fragPx;
      vec2 cell = fract(rot / max(cellSize, 1.0)) - 0.5;
      float dist = length(cell);
      float radius = sqrt(clamp(density, 0.0, 1.0)) * 0.58;
      // Softened halftone dot edges for natural archival print screen
      return 1.0 - smoothstep(radius - 0.13, radius + 0.13, dist);
    }

    void main() {
      vec2 fragPx = vUv * uResolution;

      // Subtle printmaker drum misregistration offset
      vec2 misreg = vec2(0.85, -0.55) / max(uResolution, vec2(1.0));
      vec3 baseSample = texture2D(tDiffuse, vUv).rgb;
      vec3 warmSample = texture2D(tDiffuse, clamp(vUv + misreg, 0.001, 0.999)).rgb;
      vec3 coolSample = texture2D(tDiffuse, clamp(vUv - misreg * 0.85, 0.001, 0.999)).rgb;

      float luma = dot(baseSample, vec3(0.299, 0.587, 0.114));
      float baseMax = max(baseSample.r, max(baseSample.g, baseSample.b));
      float baseMin = min(baseSample.r, min(baseSample.g, baseSample.b));
      float chroma = baseMax - baseMin;

      // Strict paper gate: pure / near-white low-chroma background stays clean warm cream paper
      float paperInkGate = 1.0 - smoothstep(0.85, 0.935, luma) * (1.0 - smoothstep(0.04, 0.11, chroma));

      // Separate chromatic channels into Risograph ink drums, gated cleanly by chroma & paper mask
      float warmChroma = max(warmSample.r, max(warmSample.g, warmSample.b)) - min(warmSample.r, min(warmSample.g, warmSample.b));
      float coolChroma = max(coolSample.r, max(coolSample.g, coolSample.b)) - min(coolSample.r, min(coolSample.g, coolSample.b));

      // Warm reds/terracottas -> Vermilion drum
      float redRaw = (warmSample.r - max(warmSample.g, warmSample.b)) * 2.25;
      float redDominance = clamp(redRaw, 0.0, 1.0) * smoothstep(0.06, 0.16, warmChroma) * paperInkGate;

      // Cool blues/teals -> Cobalt drum
      float blueRaw = (coolSample.b - coolSample.r * 0.86) * 2.15;
      float blueDominance = clamp(blueRaw, 0.0, 1.0) * smoothstep(0.06, 0.16, coolChroma) * paperInkGate;

      // Shadow ink -> Warm charcoal drum (lifted so darks never crush to solid flat black)
      float shadowInk = smoothstep(0.56, 0.12, luma) * paperInkGate;

      float vermilionDensity = smoothstep(0.10, 0.72, redDominance + (1.0 - luma) * 0.08 * redDominance);
      float cobaltDensity = smoothstep(0.09, 0.72, blueDominance + (1.0 - luma) * 0.12 * blueDominance);
      // Reduce charcoal on vibrant colored roofs/facades so vermilion & cobalt midtones stay readable
      float charcoalDensity = smoothstep(0.22, 0.90, shadowInk * (1.0 - redDominance * 0.55 - blueDominance * 0.38));

      // Finer ~1.6x halftone dot screens with softened print contrast
      float hVermilion = mix(
        vermilionDensity,
        rotatedHalftone(fragPx, 0.262, uDotScale * 1.12, vermilionDensity),
        0.38
      );
      float hCobalt = mix(
        cobaltDensity,
        rotatedHalftone(fragPx, 0.785, uDotScale, cobaltDensity),
        0.40
      );
      float hCharcoal = mix(
        charcoalDensity,
        rotatedHalftone(fragPx, 1.309, uDotScale * 0.96, charcoalDensity),
        0.36
      );

      // Gentle tonal quantization for crisp Swiss printmaker ink steps
      hVermilion = clamp(floor(hVermilion * 5.0 + 0.35) / 5.0 * 0.35 + hVermilion * 0.65, 0.0, 1.0);
      hCobalt = clamp(floor(hCobalt * 5.0 + 0.35) / 5.0 * 0.35 + hCobalt * 0.65, 0.0, 1.0);

      // Overprint soy inks multiplicatively on warm archival cotton paper
      vec3 paper = uPaperColor;
      vec3 col = paper;
      col = mix(col, col * mix(vec3(1.0), uCobaltColor / max(paper, vec3(0.01)), 0.92), clamp(hCobalt * 0.90, 0.0, 1.0));
      col = mix(col, col * mix(vec3(1.0), uVermilionColor / max(paper, vec3(0.01)), 0.94), clamp(hVermilion * 0.92, 0.0, 1.0));
      // Cap charcoal ink deposit at 0.84 so dark tones stay warm charcoal (#26262B) with visible form
      col = mix(col, uCharcoalColor, clamp(hCharcoal * 0.84, 0.0, 0.84));

      // Fine cotton paper grain + subtle organic paper speckle (works on empty cream backdrop too)
      float fineGrain = (hash21(floor(fragPx * 1.1)) - 0.5) * uGrainStrength;
      float microSpeckle = step(0.9965, hash21(floor(fragPx * 0.7) + 17.3)) * -0.045;
      col += vec3(fineGrain * 0.95 + microSpeckle, fineGrain * 0.90 + microSpeckle, fineGrain * 0.78 + microSpeckle);

      // Keep lifted floor so blacks never crush below warm charcoal
      col = max(col, uCharcoalColor * 0.96);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};
