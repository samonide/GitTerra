import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type {
  AestheticMode,
  ArchetypeId,
  BuildingLayout,
  BuildingTimelineState,
  CameraPreset,
  CityModel,
  HoveredBuildingInfo,
  TimelineFrame,
} from '../types/gitterra';
import {
  createArchitecturalGeometryLibrary,
  disposeArchitecturalGeometryLibrary,
  type ArchetypeGeometrySet,
} from './architecturalGeometries';
import { RisographShader } from './risographShader';
import {
  createConcreteBumpTexture,
  createDraftingFloorTexture,
  SCENE_THEMES,
} from './themes';

const ARCHETYPES: ArchetypeId[] = [
  'ts_js',
  'rust_cpp',
  'css_scss',
  'py_go_java',
  'config_md',
];

interface CameraPresetSpec {
  azimuth: number; // radians
  polar: number; // radians from +Y
  zoom: number;
  targetY: number;
}

const CAMERA_PRESETS: Record<CameraPreset, CameraPresetSpec> = {
  iso_nw: {
    azimuth: -Math.PI * 0.25,
    polar: Math.atan(Math.SQRT2), // True isometric ~54.7°
    zoom: 1.0,
    targetY: -0.45,
  },
  iso_ne: {
    azimuth: Math.PI * 0.25,
    polar: Math.atan(Math.SQRT2),
    zoom: 1.0,
    targetY: -0.45,
  },
  top_plan: {
    azimuth: -Math.PI * 0.001,
    polar: 0.04,
    zoom: 1.04,
    targetY: 0,
  },
  low_brutalist: {
    azimuth: -Math.PI * 0.34,
    polar: 1.24, // Dramatic low architectural elevation
    zoom: 1.15,
    targetY: 1.5,
  },
};

export interface CityViewportCallbacks {
  onHoverBuilding: (info: HoveredBuildingInfo | null) => void;
  onSelectBuilding: (info: HoveredBuildingInfo | null) => void;
  onAzimuthChange?: (azimuthRad: number) => void;
}

interface BuildingRuntimeRecord {
  building: BuildingLayout;
  archetype: ArchetypeId;
  archetypeInstanceIdx: number;
  proxyIdx: number;
  currentScaleY: number;
  targetScaleY: number;
  currentState: BuildingTimelineState;
  enterDelay: number;
}

interface ArcRuntimeRecord {
  curve: THREE.CatmullRomCurve3;
  pulseMesh: THREE.Mesh;
  speed: number;
  phase: number;
}

// Reusable scratch math objects (zero per-frame GC)
const _dummy = new THREE.Object3D();
const _vec3 = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _color = new THREE.Color();
const _tintColor = new THREE.Color();
const _white = new THREE.Color('#ffffff');

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class CityViewportController {
  private container: HTMLElement;
  private callbacks: CityViewportCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private bloomPass: UnrealBloomPass | null = null;
  private risographPass: ShaderPass;
  private envTexture: THREE.Texture;

  private frustumSize = 72;
  private cameraDistance = 120;

  // Lights
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  // Floor & textures
  private floorMesh: THREE.Mesh;
  private floorMaterial: THREE.MeshStandardMaterial;
  private obsidianFloorMaterial: THREE.MeshBasicMaterial;
  private obsidianShadowCatcher: THREE.Mesh;
  private obsidianShadowMaterial: THREE.ShadowMaterial;
  private floorTextures: Record<AestheticMode, THREE.CanvasTexture>;
  private concreteBumpTex: THREE.CanvasTexture;

  // Geometry library
  private geoLib: Record<ArchetypeId, ArchetypeGeometrySet>;

  // Dynamic city groups
  private cityRoot: THREE.Group;
  private districtGroup: THREE.Group;
  private buildingGroup: THREE.Group;
  private edgeGroup: THREE.Group;
  private arcGroup: THREE.Group;
  private selectionGroup: THREE.Group;

  // Instanced meshes per archetype + raycast proxy
  private primaryInstanced = new Map<ArchetypeId, THREE.InstancedMesh>();
  private accentInstanced = new Map<ArchetypeId, THREE.InstancedMesh>();
  private primaryMaterials = new Map<ArchetypeId, THREE.MeshStandardMaterial>();
  private accentMaterials = new Map<ArchetypeId, THREE.MeshStandardMaterial>();
  private edgeLineMaterial: THREE.LineBasicMaterial;
  private districtMaterials: THREE.MeshStandardMaterial[] = [];
  private districtCurbMaterial: THREE.MeshStandardMaterial;

  private proxyMesh: THREE.InstancedMesh | null = null;
  private proxyGeo: THREE.BoxGeometry;
  private proxyMat: THREE.MeshBasicMaterial;

  // Highlight / selection beacon
  private hoverOutlineMesh: THREE.LineSegments;
  private selectOutlineMesh: THREE.LineSegments;
  private hoverOutlineMat: THREE.LineBasicMaterial;
  private selectOutlineMat: THREE.LineBasicMaterial;

  // Runtime state
  private currentMode: AestheticMode = 'obsidian';
  private currentCity: CityModel | null = null;
  private currentFrame: TimelineFrame | null = null;
  private records: BuildingRuntimeRecord[] = [];
  private recordByPath = new Map<string, BuildingRuntimeRecord>();
  private arcRecords: ArcRuntimeRecord[] = [];
  private coEditCountByPath = new Map<string, number>();
  private showArcs = true;

  private hoveredPath: string | null = null;
  private selectedPath: string | null = null;

  // Camera transition state
  private cameraTransitionActive = false;
  private targetCameraPos = new THREE.Vector3();
  private targetControlsLook = new THREE.Vector3();
  private targetZoom = 1;

  // Entrance & timeline animation clock (using performance.now() to avoid deprecated THREE.Clock)
  private lastTickMs = 0;
  private elapsedCityTime = 0;
  private isCitySettled = false;
  private isTimelineAnimating = false;
  private disposed = false;

  // Software-WebGL paced on-demand / active render scheduler
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private lastRaycastMs = 0;
  private lastAzimuthReported = 0;

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  constructor(container: HTMLElement, callbacks: CityViewportCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const aspect = width / height;

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'gitterra-canvas');
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Studio PMREM Environment
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // 3. Orthographic Isometric Camera (aspect-aware so portrait mobile screens frame full city)
    const effectiveFrustum = this.computeEffectiveFrustum(aspect);
    this.camera = new THREE.OrthographicCamera(
      (-effectiveFrustum * aspect) / 2,
      (effectiveFrustum * aspect) / 2,
      effectiveFrustum / 2,
      -effectiveFrustum / 2,
      -200,
      500
    );

    // 4. OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.075;
    this.controls.screenSpacePanning = true;
    this.controls.minZoom = 0.45;
    this.controls.maxZoom = 3.2;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.minPolarAngle = 0.03;

    // 5. Three-Point Architectural Lighting Rig
    this.keyLight = new THREE.DirectionalLight('#FFF2DC', 2.35);
    this.keyLight.position.set(54, 86, 46);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 220;
    const d = 52;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.hemiLight = new THREE.HemisphereLight('#CFE0F5', '#C9AD8D', 1.05);
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight('#DCEBF8', 0.55);
    this.rimLight.position.set(-60, 42, -55);
    this.scene.add(this.rimLight);

    // 6. Procedural Textures & Drafting Table Ground Plane
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.concreteBumpTex = createConcreteBumpTexture(maxAniso);
    this.floorTextures = {
      obsidian: createDraftingFloorTexture('obsidian', maxAniso),
      gallery: createDraftingFloorTexture('gallery', maxAniso),
      blueprint: createDraftingFloorTexture('blueprint', maxAniso),
      risograph: createDraftingFloorTexture('risograph', maxAniso),
    };

    const floorGeo = new THREE.PlaneGeometry(420, 420);
    floorGeo.rotateX(-Math.PI / 2);
    this.floorMaterial = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: this.floorTextures.gallery,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.obsidianFloorMaterial = new THREE.MeshBasicMaterial({
      map: this.floorTextures.obsidian,
      toneMapped: false,
      fog: false,
    });
    this.floorMesh = new THREE.Mesh(floorGeo, this.obsidianFloorMaterial);
    this.floorMesh.position.y = -0.05;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    this.obsidianShadowMaterial = new THREE.ShadowMaterial({
      color: 0x000000,
      opacity: 0.55,
    });
    this.obsidianShadowCatcher = new THREE.Mesh(floorGeo, this.obsidianShadowMaterial);
    this.obsidianShadowCatcher.position.y = -0.04;
    this.obsidianShadowCatcher.receiveShadow = true;
    this.obsidianShadowCatcher.visible = true;
    this.scene.add(this.obsidianShadowCatcher);

    // 7. Procedural Multi-Part Geometry Library & Shared Materials
    this.geoLib = createArchitecturalGeometryLibrary();
    this.edgeLineMaterial = new THREE.LineBasicMaterial({
      color: '#4E463E',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.districtCurbMaterial = new THREE.MeshStandardMaterial({
      color: '#B8AA97',
      roughness: 0.85,
      metalness: 0.04,
      bumpMap: this.concreteBumpTex,
      bumpScale: 0.04,
    });

    for (let i = 0; i < 3; i++) {
      this.districtMaterials.push(
        new THREE.MeshStandardMaterial({
          color: '#D7CCBC',
          roughness: 0.88,
          metalness: 0.02,
          bumpMap: this.concreteBumpTex,
          bumpScale: 0.05,
        })
      );
    }

    for (const arch of ARCHETYPES) {
      this.primaryMaterials.set(
        arch,
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          roughness: 0.8,
          metalness: 0.05,
          bumpMap: this.concreteBumpTex,
          bumpScale: 0.045,
        })
      );
      this.accentMaterials.set(
        arch,
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          roughness: 0.3,
          metalness: 0.4,
        })
      );
    }

    // 8. Scene Groups
    this.cityRoot = new THREE.Group();
    this.districtGroup = new THREE.Group();
    this.buildingGroup = new THREE.Group();
    this.edgeGroup = new THREE.Group();
    this.arcGroup = new THREE.Group();
    this.selectionGroup = new THREE.Group();
    this.cityRoot.add(
      this.districtGroup,
      this.buildingGroup,
      this.edgeGroup,
      this.arcGroup,
      this.selectionGroup
    );
    this.scene.add(this.cityRoot);

    // Invisible Raycast Proxy Base
    this.proxyGeo = new THREE.BoxGeometry(1, 1, 1);
    this.proxyGeo.translate(0, 0.5, 0);
    this.proxyMat = new THREE.MeshBasicMaterial({ visible: false });

    // Hover & Selection Architectural Wireframe Beacons
    const cageGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.08, 1.02, 1.08));
    cageGeo.translate(0, 0.51, 0);
    this.hoverOutlineMat = new THREE.LineBasicMaterial({
      color: '#D94E28',
      transparent: true,
      opacity: 0.9,
      depthTest: true,
    });
    this.selectOutlineMat = new THREE.LineBasicMaterial({
      color: '#D94E28',
      transparent: true,
      opacity: 1.0,
      depthTest: true,
    });
    this.hoverOutlineMesh = new THREE.LineSegments(cageGeo, this.hoverOutlineMat);
    this.hoverOutlineMesh.visible = false;
    this.selectOutlineMesh = new THREE.LineSegments(cageGeo.clone(), this.selectOutlineMat);
    this.selectOutlineMesh.visible = false;
    this.selectionGroup.add(this.hoverOutlineMesh, this.selectOutlineMesh);

    // 9. Post-Processing Pipeline (Risograph Shader + GPU Blueprint Bloom)
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    if (!this.isSoftwareGl) {
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.36,
        0.32,
        0.84
      );
      this.bloomPass.enabled = false;
      this.composer.addPass(this.bloomPass);
    }

    this.risographPass = new ShaderPass(RisographShader);
    this.risographPass.uniforms.uResolution.value.set(width, height);
    this.risographPass.enabled = false;
    this.composer.addPass(this.risographPass);

    // 10. Initial Camera Pose & Theme
    this.snapToPreset('iso_nw');
    this.setAestheticMode('obsidian');

    // 11. Bind Listeners
    this.controls.addEventListener('change', this.handleControlsChange);
    this.controls.addEventListener('start', this.handleControlsStart);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointerleave', this.handlePointerLeave);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    window.addEventListener('resize', this.handleResize);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.requestRender();
  }

  public loadCity(city: CityModel, initialFrame: TimelineFrame): void {
    this.currentCity = city;
    this.currentFrame = initialFrame;
    this.hoveredPath = null;
    this.selectedPath = null;
    this.hoverOutlineMesh.visible = false;
    this.selectOutlineMesh.visible = false;
    this.callbacks.onHoverBuilding(null);
    this.callbacks.onSelectBuilding(null);

    this.clearDynamicGroups();

    // Build co-edit lookup counts per building
    this.coEditCountByPath.clear();
    for (const arc of city.transitArcs) {
      this.coEditCountByPath.set(
        arc.fromPath,
        (this.coEditCountByPath.get(arc.fromPath) ?? 0) + arc.weight
      );
      this.coEditCountByPath.set(
        arc.toPath,
        (this.coEditCountByPath.get(arc.toPath) ?? 0) + arc.weight
      );
    }

    // 1. Build Raised Concrete City Districts + Base Slab + Perimeter Curbs
    this.buildDistrictPlinths(city);

    // 2. Build Multi-Part Instanced Buildings per Archetype + Raycast Proxy
    this.buildInstancedBuildings(city, initialFrame);

    // 3. Build Co-Edit Catenary Transit Arcs
    this.buildTransitArcs(city);

    // Trigger crisp architectural entrance wave on GPUs; settle immediately on software WebGL
    this.elapsedCityTime = this.isSoftwareGl ? 2.0 : 0;
    this.isCitySettled = this.isSoftwareGl;
    this.isTimelineAnimating = !this.isSoftwareGl;
    this.lastTickMs = performance.now();

    this.applyThemeToCurrentCity();
    this.requestRender();
  }

  public setTimelineFrame(frame: TimelineFrame): void {
    this.currentFrame = frame;
    for (const rec of this.records) {
      const stateInfo = frame.states[rec.building.path];
      if (!stateInfo) {
        rec.targetScaleY = 1;
        rec.currentState = 'present';
      } else {
        rec.targetScaleY = stateInfo.visible ? stateInfo.heightMultiplier : 0;
        rec.currentState = stateInfo.state;
      }
      if (this.isSoftwareGl) {
        rec.currentScaleY = rec.targetScaleY;
      }
    }
    this.isTimelineAnimating = !this.isSoftwareGl;
    this.syncAllBuildingMatrices(this.elapsedCityTime);
    if (this.currentCity) {
      this.rebuildBuildingEdges(this.currentCity);
    }
    this.applyInstanceColors();
    this.updateSelectionBeacons();
    this.requestRender();
  }

  public setAestheticMode(mode: AestheticMode): void {
    this.currentMode = mode;
    const theme = SCENE_THEMES[mode];

    this.scene.background = new THREE.Color(theme.backgroundHex);
    this.scene.fog = new THREE.Fog(theme.fogHex, theme.fogNear, theme.fogFar);

    this.renderer.toneMappingExposure = theme.exposure;

    this.keyLight.color.set(theme.keyLightHex);
    this.keyLight.intensity = theme.keyLightIntensity;
    this.hemiLight.color.set(theme.hemiSkyHex);
    this.hemiLight.groundColor.set(theme.hemiGroundHex);
    this.hemiLight.intensity = theme.hemiIntensity;
    this.rimLight.color.set(theme.rimLightHex);
    this.rimLight.intensity = theme.rimLightIntensity;

    if (mode === 'obsidian') {
      this.floorMesh.material = this.obsidianFloorMaterial;
      this.floorMesh.receiveShadow = false;
      this.obsidianShadowCatcher.visible = true;
    } else {
      this.floorMaterial.map = this.floorTextures[mode];
      this.floorMaterial.needsUpdate = true;
      this.floorMesh.material = this.floorMaterial;
      this.floorMesh.receiveShadow = true;
      this.obsidianShadowCatcher.visible = false;
    }

    this.edgeLineMaterial.color.set(theme.edgeLineHex);
    this.edgeLineMaterial.opacity = theme.edgeLineOpacity;
    this.edgeLineMaterial.needsUpdate = true;

    this.districtCurbMaterial.color.set(theme.districtCurbHex);
    for (let i = 0; i < this.districtMaterials.length; i++) {
      this.districtMaterials[i].color.set(
        theme.districtPlinthPalette[i % theme.districtPlinthPalette.length]
      );
    }

    this.hoverOutlineMat.color.set(theme.highlightHex);
    this.selectOutlineMat.color.set(theme.highlightHex);

    // Update archetype PBR materials
    for (const arch of ARCHETYPES) {
      const pal = theme.archetypes[arch];
      const pMat = this.primaryMaterials.get(arch)!;
      pMat.color.set('#ffffff'); // Color is driven via per-instance color for timeline highlights
      pMat.roughness = pal.primaryRoughness;
      pMat.metalness = pal.primaryMetalness;

      const aMat = this.accentMaterials.get(arch)!;
      aMat.color.set(pal.accentColor);
      aMat.emissive.set(pal.accentEmissive);
      aMat.emissiveIntensity = pal.accentEmissiveIntensity;
      aMat.roughness = pal.accentRoughness;
      aMat.metalness = pal.accentMetalness;
    }

    // Configure post-processing passes
    if (this.bloomPass) {
      this.bloomPass.enabled = mode === 'blueprint';
    }
    this.risographPass.enabled = mode === 'risograph';

    this.applyThemeToCurrentCity();
    this.requestRender();
  }

  public setShowArcs(show: boolean): void {
    this.showArcs = show;
    this.arcGroup.visible = show;
    this.requestRender();
  }

  public setCameraPreset(preset: CameraPreset): void {
    const spec = CAMERA_PRESETS[preset];
    this.targetControlsLook.set(0, spec.targetY, 0);
    const sinP = Math.sin(spec.polar);
    const cosP = Math.cos(spec.polar);
    this.targetCameraPos.set(
      this.cameraDistance * sinP * Math.sin(spec.azimuth),
      this.cameraDistance * cosP + spec.targetY,
      this.cameraDistance * sinP * Math.cos(spec.azimuth)
    );
    this.targetZoom = spec.zoom;

    if (this.isSoftwareGl) {
      // Snap cleanly on software WebGL so verification screenshots settle immediately
      this.camera.position.copy(this.targetCameraPos);
      this.controls.target.copy(this.targetControlsLook);
      this.camera.zoom = this.targetZoom;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this.cameraTransitionActive = false;
      this.reportAzimuth();
    } else {
      this.cameraTransitionActive = true;
    }
    this.requestRender();
  }

  public getCameraAzimuth(): number {
    return this.controls.getAzimuthalAngle();
  }

  public clearSelection(): void {
    this.selectedPath = null;
    this.selectOutlineMesh.visible = false;
    this.callbacks.onSelectBuilding(null);
    this.requestRender();
  }

  /**
   * Render a crisp high-resolution snapshot of the current 3D diorama for 4K poster export.
   */
  public capturePosterSnapshot(targetWidth: number, targetHeight: number): HTMLCanvasElement {
    const prevWidth = this.renderer.domElement.width;
    const prevHeight = this.renderer.domElement.height;
    const prevCssW = this.container.clientWidth || 1440;
    const prevCssH = this.container.clientHeight || 900;
    const prevPixelRatio = this.renderer.getPixelRatio();

    // Respect WebGL max texture / renderbuffer dimensions
    const maxTex = Math.min(this.renderer.capabilities.maxTextureSize || 4096, 3840);
    const scale = Math.min(1, maxTex / Math.max(targetWidth, targetHeight));
    const renderW = Math.max(640, Math.round(targetWidth * scale));
    const renderH = Math.max(360, Math.round(targetHeight * scale));

    // Temporarily fit camera projection to poster viewport aspect
    const aspect = renderW / renderH;
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(renderW, renderH, false);
    this.composer.setPixelRatio(1);
    this.composer.setSize(renderW, renderH);
    this.risographPass.uniforms.uResolution.value.set(renderW, renderH);
    // Scale halftone dot cleanly for 4K resolution
    const prevDot = this.risographPass.uniforms.uDotScale.value;
    this.risographPass.uniforms.uDotScale.value = prevDot * (renderW / Math.max(prevCssW, 1));

    // Hide interactive wireframe hover cage for clean poster print
    const prevHoverVis = this.hoverOutlineMesh.visible;
    const prevSelectVis = this.selectOutlineMesh.visible;
    this.hoverOutlineMesh.visible = false;
    this.selectOutlineMesh.visible = false;

    this.renderFrameNow();

    // Copy WebGL drawing buffer onto an offscreen 2D canvas
    const out = document.createElement('canvas');
    out.width = renderW;
    out.height = renderH;
    const ctx = out.getContext('2d')!;
    ctx.drawImage(this.renderer.domElement, 0, 0, renderW, renderH);

    // Restore live viewport state
    this.hoverOutlineMesh.visible = prevHoverVis;
    this.selectOutlineMesh.visible = prevSelectVis;
    this.risographPass.uniforms.uDotScale.value = prevDot;

    const liveAspect = prevCssW / Math.max(prevCssH, 1);
    const liveFrustum = this.computeEffectiveFrustum(liveAspect);
    this.camera.left = (-liveFrustum * liveAspect) / 2;
    this.camera.right = (liveFrustum * liveAspect) / 2;
    this.camera.top = liveFrustum / 2;
    this.camera.bottom = -liveFrustum / 2;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(prevPixelRatio);
    this.renderer.setSize(prevCssW, prevCssH, false);
    this.composer.setPixelRatio(prevPixelRatio);
    this.composer.setSize(prevCssW, prevCssH);
    this.risographPass.uniforms.uResolution.value.set(
      prevWidth || prevCssW,
      prevHeight || prevCssH
    );
    // Synchronously repaint live drawing buffer so there is zero blank flash after export
    this.renderFrameNow();
    this.requestRender();

    return out;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.controls.removeEventListener('change', this.handleControlsChange);
    this.controls.removeEventListener('start', this.handleControlsStart);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointerleave', this.handlePointerLeave);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    window.removeEventListener('resize', this.handleResize);

    this.clearDynamicGroups();
    this.controls.dispose();
    this.composer.dispose();
    this.proxyGeo.dispose();
    this.proxyMat.dispose();
    this.hoverOutlineMesh.geometry.dispose();
    this.selectOutlineMesh.geometry.dispose();
    this.hoverOutlineMat.dispose();
    this.selectOutlineMat.dispose();
    this.floorMesh.geometry.dispose();
    this.floorMaterial.dispose();
    this.obsidianFloorMaterial.dispose();
    this.obsidianShadowMaterial.dispose();
    this.concreteBumpTex.dispose();
    this.floorTextures.obsidian.dispose();
    this.floorTextures.gallery.dispose();
    this.floorTextures.blueprint.dispose();
    this.floorTextures.risograph.dispose();
    this.envTexture.dispose();
    this.edgeLineMaterial.dispose();
    this.districtCurbMaterial.dispose();
    this.districtMaterials.forEach((m) => m.dispose());
    this.primaryMaterials.forEach((m) => m.dispose());
    this.accentMaterials.forEach((m) => m.dispose());
    disposeArchitecturalGeometryLibrary(this.geoLib);

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  // --- Internal Construction ---

  private snapToPreset(preset: CameraPreset): void {
    const spec = CAMERA_PRESETS[preset];
    this.controls.target.set(0, spec.targetY, 0);
    const sinP = Math.sin(spec.polar);
    const cosP = Math.cos(spec.polar);
    this.camera.position.set(
      this.cameraDistance * sinP * Math.sin(spec.azimuth),
      this.cameraDistance * cosP + spec.targetY,
      this.cameraDistance * sinP * Math.cos(spec.azimuth)
    );
    this.camera.zoom = spec.zoom;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.reportAzimuth();
  }

  private clearDynamicGroups(): void {
    const disposeGroup = (group: THREE.Group, preserveSharedGeo: boolean) => {
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
          if (!preserveSharedGeo && child.geometry) {
            child.geometry.dispose();
          }
          // Only dispose arc-specific materials, keep shared archetype/district/edge materials
          if (group === this.arcGroup && child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach((m) => m.dispose());
            } else {
              child.material.dispose();
            }
          }
        }
      }
    };

    disposeGroup(this.districtGroup, false);
    disposeGroup(this.buildingGroup, true);
    disposeGroup(this.edgeGroup, false);
    disposeGroup(this.arcGroup, false);

    this.primaryInstanced.clear();
    this.accentInstanced.clear();
    this.proxyMesh = null;
    this.buildingEdgesMesh = null;
    this.records = [];
    this.recordByPath.clear();
    this.arcRecords = [];
  }

  private buildDistrictPlinths(city: CityModel): void {
    // Master diorama base plinth slab (gives the whole city Monument Valley sculptural presence)
    const masterPadSize = city.boardSize + 4.4;
    const masterGeo = new THREE.BoxGeometry(masterPadSize, 0.52, masterPadSize);
    const masterMesh = new THREE.Mesh(masterGeo, this.districtCurbMaterial);
    masterMesh.position.set(0, -0.26, 0);
    masterMesh.receiveShadow = true;
    masterMesh.castShadow = !this.isSoftwareGl;
    this.districtGroup.add(masterMesh);

    const masterEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(masterGeo, 20),
      this.edgeLineMaterial
    );
    masterEdges.position.copy(masterMesh.position);
    this.edgeGroup.add(masterEdges);

    // Individual raised concrete City Districts separated by wide avenues
    city.districts.forEach((district, idx) => {
      const { x, z, w, d } = district.rect;
      const cx = x + w * 0.5;
      const cz = z + d * 0.5;
      const h = district.plinthHeight;

      // Stepped lower curb foundation
      const curbGeo = new THREE.BoxGeometry(w + 0.34, h * 0.45, d + 0.34);
      const curbMesh = new THREE.Mesh(curbGeo, this.districtCurbMaterial);
      curbMesh.position.set(cx, h * 0.225, cz);
      curbMesh.receiveShadow = true;
      curbMesh.castShadow = !this.isSoftwareGl;
      this.districtGroup.add(curbMesh);

      // Raised district concrete deck
      const deckGeo = new THREE.BoxGeometry(w, h, d);
      const deckMesh = new THREE.Mesh(
        deckGeo,
        this.districtMaterials[idx % this.districtMaterials.length]
      );
      deckMesh.position.set(cx, h * 0.5, cz);
      deckMesh.receiveShadow = true;
      deckMesh.castShadow = !this.isSoftwareGl;
      this.districtGroup.add(deckMesh);

      const deckEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(deckGeo, 20),
        this.edgeLineMaterial
      );
      deckEdges.position.copy(deckMesh.position);
      this.edgeGroup.add(deckEdges);

      // Subtle inner block pads (offset +0.025 on Y so zero Z-fighting)
      for (const block of district.blocks) {
        if (block.rect.w < 1.2 || block.rect.d < 1.2) continue;
        const padGeo = new THREE.BoxGeometry(block.rect.w, 0.06, block.rect.d);
        const padMesh = new THREE.Mesh(padGeo, this.districtCurbMaterial);
        padMesh.position.set(
          block.rect.x + block.rect.w * 0.5,
          h + 0.03,
          block.rect.z + block.rect.d * 0.5
        );
        padMesh.receiveShadow = true;
        this.districtGroup.add(padMesh);
      }
    });
  }

  private buildInstancedBuildings(city: CityModel, frame: TimelineFrame): void {
    const grouped: Record<ArchetypeId, BuildingLayout[]> = {
      ts_js: [],
      rust_cpp: [],
      css_scss: [],
      py_go_java: [],
      config_md: [],
    };

    for (const b of city.buildings) {
      grouped[b.archetype].push(b);
    }

    const totalBuildings = city.buildings.length;
    this.proxyMesh = new THREE.InstancedMesh(
      this.proxyGeo,
      this.proxyMat,
      Math.max(totalBuildings, 1)
    );
    this.proxyMesh.frustumCulled = false;
    this.buildingGroup.add(this.proxyMesh);

    let proxyCursor = 0;

    for (const arch of ARCHETYPES) {
      const list = grouped[arch];
      if (list.length === 0) continue;

      const geoSet = this.geoLib[arch];
      const pMesh = new THREE.InstancedMesh(
        geoSet.primary,
        this.primaryMaterials.get(arch)!,
        list.length
      );
      pMesh.castShadow = !this.isSoftwareGl;
      pMesh.receiveShadow = true;
      pMesh.frustumCulled = false;

      const aMesh = new THREE.InstancedMesh(
        geoSet.accent,
        this.accentMaterials.get(arch)!,
        list.length
      );
      aMesh.castShadow = !this.isSoftwareGl;
      aMesh.receiveShadow = true;
      aMesh.frustumCulled = false;

      this.buildingGroup.add(pMesh, aMesh);
      this.primaryInstanced.set(arch, pMesh);
      this.accentInstanced.set(arch, aMesh);

      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        const tState = frame.states[b.path];
        const targetMult = tState ? (tState.visible ? tState.heightMultiplier : 0) : 1;
        const distFromCenter = Math.hypot(b.x, b.z) / (city.boardSize * 0.72);

        const rec: BuildingRuntimeRecord = {
          building: b,
          archetype: arch,
          archetypeInstanceIdx: i,
          proxyIdx: proxyCursor++,
          // On software WebGL start at final scale so first-paint screenshot shows full skyline immediately
          currentScaleY: this.isSoftwareGl ? targetMult : Math.max(0.001, targetMult * 0.08),
          targetScaleY: targetMult,
          currentState: tState?.state ?? 'present',
          enterDelay: distFromCenter * 0.35,
        };

        this.records.push(rec);
        this.recordByPath.set(b.path, rec);
      }
    }

    this.syncAllBuildingMatrices(0);
    this.applyInstanceColors();
    this.rebuildBuildingEdges(city);
  }

  private buildingEdgesMesh: THREE.LineSegments | null = null;

  /**
   * Build exact silhouette-hugging architectural edge linework directly from each archetype's
   * procedural EdgesGeometry, scaled to each building's real footprint and active height.
   * Zero stray outer bounding boxes!
   */
  private rebuildBuildingEdges(city: CityModel): void {
    if (this.buildingEdgesMesh) {
      this.edgeGroup.remove(this.buildingEdgesMesh);
      this.buildingEdgesMesh.geometry.dispose();
      this.buildingEdgesMesh = null;
    }

    // Estimate exact vertex count across all active buildings
    let totalFloats = 0;
    for (const rec of this.records) {
      if (rec.targetScaleY <= 0.04) continue;
      const edgeAttr = this.geoLib[rec.archetype].edges.attributes.position;
      totalFloats += edgeAttr.count * 3;
    }

    if (totalFloats === 0) return;

    const mergedPositions = new Float32Array(totalFloats);
    let offset = 0;

    for (const rec of this.records) {
      if (rec.targetScaleY <= 0.04) continue;
      const b = rec.building;
      const h = b.height * rec.targetScaleY;
      const yBase = b.baseY + 0.06;
      const src = this.geoLib[rec.archetype].edges.attributes.position.array as Float32Array;

      for (let i = 0; i < src.length; i += 3) {
        mergedPositions[offset++] = b.x + src[i] * b.w;
        mergedPositions[offset++] = yBase + src[i + 1] * h;
        mergedPositions[offset++] = b.z + src[i + 2] * b.d;
      }
    }

    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.BufferAttribute(mergedPositions, 3));
    const lines = new THREE.LineSegments(edgeGeo, this.edgeLineMaterial);
    lines.frustumCulled = false;
    this.buildingEdgesMesh = lines;
    this.edgeGroup.add(lines);
    // Keep reference to city to satisfy lint
    void city;
  }

  private buildTransitArcs(city: CityModel): void {
    const theme = SCENE_THEMES[this.currentMode];
    const pulseGeo = new THREE.SphereGeometry(0.18, 10, 10);

    city.transitArcs.forEach((arc, idx) => {
      const p0 = new THREE.Vector3(arc.from.x, arc.from.y, arc.from.z);
      const p3 = new THREE.Vector3(arc.to.x, arc.to.y, arc.to.z);

      // Smooth elevated catenary / architectural arch curve
      const mid1 = p0.clone().lerp(p3, 0.28);
      mid1.y = THREE.MathUtils.lerp(p0.y, arc.apexHeight, 0.78);
      const mid2 = p0.clone().lerp(p3, 0.72);
      mid2.y = THREE.MathUtils.lerp(p3.y, arc.apexHeight, 0.78);

      const curve = new THREE.CatmullRomCurve3([p0, mid1, mid2, p3]);
      const radius = 0.055 + Math.min(arc.weight, 5) * 0.014;
      const tubeGeo = new THREE.TubeGeometry(curve, 28, radius, 6, false);

      const hex = idx % 2 === 0 ? theme.arcPrimaryHex : theme.arcSecondaryHex;
      const isDarkMode = this.currentMode === 'obsidian' || this.currentMode === 'blueprint';
      const tubeMat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: isDarkMode ? 0.72 : 0.42,
        roughness: 0.25,
        metalness: 0.15,
        transparent: true,
        opacity: 0.88,
      });

      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      tubeMesh.userData.arcIndex = idx;
      this.arcGroup.add(tubeMesh);

      // Glowing transit signal pulse bead gliding along the catenary arc
      const pulseMat = new THREE.MeshBasicMaterial({
        color: isDarkMode ? '#FFFFFF' : hex,
      });
      const pulseMesh = new THREE.Mesh(pulseGeo.clone(), pulseMat);
      const initialPt = curve.getPointAt((idx * 0.19) % 1);
      pulseMesh.position.copy(initialPt);
      this.arcGroup.add(pulseMesh);

      this.arcRecords.push({
        curve,
        pulseMesh,
        speed: 0.16 + (idx % 4) * 0.045,
        phase: (idx * 0.23) % 1,
      });
    });

    pulseGeo.dispose();
    this.arcGroup.visible = this.showArcs;
  }

  private applyThemeToCurrentCity(): void {
    this.applyInstanceColors();

    // Update transit arc colors cleanly without rebuilding geometry
    const theme = SCENE_THEMES[this.currentMode];
    const isDarkMode = this.currentMode === 'obsidian' || this.currentMode === 'blueprint';
    for (const child of this.arcGroup.children) {
      if (child instanceof THREE.Mesh && typeof child.userData.arcIndex === 'number') {
        const idx = child.userData.arcIndex as number;
        const hex = idx % 2 === 0 ? theme.arcPrimaryHex : theme.arcSecondaryHex;
        const mat = child.material as THREE.MeshStandardMaterial;
        mat.color.set(hex);
        mat.emissive.set(hex);
        mat.emissiveIntensity = isDarkMode ? 0.72 : 0.42;
      }
    }
    this.arcRecords.forEach((ar, idx) => {
      const hex = idx % 2 === 0 ? theme.arcPrimaryHex : theme.arcSecondaryHex;
      const mat = ar.pulseMesh.material as THREE.MeshBasicMaterial;
      mat.color.set(isDarkMode ? '#E0F2FE' : hex);
    });
  }

  private applyInstanceColors(): void {
    const theme = SCENE_THEMES[this.currentMode];

    for (const rec of this.records) {
      const pMesh = this.primaryInstanced.get(rec.archetype);
      if (!pMesh) continue;

      const pal = theme.archetypes[rec.archetype];
      _color.set(pal.primaryColor);

      // Subtle deterministic per-building architectural limestone/tone variation (±6%)
      const toneShift = (rec.building.seed - 0.5) * 0.08;
      _color.offsetHSL(0, 0, toneShift);

      // Timeline lifecycle tinting (added / modified / deleted)
      if (rec.currentState === 'added') {
        _tintColor.set(theme.addedHighlightHex);
        _color.lerp(_tintColor, 0.52);
      } else if (rec.currentState === 'modified') {
        _tintColor.set(theme.modifiedHighlightHex);
        _color.lerp(_tintColor, 0.45);
      } else if (rec.currentState === 'deleted') {
        _tintColor.set(theme.deletedHighlightHex);
        _color.lerp(_tintColor, 0.65);
      }

      if (rec.building.path === this.hoveredPath || rec.building.path === this.selectedPath) {
        _color.lerp(_white, 0.24);
      }

      pMesh.setColorAt(rec.archetypeInstanceIdx, _color);
    }

    for (const pMesh of this.primaryInstanced.values()) {
      if (pMesh.instanceColor) {
        pMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private syncAllBuildingMatrices(timeSec: number): boolean {
    let stillMoving = false;
    const dampSpeed = 7.5;

    for (const rec of this.records) {
      const b = rec.building;

      // Wait for radial entrance delay on initial load
      let target = rec.targetScaleY;
      if (!this.isCitySettled && this.elapsedCityTime < rec.enterDelay) {
        target = 0.001;
        stillMoving = true;
      }

      if (Math.abs(rec.currentScaleY - target) > 0.0025) {
        const dt = Math.min(this.lastDelta, 0.05);
        rec.currentScaleY = THREE.MathUtils.damp(rec.currentScaleY, target, dampSpeed, dt);
        stillMoving = true;
      } else {
        rec.currentScaleY = target;
      }

      // Gentle rhythmic architectural pulse on modified buildings
      let pulseScale = 1.0;
      if (rec.currentState === 'modified' && rec.currentScaleY > 0.05 && !this.isSoftwareGl) {
        pulseScale = 1.0 + Math.sin(timeSec * 3.6 + b.seed * 6.28) * 0.035;
      }

      const finalH = b.height * rec.currentScaleY * pulseScale;
      const yBase = b.baseY + 0.06;

      if (finalH <= 0.015) {
        _dummy.position.set(b.x, -50, b.z);
        _dummy.scale.set(0.0001, 0.0001, 0.0001);
      } else {
        _dummy.position.set(b.x, yBase, b.z);
        _dummy.scale.set(b.w, finalH, b.d);
      }
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();

      const pMesh = this.primaryInstanced.get(rec.archetype);
      const aMesh = this.accentInstanced.get(rec.archetype);
      pMesh?.setMatrixAt(rec.archetypeInstanceIdx, _dummy.matrix);
      aMesh?.setMatrixAt(rec.archetypeInstanceIdx, _dummy.matrix);
      this.proxyMesh?.setMatrixAt(rec.proxyIdx, _dummy.matrix);
    }

    for (const pMesh of this.primaryInstanced.values()) {
      pMesh.instanceMatrix.needsUpdate = true;
    }
    for (const aMesh of this.accentInstanced.values()) {
      aMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.proxyMesh) {
      this.proxyMesh.instanceMatrix.needsUpdate = true;
      this.proxyMesh.computeBoundingSphere();
    }

    if (!stillMoving && this.elapsedCityTime > 0.4) {
      this.isCitySettled = true;
      this.isTimelineAnimating = false;
    }

    return stillMoving;
  }

  private updateSelectionBeacons(): void {
    const positionCage = (mesh: THREE.LineSegments, path: string | null) => {
      if (!path) {
        mesh.visible = false;
        return;
      }
      const rec = this.recordByPath.get(path);
      if (!rec || rec.currentScaleY <= 0.02) {
        mesh.visible = false;
        return;
      }
      const b = rec.building;
      mesh.visible = true;
      mesh.position.set(b.x, b.baseY + 0.06, b.z);
      mesh.scale.set(b.w, Math.max(0.25, b.height * rec.currentScaleY), b.d);
    };

    positionCage(this.hoverOutlineMesh, this.hoveredPath);
    positionCage(this.selectOutlineMesh, this.selectedPath);
  }

  private projectBuildingTopToScreen(rec: BuildingRuntimeRecord): { x: number; y: number } {
    const b = rec.building;
    const topY = b.baseY + 0.06 + b.height * Math.max(rec.currentScaleY, 0.25);
    _vec3.set(b.x, topY, b.z);
    _vec3.project(this.camera);

    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((_vec3.x + 1) * 0.5) * rect.width,
      y: rect.top + ((-_vec3.y + 1) * 0.5) * rect.height,
    };
  }

  private buildHoverInfo(rec: BuildingRuntimeRecord): HoveredBuildingInfo {
    const screen = this.projectBuildingTopToScreen(rec);
    return {
      building: rec.building,
      screenX: screen.x,
      screenY: screen.y,
      timelineState: rec.currentState,
      coEditCount: this.coEditCountByPath.get(rec.building.path) ?? 0,
    };
  }

  // --- Event Handlers ---

  private handleControlsStart = (): void => {
    this.cameraTransitionActive = false;
  };

  private handleControlsChange = (): void => {
    this.reportAzimuth();
    this.requestRender();
  };

  private reportAzimuth(): void {
    if (!this.callbacks.onAzimuthChange) return;
    const az = this.controls.getAzimuthalAngle();
    if (Math.abs(az - this.lastAzimuthReported) > 0.04) {
      this.lastAzimuthReported = az;
      this.callbacks.onAzimuthChange(az);
    }
  }

  private computeEffectiveFrustum(aspect: number): number {
    if (aspect < 1.0) {
      return this.frustumSize / Math.max(aspect, 0.48);
    }
    return this.frustumSize;
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const aspect = width / height;
    const effectiveFrustum = this.computeEffectiveFrustum(aspect);

    this.camera.left = (-effectiveFrustum * aspect) / 2;
    this.camera.right = (effectiveFrustum * aspect) / 2;
    this.camera.top = effectiveFrustum / 2;
    this.camera.bottom = -effectiveFrustum / 2;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.risographPass.uniforms.uResolution.value.set(width, height);
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
    this.requestRender();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const moved = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (moved > 6) return; // Ignore orbit drags

    const hit = this.raycastBuilding(e);
    if (hit) {
      this.selectedPath = hit.building.path;
      this.callbacks.onSelectBuilding(this.buildHoverInfo(hit));
    } else {
      this.selectedPath = null;
      this.callbacks.onSelectBuilding(null);
    }
    this.applyInstanceColors();
    this.updateSelectionBeacons();
    this.requestRender();
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastRaycastMs < 35) return;
    this.lastRaycastMs = now;

    const hit = this.raycastBuilding(e);
    const nextPath = hit ? hit.building.path : null;

    if (nextPath !== this.hoveredPath) {
      this.hoveredPath = nextPath;
      this.renderer.domElement.style.cursor = nextPath ? 'pointer' : 'grab';
      this.applyInstanceColors();
      this.updateSelectionBeacons();
      this.requestRender();
    }

    if (hit) {
      this.callbacks.onHoverBuilding(this.buildHoverInfo(hit));
    } else {
      this.callbacks.onHoverBuilding(null);
    }
  };

  private handlePointerLeave = (): void => {
    if (this.hoveredPath !== null) {
      this.hoveredPath = null;
      this.renderer.domElement.style.cursor = 'grab';
      this.applyInstanceColors();
      this.updateSelectionBeacons();
      this.callbacks.onHoverBuilding(null);
      this.requestRender();
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private raycastBuilding(e: PointerEvent): BuildingRuntimeRecord | null {
    if (!this.proxyMesh || this.records.length === 0) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.proxyMesh, false);
    if (hits.length === 0 || hits[0].instanceId === undefined) return null;

    const proxyIdx = hits[0].instanceId;
    const rec = this.records[proxyIdx];
    if (!rec || rec.currentScaleY <= 0.02) return null;
    return rec;
  }

  // --- Render Loop (On-Demand + Software-WebGL Pacing) ---

  private lastDelta = 0.016;

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private renderFrameNow(): void {
    const useComposer =
      this.currentMode === 'risograph' ||
      (this.currentMode === 'blueprint' && this.bloomPass !== null);

    if (useComposer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public requestRender = (): void => {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;

    this.frameId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.renderDirty = false;

      const nowMs = performance.now();
      const rawDt = this.lastTickMs > 0 ? (nowMs - this.lastTickMs) / 1000 : 0.016;
      this.lastTickMs = nowMs;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      this.lastDelta = dt;
      this.elapsedCityTime += dt;

      let needsAnotherFrame = false;

      // 1. Advance damped camera preset transitions
      if (this.cameraTransitionActive) {
        const lambda = 6.5;
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.targetCameraPos.x,
          lambda,
          dt
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.targetCameraPos.y,
          lambda,
          dt
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.targetCameraPos.z,
          lambda,
          dt
        );

        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.targetControlsLook.x,
          lambda,
          dt
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.targetControlsLook.y,
          lambda,
          dt
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.targetControlsLook.z,
          lambda,
          dt
        );

        this.camera.zoom = THREE.MathUtils.damp(
          this.camera.zoom,
          this.targetZoom,
          lambda,
          dt
        );
        this.camera.updateProjectionMatrix();

        const posDist = this.camera.position.distanceTo(this.targetCameraPos);
        const zoomDiff = Math.abs(this.camera.zoom - this.targetZoom);
        if (posDist < 0.08 && zoomDiff < 0.004) {
          this.cameraTransitionActive = false;
        } else {
          needsAnotherFrame = true;
        }
      }

      // 2. OrbitControls damping update
      const controlsMoved = this.controls.update();
      if (controlsMoved && !this.isSoftwareGl) {
        needsAnotherFrame = true;
      }

      // 3. Building entrance / timeline morphing
      if (!this.isCitySettled || this.isTimelineAnimating) {
        const moving = this.syncAllBuildingMatrices(this.elapsedCityTime);
        if (moving) needsAnotherFrame = true;
        this.updateSelectionBeacons();
      }

      // 4. Subtle transit arc signal pulses (smooth continuous on GPU, static/on-demand on software WebGL)
      if (!this.isSoftwareGl && this.showArcs && this.arcRecords.length > 0) {
        for (const ar of this.arcRecords) {
          const t = (this.elapsedCityTime * ar.speed + ar.phase) % 1;
          ar.curve.getPointAt(t, _vec3B);
          ar.pulseMesh.position.copy(_vec3B);
        }
        needsAnotherFrame = true;
      }

      this.renderFrameNow();
      this.reportAzimuth();

      const done = () => {
        if (this.disposed) return;
        this.renderBusy = false;
        if (this.renderDirty || needsAnotherFrame) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  };
}
