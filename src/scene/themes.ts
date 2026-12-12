import * as THREE from 'three';
import type { AestheticMode, ArchetypeId } from '../types/gitterra';

export interface ArchetypeMaterialPalette {
  primaryColor: string;
  primaryRoughness: number;
  primaryMetalness: number;
  accentColor: string;
  accentEmissive: string;
  accentEmissiveIntensity: number;
  accentRoughness: number;
  accentMetalness: number;
}

export interface SceneThemeConfig {
  mode: AestheticMode;
  label: string;
  backgroundHex: string;
  fogHex: string;
  fogNear: number;
  fogFar: number;
  floorHex: string;
  districtPlinthPalette: string[];
  districtCurbHex: string;
  edgeLineHex: string;
  edgeLineOpacity: number;
  keyLightHex: string;
  keyLightIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  rimLightHex: string;
  rimLightIntensity: number;
  exposure: number;
  arcPrimaryHex: string;
  arcSecondaryHex: string;
  highlightHex: string;
  addedHighlightHex: string;
  modifiedHighlightHex: string;
  deletedHighlightHex: string;
  archetypes: Record<ArchetypeId, ArchetypeMaterialPalette>;
}

export const SCENE_THEMES: Record<AestheticMode, SceneThemeConfig> = {
  obsidian: {
    mode: 'obsidian',
    label: 'Obsidian Studio',
    backgroundHex: '#0A0B0E',
    fogHex: '#0A0B0E',
    fogNear: 120,
    fogFar: 235,
    floorHex: '#0A0B0E',
    districtPlinthPalette: ['#12151D', '#0F1219', '#161A24'],
    districtCurbHex: '#0B0D12',
    edgeLineHex: '#4E5A75',
    edgeLineOpacity: 0.36,
    keyLightHex: '#FFF1DE',
    keyLightIntensity: 2.32,
    hemiSkyHex: '#63799E',
    hemiGroundHex: '#0D0F15',
    hemiIntensity: 0.72,
    rimLightHex: '#7EB4FF',
    rimLightIntensity: 1.05,
    exposure: 1.04,
    arcPrimaryHex: '#E85D3F',
    arcSecondaryHex: '#38BDF8',
    highlightHex: '#E85D3F',
    addedHighlightHex: '#34D399',
    modifiedHighlightHex: '#F59E0B',
    deletedHighlightHex: '#F43F5E',
    archetypes: {
      ts_js: {
        primaryColor: '#E8EBF0',
        primaryRoughness: 0.72,
        primaryMetalness: 0.06,
        accentColor: '#3B7D96',
        accentEmissive: '#143D4F',
        accentEmissiveIntensity: 0.28,
        accentRoughness: 0.2,
        accentMetalness: 0.48,
      },
      rust_cpp: {
        primaryColor: '#C85A3D',
        primaryRoughness: 0.78,
        primaryMetalness: 0.12,
        accentColor: '#3E9B8C',
        accentEmissive: '#133D37',
        accentEmissiveIntensity: 0.18,
        accentRoughness: 0.3,
        accentMetalness: 0.68,
      },
      css_scss: {
        primaryColor: '#DDE2EA',
        primaryRoughness: 0.62,
        primaryMetalness: 0.16,
        accentColor: '#E85D3F',
        accentEmissive: '#E85D3F',
        accentEmissiveIntensity: 0.76,
        accentRoughness: 0.2,
        accentMetalness: 0.2,
      },
      py_go_java: {
        primaryColor: '#B8BFC9',
        primaryRoughness: 0.8,
        primaryMetalness: 0.06,
        accentColor: '#38404F',
        accentEmissive: '#12161F',
        accentEmissiveIntensity: 0.1,
        accentRoughness: 0.4,
        accentMetalness: 0.52,
      },
      config_md: {
        primaryColor: '#303644',
        primaryRoughness: 0.86,
        primaryMetalness: 0.1,
        accentColor: '#568078',
        accentEmissive: '#1B2D2A',
        accentEmissiveIntensity: 0.12,
        accentRoughness: 0.5,
        accentMetalness: 0.18,
      },
    },
  },

  gallery: {
    mode: 'gallery',
    label: 'Gallery Mist',
    backgroundHex: '#EEF0F3',
    fogHex: '#EEF0F3',
    fogNear: 125,
    fogFar: 250,
    floorHex: '#E8EBF0',
    districtPlinthPalette: ['#D7DCE4', '#CFD5DF', '#DFE3EA'],
    districtCurbHex: '#BEC5D0',
    edgeLineHex: '#465063',
    edgeLineOpacity: 0.24,
    keyLightHex: '#FFFFFF',
    keyLightIntensity: 2.25,
    hemiSkyHex: '#F0F4FA',
    hemiGroundHex: '#C2C9D4',
    hemiIntensity: 1.0,
    rimLightHex: '#DCE8F8',
    rimLightIntensity: 0.55,
    exposure: 1.04,
    arcPrimaryHex: '#E85D3F',
    arcSecondaryHex: '#2C6F8C',
    highlightHex: '#E85D3F',
    addedHighlightHex: '#1F8A68',
    modifiedHighlightHex: '#D97724',
    deletedHighlightHex: '#C23B3B',
    archetypes: {
      ts_js: {
        primaryColor: '#F4F6F9',
        primaryRoughness: 0.76,
        primaryMetalness: 0.05,
        accentColor: '#376F82',
        accentEmissive: '#163440',
        accentEmissiveIntensity: 0.14,
        accentRoughness: 0.22,
        accentMetalness: 0.44,
      },
      rust_cpp: {
        primaryColor: '#C85A3D',
        primaryRoughness: 0.82,
        primaryMetalness: 0.08,
        accentColor: '#398276',
        accentEmissive: '#143832',
        accentEmissiveIntensity: 0.12,
        accentRoughness: 0.34,
        accentMetalness: 0.64,
      },
      css_scss: {
        primaryColor: '#F6F8FB',
        primaryRoughness: 0.68,
        primaryMetalness: 0.08,
        accentColor: '#E85D3F',
        accentEmissive: '#D84E32',
        accentEmissiveIntensity: 0.58,
        accentRoughness: 0.2,
        accentMetalness: 0.18,
      },
      py_go_java: {
        primaryColor: '#C5CDD8',
        primaryRoughness: 0.82,
        primaryMetalness: 0.05,
        accentColor: '#424B59',
        accentEmissive: '#1B2029',
        accentEmissiveIntensity: 0.08,
        accentRoughness: 0.42,
        accentMetalness: 0.46,
      },
      config_md: {
        primaryColor: '#CCD3DD',
        primaryRoughness: 0.9,
        primaryMetalness: 0.02,
        accentColor: '#64857C',
        accentEmissive: '#263833',
        accentEmissiveIntensity: 0.06,
        accentRoughness: 0.55,
        accentMetalness: 0.1,
      },
    },
  },

  blueprint: {
    mode: 'blueprint',
    label: 'Cyber Blueprint',
    backgroundHex: '#07182E',
    fogHex: '#07182E',
    fogNear: 125,
    fogFar: 250,
    floorHex: '#091E3A',
    districtPlinthPalette: ['#0E2849', '#112E52', '#0C2341'],
    districtCurbHex: '#2563A8',
    edgeLineHex: '#93D5FF',
    edgeLineOpacity: 0.72,
    keyLightHex: '#CBE8FF',
    keyLightIntensity: 1.6,
    hemiSkyHex: '#3B82C4',
    hemiGroundHex: '#061224',
    hemiIntensity: 0.95,
    rimLightHex: '#38BDF8',
    rimLightIntensity: 0.62,
    exposure: 1.0,
    arcPrimaryHex: '#F59E0B',
    arcSecondaryHex: '#38BDF8',
    highlightHex: '#FBBF24',
    addedHighlightHex: '#34D399',
    modifiedHighlightHex: '#F59E0B',
    deletedHighlightHex: '#FB7185',
    archetypes: {
      ts_js: {
        primaryColor: '#133660',
        primaryRoughness: 0.66,
        primaryMetalness: 0.16,
        accentColor: '#38BDF8',
        accentEmissive: '#0284C7',
        accentEmissiveIntensity: 0.34,
        accentRoughness: 0.24,
        accentMetalness: 0.38,
      },
      rust_cpp: {
        primaryColor: '#193F6E',
        primaryRoughness: 0.68,
        primaryMetalness: 0.2,
        accentColor: '#F59E0B',
        accentEmissive: '#B45309',
        accentEmissiveIntensity: 0.38,
        accentRoughness: 0.3,
        accentMetalness: 0.52,
      },
      css_scss: {
        primaryColor: '#123359',
        primaryRoughness: 0.58,
        primaryMetalness: 0.18,
        accentColor: '#7DD3FC',
        accentEmissive: '#0EA5E9',
        accentEmissiveIntensity: 0.64,
        accentRoughness: 0.18,
        accentMetalness: 0.18,
      },
      py_go_java: {
        primaryColor: '#102F54',
        primaryRoughness: 0.72,
        primaryMetalness: 0.14,
        accentColor: '#93C5FD',
        accentEmissive: '#1D4ED8',
        accentEmissiveIntensity: 0.28,
        accentRoughness: 0.32,
        accentMetalness: 0.32,
      },
      config_md: {
        primaryColor: '#0E294A',
        primaryRoughness: 0.8,
        primaryMetalness: 0.1,
        accentColor: '#38BDF8',
        accentEmissive: '#0369A1',
        accentEmissiveIntensity: 0.2,
        accentRoughness: 0.42,
        accentMetalness: 0.18,
      },
    },
  },

  risograph: {
    mode: 'risograph',
    label: 'Swiss Risograph',
    backgroundHex: '#FBF8F1',
    fogHex: '#FBF8F1',
    fogNear: 155,
    fogFar: 290,
    floorHex: '#FBF8F1',
    districtPlinthPalette: ['#EFE8D8', '#E9E0CC', '#F3EDE0'],
    districtCurbHex: '#DDD3BE',
    edgeLineHex: '#2347A6',
    edgeLineOpacity: 0.58,
    keyLightHex: '#FFFDF9',
    keyLightIntensity: 2.65,
    hemiSkyHex: '#FAF7F0',
    hemiGroundHex: '#DFD6C5',
    hemiIntensity: 1.05,
    rimLightHex: '#FFF6EF',
    rimLightIntensity: 0.48,
    exposure: 1.08,
    arcPrimaryHex: '#D9462F',
    arcSecondaryHex: '#2347A6',
    highlightHex: '#D9462F',
    addedHighlightHex: '#2347A6',
    modifiedHighlightHex: '#D9462F',
    deletedHighlightHex: '#26262B',
    archetypes: {
      ts_js: {
        primaryColor: '#EAE4D6',
        primaryRoughness: 0.86,
        primaryMetalness: 0.02,
        accentColor: '#2954BF',
        accentEmissive: '#183688',
        accentEmissiveIntensity: 0.18,
        accentRoughness: 0.48,
        accentMetalness: 0.08,
      },
      rust_cpp: {
        primaryColor: '#DF4831',
        primaryRoughness: 0.82,
        primaryMetalness: 0.04,
        accentColor: '#3675B5',
        accentEmissive: '#1E467A',
        accentEmissiveIntensity: 0.15,
        accentRoughness: 0.52,
        accentMetalness: 0.12,
      },
      css_scss: {
        primaryColor: '#2B56C4',
        primaryRoughness: 0.78,
        primaryMetalness: 0.04,
        accentColor: '#E84D35',
        accentEmissive: '#C93822',
        accentEmissiveIntensity: 0.36,
        accentRoughness: 0.38,
        accentMetalness: 0.08,
      },
      py_go_java: {
        primaryColor: '#456EC7',
        primaryRoughness: 0.85,
        primaryMetalness: 0.02,
        accentColor: '#4B5668',
        accentEmissive: '#000000',
        accentEmissiveIntensity: 0,
        accentRoughness: 0.65,
        accentMetalness: 0.08,
      },
      config_md: {
        primaryColor: '#E5DEC9',
        primaryRoughness: 0.92,
        primaryMetalness: 0.0,
        accentColor: '#DC4B35',
        accentEmissive: '#000000',
        accentEmissiveIntensity: 0,
        accentRoughness: 0.75,
        accentMetalness: 0.04,
      },
    },
  },
};

/**
 * Procedural cast-concrete / architectural stone micro-grain bump texture (linear space).
 */
export function createConcreteBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < data.length; i += 4) {
    const grain = Math.floor(114 + rand() * 28);
    data[i] = grain;
    data[i + 1] = grain;
    data[i + 2] = grain;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Subtle architectural formwork horizontal seam lines
  ctx.strokeStyle = 'rgba(60, 60, 60, 0.22)';
  ctx.lineWidth = 1;
  for (let y = 32; y < size; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural architectural studio floor texture tailored to each aesthetic mode.
 */
export function createDraftingFloorTexture(
  mode: AestheticMode,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const theme = SCENE_THEMES[mode];
  ctx.fillStyle = theme.floorHex;
  ctx.fillRect(0, 0, size, size);

  if (mode === 'obsidian') {
    // Exact matte charcoal-obsidian void (#0A0B0E) with subtle radial studio glow (#161922) behind diorama
    const obsSize = 1024;
    canvas.width = obsSize;
    canvas.height = obsSize;
    ctx.fillStyle = '#0A0B0E';
    ctx.fillRect(0, 0, obsSize, obsSize);

    const cx = obsSize * 0.5;
    const cy = obsSize * 0.5;
    // On a 420x420 floor plane, radius 240px spans ~98 world units softly behind the diorama
    const grad = ctx.createRadialGradient(cx, cy, 16, cx, cy, 240);
    grad.addColorStop(0.0, '#161922');
    grad.addColorStop(0.38, '#12151C');
    grad.addColorStop(0.72, '#0D0F14');
    grad.addColorStop(1.0, '#0A0B0E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, obsSize, obsSize);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(1, 1);
    tex.anisotropy = Math.min(maxAnisotropy, 8);
    tex.needsUpdate = true;
    return tex;
  }

  if (mode === 'blueprint') {
    // Minor drafting sub-grid
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.09)';
    ctx.lineWidth = 1;
    const minorStep = 32;
    for (let i = 0; i <= size; i += minorStep) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }

    // Major blueprint grid lines
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.26)';
    ctx.lineWidth = 1.5;
    const majorStep = 128;
    for (let i = 0; i <= size; i += majorStep) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }

    // Drafting coordinate crosshairs at major intersections
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.58)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= size; x += majorStep) {
      for (let y = 0; y <= size; y += majorStep) {
        ctx.beginPath();
        ctx.moveTo(x - 7, y);
        ctx.lineTo(x + 7, y);
        ctx.moveTo(x, y - 7);
        ctx.lineTo(x, y + 7);
        ctx.stroke();
      }
    }
  } else if (mode === 'risograph') {
    // Keep Risograph paper ground pristine archival cream so shader paper gate produces zero background moiré
    ctx.fillStyle = '#FBF8F1';
    ctx.fillRect(0, 0, size, size);
  } else {
    // Gallery Mist: cool neutral slate drafting grid with strictly zero yellow/cream cast
    ctx.strokeStyle = 'rgba(70, 80, 99, 0.075)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(70, 80, 99, 0.18)';
    ctx.lineWidth = 1.25;
    for (let x = 0; x <= size; x += 128) {
      for (let y = 0; y <= size; y += 128) {
        ctx.beginPath();
        ctx.moveTo(x - 5, y);
        ctx.lineTo(x + 5, y);
        ctx.moveTo(x, y - 5);
        ctx.lineTo(x, y + 5);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}
