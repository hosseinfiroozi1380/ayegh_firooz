// js/lib/3d.js

import * as THREE from
  "https://esm.sh/three@0.160.0";
import { OrbitControls } from
  "https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js";
import { SVGLoader } from
  "https://esm.sh/three@0.160.0/examples/jsm/loaders/SVGLoader.js";
let preview3DAnimation = null;
let scene = null;
let camera = null;
let renderer = null;
let controls = null;
let mainGroup = null;
let additionalModelGroups = [];
let batchModelActive = false;
let container = null;
let animationId = null;
let currentSVGString = "";
let currentModelId = null;
let movingLight = null;
let mainShadowLight = null;
let backShadowLight = null;
let time = 0;
let pvcWhiteMat = null;
let glassPremium = null;
let darkMetalMat = null;
let handleMat = null;
let hingeMat = null;
let materialsInitialized = false;
let isMobile3D = false;
const checkerTextureCache = new Map();
const persistentFloorTextures = new WeakSet();
let currentPVCColor = 0xf8fafc;
let currentGlassColor = 0x0564bc;
function initMaterials() {
  if (materialsInitialized) return;
  pvcWhiteMat = new THREE.MeshStandardMaterial({
    color: currentPVCColor,
    roughness: 0.28,
    metalness: 0.12,
  });
  glassPremium = new THREE.MeshPhysicalMaterial({
    color: currentGlassColor,
    roughness: 0.12,
    metalness: 0.05,
    transmission: 0.15,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });
  darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2c3e50,
    roughness: 0.3,
    metalness: 0.7,
  });
  // رنگ دستگیره و صفحه نصب هنگام بارگذاری SVG از رنگ فریم اصلی گرفته می‌شود.
  // خواص مات و کدر PVC حفظ می‌شوند؛ فقط رنگ با فریم هماهنگ خواهد شد.
  handleMat = new THREE.MeshStandardMaterial({
    color: currentPVCColor,
    roughness: 0.94,
    metalness: 0,
    transparent: false,
    opacity: 1,
    depthWrite: true,
    side: THREE.DoubleSide,
    shadowSide: THREE.DoubleSide,
    emissive: 0xffffff,
    emissiveIntensity: 0.055,
    envMapIntensity: 0,
  });
  hingeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0,
  });
  materialsInitialized = true;
}
function refreshMaterials() {
  if (pvcWhiteMat) {
    pvcWhiteMat.color.setHex(currentPVCColor);
    pvcWhiteMat.needsUpdate = true;
  }
  if (glassPremium) {
    glassPremium.color.setHex(currentGlassColor);
    glassPremium.needsUpdate = true;
  }
}
function cssColorToHex(cssColor) {
  if (!cssColor) {
    return 0xf8fafc;
  }
  cssColor = String(cssColor).trim().toLowerCase();
  const namedColors = {
    white: 0xffffff,
    black: 0x000000,
    red: 0xff0000,
    green: 0x00ff00,
    blue: 0x0000ff,
    yellow: 0xffff00,
    cyan: 0x00ffff,
    magenta: 0xff00ff,
    gray: 0x808080,
    grey: 0x808080,
    silver: 0xc0c0c0,
    gold: 0xffd700,
    orange: 0xffa500,
    purple: 0x800080,
  };
  if (namedColors[cssColor] !== undefined) {
    return namedColors[cssColor];
  }
  if (cssColor.startsWith("#")) {
    const hex = cssColor.substring(1);
    if (hex.length === 3) {
      return parseInt(
        hex[0] + hex[0] +
        hex[1] + hex[1] +
        hex[2] + hex[2],
        16
      );
    }
    if (hex.length === 6) {
      return parseInt(hex, 16);
    }
  }
  const rgbMatch = cssColor.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/
  );
  if (rgbMatch) {
    const r = parseInt(rgbMatch[1]);
    const g = parseInt(rgbMatch[2]);
    const b = parseInt(rgbMatch[3]);
    return (r << 16) | (g << 8) | b;
  }
  return 0xf8fafc;
}
function setupLights() {
  const ambientLight = new THREE.HemisphereLight(
    0xffffff,
    0xdce6f2,
    1.35
  );
  scene.add(ambientLight);
  mainShadowLight = new THREE.DirectionalLight(
    0xffffff,
    2.0
  );
  // طرح‌های ۱ و ۳ نور از جلو دارند؛ فقط طرح دوم نور را از پشت می‌گیرد.
  updateFloorStyleLighting();
  mainShadowLight.castShadow = !isMobile3D;
  mainShadowLight.shadow.mapSize.set(isMobile3D ? 512 : 2048, isMobile3D ? 512 : 2048);
  mainShadowLight.shadow.camera.left = -2500;
  mainShadowLight.shadow.camera.right = 2500;
  mainShadowLight.shadow.camera.top = 2500;
  mainShadowLight.shadow.camera.bottom = -2500;
  mainShadowLight.shadow.camera.near = 0.1;
  mainShadowLight.shadow.camera.far = 10000;
  mainShadowLight.shadow.bias = -0.00015;
  // کاهش نرمال‌بایاس باعث می‌شود سایه فریم‌ها روی کف خیابانِ پشت دیوار محو یا حذف نشود.
  mainShadowLight.shadow.normalBias = 0.06;
  mainShadowLight.shadow.radius = 4;
  mainShadowLight.shadow.camera.updateProjectionMatrix();
  scene.add(mainShadowLight);
  const fillLight = new THREE.DirectionalLight(
    0xffffff,
    0.45
  );
  fillLight.position.set(
    -1000,
    700,
    600
  );
  scene.add(fillLight);
  backShadowLight = new THREE.DirectionalLight(
    0xffffff,
    0.35
  );
  backShadowLight.position.set(
    0,
    700,
    -1200
  );
  // نورِ سمت پشت نیز سایه می‌اندازد تا پایه و اهرم دستگیرهٔ سمت پشتِ در
  // روی سطح فریم دیده شوند؛ نور جلویی، سایهٔ سمت مقابل را حفظ می‌کند.
  backShadowLight.castShadow = !isMobile3D && floorStyleIndex !== 2;
  backShadowLight.shadow.mapSize.set(isMobile3D ? 256 : 1024, isMobile3D ? 256 : 1024);
  backShadowLight.shadow.camera.left = -2500;
  backShadowLight.shadow.camera.right = 2500;
  backShadowLight.shadow.camera.top = 2500;
  backShadowLight.shadow.camera.bottom = -2500;
  backShadowLight.shadow.camera.near = 0.1;
  backShadowLight.shadow.camera.far = 10000;
  backShadowLight.shadow.bias = -0.00012;
  backShadowLight.shadow.normalBias = 0.035;
  backShadowLight.shadow.radius = 4;
  backShadowLight.shadow.camera.updateProjectionMatrix();
  scene.add(backShadowLight);
  scene.add(backShadowLight.target);
  movingLight = new THREE.PointLight(
    0xffffff,
    0.08
  );
  movingLight.position.set(
    500,
    500,
    800
  );
  scene.add(movingLight);
}
let floorStyleIndex = 0;
let floorGrid = null;
let brickReliefGroup = null;

function updateFloorStyleLighting() {
  if (backShadowLight) {
    // در طرح سوم سایهٔ نورِ پشت روی کف داخلی حذف می‌شود؛
    // سایهٔ نور اصلی روی کف بیرونی بدون تغییر باقی می‌ماند.
    backShadowLight.castShadow = !isMobile3D && floorStyleIndex !== 2;
  }
  if (!mainShadowLight) return;

  if (floorStyleIndex === 2) {
    const wallZ = (floorGrid?.position?.z ?? 0) - 90;
    // نور از سمت داخل به طرف نمای بیرونی می‌تابد تا سایه روی نمای پشت
    // دیوار و کف آسفالت بیرون واضح‌تر و پیوسته‌تر دیده شود.
    mainShadowLight.position.set(2100, 3900, wallZ + 2600);
    mainShadowLight.target.position.set(-250, 0, wallZ - 1250);
    mainShadowLight.intensity = 1.55;
    mainShadowLight.shadow.camera.left = -4200;
    mainShadowLight.shadow.camera.right = 4200;
    mainShadowLight.shadow.camera.top = 4200;
    mainShadowLight.shadow.camera.bottom = -4200;
    mainShadowLight.shadow.camera.far = 14000;
    mainShadowLight.shadow.bias = -0.00008;
    mainShadowLight.shadow.normalBias = 0.035;
    mainShadowLight.shadow.radius = 6;
  } else {
    mainShadowLight.position.set(1000, 1500, 1200);
    mainShadowLight.target.position.set(0, 0, 0);
    mainShadowLight.intensity = 2.0;
    mainShadowLight.shadow.camera.left = -2500;
    mainShadowLight.shadow.camera.right = 2500;
    mainShadowLight.shadow.camera.top = 2500;
    mainShadowLight.shadow.camera.bottom = -2500;
    mainShadowLight.shadow.camera.far = 10000;
    mainShadowLight.shadow.bias = -0.00015;
    mainShadowLight.shadow.normalBias = 0.06;
    mainShadowLight.shadow.radius = 4;
  }
  mainShadowLight.shadow.camera.updateProjectionMatrix();
  mainShadowLight.target.updateMatrixWorld();
}

function disposeFloorObject(object) {
  object.traverse(child => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach(material => {
        if (material.map && !persistentFloorTextures.has(material.map)) material.map.dispose();
        material.dispose();
      });
    }
  });
}

function makeCheckerTexture(style) {
  if (checkerTextureCache.has(style)) return checkerTextureCache.get(style);

  const size = isMobile3D ? 256 : 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const palettes = {
    1: { count: 4, a: "#ffffff", b: "#ffffff", line: "#d0d0d0" },
    2: { count: 2, a: "#ffffff", b: "#bfc9d7", line: "#8995a5" }
  };
  const palette = palettes[style] || palettes[1];
  const tile = size / palette.count;
  ctx.fillStyle = palette.a;
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < palette.count; y++) {
    for (let x = 0; x < palette.count; x++) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = palette.b;
        ctx.fillRect(x * tile, y * tile, tile, tile);
      }
    }
  }
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1;
  if (style === 1) {
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(Math.PI / 4);
    ctx.translate(-size / 2, -size / 2);
  }
  for (let i = 0; i <= palette.count; i++) {
    const at = i * tile;
    ctx.beginPath(); ctx.moveTo(at, 0); ctx.lineTo(at, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, at); ctx.lineTo(size, at); ctx.stroke();
  }
  if (style === 1) ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = Math.min(isMobile3D ? 1 : 4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
  checkerTextureCache.set(style, texture);
  persistentFloorTextures.add(texture);
  return texture;
}

let streetTextureCanvas = null;
let streetTexture = null;

function makeStreetTexture() {
  if (streetTexture) return streetTexture;

  if (!streetTextureCanvas) {
    const size = isMobile3D ? 512 : 1024;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#45484b";
    ctx.fillRect(0, 0, size, size);

    let seed = 47291;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const grainCount = isMobile3D ? 7000 : 24000;
    for (let i = 0; i < grainCount; i++) {
      const x = random() * size;
      const y = random() * size;
      const radius = 0.45 + random() * 1.35;
      const shade = random();
      ctx.fillStyle = shade > 0.55
        ? `rgba(210, 213, 215, ${0.035 + random() * 0.09})`
        : `rgba(8, 10, 12, ${0.05 + random() * 0.12})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    streetTextureCanvas = canvas;
  }

  streetTexture = new THREE.CanvasTexture(streetTextureCanvas);
  streetTexture.colorSpace = THREE.SRGBColorSpace;
  streetTexture.wrapS = streetTexture.wrapT = THREE.ClampToEdgeWrapping;
  streetTexture.anisotropy = Math.min(isMobile3D ? 1 : 4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
  persistentFloorTextures.add(streetTexture);
  return streetTexture;
}

// فریم اصلی را طوری داخل دیوار قرار می‌دهد که نصف عمق پروفیل داخل دیوار باشد.
function recessMainFrameHalfIntoWall(modelGroup, wallFrontZ) {
  if (!modelGroup) return;

  modelGroup.updateMatrixWorld(true);
  let mainFrameBox = null;

  modelGroup.traverse(child => {
    if (String(child.userData?.svgId || "").toLowerCase() !== "mainframe") return;
    const childBox = new THREE.Box3().setFromObject(child);
    if (childBox.isEmpty()) return;

    if (!mainFrameBox) mainFrameBox = childBox;
    else mainFrameBox.union(childBox);
  });

  if (!mainFrameBox) return;

  const frameDepth = mainFrameBox.max.z - mainFrameBox.min.z;
  if (!Number.isFinite(frameDepth) || frameDepth <= 0) return;

  // مرکز عمق فریم دقیقاً در مرکز ضخامت دیوار آجری قرار می‌گیرد.
  const wallDepth = 90;
  const wallCenterZ = wallFrontZ - (wallDepth / 2);
  const frameCenterZ = (mainFrameBox.min.z + mainFrameBox.max.z) / 2;
  modelGroup.position.z += wallCenterZ - frameCenterZ;
  modelGroup.updateMatrixWorld(true);
}

// ساخت نمای گچی جلو و نمای سنگ/سرامیک پشت، با بازشوی خالی برای فریم اصلی.
function createGeometricFrameWallOpening(modelGroup, targetGroup) {
  if (!modelGroup || !targetGroup) return null;
  modelGroup.updateMatrixWorld(true);
  targetGroup.updateMatrixWorld(true);

  const getShapeArea = shape => {
    const points = shape?.getPoints?.(128);
    if (!points || points.length < 3) return 0;
    let area = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      area += a.x * b.y - b.x * a.y;
    }
    return Math.abs(area / 2);
  };

  let points = null;
  const designShape = String(modelGroup.userData?.designShape || "").trim().toLowerCase();

  // فریم مستطیلی از چهار قطعه ساخته می‌شود؛ بازشو باید از کادر بیرونی هر چهار قطعه باشد.
  if (designShape === "rectangle" || designShape === "square") {
    let frameBox = null;
    modelGroup.traverse(child => {
      if (String(child.userData?.svgId || "").toLowerCase() !== "mainframe") return;
      const childBox = new THREE.Box3().setFromObject(child);
      if (childBox.isEmpty()) return;
      if (!frameBox) frameBox = childBox;
      else frameBox.union(childBox);
    });
    if (frameBox) {
      const z = (frameBox.min.z + frameBox.max.z) / 2;
      points = [
        new THREE.Vector3(frameBox.min.x, frameBox.min.y, z),
        new THREE.Vector3(frameBox.max.x, frameBox.min.y, z),
        new THREE.Vector3(frameBox.max.x, frameBox.max.y, z),
        new THREE.Vector3(frameBox.min.x, frameBox.max.y, z)
      ].map(point => targetGroup.worldToLocal(point));
    }
  }

  if (!points) {
    let openingSource = null;
    modelGroup.traverse(child => {
      if (openingSource || !child.isMesh || String(child.userData?.svgId || "").toLowerCase() !== "mainframe") return;
      const shapes = child.geometry?.parameters?.shapes;
      const candidates = (Array.isArray(shapes) ? shapes : [shapes])
        .filter(shape => shape && typeof shape.getPoints === "function")
        .sort((a, b) => getShapeArea(b) - getShapeArea(a));
      if (candidates.length) openingSource = { child, shape: candidates[0] };
    });

    // فقط در صورت نبود مسیر mainFrame از مسیر شیشه به‌عنوان راه جایگزین استفاده می‌شود.
    if (!openingSource) {
      modelGroup.traverse(child => {
        if (openingSource || !child.isMesh || String(child.userData?.svgId || "").toLowerCase() !== "flat") return;
        const shapes = child.geometry?.parameters?.shapes;
        const candidates = (Array.isArray(shapes) ? shapes : [shapes])
          .filter(shape => shape && typeof shape.getPoints === "function")
          .sort((a, b) => getShapeArea(b) - getShapeArea(a));
        if (candidates.length) openingSource = { child, shape: candidates[0] };
      });
    }

    if (!openingSource) return null;
    const sourcePoints = openingSource.shape.getPoints(128);
    if (!sourcePoints || sourcePoints.length < 3) return null;
    openingSource.child.updateWorldMatrix(true, false);
    points = sourcePoints.map(point => {
      const worldPoint = openingSource.child.localToWorld(new THREE.Vector3(point.x, point.y, 0));
      return targetGroup.worldToLocal(worldPoint);
    });
  }

  if (!points || points.length < 3) return null;
  let signedArea = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    signedArea += a.x * b.y - b.x * a.y;
  }
  const orientation = signedArea >= 0 ? 1 : -1;
  const clearance = 2;
  points = points.map((point, index) => {
    const previous = points[(index - 1 + points.length) % points.length];
    const next = points[(index + 1) % points.length];
    const dx1 = point.x - previous.x;
    const dy1 = point.y - previous.y;
    const dx2 = next.x - point.x;
    const dy2 = next.y - point.y;
    const len1 = Math.hypot(dx1, dy1) || 1;
    const len2 = Math.hypot(dx2, dy2) || 1;
    const n1 = orientation > 0
      ? { x: dy1 / len1, y: -dx1 / len1 }
      : { x: -dy1 / len1, y: dx1 / len1 };
    const n2 = orientation > 0
      ? { x: dy2 / len2, y: -dx2 / len2 }
      : { x: -dy2 / len2, y: dx2 / len2 };
    let bx = n1.x + n2.x;
    let by = n1.y + n2.y;
    const bisectorLength = Math.hypot(bx, by) || 1;
    bx /= bisectorLength;
    by /= bisectorLength;
    const denominator = bx * n1.x + by * n1.y;
    const offset = Math.min(clearance / Math.max(0.25, denominator), clearance * 4);
    return new THREE.Vector2(point.x + bx * offset, point.y + by * offset);
  });

  const opening = new THREE.Path();
  opening.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) opening.lineTo(points[i].x, points[i].y);
  opening.closePath();
  opening.wallOpeningPoints = points.map(point => new THREE.Vector2(point.x, point.y));
  return opening;
}

function getPolygonSignedArea2D(points) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

// یک چندضلعی را نسبت به ضلع، به نیم‌صفحه داخل یا خارج تقسیم می‌کند.
function clipPolygonByEdge(points, edgeStart, edgeEnd, orientation, keepInside) {
  if (!points || points.length < 3) return [];
  const output = [];
  const signedDistance = point => {
    const value = (edgeEnd.x - edgeStart.x) * (point.y - edgeStart.y) -
      (edgeEnd.y - edgeStart.y) * (point.x - edgeStart.x);
    return value * orientation;
  };
  const isInside = value => keepInside ? value >= -1e-7 : value <= 1e-7;

  for (let i = 0; i < points.length; i++) {
    const current = points[i];
    const next = points[(i + 1) % points.length];
    const currentDistance = signedDistance(current);
    const nextDistance = signedDistance(next);
    const currentInside = isInside(currentDistance);
    const nextInside = isInside(nextDistance);

    if (currentInside) output.push(new THREE.Vector2(current.x, current.y));
    if (currentInside !== nextInside) {
      const denominator = currentDistance - nextDistance;
      if (Math.abs(denominator) > 1e-9) {
        const t = currentDistance / denominator;
        output.push(new THREE.Vector2(
          current.x + (next.x - current.x) * t,
          current.y + (next.y - current.y) * t
        ));
      }
    }
  }

  const cleaned = [];
  for (const point of output) {
    const previous = cleaned[cleaned.length - 1];
    if (!previous || Math.hypot(point.x - previous.x, point.y - previous.y) > 1e-6) {
      cleaned.push(point);
    }
  }
  if (cleaned.length > 2 &&
      Math.hypot(cleaned[0].x - cleaned[cleaned.length - 1].x,
        cleaned[0].y - cleaned[cleaned.length - 1].y) <= 1e-6) {
    cleaned.pop();
  }
  return cleaned.length >= 3 ? cleaned : [];
}

// قسمت داخل چندضلعی بازشو را از سطح هر کاشی حذف می‌کند؛
// در نتیجه لبه کاشی دقیقاً با محیط دایره/مثلث/ذوزنقه و سایر شکل‌ها هماهنگ می‌شود.
function subtractConvexOpeningFromTile(tilePolygon, openingPolygon) {
  if (!tilePolygon || tilePolygon.length < 3 || !openingPolygon || openingPolygon.length < 3) {
    return [tilePolygon];
  }
  const openingArea = getPolygonSignedArea2D(openingPolygon);
  if (Math.abs(openingArea) < 1e-6) return [tilePolygon];
  const orientation = openingArea > 0 ? 1 : -1;
  let remaining = tilePolygon.map(point => new THREE.Vector2(point.x, point.y));
  const visiblePieces = [];

  for (let i = 0; i < openingPolygon.length && remaining.length >= 3; i++) {
    const edgeStart = openingPolygon[i];
    const edgeEnd = openingPolygon[(i + 1) % openingPolygon.length];
    const outsidePiece = clipPolygonByEdge(remaining, edgeStart, edgeEnd, orientation, false);
    if (outsidePiece.length >= 3 && Math.abs(getPolygonSignedArea2D(outsidePiece)) > 1) {
      visiblePieces.push(outsidePiece);
    }
    remaining = clipPolygonByEdge(remaining, edgeStart, edgeEnd, orientation, true);
  }

  return visiblePieces;
}

function updateBrickWallOpening(modelGroup = mainGroup, options = {}) {
  if (!floorGrid || !modelGroup) return;

  if (options.reset !== false && brickReliefGroup) {
    floorGrid.remove(brickReliefGroup);
    disposeFloorObject(brickReliefGroup);
    brickReliefGroup = null;
  }
  if (!brickReliefGroup) brickReliefGroup = new THREE.Group();

  let mainFrameBox = null;
  modelGroup.updateMatrixWorld(true);
  modelGroup.traverse(child => {
    if (String(child.userData?.svgId || "").toLowerCase() !== "mainframe") return;
    const childBox = new THREE.Box3().setFromObject(child);
    if (!childBox.isEmpty()) {
      if (!mainFrameBox) mainFrameBox = childBox;
      else mainFrameBox.union(childBox);
    }
  });

  const wallWidth = Number.isFinite(options.wallWidth) ? options.wallWidth : 7500;
  const wallHeight = Number.isFinite(options.wallHeight) ? options.wallHeight : 3600;
  const brickWidth = 128;
  const brickHeight = 54;
  // ضخامت دیوار آجری از عمق فریم ۶۰ واحدی بیشتر است.
  const brickDepth = 90;
  const wallZ = floorGrid.position.z - 90;

  const wallMinX = Number.isFinite(options.wallMinX) ? options.wallMinX : -wallWidth / 2;
  const wallMaxX = Number.isFinite(options.wallMaxX) ? options.wallMaxX : wallWidth / 2;
  const frameMinX = mainFrameBox ? mainFrameBox.min.x : Infinity;
  const frameMaxX = mainFrameBox ? mainFrameBox.max.x : -Infinity;
  const frameMinY = mainFrameBox ? mainFrameBox.min.y - floorGrid.position.y : Infinity;
  const frameMaxY = mainFrameBox ? mainFrameBox.max.y - floorGrid.position.y : -Infinity;
  // مسیر بازشو یک‌بار محاسبه می‌شود و در لایه‌های مختلف دیوار دوباره استفاده می‌شود.
  const geometricOpening = mainFrameBox
    ? createGeometricFrameWallOpening(modelGroup, floorGrid)
    : null;

  const plasterMaterial = new THREE.MeshStandardMaterial({
    // رنگ گچ سفید خالص باقی می‌ماند.
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0
  });
  const plasterDepth = 50;
  const plasterBackOffset = 20;
  const plasterFrontZ = wallZ - plasterBackOffset + plasterDepth;

  const plasterShape = new THREE.Shape();
  plasterShape.moveTo(wallMinX, 0);
  plasterShape.lineTo(wallMinX, wallHeight);
  plasterShape.lineTo(wallMaxX, wallHeight);
  plasterShape.lineTo(wallMaxX, 0);
  plasterShape.lineTo(wallMinX, 0);

  if (mainFrameBox) {
    if (geometricOpening) {
      plasterShape.holes.push(geometricOpening);
    } else {
      const openingLeft = Math.max(wallMinX, frameMinX);
      const openingRight = Math.min(wallMaxX, frameMaxX);
      const openingBottom = Math.max(0, frameMinY);
      const openingTop = Math.min(wallHeight, frameMaxY);
      if (openingRight > openingLeft && openingTop > openingBottom) {
        const opening = new THREE.Path();
        opening.moveTo(openingLeft, openingBottom);
        opening.lineTo(openingRight, openingBottom);
        opening.lineTo(openingRight, openingTop);
        opening.lineTo(openingLeft, openingTop);
        opening.closePath();
        plasterShape.holes.push(opening);
      }
    }
  }

  const plasterGeometry = new THREE.ExtrudeGeometry(plasterShape, {
    depth: plasterDepth,
    bevelEnabled: false,
    curveSegments: 1,
    steps: 1
  });
  const plaster = new THREE.Mesh(plasterGeometry, plasterMaterial);
  plaster.position.z = wallZ - plasterBackOffset;
  // دیوار هم سایه‌ی فریم‌ها را دریافت می‌کند و هم خودش روی خیابان سایه می‌اندازد.
  plaster.receiveShadow = true;
  plaster.castShadow = true;
  brickReliefGroup.add(plaster);

  // هسته سیمانی بین نمای گچی داخلی و نمای سنگ/سرامیک بیرونی.
  // بازشوی فریم اصلی در این لایه نیز دقیقاً خالی می‌ماند.
  const cementMaterial = new THREE.MeshStandardMaterial({
    color: 0x9b9b96,
    roughness: 0.72,
    metalness: 0,
    flatShading: false
  });
  const cementShape = new THREE.Shape();
  cementShape.moveTo(wallMinX, 0);
  cementShape.lineTo(wallMinX, wallHeight);
  cementShape.lineTo(wallMaxX, wallHeight);
  cementShape.lineTo(wallMaxX, 0);
  cementShape.lineTo(wallMinX, 0);

  if (mainFrameBox) {
    if (geometricOpening) {
      cementShape.holes.push(geometricOpening);
    } else {
      const openingLeft = Math.max(wallMinX, frameMinX);
      const openingRight = Math.min(wallMaxX, frameMaxX);
      const openingBottom = Math.max(0, frameMinY);
      const openingTop = Math.min(wallHeight, frameMaxY);
      if (openingRight > openingLeft && openingTop > openingBottom) {
        const opening = new THREE.Path();
        opening.moveTo(openingLeft, openingBottom);
        opening.lineTo(openingRight, openingBottom);
        opening.lineTo(openingRight, openingTop);
        opening.lineTo(openingLeft, openingTop);
        opening.closePath();
        cementShape.holes.push(opening);
      }
    }
  }

  // ضخامت سیمان، فضای بین پشت گچ و زیرکار نمای بیرونی را پر می‌کند.
  const cementFrontZ = wallZ - plasterBackOffset;
  // سیمان فقط در فضای خالیِ بین پشت گچ و پشت‌بندِ نمای بیرونی قرار می‌گیرد؛
  // وارد حجم پشت‌بند یا سنگ‌سرامیک‌ها نمی‌شود.
  const rearBackingOuterZForCement = wallZ - plasterBackOffset - 2 - 90;
  const rearBackingDepthForCement = mainFrameBox
    ? Math.max(2, mainFrameBox.min.z - rearBackingOuterZForCement)
    : 2;
  const cementBackZ = rearBackingOuterZForCement + rearBackingDepthForCement + 0.5;
  const cementDepth = Math.max(0, cementFrontZ - cementBackZ);
  const cement = new THREE.Mesh(
    new THREE.ExtrudeGeometry(cementShape, {
      depth: cementDepth,
      bevelEnabled: false,
      curveSegments: 1,
      steps: 1
    }),
    cementMaterial
  );
  cement.position.z = cementBackZ;
  // سطح سیمان کاملاً یکنواخت بماند؛ سایه‌های اجسام دیگر روی آن خش‌مانند دیده نشوند.
  cement.receiveShadow = true;
  cement.castShadow = false;
  brickReliefGroup.add(cement);

  // قرنیز سرامیکی مشکی مستطیلی در پایین نمای جلویی دیوار.
  const skirtingHeight = 100;
  const skirtingDepth = 18;
  const skirtingMaterial = new THREE.MeshStandardMaterial({
    color: 0x17191c,
    roughness: 0.28,
    metalness: 0.04
  });
  const skirtingZ = plasterFrontZ + skirtingDepth / 2 - 1;
  const addSkirtingPiece = (left, right) => {
    const width = right - left;
    if (width < 1) return;
    const skirting = new THREE.Mesh(
      new THREE.BoxGeometry(width, skirtingHeight, skirtingDepth),
      skirtingMaterial
    );
    skirting.position.set((left + right) / 2, skirtingHeight / 2, skirtingZ);
    skirting.receiveShadow = true;
    skirting.castShadow = true;
    brickReliefGroup.add(skirting);
  };

  if (mainFrameBox && frameMinY < skirtingHeight && frameMaxY > 0) {
    addSkirtingPiece(wallMinX, Math.max(wallMinX, frameMinX));
    addSkirtingPiece(Math.min(wallMaxX, frameMaxX), wallMaxX);
  } else {
    addSkirtingPiece(wallMinX, wallMaxX);
  }

  // نمای پشت دیوار: سنگ/سرامیک پرسلانی روشن با بندکشی ظریف و چیدمان
  // آجریِ جابه‌جا شده؛ هیچ آجر رومی در این نما ساخته نمی‌شود.
  const tileWidth = 600;
  const tileHeight = 300;
  const tileDepth = 8;
  const groutColor = 0xe7e6e1;
  const groutMaterial = new THREE.MeshStandardMaterial({
    color: groutColor,
    roughness: 0.82,
    metalness: 0
  });
  const tileColors = [0xfaf9f6, 0xf4f3ef, 0xffffff, 0xf7f6f2, 0xf0eee8];
  const tileMaterials = tileColors.map(color => new THREE.MeshStandardMaterial({
    color,
    roughness: 0.34,
    metalness: 0.02
  }));

  // لایه زیرکار بندکشی؛ همان بازشوی فریم در آن خالی می‌ماند.
  const rearShape = new THREE.Shape();
  rearShape.moveTo(wallMinX, 0);
  rearShape.lineTo(wallMinX, wallHeight);
  rearShape.lineTo(wallMaxX, wallHeight);
  rearShape.lineTo(wallMaxX, 0);
  rearShape.lineTo(wallMinX, 0);

  if (mainFrameBox) {
    if (geometricOpening) {
      rearShape.holes.push(geometricOpening);
    } else {
      const openingLeft = Math.max(wallMinX, frameMinX);
      const openingRight = Math.min(wallMaxX, frameMaxX);
      const openingBottom = Math.max(0, frameMinY);
      const openingTop = Math.min(wallHeight, frameMaxY);
      if (openingRight > openingLeft && openingTop > openingBottom) {
        const opening = new THREE.Path();
        opening.moveTo(openingLeft, openingBottom);
        opening.lineTo(openingRight, openingBottom);
        opening.lineTo(openingRight, openingTop);
        opening.lineTo(openingLeft, openingTop);
        opening.closePath();
        rearShape.holes.push(opening);
      }
    }
  }

  // زیرکارِ پشت دیوار تا لبه پشتی فریم اصلی امتداد دارد؛
  // جای سطح بیرونی و تمام مشخصات/چیدمان سرامیک‌ها بدون تغییر می‌ماند.
  const rearBackingOuterZ = wallZ - plasterBackOffset - 2 - 90;
  const rearBackingDepth = mainFrameBox
    ? Math.max(2, mainFrameBox.min.z - rearBackingOuterZ)
    : 2;
  const rearBacking = new THREE.Mesh(
    new THREE.ExtrudeGeometry(rearShape, {
      depth: rearBackingDepth,
      bevelEnabled: false,
      curveSegments: 1,
      steps: 1
    }),
    groutMaterial
  );
  // سطح بیرونی پشت‌بند در همان موقعیت قبلی باقی می‌ماند.
  rearBacking.position.z = rearBackingOuterZ;
  rearBacking.castShadow = true;
  rearBacking.receiveShadow = true;
  brickReliefGroup.add(rearBacking);

  const tileInstances = tileMaterials.map(() => []);
  const tileZ = wallZ - plasterBackOffset - tileDepth / 2 - 2.2 - 90;
  const rowCount = Math.ceil(wallHeight / tileHeight);
  const colStart = Math.floor(wallMinX / tileWidth) - 1;
  const colEnd = Math.ceil(wallMaxX / tileWidth) + 1;
  const openingPolygon = geometricOpening?.wallOpeningPoints || null;

  for (let row = 0; row < rowCount; row++) {
    const bottom = row * tileHeight + 3;
    const top = Math.min(wallHeight, (row + 1) * tileHeight) - 3;
    const offset = row % 2 ? -tileWidth / 2 : 0;

    for (let col = colStart; col <= colEnd; col++) {
      const centerX = col * tileWidth + offset + tileWidth / 2;
      const left = Math.max(wallMinX, centerX - tileWidth / 2 + 3);
      const right = Math.min(wallMaxX, centerX + tileWidth / 2 - 3);
      if (right <= left || top <= bottom) continue;

      const overlapsFrame = mainFrameBox &&
        right > frameMinX && left < frameMaxX &&
        top > frameMinY && bottom < frameMaxY;

      // سرامیک‌های نزدیک قاب پنجره فقط کمی تیره‌ترند تا قاب سفید از دیوار جدا دیده شود.
      const nearWindowSurround = mainFrameBox &&
        right > frameMinX - 180 && left < frameMaxX + 180 &&
        top > frameMinY - 180 && bottom < frameMaxY + 180;
      const materialIndex = nearWindowSurround
        ? tileMaterials.length - 1
        : Math.abs((row * 7 + col * 3) % 4);

      if (!overlapsFrame || !openingPolygon || openingPolygon.length < 3) {
        tileInstances[materialIndex].push({
          x: (left + right) / 2,
          y: (bottom + top) / 2,
          width: right - left,
          height: top - bottom
        });
        continue;
      }

      // به‌جای بریدن یک مستطیل بزرگ دور فریم، هر کاشی با محیط واقعی بازشو برش می‌خورد.
      const tilePolygon = [
        new THREE.Vector2(left, bottom),
        new THREE.Vector2(right, bottom),
        new THREE.Vector2(right, top),
        new THREE.Vector2(left, top)
      ];
      const visiblePieces = subtractConvexOpeningFromTile(tilePolygon, openingPolygon);
      for (const piece of visiblePieces) {
        if (piece.length < 3) continue;
        const tileShape = new THREE.Shape();
        tileShape.moveTo(piece[0].x, piece[0].y);
        for (let i = 1; i < piece.length; i++) {
          tileShape.lineTo(piece[i].x, piece[i].y);
        }
        tileShape.closePath();
        const geometry = new THREE.ExtrudeGeometry(tileShape, {
          depth: tileDepth,
          bevelEnabled: false,
          curveSegments: 1,
          steps: 1
        });
        geometry.translate(0, 0, -tileDepth / 2);
        const tilePiece = new THREE.Mesh(geometry, tileMaterials[materialIndex]);
        tilePiece.position.z = tileZ;
        tilePiece.castShadow = false;
        tilePiece.receiveShadow = true;
        brickReliefGroup.add(tilePiece);
      }
    }
  }

  const tileGeometry = new THREE.BoxGeometry(1, 1, 1);
  const tileDummy = new THREE.Object3D();
  tileInstances.forEach((instances, materialIndex) => {
    if (!instances.length) return;
    const mesh = new THREE.InstancedMesh(
      tileGeometry.clone(),
      tileMaterials[materialIndex],
      instances.length
    );
    instances.forEach((tile, index) => {
      tileDummy.position.set(tile.x, tile.y, tileZ);
      tileDummy.scale.set(tile.width, tile.height, tileDepth);
      tileDummy.rotation.set(0, 0, 0);
      tileDummy.updateMatrix();
      mesh.setMatrixAt(index, tileDummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    brickReliefGroup.add(mesh);
  });
  tileGeometry.dispose();

  // قاب سنگی کلاسیک فقط روی نمای بیرونیِ پشت دیوار؛
  // ستونک‌ها بدون فاصله به فریم می‌چسبند و رنگ‌ها سفیدِ روشن و خنثی هستند.
  // گچِ نمای داخلی، کف شطرنجی طرح سوم و خودِ فریم پنجره دست‌نخورده می‌مانند.
  if (mainFrameBox && Number.isFinite(frameMinX) && Number.isFinite(frameMaxX) &&
      Number.isFinite(frameMinY) && Number.isFinite(frameMaxY)) {
    const surroundBaseZ = tileZ - 10;
    const stoneMain = new THREE.MeshStandardMaterial({
      color: 0xf8f7f3,
      roughness: 0.38,
      metalness: 0.01
    });
    const stoneLight = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.01
    });
    const stoneShade = new THREE.MeshStandardMaterial({
      color: 0xf0efeb,
      roughness: 0.42,
      metalness: 0.01
    });

    const addStoneBand = (x, y, width, height, depth, material, zOffset = 0) => {
      const safeWidth = Math.min(width, wallMaxX - wallMinX - 12);
      const left = Math.max(wallMinX + 6, x - safeWidth / 2);
      const right = Math.min(wallMaxX - 6, x + safeWidth / 2);
      if (right <= left || height <= 0) return;

      // سطح بیرونی سرامیک (جایی که قطعه سنگی باید به آن بچسبد)
      const wallFaceZ = tileZ - tileDepth / 2;
      // پشت قطعه سنگی: کمی داخل دیوار تا هیچ حفره‌ای بین قطعه و دیوار نماند
      const backZ = wallFaceZ + 2;
      // جلوی قطعه: با zOffset به جلو می‌آید (zOffset منفی = جلوتر)
      const frontZ = wallFaceZ - depth + zOffset;
      // ضخامت واقعی از backZ تا frontZ
      const actualDepth = Math.max(2, backZ - frontZ);
      const centerZ = (backZ + frontZ) / 2;

      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(right - left, height, actualDepth),
        material
      );
      mesh.position.set((left + right) / 2, y, centerZ);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      brickReliefGroup.add(mesh);
    };

    const openingWidth = frameMaxX - frameMinX;
    // پهنای ستون‌ها بیشتر شده و لبه داخلی دقیقاً مماس با فریم است.
    const sideWidth = Math.max(78, Math.min(112, openingWidth * 0.085));
    const sideHeight = Math.max(0, frameMaxY - frameMinY + 84);
    const sideCenterY = (frameMinY + frameMaxY) / 2;

    const designShape = String(modelGroup.userData?.designShape || "").trim().toLowerCase();
    const showStoneSurround = designShape === "rectangle" || designShape === "square";

    if (showStoneSurround) {
      for (const side of [-1, 1]) {
        const sideX = side < 0
          ? frameMinX - sideWidth / 2
          : frameMaxX + sideWidth / 2;
        // بدنه ضخیم ستونک؛ لبه داخلی آن به فریم می‌رسد و هیچ فاصله‌ای ندارد.
        addStoneBand(sideX, sideCenterY, sideWidth, sideHeight, 28, stoneMain, 0);
        // شیارهای عمودی برجسته برای ظاهر سنگ‌کاری کلاسیک و حجیم‌تر.
        addStoneBand(sideX + side * (sideWidth * 0.30), sideCenterY,
          Math.max(12, sideWidth * 0.19), sideHeight - 14, 14, stoneLight, -13);
        addStoneBand(sideX - side * (sideWidth * 0.31), sideCenterY,
          Math.max(9, sideWidth * 0.13), sideHeight - 20, 10, stoneShade, -10);
        addStoneBand(sideX, sideCenterY, Math.max(5, sideWidth * 0.055),
          sideHeight - 24, 16, stoneLight, -17);
      }

      // سرطاق چندلایه، عریض و کاملاً هم‌خانواده با سنگ سفید کناره‌ها.
    const headerWidth = openingWidth + 2 * sideWidth + 54;
    const headerX = (frameMinX + frameMaxX) / 2;
    // سرطاق بازطراحی‌شده: لبه پایینی دقیقاً به بالای فریم می‌رسد؛
    // هیچ فاصله یا نوار کاشیِ خالی بین فریم و قاب سنگی باقی نمی‌ماند.
    const headerY = frameMaxY + 10;
    // پنج سطر بالایی: سطر اول هم‌سطح دیوار است؛ از سطر دوم به بعد
    // هر سطر به‌صورت پلکانی بیشتر جلو می‌آید. ضخامت همه سطرها کامل و یکسان است.
    const headerRows = [
      { y: headerY + 6,  width: headerWidth + 20, height: 12, depth: 28, material: stoneLight, z: 0 },
      { y: headerY + 18, width: headerWidth + 28, height: 12, depth: 28, material: stoneMain,  z: -6 },
      { y: headerY + 30, width: headerWidth + 36, height: 12, depth: 28, material: stoneShade, z: -12 },
      { y: headerY + 42, width: headerWidth + 44, height: 12, depth: 28, material: stoneMain,  z: -18 },
      { y: headerY + 54, width: headerWidth + 52, height: 12, depth: 28, material: stoneLight, z: -24 }
    ];
    headerRows.forEach(row =>
      addStoneBand(headerX, row.y, row.width, row.height, row.depth, row.material, row.z)
    );

    // سه سطر پایینی: سطر اول هم‌سطح سطر اول بالایی است؛ سطرهای بعدی
    // به‌ترتیب جلوتر می‌آیند. هر سه سطر با ضخامت کامل به دیوار متصل‌اند.
    const sillY = frameMinY - 24;
    const sillRows = [
      { y: sillY + 8,  width: headerWidth + 36, height: 12, depth: 28, material: stoneLight, z: 0 },
      { y: sillY - 4,  width: headerWidth + 44, height: 12, depth: 28, material: stoneMain,  z: -6 },
      { y: sillY - 16, width: headerWidth + 52, height: 12, depth: 28, material: stoneShade, z: -12 }
    ];
      sillRows.forEach(row =>
        addStoneBand(headerX, row.y, row.width, row.height, row.depth, row.material, row.z)
      );
    }

    brickReliefGroup.userData.rearStoneMaterials = [stoneMain, stoneLight, stoneShade];
  }

  floorGrid.add(brickReliefGroup);
}
function createFloorGrid(position = null) {
  if (!scene) return;

  if (floorGrid) {
    scene.remove(floorGrid);
    disposeFloorObject(floorGrid);
  }

  floorGrid = new THREE.Group();
  brickReliefGroup = null;
  floorGrid.position.copy(position || new THREE.Vector3(0, -1, 0));

  // گزینه اول: کف شطرنجی اصلی، بدون تغییر
  if (floorStyleIndex === 0) {
    const colors = is3DDarkTheme
      ? [0xb0b6c0, 0x89919d]
      : [0xb8c0cc, 0xd3d8e0];
    const originalGrid = new THREE.GridHelper(5000, 50, colors[0], colors[1]);
    originalGrid.renderOrder = 1;
    const floorMaterials = Array.isArray(originalGrid.material)
      ? originalGrid.material
      : [originalGrid.material];
    floorMaterials.forEach(material => {
      material.transparent = true;
      material.opacity = is3DDarkTheme ? 0.24 : 0.58;
      material.depthWrite = false;
      material.needsUpdate = true;
    });
    floorGrid.add(originalGrid);
  } else if (floorStyleIndex === 2) {
    // گزینه سوم: دیوار، کف سرامیکی و خیابان آسفالتی
    const wallFrontZ = floorGrid.position.z - 90;
    const ceramicTexture = makeCheckerTexture(1);
    // نسبت تکرار ۲ به ۱ باعث می‌شود کاشی‌ها روی کف مستطیلی، مربع بمانند.
    ceramicTexture.wrapS = THREE.RepeatWrapping;
    ceramicTexture.wrapT = THREE.RepeatWrapping;
    ceramicTexture.repeat.set(2, 1);
    ceramicTexture.needsUpdate = true;

    const ceramicMaterial = new THREE.MeshStandardMaterial({
      map: ceramicTexture,
      // کمی کاهش روشنایی کف داخلی برای اینکه طرح کاشی‌ها واضح‌تر دیده شود.
      color: 0xd0d0d0,
      roughness: 0.32,
      metalness: 0,
      side: THREE.DoubleSide
    });
    const ceramic = new THREE.Mesh(
      new THREE.BoxGeometry(7500, 24, 3750),
      ceramicMaterial
    );
    ceramic.position.set(0, -12, wallFrontZ + 1875);
    // کف سرامیکی سایه فریم پنجره و فریم در را دریافت می‌کند.
    ceramic.receiveShadow = true;
    ceramic.castShadow = false;
    ceramic.renderOrder = 0;
    floorGrid.add(ceramic);

    // پشت دیوار: کف خیابان آسفالتی
    const streetMaterial = new THREE.MeshStandardMaterial({
      map: makeStreetTexture(),
      color: 0xffffff,
      roughness: 1,
      metalness: 0,
      side: THREE.DoubleSide
    });
    const street = new THREE.Mesh(
      new THREE.BoxGeometry(7500, 25, 3750),
      streetMaterial
    );
    street.position.set(0, -12, wallFrontZ - 1875);
    // کف خیابان بیرون نیز سایه فریم پنجره و فریم در را دریافت می‌کند.
    street.receiveShadow = true;
    street.castShadow = false;
    street.renderOrder = 0;
    floorGrid.add(street);

    // سایه‌ی ملایم در گوشه‌ی راستِ پشت دیوار؛ سمت چپ بدون تغییر باقی می‌ماند.
    // چند لایه‌ی شفاف، لبه‌ی سایه را نرم می‌کنند و تیرگی بیش از حد ایجاد نمی‌شود.
    const addRightCornerShadow = (vertices, opacity) => {
      const geometry = new THREE.BufferGeometry();
      const positions = [];
      for (const point of vertices) positions.push(point[0], 0.9, point[1]);
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3)
      );
      geometry.setIndex([0, 1, 2, 0, 2, 3]);
      geometry.computeVertexNormals();
      const material = new THREE.MeshBasicMaterial({
        color: 0x17191c,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const shadow = new THREE.Mesh(geometry, material);
      shadow.renderOrder = 1;
      shadow.position.y = 0;
      floorGrid.add(shadow);
    };

    const rightEdge = 3750;
    const rightShadowBack = wallFrontZ - 3675;
    const rightShadowFront = wallFrontZ - 180;
    addRightCornerShadow([
      [2670, rightShadowBack],
      [rightEdge, rightShadowBack],
      [rightEdge, rightShadowFront],
      [3330, wallFrontZ - 540]
    ], 0.11);
    addRightCornerShadow([
      [3075, wallFrontZ - 2775],
      [rightEdge, wallFrontZ - 3700],
      [rightEdge, rightShadowFront],
      [3480, wallFrontZ - 750]
    ], 0.055);
  } else {
    // گزینه دوم: کف شطرنجی قبلی، بدون تغییر
    const texture = makeCheckerTexture(2);
    const floorMaterial = new THREE.MeshStandardMaterial({
      map: texture,
      color: 0xffffff,
      roughness: 1,
      metalness: 0,
      side: THREE.DoubleSide
    });
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(5000, 5000),
      floorMaterial
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    floor.castShadow = false;
    floor.renderOrder = 0;
    floorGrid.add(floor);
  }

  scene.add(floorGrid);
}

function getMainFrameWorldBox(modelGroup) {
  let frameBox = null;
  modelGroup?.updateMatrixWorld(true);
  modelGroup?.traverse(child => {
    if (String(child.userData?.svgId || "").toLowerCase() !== "mainframe") return;
    const childBox = new THREE.Box3().setFromObject(child);
    if (childBox.isEmpty()) return;
    if (!frameBox) frameBox = childBox;
    else frameBox.union(childBox);
  });
  return frameBox;
}

function applyBatchFloorStyle(next) {
  const groups = getAllModelGroups();
  if (!batchModelActive || !groups.length || !floorGrid) return false;

  floorGrid.position.y = next === 2 ? -700 : (isMobile3D ? -24 : -8);
  groups.forEach(group => {
    if (Number.isFinite(group.userData.baseZ)) group.position.z = group.userData.baseZ;
    const doorOffset = next === 2 && group.userData.hasDoorFrame ? -698 : 0;
    group.position.y = (Number(group.userData.batchBaseY) || 0) + doorOffset;
    group.updateMatrixWorld(true);
  });

  if (next === 2) {
    const wallFrontZ = floorGrid.position.z - 90;
    groups.forEach((group, index) => {
      recessMainFrameHalfIntoWall(group, wallFrontZ);
      group.updateMatrixWorld(true);
      const frameBox = getMainFrameWorldBox(group);
      if (!frameBox) return;
      const frameWidth = Math.max(100, frameBox.max.x - frameBox.min.x);
      const margin = Math.max(1000, frameWidth * 0.75);
      updateBrickWallOpening(group, {
        reset: index === 0,
        wallMinX: frameBox.min.x - margin,
        wallMaxX: frameBox.max.x + margin,
        wallWidth: frameWidth + margin * 2
      });
    });
  }
  return true;
}

export function set3DFloorStyle(index) {
  const next = Number.isFinite(Number(index))
    ? ((Math.trunc(Number(index)) % 3) + 3) % 3
    : (floorStyleIndex + 1) % 3;
  floorStyleIndex = next;
  updateFloorStyleLighting();
  if (scene) {
    const position = floorGrid?.position?.clone() || new THREE.Vector3(0, -1, 0);
    createFloorGrid(position);

    // با عوض‌کردن طرح کف، موقعیت و دیوار هر آیتم جداگانه بازسازی می‌شود.
    if (batchModelActive && additionalModelGroups.length) {
      applyBatchFloorStyle(next);
    } else if (mainGroup) {
      if (Number.isFinite(mainGroup.userData.baseZ)) {
        mainGroup.position.z = mainGroup.userData.baseZ;
      }

      const modelBox = new THREE.Box3().setFromObject(mainGroup);
      const hasDoorFrame = !!mainGroup.userData.hasDoorFrame;
      const wallMountOffset = next === 2 && !hasDoorFrame ? 1000 : (isMobile3D ? 24 : 8);
      floorGrid.position.y = modelBox.min.y - wallMountOffset;

      if (next === 2) {
        const wallFrontZ = floorGrid.position.z - 90;
        recessMainFrameHalfIntoWall(mainGroup, wallFrontZ);
      }
      mainGroup.updateMatrixWorld(true);
      if (next === 2) updateBrickWallOpening(mainGroup);
    }

    if (renderer && camera) renderer.render(scene, camera);
  }
  return floorStyleIndex;
}

export function cycle3DFloorStyle() {
  return set3DFloorStyle((floorStyleIndex + 1) % 3);
}

export function init3D(containerId = "3d") {
  container = document.getElementById(containerId);
  if (!container) {
    console.warn(
      `عنصر #${containerId} برای نمایش سه‌بعدی پیدا نشد`
    );
    return false;
  }
  if (renderer && scene && camera) {
    resize3D();
    return true;
  }
  isMobile3D = window.matchMedia("(max-width: 768px)").matches;
  initMaterials();
  const width = Math.max(container.clientWidth, 300);
  const height = Math.max(container.clientHeight, 300);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(is3DDarkTheme ? 0x151c29 : 0xf8fafc);
  camera = new THREE.PerspectiveCamera(
    35,
    width / height,
    0.1,
    100000
  );
  camera.position.set(
    1200,
    700,
    1800
  );
  renderer = new THREE.WebGLRenderer({
    antialias: !isMobile3D,
    alpha: false,
    powerPreference: "high-performance",
    logarithmicDepthBuffer: true,
  });
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, isMobile3D ? 1.2 : 2)
  );
  renderer.setSize(
    width,
    height
  );
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !isMobile3D;
  renderer.shadowMap.type = isMobile3D ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
  container.innerHTML = "";
  container.appendChild(
    renderer.domElement
  );
  controls = new OrbitControls(
    camera,
    renderer.domElement
  );
  controls.enableDamping = true;
  controls.dampingFactor = isMobile3D ? 0.12 : 0.08;
  controls.enablePan = true;
  controls.enableZoom = true;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.8;
  controls.panSpeed = 0.8;
  controls.enableRotate = true;
  controls.screenSpacePanning = true;
  controls.minDistance = 50;
  controls.maxDistance = 100000;
  controls.target.set(0, 0, 0);

  // باز و بسته کردن مستقیم لنگه با کلیک چپ روی فریم آن
  const openingRaycaster = new THREE.Raycaster();
  const openingPointer = new THREE.Vector2();
  let openingPointerStart = null;

  function findPreviewPivot(object) {
    let current = object;
    const modelGroups = getAllModelGroups();
    while (current && !modelGroups.includes(current)) {
      if (
        current.isGroup &&
        current.name === "previewPivot" &&
        current.userData?.previewReady &&
        !current.userData?.isSecondary
      ) return current;
      current = current.parent;
    }
    return null;
  }

  function toggleClickedOpening(pivot) {
    if (!pivot) return;

    if (preview3DAnimation) {
      cancelAnimationFrame(preview3DAnimation);
      preview3DAnimation = null;
    }

    const axis = pivot.userData.axis;
    const openingType = String(pivot.userData.openingType || "").toLowerCase();
    const direction = pivot.userData.direction;
    const isOpen = !!pivot.userData.interactiveOpen;
    let targetRotation = 0;

    if (!isOpen) {
      const angle = THREE.MathUtils.degToRad(90);
    
      targetRotation = direction === "right" || direction === "top"
        ? -angle : angle;
    }

    const startRotation = pivot.rotation[axis];
    const startTime = performance.now();
    const duration = 1200;

    function animateOpening(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;

      pivot.rotation[axis] =
        startRotation + (targetRotation - startRotation) * eased;

      if (progress < 1) {
        preview3DAnimation = requestAnimationFrame(animateOpening);
        return;
      }

      pivot.rotation[axis] = targetRotation;
      pivot.userData.interactiveOpen = !isOpen;

      const secondary = pivot.userData.secondaryPivot;
      if (secondary) {
        secondary.rotation[secondary.userData.axis] =
          isOpen ? 0 : -THREE.MathUtils.degToRad(10);
      }
      preview3DAnimation = null;
    }

    preview3DAnimation = requestAnimationFrame(animateOpening);
  }

  renderer.domElement.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    openingPointerStart = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId
    };
  });

  renderer.domElement.addEventListener("pointerup", (event) => {
    const start = openingPointerStart;
    openingPointerStart = null;
    if (!start || start.pointerId !== event.pointerId) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) return;

    const rect = renderer.domElement.getBoundingClientRect();
    openingPointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    openingPointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    openingRaycaster.setFromCamera(openingPointer, camera);

    const intersections = openingRaycaster.intersectObjects(getAllModelGroups(), true);
    for (const hit of intersections) {
      const pivot = findPreviewPivot(hit.object);
      if (pivot) {
        toggleClickedOpening(pivot);
        break;
      }
    }
  });

  setupLights();
  createFloorGrid(new THREE.Vector3(0, -1, 0));
  window.addEventListener(
    "resize",
    resize3D
  );
  startAnimation();
  return true;
}
let is3DDarkTheme = false;

export function set3DTheme(dark) {
  is3DDarkTheme = !!dark;

  if (scene) {
    scene.background = new THREE.Color(
      is3DDarkTheme ? 0x151c29 : 0xf8fafc
    );
  }

  if (renderer) renderer.render(scene, camera);
  return is3DDarkTheme;
}

export function resize3D() {
  if (!container || !camera || !renderer) {
    return;
  }
  const width = Math.max(
    container.clientWidth,
    1
  );
  const height = Math.max(
    container.clientHeight,
    1
  );
  const nextMobileMode = window.matchMedia("(max-width: 768px)").matches;
  if (nextMobileMode !== isMobile3D) {
    isMobile3D = nextMobileMode;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile3D ? 1.2 : 2));
    renderer.shadowMap.enabled = !isMobile3D;
    renderer.shadowMap.type = isMobile3D ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    if (mainShadowLight) mainShadowLight.castShadow = !isMobile3D;
    if (backShadowLight) backShadowLight.castShadow = !isMobile3D && floorStyleIndex !== 2;
    if (controls) controls.dampingFactor = isMobile3D ? 0.12 : 0.08;
  }
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(
    width,
    height,
    false
  );
  if (floorGrid) {
    floorGrid.visible = true;
  }
}
function startAnimation() {
  if (animationId) cancelAnimationFrame(animationId);

  let lastFrameTime = 0;
  const mobileFrameInterval = 1000 / 30;

  function animate(now = performance.now()) {
    animationId = requestAnimationFrame(animate);

    if (isMobile3D && now - lastFrameTime < mobileFrameInterval) return;
    lastFrameTime = now;

    const modal = document.getElementById("myModal");
    if (modal && modal.getAttribute("aria-hidden") === "true") return;

    if (controls) controls.update();
    if (renderer && scene && camera) renderer.render(scene, camera);
  }

  animate();
}

function getAllModelGroups() {
  return [mainGroup, ...additionalModelGroups].filter(Boolean);
}

function disposeModelGroup(group) {
  if (!group) return;
  scene?.remove(group);
  group.traverse((child) => {
    if (!child.isMesh && !child.isLine) return;
    if (child.geometry) child.geometry.dispose();
    if (!child.material) return;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    materials.forEach(material => {
      if (material !== pvcWhiteMat && material !== glassPremium &&
          material !== darkMetalMat && material !== handleMat && material !== hingeMat) {
        material.dispose();
      }
    });
  });
}

function clearPreviousModel() {
  if (preview3DAnimation) {
    cancelAnimationFrame(preview3DAnimation);
    preview3DAnimation = null;
  }
  getAllModelGroups().forEach(disposeModelGroup);
  mainGroup = null;
  additionalModelGroups = [];
  batchModelActive = false;

  if (brickReliefGroup) {
    floorGrid?.remove(brickReliefGroup);
    disposeFloorObject(brickReliefGroup);
    brickReliefGroup = null;
  }
  currentSVGString = "";
  currentModelId = null;
}

function getPathType(id) {
  const value = String(id || "").toLowerCase();
  if (typeof APP_OPENING_ID_SET !== "undefined" && APP_OPENING_ID_SET.has(value)) {
    return "opening";
  }
  if (value.includes("flat")) {
    return "glass";
  }
  if (
    value === "mainframe" ||
    value === "windowframe" ||
    value === "doorframe" ||
    value.includes("mullian") ||
    value.includes("coupling")
  ) {
    return "frame";
  }
  if (
    value === "handle" ||
    value === "handlehand" ||
    value === "handlecircle"
  ) {
    return "handle";
  }
  if (value.includes("hinge")) {
    return "hinge";
  }
  if (value === "framemiterline") {
    return "frameLine";
  }
  if (value === "panelitem") {
    return "panel";
  }
  if (value === "panelmullionline") {
    return "panelLine";
  }
  return "other";
}
// شناسه‌های بازشو مطابق دکمه‌های واقعی app.js هستند.
// جهت چپ/راست عمداً با نام‌های قدیمی مدل سه‌بعدی تطبیق داده شده است؛
// چون در مدل SVG، نام قدیمی right متناظر با دکمه چپ‌بازشو است.
const APP_OPENING_IDS = {
  leftOpenBtn: "window_simple_right",
  rightOpenBtn: "window_simple_left",
  topOpenBtn: "window_simple_top",
  bottomOpenBtn: "window_simple_bottom",
  dualRightBtn: "window_dual_right",
  dualLeftBtn: "window_dual_left",
  dualSimpleBtn: "window_simple",
  radialLeftBtn: "window_radial_right",
  radialRightBtn: "window_radial_left",
  radialTopBtn: "window_radial_top",
  radialBottomBtn: "window_radial_bottom",
  volkswagenRightBtn: "window_volkswagen_right",
  volkswagenLeftBtn: "window_volkswagen_left",
  frenchSimpleLeftBtn: "window_french_simple_right",
  frenchSimpleRightBtn: "window_french_simple_left",
  frenchDualLeftBtn: "window_french_dual_right",
  frenchDualRightBtn: "window_french_dual_left",
  doorSingleLeftBtn: "door_simple_right",
  doorSingleRightBtn: "door_simple_left",
  doorDualLeftBtn: "door_dual_right",
  doorDualRightBtn: "door_dual_left",
  frenchDoorSingleLeftBtn: "door_french_simple_right",
  frenchDoorSingleRightBtn: "door_french_simple_left",
  frenchDoorDualLeftBtn: "door_french_dual_right",
  frenchDoorDualRightBtn: "door_french_dual_left"
};
const APP_OPENING_ID_SET = new Set(
  Object.keys(APP_OPENING_IDS).map(id => id.toLowerCase())
);

function getOpeningInfo(path) {
  let node = path.userData?.node || null;
  while (node) {
    const id = String(node.id || "").trim();
    const normalizedId = id.toLowerCase();
    const appId = Object.keys(APP_OPENING_IDS).find(
      key => key.toLowerCase() === normalizedId
    );
    const semanticType = appId ? APP_OPENING_IDS[appId] : null;
    if (semanticType) {
      return { type: semanticType, node };
    }
    node = node.parentNode;
  }
  return null;
}

function setupOpeningPivot(
  mainGroup,
  sashGroup
) {
  if (
    !mainGroup ||
    !sashGroup
  ) {
    return null;
  }
  const type =
    String(
      sashGroup.userData?.openingType || ""
    ).toLowerCase();
  const isRadial =
    type.includes("window_radial_");
  if (!type) {
    return null;
  }
  // قطعات یراق از محاسبه محور لولا کنار گذاشته می‌شوند تا بیرون‌زدگی دستگیره
  // مرکز چرخش لنگه را جابه‌جا نکند.
  const box = new THREE.Box3();
  sashGroup.updateWorldMatrix(true, true);
  sashGroup.traverse(child => {
    if (child.userData?.hardwarePart) return;
    if (child.isMesh || child.isLine || child.isPoints) {
      box.expandByObject(child);
    }
  });
  if (box.isEmpty()) {
    return null;
  }
  const center =
    box.getCenter(
      new THREE.Vector3()
    );
  const min =
    box.min.clone();
  const max =
    box.max.clone();
  const pivotWorld =
    new THREE.Vector3();
  if (isRadial) {
    pivotWorld.set(
      center.x,
      center.y,
      center.z
    );
  }
  else if (
    type.includes("right")
  ) {
    pivotWorld.set(
      min.x,
      center.y,
      center.z
    );
  }
  else if (
    type.includes("left")
  ) {
    pivotWorld.set(
      max.x,
      center.y,
      center.z
    );
  }
  else if (
    type.includes("top")
  ) {
    pivotWorld.set(
      center.x,
      min.y,
      center.z
    );
  }
  else if (
    type.includes("bottom")
  ) {
    pivotWorld.set(
      center.x,
      max.y,
      center.z
    );
  }
  else {
    return null;
  }
  const pivotLocal =
    mainGroup.worldToLocal(
      pivotWorld.clone()
    );
  const pivotGroup =
    new THREE.Group();
  pivotGroup.name =
    "previewPivot";
  pivotGroup.userData.openingType =
    type;
  const worldPosition =
    new THREE.Vector3();
  const worldQuaternion =
    new THREE.Quaternion();
  const worldScale =
    new THREE.Vector3();
  sashGroup.updateWorldMatrix(
    true,
    false
  );
  sashGroup.getWorldPosition(
    worldPosition
  );
  sashGroup.getWorldQuaternion(
    worldQuaternion
  );
  sashGroup.getWorldScale(
    worldScale
  );
  pivotGroup.position.copy(
    pivotLocal
  );
  mainGroup.add(
    pivotGroup
  );
  pivotGroup.add(
    sashGroup
  );
  const localPosition =
    pivotGroup.worldToLocal(
      worldPosition.clone()
    );
  sashGroup.position.copy(
    localPosition
  );
  const inverseParentQuaternion =
    pivotGroup
      .getWorldQuaternion(
        new THREE.Quaternion()
      )
      .invert();
  sashGroup.quaternion.copy(
    inverseParentQuaternion.multiply(
      worldQuaternion
    )
  );
  const parentWorldScale =
    pivotGroup.getWorldScale(
      new THREE.Vector3()
    );
  sashGroup.scale.set(
    worldScale.x /
    (parentWorldScale.x || 1),
    worldScale.y /
    (parentWorldScale.y || 1),
    worldScale.z /
    (parentWorldScale.z || 1)
  );
  if (isRadial) {
    if (
      type.includes("left") ||
      type.includes("right")
    ) {
      pivotGroup.userData.axis = "y";
    }
    else if (
      type.includes("top") ||
      type.includes("bottom")
    ) {
      pivotGroup.userData.axis = "x";
    }
  }
  else {
    pivotGroup.userData.axis =
      (
        type.includes("top") ||
        type.includes("bottom")
      )
        ? "x"
        : "y";
  }
  pivotGroup.userData.direction =
    type.includes("right")
      ? "right"
      : type.includes("left")
        ? "left"
        : type.includes("top")
          ? "top"
          : type.includes("bottom")
            ? "bottom"
            : null;
  pivotGroup.userData.closedRotation =
    0;
  pivotGroup.userData.previewReady =
    true;
  const isVolkswagen =
    type.includes("window_volkswagen_");
  pivotGroup.userData.isVolkswagen =
    isVolkswagen;
  if (isVolkswagen) {
    pivotGroup.userData.closedPosition =
      pivotGroup.position.clone();
    const mainBox =
      new THREE.Box3().setFromObject(
        mainGroup
      );
    const sashBox =
      new THREE.Box3().setFromObject(
        sashGroup
      );
    const closedBox =
      new THREE.Box3().setFromObject(
        sashGroup
      );
    const frameFront =
      mainBox.max.z;
    const sashFront =
      closedBox.max.z;
    const forwardDistance =
      frameFront -
      sashFront;
    const forwardPosition =
      pivotGroup.position.clone();
    forwardPosition.z +=
      forwardDistance;
    if (
      forwardDistance < 0
    ) {
      forwardPosition.z =
        pivotGroup.position.z;
    }
    const targetPosition =
      forwardPosition.clone();
    if (
      type.includes("right")
    ) {
      const distance =
        sashBox.max.x -
        mainBox.min.x;
      targetPosition.x -=
        distance;
    }
    else if (
      type.includes("left")
    ) {
      const distance =
        mainBox.max.x -
        sashBox.min.x;
      targetPosition.x +=
        distance;
    }
    pivotGroup.userData.volkswagenForward =
      forwardPosition;
    pivotGroup.userData.volkswagenTarget =
      targetPosition;
  }
  if (
    type === "window_dual_right" ||
    type === "window_dual_left" ||
    type === "door_dual_right" ||
    type === "door_dual_left"
  ) {
    sashGroup.updateWorldMatrix(
      true,
      false
    );
    const sashBox =
      new THREE.Box3().setFromObject(
        sashGroup
      );
    const sashCenter =
      sashBox.getCenter(
        new THREE.Vector3()
      );
    const sashMin =
      sashBox.min.clone();
    const sashMax =
      sashBox.max.clone();
    const secondPivotWorld =
      new THREE.Vector3(
        sashCenter.x,
        sashMin.y,
        sashCenter.z
      );
    const secondPivotLocal =
      pivotGroup.worldToLocal(
        secondPivotWorld.clone()
      );
    const secondPivot =
      new THREE.Group();
    secondPivot.name =
      "previewPivot";
    secondPivot.userData.previewReady =
      true;
    secondPivot.userData.isSecondary =
      true;
    secondPivot.userData.axis =
      "x";
    secondPivot.userData.direction =
      "top";
    secondPivot.userData.closedRotation =
      0;
    secondPivot.position.copy(
      secondPivotLocal
    );
    pivotGroup.add(
      secondPivot
    );
    sashGroup.updateWorldMatrix(
      true,
      false
    );
    const sashWorldPosition =
      new THREE.Vector3();
    const sashWorldQuaternion =
      new THREE.Quaternion();
    const sashWorldScale =
      new THREE.Vector3();
    sashGroup.getWorldPosition(
      sashWorldPosition
    );
    sashGroup.getWorldQuaternion(
      sashWorldQuaternion
    );
    sashGroup.getWorldScale(
      sashWorldScale
    );
    secondPivot.add(
      sashGroup
    );
    const secondLocalPosition =
      secondPivot.worldToLocal(
        sashWorldPosition.clone()
      );
    sashGroup.position.copy(
      secondLocalPosition
    );
    const secondInverseQuaternion =
      secondPivot
        .getWorldQuaternion(
          new THREE.Quaternion()
        )
        .invert();
    sashGroup.quaternion.copy(
      secondInverseQuaternion.multiply(
        sashWorldQuaternion
      )
    );
    const secondParentScale =
      secondPivot.getWorldScale(
        new THREE.Vector3()
      );
    sashGroup.scale.set(
      sashWorldScale.x /
      (secondParentScale.x || 1),
      sashWorldScale.y /
      (secondParentScale.y || 1),
      sashWorldScale.z /
      (secondParentScale.z || 1)
    );
    pivotGroup.userData.secondaryPivot =
      secondPivot;
  }
  return pivotGroup;
}
// صفحه‌های یراق با گوشه‌های گرد و لبه‌های نرم ساخته می‌شوند؛
// تمام هندسه‌ها در مختصات مستقل ساخته شده و به گروه همان لنگه متصل می‌شوند.
function createHardwarePlateGeometry(width, height, depth, radius = 6) {
  const halfW = width / 2;
  const halfH = height / 2;
  const r = Math.max(0, Math.min(radius, halfW, halfH));
  const shape = new THREE.Shape();
  shape.moveTo(-halfW + r, -halfH);
  shape.lineTo(halfW - r, -halfH);
  shape.quadraticCurveTo(halfW, -halfH, halfW, -halfH + r);
  shape.lineTo(halfW, halfH - r);
  shape.quadraticCurveTo(halfW, halfH, halfW - r, halfH);
  shape.lineTo(-halfW + r, halfH);
  shape.quadraticCurveTo(-halfW, halfH, -halfW, halfH - r);
  shape.lineTo(-halfW, -halfH + r);
  shape.quadraticCurveTo(-halfW, -halfH, -halfW + r, -halfH);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: Math.min(1.1, depth * 0.22),
    bevelThickness: Math.min(1.1, depth * 0.22),
    curveSegments: 8,
  });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function createHardwareFaceDiscGeometry(radius, depth, segments = 28) {
  const geometry = new THREE.CylinderGeometry(
    radius,
    radius,
    depth,
    segments
  );
  // محور استوانه را عمود بر صفحه در/پنجره (محور Z) می‌کنیم.
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

function addHardwareMesh(parent, geometry, material, name) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.userData.hardwarePart = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// هندسه دستگیره مطابق نمونه واقعی: یک میله گرد و یکپارچه که از صفحه نصب
// بیرون می‌آید، با قوس نرم به سمت پایین می‌پیچد و در انتها باریک و گرد می‌شود.
// در مختصات مدل، Y مثبت رو به پایین و Z عمق/بیرون‌زدگی از فریم است.
function createRealHandleCenterline(sideSign, rotateForDoor = false) {
  const out = distance => sideSign * distance;
  const points = [
    new THREE.Vector3(0, 0, out(0)),
    new THREE.Vector3(0, 0.5, out(7)),
    new THREE.Vector3(0, 2.5, out(16)),
    new THREE.Vector3(0, 8, out(25)),
    new THREE.Vector3(0, 18, out(32)),
    new THREE.Vector3(0, 32, out(37)),
    new THREE.Vector3(0, 51, out(39)),
    new THREE.Vector3(0, 78, out(39)),
    new THREE.Vector3(0, 108, out(39)),
    new THREE.Vector3(0, 133, out(39)),
  ];

  // جهت اهرم دستگیره در نسبت به نسخه قبلی برعکس شده است: ۹۰ درجه به سمت چپ.
  // صفحه نصب ثابت می‌ماند و فقط اهرم چرخانده می‌شود؛ دستگیره پنجره تغییر نمی‌کند.
  if (rotateForDoor) {
    const reverseTurn = new THREE.Vector3(0, 0, 1);
    points.forEach(point => point.applyAxisAngle(reverseTurn, Math.PI / 2));
  }

  return new THREE.CatmullRomCurve3(points, false, "centripetal", 0.38);
}

// لوله با شعاع متغیر؛ نزدیک صفحه کمی ضخیم‌تر است و به سمت انتهای دسته
// به‌آرامی باریک می‌شود. سطح گرد است، نه یک تیغه/ورق اکسترودشده.
function createTaperedHandleTubeGeometry(
  curve,
  rootRadius = 10.2,
  tipRadius = 7.6,
  tubularSegments = 88,
  radialSegments = 24
) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const indices = [];
  const ringSize = radialSegments + 1;

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const point = curve.getPointAt(t);
    // قطر از ریشه‌ی ضخیم‌تر به‌صورت پیوسته تا نوک باریک‌تر کم می‌شود.
    // ترکیب خطی و smoothstep باعث می‌شود باریک‌شدن از همان ابتدای دسته دیده شود
    // و در انتها بدون شکست به نوک گرد برسد.
    const smoothTaper = t * t * (3 - 2 * t);
    const taper = 0.42 * t + 0.58 * smoothTaper;
    const radius = rootRadius + (tipRadius - rootRadius) * taper;
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const radial = normal.clone().multiplyScalar(Math.cos(angle))
        .add(binormal.clone().multiplyScalar(Math.sin(angle)));
      positions.push(
        point.x + radial.x * radius,
        point.y + radial.y * radius,
        point.z + radial.z * radius
      );
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * ringSize + j;
      const b = (i + 1) * ringSize + j;
      const c = (i + 1) * ringSize + j + 1;
      const d = i * ringSize + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

// رنگ واقعی فریم از مسیر SVG فریم اصلی خوانده می‌شود تا صفحه نصب و اهرم
// دستگیره‌های پنجره و در دقیقاً با mainframe/windowframe/doorframe هماهنگ باشند.
function resolveHardwareColorFromFramePaths(paths) {
  const priorities = ["mainframe", "windowframe", "doorframe"];
  for (const wantedId of priorities) {
    const framePath = (paths || []).find(path => {
      const id = String(
        path.userData?.id || path.userData?.node?.id || ""
      ).toLowerCase();
      return id === wantedId;
    });
    if (!framePath) continue;

    let frameColor = framePath.color
      ? framePath.color.getHex()
      : null;
    const fill = framePath.userData?.style?.fill;
    if (fill && fill !== "none" && !String(fill).includes("url(")) {
      frameColor = cssColorToHex(fill);
    }
    if (Number.isFinite(frameColor)) return frameColor;
  }
  return currentPVCColor;
}

async function build3DFromSVG(
  svgString,
  modelId = null,
  options = {}
) {
  if (!svgString || !scene) {
    return false;
  }
  try {
    const loader = new SVGLoader();
    const svgData = loader.parse(
      svgString
    );
    const group = new THREE.Group();
    // خواندن مستقیم ویژگی از متن SVG؛ SVGLoader در بعضی نسخه‌ها ویژگی‌های سفارشی ریشه را در xml نگه نمی‌دارد.
    const shapeAttribute = String(svgString).match(/\bdata-design-shape\s*=\s*["']([^"']+)["']/i);
    const parsedDesignShape = shapeAttribute?.[1]
      || svgData.xml?.documentElement?.getAttribute?.("data-design-shape")
      || "rectangle";
    group.userData.designShape = String(parsedDesignShape).trim().toLowerCase();
    const openingGroups = new Map();
    const mullianMeshes = [];
    const addToCorrectOpening = (object, openingInfo) => {
      if (!openingInfo?.node) {
        group.add(object);
        return;
      }
      let sashGroup = openingGroups.get(openingInfo.node);
      if (!sashGroup) {
        sashGroup = new THREE.Group();
        sashGroup.name = openingInfo.type;
        sashGroup.userData.openingType = openingInfo.type;
        openingGroups.set(openingInfo.node, sashGroup);
        group.add(sashGroup);
      }
      sashGroup.add(object);
    };
    initMaterials();
    refreshMaterials();

    // صفحه پایه و اهرم دستگیره پنجره و در از همان رنگ فریم اصلی استفاده می‌کنند.
    // این مقدار در هر بار ساخت مدل دوباره از SVG خوانده می‌شود تا تغییر رنگ فریم
    // در مدل‌های بعدی نیز بدون رنگ سفید ثابت یا متریال شفاف اعمال شود.
    const hardwareFrameColor = resolveHardwareColorFromFramePaths(svgData.paths);
    if (handleMat) {
      handleMat.color.setHex(hardwareFrameColor);
      handleMat.needsUpdate = true;
    }

    for (const path of svgData.paths) {
      const origId =
        path.userData?.id ||
        path.userData?.node?.id ||
        "";
      console.log("3D SVG PATH:", origId);
      const type = getPathType(origId);
      const openingInfo = getOpeningInfo(path);
      const isMullian =
        String(origId).toLowerCase() === "vmullian";
      if (type === "other" && !isMullian) {
        continue;
      }
      let svgColor = null;
      if (path.color) {
        svgColor = path.color.getHex();
      }
      if (
        path.userData?.style?.fill
      ) {
        const fill =
          path.userData.style.fill;
        if (
          fill !== "none" &&
          !fill.includes("url(")
        ) {
          svgColor =
            cssColorToHex(fill);
        }
      }
      let material =
        pvcWhiteMat;
      let depth = 60;
      let zOffset = 0;
      if (type === "glass") {
        material = new THREE.MeshStandardMaterial({
          color: svgColor && svgColor !== 0x000000
            ? svgColor
            : currentGlassColor,
          roughness: 0.12,
          metalness: 0.02,
          transparent: true,
          opacity: 0.35,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        depth = 10;
        zOffset = 10;
      }
      else if (type === "frame") {
        if (svgColor) {
          material =
            new THREE.MeshStandardMaterial({
              color: svgColor,
              roughness: 0.36,
              metalness: 0.08,
            });
        }
        depth = 60;

        // اختلاف عمق بسیار کم باعث می‌شود فریم‌های روی‌هم
        // در نمای سه‌بعدی مرز مشخصی داشته باشند.
        const frameId = String(origId).toLowerCase();
        if (frameId === "windowframe") {
          zOffset = -7;
        } else if (frameId === "doorframe") {
          zOffset = -3;
        } else {
          zOffset = 0;
        }
      }
      else if (type === "handle") {
        material = handleMat;
        depth = 45;
        zOffset = 25;
      }
      else if (type === "hinge") {
        material = hingeMat;
        depth = 30;
        zOffset = 20;
      }
      else if (isMullian) {
        material = pvcWhiteMat;
        depth = 60;
        zOffset = 4;
      }
      else if (type === "panel") {
        material = new THREE.MeshStandardMaterial({
          color: svgColor || 0xf8fafc,
          roughness: 0.28,
          metalness: 0.12,
          side: THREE.DoubleSide,
        });
        depth = 32;
        zOffset = 16;
      }
      const shapes =
        SVGLoader.createShapes(path);
      // خطوط پنل به‌صورت سطح تخت روی جلوی پنل رسم می‌شوند؛ اکسترود ندارند.
      if (type === "panelLine") {
        const panelLineMaterial = new THREE.MeshBasicMaterial({
          color: 0x9ca3af,
          transparent: true,
          opacity: 0.32,
          depthTest: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        for (const shape of shapes) {
          const lineGeometry = new THREE.ShapeGeometry(shape);
          const lineMesh = new THREE.Mesh(lineGeometry, panelLineMaterial);
          lineMesh.position.z = 24.25;
          lineMesh.renderOrder = 12;
          lineMesh.userData.svgId = origId;
          group.add(lineMesh);
        }
        continue;
      }
      if (type === "frameLine") {
        const frameLineMaterial = new THREE.LineBasicMaterial({
          color: svgColor || 0x9ca3af,
          transparent: true,
          opacity: 0.9,
          depthTest: true,
          depthWrite: false,
        });
        const openingFrameOffset = openingInfo
          ? (String(openingInfo.type).includes("door") ? -3 : -7)
          : 0;

        for (const shape of shapes) {
          const points = shape.getPoints(32);
          if (points.length < 3) continue;

          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;
          let meanX = 0;
          let meanY = 0;

          for (const point of points) {
            minX = Math.min(minX, point.x);
            minY = Math.min(minY, point.y);
            maxX = Math.max(maxX, point.x);
            maxY = Math.max(maxY, point.y);
            meanX += point.x;
            meanY += point.y;
          }

          meanX /= points.length;
          meanY /= points.length;

          // جهت قطر از خود مسیر SVG گرفته می‌شود، اما شیب خط دقیقاً ۴۵ درجه است.
          let covariance = 0;
          for (const point of points) {
            covariance += (point.x - meanX) * (point.y - meanY);
          }

          const halfLength = Math.min(maxX - minX, maxY - minY) / 2;
          if (!Number.isFinite(halfLength) || halfLength < 0.5) continue;

          const direction = covariance >= 0 ? 1 : -1;
          const lineGeometry = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(meanX - halfLength, meanY - direction * halfLength, 0),
            new THREE.Vector3(meanX + halfLength, meanY + direction * halfLength, 0),
          ]);
          const lineMesh = new THREE.Line(lineGeometry, frameLineMaterial);
          lineMesh.position.z = openingFrameOffset + 30.8;
          lineMesh.renderOrder = 13;
          lineMesh.userData.svgId = origId;

          if (openingInfo) {
            let sashGroup = openingGroups.get(openingInfo.node);
            if (!sashGroup) {
              sashGroup = new THREE.Group();
              sashGroup.name = openingInfo.type;
              sashGroup.userData.openingType = openingInfo.type;
              openingGroups.set(openingInfo.node, sashGroup);
              group.add(sashGroup);
            }
            sashGroup.add(lineMesh);
          } else {
            group.add(lineMesh);
          }
        }
        continue;
      }
      // دستگیره سفید بر اساس عکس واقعی: صفحه نصب عمودی و دسته لوله‌ایِ خمیده.
      // پیچ/توپی برجسته روی صفحه وجود ندارد و ریشه دسته داخل صفحه فرو می‌رود.
      if (type === "handle") {
        const openingFrameOffset = openingInfo
          ? (String(openingInfo.type).includes("door") ? -3 : -7)
          : 0;
        for (const shape of shapes) {
          const boundsGeometry = new THREE.ShapeGeometry(shape);
          boundsGeometry.computeBoundingBox();
          const bounds = boundsGeometry.boundingBox;
          const sourceWidth = Math.max(1, bounds.max.x - bounds.min.x);
          const sourceHeight = Math.max(1, bounds.max.y - bounds.min.y);
          const centerX = (bounds.min.x + bounds.max.x) / 2;
          const centerY = (bounds.min.y + bounds.max.y) / 2;
          boundsGeometry.dispose();

          const isDoorHandle = String(openingInfo?.type || "").toLowerCase().includes("door");
          const plateWidth = Math.max(28, Math.min(36, sourceWidth * 1.5));
          // پایه پنجره کوتاه می‌ماند؛ پایه دستگیره در بلندتر و کشیده‌تر است.
          const plateHeight = isDoorHandle
            ? Math.max(156, Math.min(190, sourceHeight * 2.45))
            : Math.max(62, Math.min(78, sourceHeight * 1.15));
          const plateDepth = isDoorHandle ? 5 : 9.5;
          // پشت صفحه دقیقاً روی سطح جلوی فریم قرار می‌گیرد و هیچ فاصله‌ای ندارد.
          const plateForwardOffset = 0;
          const hardwareGroup = new THREE.Group();
          hardwareGroup.name = "whiteRealStyleHandleAssembly";
          hardwareGroup.userData.hardwareType = "white-handle";
          hardwareGroup.userData.svgId = origId;

          const addHandleSide = sideSign => {
            const plateInnerFaceZ = openingFrameOffset + sideSign * (30 + plateForwardOffset);
            const plate = addHardwareMesh(
              hardwareGroup,
              createHardwarePlateGeometry(plateWidth, plateHeight, plateDepth, 7),
              handleMat,
              sideSign > 0 ? "whiteHandleMountingPlateFront" : "whiteHandleMountingPlateRear"
            );
            // صفحه در مرکز محل اتصال دسته قرار دارد، نه پایین ساقه.
            plate.position.set(
              0,
              0,
              plateInnerFaceZ + sideSign * (plateDepth / 2)
            );

            const plateOuterFaceZ = plateInnerFaceZ + sideSign * plateDepth;
            const centerline = createRealHandleCenterline(sideSign, isDoorHandle);
            // ابتدای لوله داخل صفحه است تا بدون توپی یا استوانه واسط از آن بیرون بیاید.
            const leverRootZ = plateOuterFaceZ - sideSign * 8;
            const lever = addHardwareMesh(
              hardwareGroup,
              createTaperedHandleTubeGeometry(centerline, 11.8, 6.8),
              handleMat,
              "whiteRoundedCurvedHandle"
            );
            lever.position.z = leverRootZ;

            // سر دسته گرد و بسته است؛ شعاع نوک با قطر لوله هماهنگ شده است.
            const tipPoint = centerline.getPointAt(1);
            const tip = addHardwareMesh(
              hardwareGroup,
              new THREE.SphereGeometry(6.8, 24, 16),
              handleMat,
              "whiteRoundedHandleTip"
            );
            tip.position.set(
              tipPoint.x,
              tipPoint.y,
              leverRootZ + tipPoint.z
            );
          };

          addHandleSide(1);
          if (isDoorHandle) {
            // رابط داخلی فقط داخل ضخامت در قرار دارد و از دو صفحه بیرون نمی‌زند.
            const spindle = addHardwareMesh(
              hardwareGroup,
              new THREE.CylinderGeometry(3.2, 3.2, 60 + 2 * plateDepth, 20),
              handleMat,
              "whiteHandleHiddenThroughSpindle"
            );
            spindle.rotation.x = Math.PI / 2;
            spindle.position.z = openingFrameOffset;
            addHandleSide(-1);
          }

          hardwareGroup.position.set(centerX, centerY, 0);
          addToCorrectOpening(hardwareGroup, openingInfo);
        }
        continue;
      }

      // لولای سه‌بعدی سفید: صفحه نصب، استوانه مرکزی، بندهای اتصال و پیچ‌های سفید.
      if (type === "hinge") {
        const openingFrameOffset = openingInfo
          ? (String(openingInfo.type).includes("door") ? -3 : -7)
          : 0;
        for (const shape of shapes) {
          const boundsGeometry = new THREE.ShapeGeometry(shape);
          boundsGeometry.computeBoundingBox();
          const bounds = boundsGeometry.boundingBox;
          const sourceWidth = Math.max(1, bounds.max.x - bounds.min.x);
          const sourceHeight = Math.max(1, bounds.max.y - bounds.min.y);
          const centerX = (bounds.min.x + bounds.max.x) / 2;
          const centerY = (bounds.min.y + bounds.max.y) / 2;
          boundsGeometry.dispose();

          const isHorizontal = sourceWidth > sourceHeight;
          const hingeLength = Math.max(82, Math.min(104, Math.max(sourceWidth, sourceHeight) * 1.24));
          const hingeWidth = Math.max(25, Math.min(31, Math.min(sourceWidth, sourceHeight) * 1.34));
          const plateDepth = 4.5;
          const barrelRadius = 6.5;
          const hingeGroup = new THREE.Group();
          hingeGroup.name = "whiteDoorHingeAssembly";
          hingeGroup.userData.hardwareType = "white-hinge";
          hingeGroup.userData.svgId = origId;

          const plate = addHardwareMesh(
            hingeGroup,
            createHardwarePlateGeometry(hingeWidth, hingeLength, plateDepth, 6),
            hingeMat,
            "whiteHingeMountingPlate"
          );
          const faceZ = openingFrameOffset + 30;
          plate.position.z = faceZ + plateDepth / 2;

          const barrel = addHardwareMesh(
            hingeGroup,
            new THREE.CylinderGeometry(
              barrelRadius,
              barrelRadius,
              hingeLength - 13,
              32,
              1,
              false
            ),
            hingeMat,
            "whiteHingeBarrel"
          );
          barrel.position.z = faceZ + plateDepth + barrelRadius * 0.72;

          // دو حلقه ظریف، محل تقسیم قطعات استوانه‌ای لولا را نشان می‌دهند.
          [-1, 1].forEach(sign => {
            const band = addHardwareMesh(
              hingeGroup,
              new THREE.CylinderGeometry(barrelRadius + 0.65, barrelRadius + 0.65, 3.2, 32),
              hingeMat,
              "whiteHingeBarrelBand"
            );
            band.position.y = sign * hingeLength * 0.19;
            band.position.z = faceZ + plateDepth + barrelRadius * 0.72;
          });

          // چهار پیچ نصب سفید، در دو طرف محور لولا قرار می‌گیرند.
          [-1, 1].forEach(signY => {
            [-1, 1].forEach(signX => {
              const screw = addHardwareMesh(
                hingeGroup,
                createHardwareFaceDiscGeometry(2.45, 1.2, 18),
                hingeMat,
                "whiteHingeFixingScrew"
              );
              screw.position.set(
                signX * (hingeWidth / 2 - 5.1),
                signY * hingeLength * 0.34,
                faceZ + plateDepth + 0.35
              );
            });
          });

          if (isHorizontal) {
            hingeGroup.rotation.z = Math.PI / 2;
          }
          hingeGroup.position.set(centerX, centerY, 0);
          addToCorrectOpening(hingeGroup, openingInfo);
        }
        continue;
      }

      for (const shape of shapes) {
        const extrudeSettings = {
          steps: 1,
          depth: depth,
          bevelEnabled: type === "frame",
          bevelSegments: 3,
          bevelSize: 1.4,
          bevelThickness: 1.2
        };
        const geometry =
          new THREE.ExtrudeGeometry(
            shape,
            extrudeSettings
          );
        geometry.computeVertexNormals();
        geometry.translate(
          0,
          0,
          -depth / 2
        );
        const mesh =
          new THREE.Mesh(
            geometry,
            material
          );
        // تمام قطعات فریم در و پنجره، حتی اگر شناسه نوع متفاوتی داشته باشند، سایه می‌اندازند.
        const isFrameShadowCaster = type === "frame" || /frame/i.test(String(origId || ""));
        mesh.castShadow = isFrameShadowCaster || type === "panel" || isMullian;
        mesh.receiveShadow = isFrameShadowCaster || type === "panel" || isMullian;
        mesh.position.z =
          zOffset;
        if (type === "glass") {
          // شیشه بعد از کف رسم شود، اما عمق را مسدود نکند.
          mesh.renderOrder = 2;
        }
        if (
          type === "handle" &&
          String(origId).toLowerCase() === "handlehand"
        ) {
          mesh.position.z += 25;
          mesh.scale.z = 0.50;
        }
        mesh.userData.svgId =
          origId;
        if (isMullian) {
          mullianMeshes.push({
            mesh,
            sourceNode: path.userData?.node
          });
        }
        if (type === "frame") {
          const pathId =
            String(origId).toLowerCase();
          const isMainFrame =
            pathId === "mainframe";
          const isWindowFrame =
            pathId === "windowframe";
          const edgeGeometry =
            new THREE.EdgesGeometry(
              geometry,
              35
            );
          const positions =
            edgeGeometry.attributes.position.array;
          const filteredPositions = [];
          if (isWindowFrame) {
            const geometryBox =
              new THREE.Box3().setFromBufferAttribute(
                geometry.attributes.position,
                0
              );
            const minX = geometryBox.min.x;
            const maxX = geometryBox.max.x;
            const minY = geometryBox.min.y;
            const maxY = geometryBox.max.y;
            const margin = 1;
            for (
              let i = 0;
              i < positions.length;
              i += 6
            ) {
              const x1 = positions[i];
              const y1 = positions[i + 1];
              const x2 = positions[i + 3];
              const y2 = positions[i + 4];
              const isOuterEdge =
                (
                  Math.abs(x1 - minX) < margin &&
                  Math.abs(x2 - minX) < margin
                ) ||
                (
                  Math.abs(x1 - maxX) < margin &&
                  Math.abs(x2 - maxX) < margin
                ) ||
                (
                  Math.abs(y1 - minY) < margin &&
                  Math.abs(y2 - minY) < margin
                ) ||
                (
                  Math.abs(y1 - maxY) < margin &&
                  Math.abs(y2 - maxY) < margin
                );
              if (!isOuterEdge) {
                filteredPositions.push(
                  x1,
                  y1,
                  positions[i + 2],
                  x2,
                  y2,
                  positions[i + 5]
                );
              }
            }
          } else {
            for (
              let i = 0;
              i < positions.length;
              i += 6
            ) {
              filteredPositions.push(
                positions[i],
                positions[i + 1],
                positions[i + 2],
                positions[i + 3],
                positions[i + 4],
                positions[i + 5]
              );
            }
          }
          if (filteredPositions.length > 0) {
            const filteredGeometry =
              new THREE.BufferGeometry();
            filteredGeometry.setAttribute(
              "position",
              new THREE.Float32BufferAttribute(
                filteredPositions,
                3
              )
            );
            const edgeMaterial =
              new THREE.LineBasicMaterial({
                color: 0x64748b,
                transparent: true,
                opacity: 0.52,
                depthTest: true,
                depthWrite: false
              });
            const edgeLines =
              new THREE.LineSegments(
                filteredGeometry,
                edgeMaterial
              );
            edgeLines.renderOrder = 10;
            edgeLines.position.z = 0.5;
            mesh.add(edgeLines);
          }
        }
        if (openingInfo) {
          let sashGroup =
            openingGroups.get(
              openingInfo.node
            );
          if (!sashGroup) {
            sashGroup =
              new THREE.Group();
            sashGroup.name =
              openingInfo.type;
            sashGroup.userData.openingType =
              openingInfo.type;
            openingGroups.set(
              openingInfo.node,
              sashGroup
            );
            group.add(
              sashGroup
            );
          }
          sashGroup.add(
            mesh
          );
        } else {
          group.add(
            mesh
          );
        }
      }
    }
    for (const { mesh, sourceNode } of mullianMeshes) {
      const parentNode = sourceNode?.parentNode;
      const fixedNode = Array.from(
        parentNode?.children || []
      ).find(node => {
        const id = String(node.id || "").toLowerCase();
        return (
          id === "window_simple_left_nohandle" ||
          id === "window_simple_right_nohandle" ||
          id === "door_simple_left_nohandle" ||
          id === "door_simple_right_nohandle"
        );
      });
      let fixedGroup = fixedNode
        ? openingGroups.get(fixedNode)
        : null;
      // اگر نود مستقیم پیدا نشد، از بین گروه‌های بازشو پیدا کن
      if (!fixedGroup) {
        for (const [node, sashGroup] of openingGroups) {
          const id = String(node.id || "").toLowerCase();
          if (
            id === "window_simple_left_nohandle" ||
            id === "window_simple_right_nohandle" ||
            id === "door_simple_left_nohandle" ||
            id === "door_simple_right_nohandle"
          ) {
            fixedGroup = sashGroup;
            break;
          }
        }
      }
      if (fixedGroup) {
        fixedGroup.attach(mesh);
        // مولین را کمی به عقب ببر
        mesh.position.z -= 25;
        console.log(
          "مولین به لنگه متصل شد:",
          fixedGroup.userData.openingType
        );
      } else {
        console.warn(
          "مولین ساخته شده، اما گروه لنگه ساده پیدا نشد."
        );
      }
    }
    group.scale.set(
      1,
      -1,
      1
    );
    group.updateMatrixWorld(true);
    for (
      const sashGroup
      of openingGroups.values()
    ) {
      const pivotGroup = setupOpeningPivot(group, sashGroup);
      if (pivotGroup) {
        pivotGroup.position.z += 20;
      } else if (sashGroup.userData.openingType === "window_simple") {
        sashGroup.position.z += 20;
      }
    }
    group.updateMatrixWorld(true);
    let box =
      new THREE.Box3().setFromObject(
        group
      );
    if (box.isEmpty()) {
      console.warn(
        "مدل سه‌بعدی خالی است"
      );
      return false;
    }
    const center =
      box.getCenter(
        new THREE.Vector3()
      );
    group.position.x -= center.x;
    group.position.y -= center.y;
    group.position.z -= center.z;
    let detectedDoorFrame = false;
    group.traverse(child => {
      if (String(child.userData?.svgId || "").toLowerCase() === "doorframe") {
        detectedDoorFrame = true;
      }
    });
    group.userData.hasDoorFrame = detectedDoorFrame;
    // نگه‌داشتن عمق اولیه برای بازگرداندن مدل هنگام تغییر طرح کف.
    group.userData.baseZ = group.position.z;
    group.updateMatrixWorld(true);
    scene.add(group);
    if (options.append) {
      additionalModelGroups.push(group);
    } else {
      mainGroup = group;
      additionalModelGroups = [];
    }

    if (!options.deferEnvironment && floorGrid) {
      const modelBox = new THREE.Box3().setFromObject(group);
      const hasDoorFrame = !!group.userData.hasDoorFrame;
      const wallMountOffset = floorStyleIndex === 2 && !hasDoorFrame ? 700 : (isMobile3D ? 24 : 8);
      floorGrid.position.y = modelBox.min.y - wallMountOffset;

      if (floorStyleIndex === 2) {
        const wallFrontZ = floorGrid.position.z - 90;
        recessMainFrameHalfIntoWall(group, wallFrontZ);
        group.updateMatrixWorld(true);
        updateBrickWallOpening(group);
      }
    }

    if (!options.deferCamera) {
      const cameraBox = new THREE.Box3().setFromObject(group);
      const size = cameraBox.getSize(new THREE.Vector3());
      const modelCenter = cameraBox.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      const fov = camera.fov * Math.PI / 180;
      let distance = Math.abs(maxDim / (2 * Math.tan(fov / 2)));
      const isMobile = window.matchMedia("(max-width: 768px)").matches;
      distance *= isMobile ? 1.85 : 1.35;
      camera.position.set(distance * 0.75, distance * 0.45, distance);
      controls.target.copy(modelCenter);
      controls.minDistance = Math.max(maxDim * 0.15, 10);
      controls.maxDistance = Math.max(maxDim * 8, 1000);
      camera.lookAt(modelCenter);
      controls.update();
    }
    if (!options.deferCurrentId) currentModelId = modelId;
    return true;
  } catch (error) {
    console.error(
      "خطا در ساخت مدل سه بعدی:",
      error
    );
    return false;
  }
}
export async function update3DModels(models) {
  if (!Array.isArray(models) || !models.length || !scene) return false;
  const validModels = models.filter(item => item?.svg);
  if (!validModels.length) return false;

  clearPreviousModel();
  try {
    for (let index = 0; index < validModels.length; index++) {
      const item = validModels[index];
      const built = await build3DFromSVG(item.svg, item.id ?? index, {
        append: index > 0,
        deferEnvironment: true,
        deferCamera: true,
        deferCurrentId: true
      });
      if (!built) {
        clearPreviousModel();
        return false;
      }
    }

    const groups = getAllModelGroups();
    if (!groups.length) return false;
    const panelGap = 650;
    const placements = groups.map(group => {
      const groupBox = new THREE.Box3().setFromObject(group);
      const frameBox = getMainFrameWorldBox(group) || groupBox;
      const frameWidth = Math.max(100, frameBox.max.x - frameBox.min.x);
      const margin = Math.max(1000, frameWidth * 0.75);
      return {
        group,
        groupBox,
        frameBox,
        frameWidth,
        margin,
        panelWidth: frameWidth + margin * 2
      };
    });
    const totalWidth = placements.reduce((sum, item) => sum + item.panelWidth, 0) + panelGap * (placements.length - 1);
    if (floorStyleIndex === 2 && floorGrid) {
      const floorWidth = Math.max(7500, totalWidth + 1200);
      floorGrid.traverse(child => {
        const parameters = child.geometry?.parameters;
        if (!child.isMesh || !parameters ||
            Math.abs((parameters.width || 0) - 7500) > 0.1 ||
            Math.abs((parameters.depth || 0) - 3750) > 0.1) return;
        const height = parameters.height || 24;
        const depth = parameters.depth || 3750;
        child.geometry.dispose();
        child.geometry = new THREE.BoxGeometry(floorWidth, height, depth);
      });
    }
    let cursor = -totalWidth / 2;

    placements.forEach(item => {
      const frameCenterX = (item.frameBox.min.x + item.frameBox.max.x) / 2;
      const targetFrameCenterX = cursor + item.margin + item.frameWidth / 2;
      item.group.position.x += targetFrameCenterX - frameCenterX;
      item.group.position.y += -item.groupBox.min.y;
      item.group.userData.batchBaseY = item.group.position.y;
      item.group.updateMatrixWorld(true);
      cursor += item.panelWidth + panelGap;
    });

    batchModelActive = true;
    if (floorGrid) applyBatchFloorStyle(floorStyleIndex);

    const combinedBox = new THREE.Box3();
    groups.forEach(group => combinedBox.union(new THREE.Box3().setFromObject(group)));
    const size = combinedBox.getSize(new THREE.Vector3());
    const center = combinedBox.getCenter(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    const fov = camera.fov * Math.PI / 180;
    let distance = Math.abs(maxDim / (2 * Math.tan(fov / 2)));
    distance *= window.matchMedia("(max-width: 768px)").matches ? 1.85 : 1.35;
    camera.position.set(distance * 0.75, distance * 0.45, distance);
    controls.target.copy(center);
    controls.minDistance = Math.max(maxDim * 0.15, 10);
    controls.maxDistance = Math.max(maxDim * 8, 1000);
    camera.lookAt(center);
    controls.update();

    currentSVGString = validModels.map(item => item.svg).join("\n<!-- model -->\n");
    currentModelId = validModels.map(item => String(item.id ?? "")).join("|");
    window.dispatchEvent(new CustomEvent("onModelUpdated", {
      detail: { success: true, id: currentModelId, timestamp: Date.now() }
    }));
    return true;
  } catch (error) {
    console.error("خطا در ساخت چند مدل سه‌بعدی:", error);
    clearPreviousModel();
    return false;
  }
}

function preview3DWindow() {
  const modelGroups = getAllModelGroups();
  if (!modelGroups.length) return;
  if (preview3DAnimation) {
    cancelAnimationFrame(
      preview3DAnimation
    );
    preview3DAnimation = null;
  }
  const pivotGroups = [];
  modelGroups.forEach(modelGroup => {
    modelGroup.traverse(child => {
      if (!child.isGroup) return;
      if (child.name === "previewPivot" && child.userData?.previewReady) {
        pivotGroups.push(child);
      }
    });
  });
  if (!pivotGroups.length) {
    console.warn(
      "هیچ لنگه بازشویی برای پیش‌نمایش پیدا نشد"
    );
    return;
  }
  const primaryPivots =
    pivotGroups.filter(
      (pivot) =>
        !pivot.userData?.isSecondary
    );
  const secondaryPivots =
    pivotGroups.filter(
      (pivot) =>
        pivot.userData?.isSecondary
    );
  function animatePivot(
    pivotGroup,
    targetRotation,
    duration,
    onComplete
  ) {
    const axis =
      pivotGroup.userData.axis;
    const startRotation =
      pivotGroup.rotation[axis];
    const startTime =
      performance.now();
    function easeInOut(t) {
      return t < 0.5
        ? 2 * t * t
        : 1 -
        Math.pow(
          -2 * t + 2,
          2
        ) / 2;
    }
    function animate(now) {
      const progress =
        Math.min(
          (
            now -
            startTime
          ) /
          duration,
          1
        );
      const eased =
        easeInOut(progress);
      pivotGroup.rotation[axis] =
        startRotation +
        (
          targetRotation -
          startRotation
        ) *
        eased;
      if (
        progress < 1
      ) {
        preview3DAnimation =
          requestAnimationFrame(
            animate
          );
        return;
      }
      pivotGroup.rotation[axis] =
        targetRotation;
      if (onComplete) {
        onComplete();
      }
    }
    preview3DAnimation =
      requestAnimationFrame(
        animate
      );
  }
  function animateVolkswagen(
    pivotGroup,
    direction,
    onComplete
  ) {
    const closedPosition =
      pivotGroup.position.clone();
    const forwardPosition =
      closedPosition.clone();
    const targetPosition =
      closedPosition.clone();
    // محدوده پنجره فولکس واگنی
    const volkswagenBox =
      new THREE.Box3().setFromObject(pivotGroup);
    const centerY =
      (volkswagenBox.min.y + volkswagenBox.max.y) / 2;
    // بررسی وجود در یا پنجره در سمت راست یا چپ
    let hasNeighbor = false;
    mainGroup.traverse((child) => {
      if (
        hasNeighbor ||
        !child.isGroup ||
        !child.userData?.openingType ||
        child === pivotGroup
      ) {
        return;
      }
      const type = String(
        child.userData.openingType
      ).toLowerCase();
      if (
        !type.startsWith("window_") &&
        !type.startsWith("door_")
      ) {
        return;
      }
      const otherBox =
        new THREE.Box3().setFromObject(child);
      if (otherBox.isEmpty()) {
        return;
      }
      // فقط همسایه‌هایی که از نظر ارتفاع
      // با پنجره فولکس واگنی هم‌پوشانی دارند
      const verticalOverlap =
        otherBox.max.y > volkswagenBox.min.y &&
        otherBox.min.y < volkswagenBox.max.y;
      if (!verticalOverlap) {
        return;
      }
      // بررسی مجاورت در سمت حرکت پنجره
      const gap = 5;
      if (direction === "right") {
        if (
          otherBox.max.x <= volkswagenBox.min.x + gap &&
          otherBox.max.x >= volkswagenBox.min.x - 100
        ) {
          hasNeighbor = true;
        }
      } else if (direction === "left") {
        if (
          otherBox.min.x >= volkswagenBox.max.x - gap &&
          otherBox.min.x <= volkswagenBox.max.x + 100
        ) {
          hasNeighbor = true;
        }
      }
    });
    // سمت خالی: 50، سمت دارای همسایه: 70
    const forwardDistance =
      hasNeighbor ? 70 : 50;
    forwardPosition.z += forwardDistance;
    targetPosition.copy(forwardPosition);
    if (direction === "right") {
      targetPosition.x -= 250;
    } else if (direction === "left") {
      targetPosition.x += 250;
    }
    function easeInOut(t) {
      return t < 0.5
        ? 2 * t * t
        : 1 - Math.pow(-2 * t + 2, 2) / 2;
    }
    function animatePosition(from, to, duration, callback) {
      const startTime = performance.now();
      function animate(now) {
        const progress = Math.min(
          (now - startTime) / duration,
          1
        );
        const eased = easeInOut(progress);
        pivotGroup.position.x =
          from.x + (to.x - from.x) * eased;
        pivotGroup.position.y =
          from.y + (to.y - from.y) * eased;
        pivotGroup.position.z =
          from.z + (to.z - from.z) * eased;
        if (progress < 1) {
          preview3DAnimation =
            requestAnimationFrame(animate);
          return;
        }
        pivotGroup.position.copy(to);
        if (callback) callback();
      }
      preview3DAnimation =
        requestAnimationFrame(animate);
    }
    animatePosition(
      closedPosition,
      forwardPosition,
      500,
      () => {
        animatePosition(
          forwardPosition,
          targetPosition,
          1200,
          () => {
            setTimeout(() => {
              animatePosition(
                targetPosition,
                forwardPosition,
                1200,
                () => {
                  animatePosition(
                    forwardPosition,
                    closedPosition,
                    500,
                    onComplete
                  );
                }
              );
            }, 500);
          }
        );
      }
    );
  }
  function getSecondaryForPrimary(
    primary
  ) {
    let result = null;
    primary.traverse(
      (child) => {
        if (
          result ||
          !child.isGroup
        ) {
          return;
        }
        if (
          child.name === "previewPivot" &&
          child.userData?.previewReady &&
          child.userData?.isSecondary
        ) {
          result = child;
        }
      }
    );
    return result;
  }
  function openPrimary(index) {
    if (
      index >=
      primaryPivots.length
    ) {
      openSecondary(0);
      return;
    }
    const pivotGroup =
      primaryPivots[index];
    const direction =
      pivotGroup.userData.direction;
    if (
      pivotGroup.userData.isVolkswagen
    ) {
      animateVolkswagen(
        pivotGroup,
        direction,
        () => {
          openPrimary(
            index + 1
          );
        }
      );
      return;
    }
    const openingType =
      String(
        pivotGroup.userData.openingType || ""
      ).toLowerCase();
    const isRadial =
      openingType.includes("window_radial_");
    let targetRotation = 0;
    if (isRadial) {
      const rotation180 =
        THREE.MathUtils.degToRad(90);
      if (
        direction === "right"
      ) {
        targetRotation =
          -rotation180;
      }
      else if (
        direction === "left"
      ) {
        targetRotation =
          rotation180;
      }
      else if (
        direction === "top"
      ) {
        targetRotation =
          -rotation180;
      }
      else if (
        direction === "bottom"
      ) {
        targetRotation =
          rotation180;
      }
    }
    else {
      if (
        direction === "right"
      ) {
        targetRotation =
          -THREE.MathUtils.degToRad(45);
      }
      else if (
        direction === "left"
      ) {
        targetRotation =
          THREE.MathUtils.degToRad(45);
      }
      else if (
        direction === "top"
      ) {
        targetRotation =
          -THREE.MathUtils.degToRad(45);
      }
      else if (
        direction === "bottom"
      ) {
        targetRotation =
          THREE.MathUtils.degToRad(45);
      }
    }
    animatePivot(
      pivotGroup,
      targetRotation,
      1800,
      () => {
        openPrimary(
          index + 1
        );
      }
    );
  }
  function openSecondary(index) {
    if (index >= primaryPivots.length) {
      setTimeout(() => {
        closeSecondary(secondaryPivots.length - 1);
      }, 3000);
      return;
    }
    const primary = primaryPivots[index];
    const secondary = getSecondaryForPrimary(primary);
    if (!secondary) {
      openSecondary(index + 1);
      return;
    }
    animatePivot(
      secondary,
      -THREE.MathUtils.degToRad(10),
      1800,
      () => {
        openSecondary(index + 1);
      }
    );
  }
  function closeSecondary(index) {
    if (index < 0) {
      startClosingPrimary(primaryPivots.length - 1);
      return;
    }
    const secondary = secondaryPivots[index];
    animatePivot(
      secondary,
      0,
      1800,
      () => {
        closeSecondary(index - 1);
      }
    );
  }
  function startClosingPrimary(index) {
    if (index < 0) {
      primaryPivots.forEach((pivotGroup) => {
        pivotGroup.rotation[
          pivotGroup.userData.axis
        ] = 0;
      });
      secondaryPivots.forEach((pivotGroup) => {
        pivotGroup.rotation[
          pivotGroup.userData.axis
        ] = 0;
      });
      preview3DAnimation = null;
      return;
    }
    const pivotGroup = primaryPivots[index];
    animatePivot(
      pivotGroup,
      0,
      1800,
      () => {
        startClosingPrimary(index - 1);
      }
    );
  }
  openPrimary(0);
}
export async function update3DModel(
  svgString,
  id = null
) {
  if (!svgString) {
    return false;
  }
  if (
    svgString === currentSVGString &&
    id === currentModelId
  ) {
    resize3D();
    return true;
  }
  clearPreviousModel();
  currentSVGString = svgString;
  currentModelId = id;
  const success = await build3DFromSVG(svgString, id);
  if (!success) {
    clearPreviousModel();
    return false;
  }
  if (success) {
    window.dispatchEvent(
      new CustomEvent(
        "onModelUpdated",
        {
          detail: {
            success: true,
            id: id,
            timestamp: Date.now(),
          },
        }
      )
    );
  }
  return success;
}
export function clear3DModel() {
  clearPreviousModel();
  currentSVGString = "";
  currentModelId = null;
  if (controls) {
    controls.target.set(
      0,
      0,
      0
    );
  }
}
let buttonRotateAnimation = null;
let activeRotateDirection = null;
let rotateStartTime = null;
let rotateStartCameraPosition = null;
let rotateStartTarget = null;
let rotateStartQuaternion = null;
const BUTTON_ROTATE_SPEED =
  THREE.MathUtils.degToRad(90);
const BUTTON_VERTICAL_LIMIT =
  THREE.MathUtils.degToRad(90);
function startButtonRotation(direction) {
  if (!controls || !camera) return;
  if (activeRotateDirection === direction) {
    return;
  }
  stopButtonRotation();
  activeRotateDirection = direction;
  rotateStartTime = performance.now();
  rotateStartCameraPosition =
    camera.position.clone();
  rotateStartTarget =
    controls.target.clone();
  rotateStartQuaternion =
    camera.quaternion.clone();
  animateButtonRotation();
}
function animateButtonRotation() {
  if (!activeRotateDirection) {
    return;
  }
  const now = performance.now();
  const elapsed =
    (now - rotateStartTime) / 1000;
  let angle =
    BUTTON_ROTATE_SPEED * elapsed;
  const isVertical =
    activeRotateDirection === "up" ||
    activeRotateDirection === "down";
  if (isVertical) {
    angle = Math.min(
      angle,
      BUTTON_VERTICAL_LIMIT
    );
  }
  const offset =
    rotateStartCameraPosition
      .clone()
      .sub(rotateStartTarget);
  const worldUp =
    new THREE.Vector3(0, 1, 0);
  const cameraRight =
    new THREE.Vector3(1, 0, 0)
      .applyQuaternion(
        rotateStartQuaternion
      )
      .normalize();
  let axis = null;
  let signedAngle = angle;
  if (
    activeRotateDirection === "right"
  ) {
    axis = worldUp;
    signedAngle = -angle;
  }
  if (
    activeRotateDirection === "left"
  ) {
    axis = worldUp;
    signedAngle = angle;
  }
  if (
    activeRotateDirection === "up"
  ) {
    axis = cameraRight;
    signedAngle = -angle;
  }
  if (
    activeRotateDirection === "down"
  ) {
    axis = cameraRight;
    signedAngle = angle;
  }
  if (!axis) {
    stopButtonRotation();
    return;
  }
  const quaternion =
    new THREE.Quaternion();
  quaternion.setFromAxisAngle(
    axis,
    signedAngle
  );
  const newOffset =
    offset
      .clone()
      .applyQuaternion(
        quaternion
      );
  camera.position
    .copy(rotateStartTarget)
    .add(newOffset);
  controls.target
    .copy(rotateStartTarget);
  camera.lookAt(
    controls.target
  );
  controls.update();
  if (
    isVertical &&
    angle >= BUTTON_VERTICAL_LIMIT
  ) {
    buttonRotateAnimation = null;
    activeRotateDirection = null;
    return;
  }
  buttonRotateAnimation =
    requestAnimationFrame(
      animateButtonRotation
    );
}
function stopButtonRotation() {
  activeRotateDirection = null;
  if (buttonRotateAnimation) {
    cancelAnimationFrame(
      buttonRotateAnimation
    );
    buttonRotateAnimation = null;
  }
  rotateStartTime = null;
  rotateStartCameraPosition = null;
  rotateStartTarget = null;
  rotateStartQuaternion = null;
}
let zoomAnimation = null;
let activeZoomDirection = null;
let zoomLastFrameTime = 0;
// زوم نسبتی است؛ برای ابعاد مختلف مدل، سرعت و مقدار حرکت یکسان می‌ماند.
const BUTTON_ZOOM_RATE = 0.72;
function startButtonZoom(direction) {
  if (!controls || !camera) return;
  if (activeZoomDirection === direction) return;
  stopButtonZoom();
  activeZoomDirection = direction;
  zoomLastFrameTime = 0;
  zoomAnimation = requestAnimationFrame(animateButtonZoom);
}
function animateButtonZoom(timestamp) {
  if (!activeZoomDirection || !controls || !camera) return;
  const deltaSeconds = zoomLastFrameTime
    ? Math.min((timestamp - zoomLastFrameTime) / 1000, 0.05)
    : 1 / 60;
  zoomLastFrameTime = timestamp;

  const offset = camera.position.clone().sub(controls.target);
  const distance = offset.length();
  const minDistance = Math.max(Number(controls.minDistance) || 0, 1);
  const maxDistance = Number.isFinite(controls.maxDistance)
    ? controls.maxDistance
    : distance * 10;
  const factor = Math.exp(
    (activeZoomDirection === "in" ? -1 : 1) *
    BUTTON_ZOOM_RATE * deltaSeconds
  );
  const nextDistance = THREE.MathUtils.clamp(
    distance * factor,
    minDistance,
    maxDistance
  );

  camera.position.copy(controls.target).add(
    offset.normalize().multiplyScalar(nextDistance)
  );
  controls.update();

  if (
    (activeZoomDirection === "in" && nextDistance <= minDistance + 0.01) ||
    (activeZoomDirection === "out" && nextDistance >= maxDistance - 0.01)
  ) {
    stopButtonZoom();
    return;
  }
  zoomAnimation = requestAnimationFrame(animateButtonZoom);
}
function stopButtonZoom() {
  activeZoomDirection = null;
  zoomLastFrameTime = 0;
  if (zoomAnimation) {
    cancelAnimationFrame(
      zoomAnimation
    );
    zoomAnimation = null;
  }
}
function is3DControlButton(target) {
  return target.closest(
    "#wd3DRotateRightButton, " +
    "#wd3DRotateLeftButton, " +
    "#wd3DRotateUpButton, " +
    "#wd3DRotateDownButton, " +
    "#wd3DZoomInButton, " +
    "#wd3DZoomOutButton"
  );
}
document.addEventListener(
  "pointerdown",
  (event) => {
    const button =
      is3DControlButton(event.target);
    if (!button) {
      return;
    }
    if (
      event.pointerType === "mouse" &&
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (
      button.setPointerCapture &&
      event.pointerId !== undefined
    ) {
      try {
        button.setPointerCapture(
          event.pointerId
        );
      } catch (error) {
      }
    }
    if (
      button.id ===
      "wd3DRotateRightButton"
    ) {
      startButtonRotation("right");
      return;
    }
    if (
      button.id ===
      "wd3DRotateLeftButton"
    ) {
      startButtonRotation("left");
      return;
    }
    if (
      button.id ===
      "wd3DRotateUpButton"
    ) {
      startButtonRotation("up");
      return;
    }
    if (
      button.id ===
      "wd3DRotateDownButton"
    ) {
      startButtonRotation("down");
      return;
    }
    if (
      button.id ===
      "wd3DZoomInButton"
    ) {
      startButtonZoom("in");
      return;
    }
    if (
      button.id ===
      "wd3DZoomOutButton"
    ) {
      startButtonZoom("out");
      return;
    }
  },
  {
    passive: false
  }
);
document.addEventListener(
  "pointerup",
  (event) => {
    const button =
      is3DControlButton(event.target);
    if (!button) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    stopButtonRotation();
    stopButtonZoom();
    if (
      button.releasePointerCapture &&
      event.pointerId !== undefined
    ) {
      try {
        if (
          button.hasPointerCapture &&
          button.hasPointerCapture(
            event.pointerId
          )
        ) {
          button.releasePointerCapture(
            event.pointerId
          );
        }
      } catch (error) {
      }
    }
  },
  {
    passive: false
  }
);
document.addEventListener(
  "pointercancel",
  (event) => {
    const button =
      is3DControlButton(event.target);
    if (!button) {
      return;
    }
    stopButtonRotation();
    stopButtonZoom();
  },
  {
    passive: true
  }
);
window.addEventListener(
  "blur",
  () => {
    stopButtonRotation();
    stopButtonZoom();
  }
);
window.update3DModel =
  update3DModel;
window.update3DModels =
  update3DModels;
window.init3D =
  init3D;
window.set3DTheme =
  set3DTheme;
window.set3DFloorStyle =
  set3DFloorStyle;
window.cycle3DFloorStyle =
  cycle3DFloorStyle;
window.resize3D =
  resize3D;
window.clear3DModel =
  clear3DModel;
document.addEventListener(
  "click",
  (event) => {
    const button =
      event.target.closest(
        "#wd3DPreviewButton"
      );
    if (!button) {
      return;
    }
    preview3DWindow();
  }
);