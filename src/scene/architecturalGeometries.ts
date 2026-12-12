import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ArchetypeId } from '../types/gitterra';

export interface ArchetypeGeometrySet {
  primary: THREE.BufferGeometry;
  accent: THREE.BufferGeometry;
  edges: THREE.BufferGeometry;
}

/**
 * Normalize geometry to non-indexed with guaranteed position, normal, and uv attributes
 * so mergeGeometries never fails across mixed Three.js primitives and extrusions.
 */
function normalizeGeo(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  const posCount = geo.attributes.position.count;
  if (!geo.attributes.uv) {
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posCount * 2), 2));
  }
  // Remove any stray attributes (e.g., color, tangent) so all merged parts match
  for (const key of Object.keys(geo.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      geo.deleteAttribute(key);
    }
  }
  return geo;
}

function makeBox(
  w: number,
  h: number,
  d: number,
  x: number,
  yBottom: number,
  z: number
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, yBottom + h * 0.5, z);
  return normalizeGeo(g);
}

function makeCylinder(
  rTop: number,
  rBot: number,
  h: number,
  radialSegments: number,
  x: number,
  yBottom: number,
  z: number
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, radialSegments);
  g.translate(x, yBottom + h * 0.5, z);
  return normalizeGeo(g);
}

function makeChamferedPrism(
  w: number,
  d: number,
  h: number,
  chamfer: number,
  yBottom: number
): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const c = Math.min(chamfer, hw * 0.45, hd * 0.45);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hd);
  shape.lineTo(hw - c, -hd);
  shape.lineTo(hw, -hd + c);
  shape.lineTo(hw, hd - c);
  shape.lineTo(hw - c, hd);
  shape.lineTo(-hw + c, hd);
  shape.lineTo(-hw, hd - c);
  shape.lineTo(-hw, -hd + c);
  shape.closePath();

  const extrude = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1,
  });
  // ExtrudeGeometry extrudes along +Z; rotate -90 deg around X so it rises along +Y
  extrude.rotateX(-Math.PI / 2);
  extrude.translate(0, yBottom, 0);
  return normalizeGeo(extrude);
}

function mergeSafe(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge architectural geometry parts');
  }
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

/**
 * 1. TypeScript / JS: Stepped glass-and-concrete monoliths with recessed horizontal floor plates.
 */
function buildTsJsGeometry(): ArchetypeGeometrySet {
  const primaryParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];

  // Concrete podium base
  primaryParts.push(makeBox(1.0, 0.13, 1.0, 0, 0, 0));

  // Four structural corner pilasters framing the recessed glazing
  const pilW = 0.14;
  const pilOffset = 0.43;
  primaryParts.push(makeBox(pilW, 0.74, pilW, -pilOffset, 0.13, -pilOffset));
  primaryParts.push(makeBox(pilW, 0.74, pilW, pilOffset, 0.13, -pilOffset));
  primaryParts.push(makeBox(pilW, 0.74, pilW, -pilOffset, 0.13, pilOffset));
  primaryParts.push(makeBox(pilW, 0.74, pilW, pilOffset, 0.13, pilOffset));

  // Protruding horizontal concrete floor plates / sun-breaker louvers
  const plateHeights = [0.26, 0.41, 0.56, 0.71, 0.85];
  for (const y of plateHeights) {
    primaryParts.push(makeBox(0.96, 0.032, 0.96, 0, y, 0));
  }

  // Stepped upper mechanical parapet crown
  primaryParts.push(makeBox(0.76, 0.075, 0.76, 0, 0.882, 0));
  primaryParts.push(makeBox(0.46, 0.043, 0.46, -0.08, 0.957, -0.06));

  // Recessed glazed curtain-wall core + upper clerestory lantern
  accentParts.push(makeBox(0.8, 0.74, 0.8, 0, 0.13, 0));
  accentParts.push(makeBox(0.54, 0.055, 0.54, 0.07, 0.945, 0.07));

  const primary = mergeSafe(primaryParts);
  const accent = mergeSafe(accentParts);
  const edges = new THREE.EdgesGeometry(primary, 24);
  return { primary, accent, edges };
}

/**
 * 2. Rust / C / C++: Heavy chamfered brutalist towers with oxidized copper/bronze accents and buttresses.
 */
function buildRustCppGeometry(): ArchetypeGeometrySet {
  const primaryParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];

  // Heavy chamfered base fortress plinth
  primaryParts.push(makeChamferedPrism(1.0, 1.0, 0.16, 0.16, 0));

  // Main chamfered brutalist monolith shaft
  primaryParts.push(makeChamferedPrism(0.84, 0.84, 0.72, 0.15, 0.16));

  // Four monumental stepped buttresses clamping the lower flanks
  const bOff = 0.44;
  primaryParts.push(makeBox(0.16, 0.46, 0.24, -bOff, 0.14, 0));
  primaryParts.push(makeBox(0.16, 0.46, 0.24, bOff, 0.14, 0));
  primaryParts.push(makeBox(0.24, 0.46, 0.16, 0, 0.14, -bOff));
  primaryParts.push(makeBox(0.24, 0.46, 0.16, 0, 0.14, bOff));

  // Brutalist structural collar belt
  primaryParts.push(makeChamferedPrism(0.92, 0.92, 0.06, 0.15, 0.62));

  // Oxidized copper / bronze architectural crown & industrial flues
  accentParts.push(makeChamferedPrism(0.76, 0.76, 0.075, 0.13, 0.88));
  accentParts.push(makeBox(0.22, 0.065, 0.54, -0.14, 0.935, 0));
  accentParts.push(makeCylinder(0.08, 0.09, 0.1, 8, 0.18, 0.9, -0.1));
  // Vertical bronze facade reveal strips
  accentParts.push(makeBox(0.87, 0.52, 0.08, 0, 0.2, 0));
  accentParts.push(makeBox(0.08, 0.52, 0.87, 0, 0.2, 0));

  const primary = mergeSafe(primaryParts);
  const accent = mergeSafe(accentParts);
  const edges = new THREE.EdgesGeometry(primary, 24);
  return { primary, accent, edges };
}

/**
 * 3. CSS / SCSS: Slender lit utility spires and glowing antenna conduits.
 */
function buildCssScssGeometry(): ArchetypeGeometrySet {
  const primaryParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];

  // Tapered sculptural pedestal base
  primaryParts.push(makeBox(0.88, 0.12, 0.88, 0, 0, 0));
  primaryParts.push(makeChamferedPrism(0.68, 0.68, 0.16, 0.14, 0.12));

  // Structural telemetry rings along the spire mast
  primaryParts.push(makeBox(0.56, 0.036, 0.56, 0, 0.42, 0));
  primaryParts.push(makeBox(0.46, 0.036, 0.46, 0, 0.61, 0));
  primaryParts.push(makeBox(0.36, 0.036, 0.36, 0, 0.78, 0));

  // Twin slender architectural side-ribs
  primaryParts.push(makeBox(0.08, 0.62, 0.08, -0.22, 0.22, 0));
  primaryParts.push(makeBox(0.08, 0.62, 0.08, 0.22, 0.22, 0));

  // Glowing central vertical conduit core + needle antenna spire
  accentParts.push(makeBox(0.32, 0.66, 0.32, 0, 0.22, 0));
  accentParts.push(makeCylinder(0.035, 0.09, 0.16, 8, 0, 0.84, 0));

  const primary = mergeSafe(primaryParts);
  const accent = mergeSafe(accentParts);
  const edges = new THREE.EdgesGeometry(primary, 24);
  return { primary, accent, edges };
}

/**
 * 4. Python / Go / Java: Terraced modular civic blocks with rooftop vents.
 */
function buildPyGoJavaGeometry(): ArchetypeGeometrySet {
  const primaryParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];

  // Broad civic podium & lower colonnade block
  primaryParts.push(makeBox(1.0, 0.42, 1.0, 0, 0, 0));

  // Terraced mid-tier civic setback module (asymmetrical Swiss massing)
  primaryParts.push(makeBox(0.84, 0.3, 0.88, -0.05, 0.42, -0.03));

  // Upper cantilevered mezzanine volume
  primaryParts.push(makeBox(0.68, 0.18, 0.72, 0.06, 0.72, 0.04));

  // Recessed civic fenestration shadow bands
  accentParts.push(makeBox(1.02, 0.06, 0.86, 0, 0.24, 0));
  accentParts.push(makeBox(0.86, 0.06, 1.02, 0, 0.24, 0));

  // Arrayed rooftop HVAC vent louvers & mechanical penthouse
  accentParts.push(makeBox(0.24, 0.1, 0.18, -0.14, 0.9, -0.12));
  accentParts.push(makeBox(0.24, 0.1, 0.18, 0.16, 0.9, -0.12));
  accentParts.push(makeBox(0.46, 0.08, 0.16, 0.04, 0.9, 0.16));

  const primary = mergeSafe(primaryParts);
  const accent = mergeSafe(accentParts);
  const edges = new THREE.EdgesGeometry(primary, 24);
  return { primary, accent, edges };
}

/**
 * 5. Markdown / JSON / Config: Low-rise architectural plinths and courtyard slabs.
 */
function buildConfigMdGeometry(): ArchetypeGeometrySet {
  const primaryParts: THREE.BufferGeometry[] = [];
  const accentParts: THREE.BufferGeometry[] = [];

  // Base travertine slab
  primaryParts.push(makeBox(1.0, 0.36, 1.0, 0, 0, 0));

  // Four perimeter courtyard parapet walls enclosing a sunken central court
  primaryParts.push(makeBox(1.0, 0.36, 0.18, 0, 0.36, -0.41));
  primaryParts.push(makeBox(1.0, 0.36, 0.18, 0, 0.36, 0.41));
  primaryParts.push(makeBox(0.18, 0.36, 0.64, -0.41, 0.36, 0));
  primaryParts.push(makeBox(0.18, 0.36, 0.64, 0.41, 0.36, 0));

  // Cantilevered brutalist corner pavilion canopy
  primaryParts.push(makeBox(0.56, 0.28, 0.44, -0.22, 0.72, -0.28));

  // Sunken courtyard architectural inlay slab + skylight strip
  accentParts.push(makeBox(0.58, 0.12, 0.58, 0, 0.36, 0));
  accentParts.push(makeBox(0.32, 0.12, 0.14, 0.24, 0.72, 0.26));

  const primary = mergeSafe(primaryParts);
  const accent = mergeSafe(accentParts);
  const edges = new THREE.EdgesGeometry(primary, 24);
  return { primary, accent, edges };
}

export function createArchitecturalGeometryLibrary(): Record<
  ArchetypeId,
  ArchetypeGeometrySet
> {
  return {
    ts_js: buildTsJsGeometry(),
    rust_cpp: buildRustCppGeometry(),
    css_scss: buildCssScssGeometry(),
    py_go_java: buildPyGoJavaGeometry(),
    config_md: buildConfigMdGeometry(),
  };
}

export function disposeArchitecturalGeometryLibrary(
  lib: Record<ArchetypeId, ArchetypeGeometrySet>
): void {
  for (const key of Object.keys(lib) as ArchetypeId[]) {
    lib[key].primary.dispose();
    lib[key].accent.dispose();
    lib[key].edges.dispose();
  }
}
