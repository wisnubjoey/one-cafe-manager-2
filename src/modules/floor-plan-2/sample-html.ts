import {
  normalizeFloorPlan2Draft,
  type NormalizedFloorPlan2Draft,
} from "./schema";

export type SampleHighFidelityPreset = {
  id: string;
  title: string;
  description: string;
  suggestedName: string;
  draft: NormalizedFloorPlan2Draft;
};

const SAMPLE_HTML = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>High-Fidelity 3D Floor Plan</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #EFECE6; user-select: none; }
    #canvas-container { position: fixed; inset: 0; z-index: 1; }
    #labels-container { position: fixed; inset: 0; pointer-events: none; z-index: 10; overflow: hidden; }
    .table-badge { position: absolute; transform: translate(-50%, -100%); pointer-events: auto; cursor: pointer; transition: transform 0.15s ease; }
    .table-badge:hover { transform: translate(-50%, -108%) scale(1.05); }
  </style>
  <script type="importmap">
    {
      "imports": {
        "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
        "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
      }
    }
  </script>
</head>
<body>
  <div id="canvas-container"></div>
  <div id="labels-container"></div>

  <header class="fixed top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
    <div class="pointer-events-auto bg-white/95 backdrop-blur border border-neutral-200 shadow-sm rounded-2xl px-3.5 py-2 flex items-center gap-3">
      <span class="w-2.5 h-2.5 rounded-full bg-[#14532D]"></span>
      <div>
        <div class="text-xs font-bold text-neutral-900">HIGH-FIDELITY 3D FLOOR</div>
        <div class="text-[11px] text-neutral-500">9 Meja &bull; Sofa L-Shape &bull; Tembok &bull; Gazebo VIP</div>
      </div>
    </div>

    <div class="pointer-events-auto bg-white/95 backdrop-blur border border-neutral-200 shadow-sm rounded-2xl p-1 flex items-center gap-1">
      <button onclick="setCameraPreset('isometric', this)" class="cam-btn px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-neutral-900 text-white transition">Isometric 3D</button>
      <button onclick="setCameraPreset('top', this)" class="cam-btn px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-100 transition">Top-Down (Denah)</button>
      <button onclick="setCameraPreset('sofa', this)" class="cam-btn px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-100 transition">Area Sofa</button>
      <button onclick="setCameraPreset('gazebo', this)" class="cam-btn px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-100 transition">Area Gazebo</button>
    </div>
  </header>

  <div class="fixed bottom-3 left-3 z-20 pointer-events-none hidden md:flex flex-col gap-1.5">
    <div class="bg-white/95 backdrop-blur border border-neutral-200 rounded-xl px-3 py-2 text-[11px] text-neutral-600 shadow-sm flex items-center gap-3">
      <span class="font-bold text-neutral-900">Elemen:</span>
      <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-[#C69C72]"></span> Meja (9)</span>
      <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-[#B91C1C]"></span> Sofa L-Shape</span>
      <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-[#15803D]"></span> Gazebo VIP</span>
      <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-[#DDD8CE] border border-neutral-400"></span> Tembok</span>
    </div>
  </div>

  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

    const spotsData = [
      { tableNumber: 1, code: 'M-01', type: 'table', w: 1.45, d: 1.05, seats: 3, chairs: ['bottom', 'right'], x: -4.95, z: -4.95 },
      { tableNumber: 2, code: 'M-02', type: 'table', w: 1.45, d: 1.05, seats: 3, chairs: ['bottom'], x: -2.55, z: -4.95 },
      { tableNumber: 3, code: 'M-03', type: 'table', w: 1.45, d: 1.05, seats: 3, chairs: ['bottom'], x: -0.15, z: -4.95 },
      { tableNumber: 4, code: 'M-04', type: 'table', w: 1.45, d: 1.05, seats: 3, chairs: ['right'], x: -4.95, z: -2.95 },
      { tableNumber: 5, code: 'M-05', type: 'table', w: 1.45, d: 1.05, seats: 3, chairs: ['right'], x: -4.95, z: -0.45 },
      { tableNumber: 6, code: 'M-06', type: 'table', w: 1.75, d: 1.65, seats: 4, chairs: ['top', 'bottom', 'left', 'right'], x: 0.75, z: -0.85 },
      { tableNumber: 7, code: 'M-07', type: 'table', w: 1.75, d: 1.65, seats: 4, chairs: ['top', 'bottom', 'left', 'right'], x: 4.55, z: -0.85 },
      { tableNumber: 8, code: 'M-08', type: 'table', w: 1.95, d: 1.15, seats: 4, chairs: ['top2', 'bottom2'], x: 0.95, z: 4.45 },
      { tableNumber: 9, code: 'M-09', type: 'table', w: 1.95, d: 1.15, seats: 4, chairs: ['top2', 'bottom2'], x: 4.55, z: 4.45 },
      { tableNumber: 10, code: 'GZ-01', type: 'gazebo', w: 4.2, d: 4.2, seats: 6, chairs: [], x: -4.95, z: 4.55 }
    ];

    let selectedNumber = null;
    let hoveredNumber = null;
    let tableStats = {};
    const spotObjects = {};
    const interactiveMeshes = [];

    const container = document.getElementById('canvas-container');
    const labelsContainer = document.getElementById('labels-container');

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#EFECE6');
    scene.fog = new THREE.Fog('#EFECE6', 22, 44);

    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 13.5, 14.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.2;
    controls.minDistance = 6;
    controls.maxDistance = 30;
    controls.target.set(0, 0.3, 0);

    let cameraTransition = null;
    controls.addEventListener('start', () => { cameraTransition = null; });

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd8d0c3, 0.9);
    hemiLight.position.set(0, 18, 0);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff9f0, 1.3);
    dirLight.position.set(8, 16, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    const d = 11;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    function createTextSignTexture(text) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#E5E1D8'; ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#A8A29E'; ctx.lineWidth = 8; ctx.strokeRect(12, 12, 488, 232);
      ctx.fillStyle = '#292524'; ctx.font = 'bold 74px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 128);
      return new THREE.CanvasTexture(c);
    }

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(14.6, 0.3, 13.8),
      new THREE.MeshStandardMaterial({ color: 0xFAF8F5, roughness: 0.85 })
    );
    floor.position.y = -0.15;
    floor.receiveShadow = true;
    scene.add(floor);

    const borderFrame = new THREE.Mesh(
      new THREE.BoxGeometry(14.92, 0.34, 14.12),
      new THREE.MeshStandardMaterial({ color: 0x1E293B, roughness: 0.6 })
    );
    borderFrame.position.y = -0.18;
    scene.add(borderFrame);

    const grid = new THREE.GridHelper(13.6, 26, 0xDFDBD2, 0xEAE6DD);
    grid.position.y = 0.004;
    scene.add(grid);

    // Tembok Kanan Atas
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xDDD8CE, roughness: 0.85 });
    const wallTopMat = new THREE.MeshStandardMaterial({ map: createTextSignTexture('TEMBOK'), roughness: 0.7 });
    const wallMesh = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 1.65, 3.7),
      [wallMat, wallMat, wallTopMat, wallMat, wallMat, wallMat]
    );
    wallMesh.position.set(4.25, 0.825, -5.0);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    scene.add(wallMesh);

    // Sofa L-Shape Merah
    const redLeatherMat = new THREE.MeshStandardMaterial({ color: 0xB91C1C, roughness: 0.55 });
    const redBackMat = new THREE.MeshStandardMaterial({ color: 0x991B1B, roughness: 0.6 });
    const topSeat = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.28, 0.82), redLeatherMat);
    topSeat.position.set(-3.05, 0.32, -6.38); topSeat.castShadow = true; scene.add(topSeat);
    const topBack = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.55, 0.22), redBackMat);
    topBack.position.set(-3.05, 0.65, -6.68); topBack.castShadow = true; scene.add(topBack);
    const leftSeat = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.28, 6.75), redLeatherMat);
    leftSeat.position.set(-6.84, 0.32, -2.62); leftSeat.castShadow = true; scene.add(leftSeat);
    const leftBack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 7.57), redBackMat);
    leftBack.position.set(-7.14, 0.65, -3.03); leftBack.castShadow = true; scene.add(leftBack);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0xC69C72, roughness: 0.55 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x18181B, roughness: 0.45, metalness: 0.5 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x27272A, roughness: 0.8 });
    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.2 });

    function createChair() {
      const chair = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.07, 0.45), cushionMat);
      seat.position.y = 0.46; seat.castShadow = true; chair.add(seat);
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.06), woodMat);
      backrest.position.set(0, 0.67, -0.195); backrest.castShadow = true; chair.add(backrest);
      const legGeo = new THREE.CylinderGeometry(0.02, 0.018, 0.46, 8);
      [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(legGeo, darkMetalMat);
        leg.position.set(lx, 0.23, lz); leg.castShadow = true; chair.add(leg);
      });
      return chair;
    }

    function createTableware(w, d) {
      const props = new THREE.Group();
      [[-w * 0.24, -d * 0.2], [w * 0.24, d * 0.2]].forEach(([px, pz]) => {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.02, 16), ceramicMat);
        plate.position.set(px, 0.79, pz); props.add(plate);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.09, 14), ceramicMat);
        cup.position.set(px + 0.14, 0.825, pz - 0.05); props.add(cup);
      });
      return props;
    }

    function updateBadgeHTML(spot) {
      const obj = spotObjects[spot.tableNumber];
      if (!obj) return;
      const isSelected = selectedNumber === spot.tableNumber;
      const isGazebo = spot.type === 'gazebo';
      const orders = tableStats[spot.tableNumber]?.orderCount || 0;
      const dotColor = orders > 0 ? '#111827' : '#14532D';

      obj.statusRing.material.color.setHex(orders > 0 ? 0x111827 : 0x14532D);
      obj.propsGroup.visible = orders > 0;

      obj.badge.innerHTML = \`
        <div class="px-2.5 py-1.5 rounded-xl shadow-md border transition-all flex items-center gap-2 \${
          isSelected
            ? 'bg-neutral-900 text-white border-neutral-900 scale-105 ring-2 ring-[#14532D]/40'
            : isGazebo
              ? 'bg-[#14532D] text-white border-[#14532D]'
              : 'bg-white/95 text-neutral-900 border-neutral-200'
        }">
          <span class="w-2 h-2 rounded-full \${isGazebo && !isSelected ? 'bg-emerald-300' : ''}" style="\${isGazebo && !isSelected ? '' : 'background-color:' + dotColor}"></span>
          <span class="text-xs font-bold tracking-tight">\${spot.code}</span>
          <span class="text-[10px] font-medium \${isSelected || isGazebo ? 'text-neutral-200' : 'text-neutral-500'}">\${spot.seats}p</span>
          \${orders > 0 ? \`<span class="rounded-md px-1.5 py-0.5 text-[10px] font-bold bg-[#14532D] text-white">\${orders}x</span>\` : ''}
        </div>
      \`;
    }

    spotsData.forEach((spot) => {
      const group = new THREE.Group();
      group.position.set(spot.x, 0, spot.z);

      let statusRing;
      let propsGroup;
      let anchorY = 1.25;

      if (spot.type === 'gazebo') {
        const gw = spot.w, gd = spot.d;
        statusRing = new THREE.Mesh(
          new THREE.BoxGeometry(gw + 0.25, 0.04, gd + 0.25),
          new THREE.MeshBasicMaterial({ color: 0x14532D })
        );
        statusRing.position.y = 0.02; group.add(statusRing);
        const deck = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.18, gd), new THREE.MeshStandardMaterial({ color: 0x8C5E35, roughness: 0.75 }));
        deck.position.y = 0.11; deck.receiveShadow = true; group.add(deck);
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0x5C3A21, roughness: 0.7 });
        const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803D, roughness: 0.8 });
        [[-gw/2+0.22, -gd/2+0.22], [gw/2-0.22, -gd/2+0.22], [-gw/2+0.22, gd/2-0.22], [gw/2-0.22, gd/2-0.22]].forEach(([px, pz]) => {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.25, 0.18), pillarMat);
          pillar.position.set(px, 1.3, pz); pillar.castShadow = true; group.add(pillar);
          const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), greenMat);
          bush.position.set(px, 0.35, pz); group.add(bush);
        });
        const lowTable = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 1.3), woodMat);
        lowTable.position.y = 0.56; lowTable.castShadow = true; group.add(lowTable);
        const canopy = new THREE.Mesh(
          new THREE.ConeGeometry(gw * 0.74, 0.95, 4),
          new THREE.MeshStandardMaterial({ color: 0x15803D, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
        );
        canopy.rotation.y = Math.PI / 4; canopy.position.y = 2.9; group.add(canopy);
        propsGroup = createTableware(1.8, 1.3);
        propsGroup.position.y = -0.18;
        group.add(propsGroup);
        const hitbox = new THREE.Mesh(new THREE.BoxGeometry(gw, 2.4, gd), new THREE.MeshBasicMaterial({ visible: false }));
        hitbox.position.y = 1.2; hitbox.userData = { tableNumber: spot.tableNumber };
        group.add(hitbox); interactiveMeshes.push(hitbox);
        anchorY = 3.45;
      } else {
        const ringGeo = new THREE.RingGeometry(Math.max(spot.w, spot.d) * 0.58, Math.max(spot.w, spot.d) * 0.63, 40);
        statusRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x14532D, side: THREE.DoubleSide }));
        statusRing.rotation.x = -Math.PI / 2; statusRing.position.y = 0.012; group.add(statusRing);
        const top = new THREE.Mesh(new THREE.BoxGeometry(spot.w, 0.06, spot.d), woodMat);
        top.position.y = 0.75; top.castShadow = true; top.receiveShadow = true; group.add(top);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.75, 16), darkMetalMat);
        pole.position.y = 0.375; pole.castShadow = true; group.add(pole);
        const halfW = spot.w / 2 + 0.24, halfD = spot.d / 2 + 0.24;
        spot.chairs.forEach((pos) => {
          if (pos === 'top') { const c = createChair(); c.position.set(0, 0, -halfD); group.add(c); }
          else if (pos === 'bottom') { const c = createChair(); c.position.set(0, 0, halfD); c.rotation.y = Math.PI; group.add(c); }
          else if (pos === 'left') { const c = createChair(); c.position.set(-halfW, 0, 0); c.rotation.y = Math.PI / 2; group.add(c); }
          else if (pos === 'right') { const c = createChair(); c.position.set(halfW, 0, 0); c.rotation.y = -Math.PI / 2; group.add(c); }
          else if (pos === 'top2') { [-0.48, 0.48].forEach((ox) => { const c = createChair(); c.position.set(ox, 0, -halfD); group.add(c); }); }
          else if (pos === 'bottom2') { [-0.48, 0.48].forEach((ox) => { const c = createChair(); c.position.set(ox, 0, halfD); c.rotation.y = Math.PI; group.add(c); }); }
        });
        propsGroup = createTableware(spot.w, spot.d);
        group.add(propsGroup);
        const hitbox = new THREE.Mesh(new THREE.BoxGeometry(spot.w + 0.6, 1.1, spot.d + 0.6), new THREE.MeshBasicMaterial({ visible: false }));
        hitbox.position.y = 0.55; hitbox.userData = { tableNumber: spot.tableNumber };
        group.add(hitbox); interactiveMeshes.push(hitbox);
      }

      const badge = document.createElement('div');
      badge.className = 'table-badge';
      badge.onclick = () => selectSpot(spot.tableNumber, true);
      labelsContainer.appendChild(badge);

      spotObjects[spot.tableNumber] = { group, statusRing, propsGroup, badge, anchorPos: new THREE.Vector3(spot.x, anchorY, spot.z) };
      updateBadgeHTML(spot);
      scene.add(group);
    });

    function focusSpot(tableNumber) {
      const spot = spotsData.find((s) => s.tableNumber === tableNumber);
      if (!spot) return;
      cameraTransition = {
        targetPos: new THREE.Vector3(spot.x + 2.8, spot.type === 'gazebo' ? 6.8 : 5.6, spot.z + 5.0),
        targetLook: new THREE.Vector3(spot.x + 0.5, 0.4, spot.z)
      };
    }

    function selectSpot(tableNumber, notifyParent) {
      selectedNumber = tableNumber;
      spotsData.forEach(updateBadgeHTML);
      focusSpot(tableNumber);
      if (notifyParent) {
        window.parent.postMessage({ type: 'SELECT_TABLE', tableNumber }, '*');
      }
    }

    window.addEventListener('message', (event) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'HIGHLIGHT_TABLE') {
        selectedNumber = typeof data.tableNumber === 'number' ? data.tableNumber : null;
        spotsData.forEach(updateBadgeHTML);
        if (selectedNumber) focusSpot(selectedNumber);
      } else if (data.type === 'SYNC_TABLE_STATS' && data.stats && typeof data.stats === 'object') {
        tableStats = data.stats;
        spotsData.forEach(updateBadgeHTML);
      }
    });

    window.setCameraPreset = function (preset, btnEl) {
      document.querySelectorAll('.cam-btn').forEach((btn) => {
        btn.className = 'cam-btn px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-100 transition';
      });
      if (btnEl) {
        btnEl.className = 'cam-btn px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-neutral-900 text-white transition';
      }
      if (preset === 'isometric') {
        cameraTransition = { targetPos: new THREE.Vector3(0, 13.5, 14.5), targetLook: new THREE.Vector3(0, 0.3, 0) };
      } else if (preset === 'top') {
        cameraTransition = { targetPos: new THREE.Vector3(0, 20.5, 0.2), targetLook: new THREE.Vector3(0, 0, 0) };
      } else if (preset === 'sofa') {
        cameraTransition = { targetPos: new THREE.Vector3(1.5, 6.8, 1.5), targetLook: new THREE.Vector3(-3.8, 0.4, -3.5) };
      } else if (preset === 'gazebo') {
        cameraTransition = { targetPos: new THREE.Vector3(1.5, 6.5, 10.5), targetLook: new THREE.Vector3(-4.5, 0.8, 4.5) };
      }
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    window.addEventListener('pointermove', (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      hoveredNumber = hits.length > 0 ? hits[0].object.userData.tableNumber : null;
      document.body.style.cursor = hoveredNumber ? 'pointer' : 'default';
    });

    window.addEventListener('pointerdown', (e) => { pointerDownPos = { x: e.clientX, y: e.clientY }; });
    window.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;
      if (e.target.closest('header') || e.target.closest('.table-badge')) return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) selectSpot(hits[0].object.userData.tableNumber, true);
    });

    const tempVec = new THREE.Vector3();
    function animate() {
      requestAnimationFrame(animate);
      if (cameraTransition) {
        camera.position.lerp(cameraTransition.targetPos, 0.07);
        controls.target.lerp(cameraTransition.targetLook, 0.07);
        if (camera.position.distanceTo(cameraTransition.targetPos) < 0.05 && controls.target.distanceTo(cameraTransition.targetLook) < 0.05) {
          cameraTransition = null;
        }
      }
      spotsData.forEach((spot) => {
        const obj = spotObjects[spot.tableNumber];
        if (!obj || spot.type === 'gazebo') return;
        const active = hoveredNumber === spot.tableNumber || selectedNumber === spot.tableNumber;
        obj.group.position.y += ((active ? 0.06 : 0) - obj.group.position.y) * 0.15;
      });
      controls.update();
      renderer.render(scene, camera);
      spotsData.forEach((spot) => {
        const obj = spotObjects[spot.tableNumber];
        tempVec.copy(obj.anchorPos);
        tempVec.y += obj.group.position.y;
        tempVec.project(camera);
        if (tempVec.z > 1) { obj.badge.style.display = 'none'; return; }
        obj.badge.style.display = 'block';
        obj.badge.style.left = (tempVec.x * 0.5 + 0.5) * window.innerWidth + 'px';
        obj.badge.style.top = (-tempVec.y * 0.5 + 0.5) * window.innerHeight + 'px';
      });
    }

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    animate();
  </script>
</body>
</html>`;

export const SAMPLE_HIGH_FIDELITY_PRESET: SampleHighFidelityPreset = {
  id: "high-fidelity-lshape",
  title: "Sample High-Fidelity (Sofa L-Shape + Tembok + Gazebo)",
  description:
    "Full HTML Three.js interaktif dengan tembok, sofa memanjang L-Shape, 9 meja, dan Gazebo VIP.",
  suggestedName: "Floor Design High-Fidelity (L-Shape + Gazebo)",
  draft: normalizeFloorPlan2Draft({
    summary:
      "Desain 3D high-fidelity dengan tembok kanan atas, sofa banquette L-Shape merah, 9 meja dining, dan 1 Gazebo VIP di sudut kiri bawah.",
    roomWidth: 14.6,
    roomDepth: 13.8,
    detectedElements: [
      "Tembok Kanan Atas",
      "Sofa Banquette L-Shape Merah",
      "Gazebo VIP",
      "9 Meja Dining",
    ],
    tables: [
      { tableNumber: 1, code: "M-01", label: "Meja 01", zone: "Sofa Corner L", shape: "rect", seats: 3, x: -4.95, z: -4.95, rotationDeg: 0 },
      { tableNumber: 2, code: "M-02", label: "Meja 02", zone: "Sofa Utara", shape: "rect", seats: 3, x: -2.55, z: -4.95, rotationDeg: 0 },
      { tableNumber: 3, code: "M-03", label: "Meja 03", zone: "Sofa Utara", shape: "rect", seats: 3, x: -0.15, z: -4.95, rotationDeg: 0 },
      { tableNumber: 4, code: "M-04", label: "Meja 04", zone: "Sofa Barat", shape: "rect", seats: 3, x: -4.95, z: -2.95, rotationDeg: 0 },
      { tableNumber: 5, code: "M-05", label: "Meja 05", zone: "Sofa Barat", shape: "rect", seats: 3, x: -4.95, z: -0.45, rotationDeg: 0 },
      { tableNumber: 6, code: "M-06", label: "Meja 06", zone: "Main Dining", shape: "square", seats: 4, x: 0.75, z: -0.85, rotationDeg: 0 },
      { tableNumber: 7, code: "M-07", label: "Meja 07", zone: "Main Dining", shape: "square", seats: 4, x: 4.55, z: -0.85, rotationDeg: 0 },
      { tableNumber: 8, code: "M-08", label: "Meja 08", zone: "South Dining", shape: "rect", seats: 4, x: 0.95, z: 4.45, rotationDeg: 0 },
      { tableNumber: 9, code: "M-09", label: "Meja 09", zone: "South Dining", shape: "rect", seats: 4, x: 4.55, z: 4.45, rotationDeg: 0 },
      { tableNumber: 10, code: "GZ-01", label: "Gazebo 01", zone: "Gazebo VIP (Garden)", shape: "square", seats: 6, x: -4.95, z: 4.55, rotationDeg: 0 },
    ],
    html: SAMPLE_HTML,
  }),
};
