"use client";

import { useEffect, useRef, useState } from "react";
import type * as THREEType from "three";
import { cn } from "@/lib/utils";

type TableStatus = "available" | "occupied" | "reserved";
type TableShape = "round" | "square" | "rect";

type OrderItem = {
  name: string;
  qty: number;
  price: number;
};

type TableData = {
  id: string;
  name: string;
  zone: string;
  shape: TableShape;
  seats: number;
  x: number;
  z: number;
  status: TableStatus;
  guest: string;
  duration: string;
  orders: OrderItem[];
};

type StatusMeta = {
  hex: number;
  css: string;
  label: string;
};

const STATUS: Record<TableStatus, StatusMeta> = {
  available: { hex: 0x14532d, css: "#14532D", label: "Tersedia" },
  occupied: { hex: 0x111827, css: "#111827", label: "Terisi" },
  reserved: { hex: 0xd97706, css: "#D97706", label: "Dipesan" },
};

const INITIAL_TABLES: TableData[] = [
  {
    id: "M-01",
    name: "Meja 01",
    zone: "Window Area",
    shape: "round",
    seats: 2,
    x: -4.2,
    z: -2.6,
    status: "occupied",
    guest: "Raka & Dinda",
    duration: "34 mnt",
    orders: [
      { name: "Iced Cappuccino", qty: 2, price: 32000 },
      { name: "Butter Croissant", qty: 1, price: 28000 },
    ],
  },
  {
    id: "M-02",
    name: "Meja 02",
    zone: "Window Area",
    shape: "round",
    seats: 2,
    x: -4.2,
    z: 1.8,
    status: "available",
    guest: "Siap Digunakan",
    duration: "-",
    orders: [],
  },
  {
    id: "M-03",
    name: "Meja 03",
    zone: "Main Dining",
    shape: "square",
    seats: 4,
    x: -0.4,
    z: -2.4,
    status: "occupied",
    guest: "Keluarga Hendra",
    duration: "52 mnt",
    orders: [
      { name: "Nasi Goreng Spesial", qty: 2, price: 48000 },
      { name: "Chicken Katsu Curry", qty: 1, price: 54000 },
      { name: "Lychee Iced Tea", qty: 3, price: 24000 },
    ],
  },
  {
    id: "M-04",
    name: "Meja 04",
    zone: "Main Dining",
    shape: "square",
    seats: 4,
    x: -0.4,
    z: 2.0,
    status: "reserved",
    guest: "Reservasi - Ibu Tari",
    duration: "19:30 WITA",
    orders: [],
  },
  {
    id: "M-05",
    name: "Meja 05",
    zone: "VIP / Group",
    shape: "rect",
    seats: 6,
    x: 3.8,
    z: -0.2,
    status: "occupied",
    guest: "Meeting Tim Kreatif",
    duration: "1 jam 15 mnt",
    orders: [
      { name: "Double Espresso", qty: 4, price: 26000 },
      { name: "Truffle Fries", qty: 2, price: 38000 },
      { name: "Aglio Olio Pasta", qty: 2, price: 52000 },
    ],
  },
  {
    id: "M-06",
    name: "Meja 06",
    zone: "Terrace Corner",
    shape: "round",
    seats: 2,
    x: 3.8,
    z: 3.4,
    status: "available",
    guest: "Siap Digunakan",
    duration: "-",
    orders: [],
  },
];

const SAMPLE_MENUS: OrderItem[] = [
  { name: "Iced Americano", qty: 1, price: 25000 },
  { name: "Matcha Latte", qty: 1, price: 34000 },
  { name: "Grilled Chicken Steak", qty: 1, price: 68000 },
  { name: "French Fries", qty: 1, price: 26000 },
];

function formatRupiah(num: number) {
  return "Rp " + num.toLocaleString("id-ID");
}

function cloneTables(tables: TableData[]): TableData[] {
  return tables.map((t) => ({ ...t, orders: t.orders.map((o) => ({ ...o })) }));
}

type SceneApi = {
  focusTable: (id: string) => void;
  setCameraPreset: (preset: "isometric" | "top" | "lounge") => void;
  refreshTable: (table: TableData) => void;
  setSelected: (id: string | null) => void;
};

export function Pos3DTable() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);

  const [tables, setTables] = useState<TableData[]>(() => cloneTables(INITIAL_TABLES));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<"isometric" | "top" | "lounge">("isometric");

  const tablesRef = useRef<TableData[]>(tables);
  const selectedIdRef = useRef<string | null>(null);
  const sceneApiRef = useRef<SceneApi | null>(null);

  useEffect(() => {
    tablesRef.current = tables;
  }, [tables]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
    sceneApiRef.current?.setSelected(selectedId);
    if (selectedId) {
      const table = tablesRef.current.find((t) => t.id === selectedId);
      if (table) sceneApiRef.current?.refreshTable(table);
    }
  }, [selectedId]);

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = (await import(
        "three/examples/jsm/controls/OrbitControls.js"
      )) as typeof import("three/examples/jsm/controls/OrbitControls.js");

      if (disposed) return;
      const container = containerRef.current;
      const canvasHost = canvasHostRef.current;
      const labelsContainer = labelsRef.current;
      if (!container || !canvasHost || !labelsContainer) return;
      const labelsEl = labelsContainer;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#EFECE6");
      scene.fog = new THREE.Fog("#EFECE6", 18, 36);

      const width = container.clientWidth;
      const height = container.clientHeight;
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.set(0, 10.5, 12.5);

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.domElement.style.display = "block";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      canvasHost.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI / 2.25;
      controls.minDistance = 5;
      controls.maxDistance = 24;
      controls.target.set(0, 0.4, 0);

      let cameraTransition: {
        targetPos: import("three").Vector3;
        targetLook: import("three").Vector3;
      } | null = null;
      controls.addEventListener("start", () => {
        cameraTransition = null;
      });

      // Lights
      const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd6cfc2, 0.85);
      hemiLight.position.set(0, 15, 0);
      scene.add(hemiLight);

      const dirLight = new THREE.DirectionalLight(0xfff8ee, 1.35);
      dirLight.position.set(7, 13, 8);
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.width = 2048;
      dirLight.shadow.mapSize.height = 2048;
      dirLight.shadow.camera.near = 2;
      dirLight.shadow.camera.far = 30;
      const d = 10;
      dirLight.shadow.camera.left = -d;
      dirLight.shadow.camera.right = d;
      dirLight.shadow.camera.top = d;
      dirLight.shadow.camera.bottom = -d;
      dirLight.shadow.bias = -0.0005;
      scene.add(dirLight);

      // Environment
      const floorGeo = new THREE.BoxGeometry(14, 0.3, 10.5);
      const floorMat = new THREE.MeshStandardMaterial({
        color: 0xfaf8f5,
        roughness: 0.85,
        metalness: 0.05,
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.position.y = -0.15;
      floor.receiveShadow = true;
      scene.add(floor);

      const trimGeo = new THREE.BoxGeometry(14.3, 0.34, 10.8);
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.6 });
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.y = -0.18;
      trim.receiveShadow = true;
      scene.add(trim);

      const grid = new THREE.GridHelper(13.5, 27, 0xdcd7cd, 0xe7e3da);
      grid.position.y = 0.005;
      scene.add(grid);

      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(14.3, 1.4, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xe4e0d8, roughness: 0.9 })
      );
      backWall.position.set(0, 0.7, -5.28);
      backWall.castShadow = true;
      backWall.receiveShadow = true;
      scene.add(backWall);

      const planterPositions = [
        { x: 1.7, z: -2.4 },
        { x: 1.7, z: 2.2 },
      ];
      planterPositions.forEach((pos) => {
        const group = new THREE.Group();
        group.position.set(pos.x, 0, pos.z);
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.65, 1.8),
          new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 })
        );
        box.position.y = 0.325;
        box.castShadow = true;
        box.receiveShadow = true;
        group.add(box);
        const foliageMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.8 });
        for (let i = -0.55; i <= 0.55; i += 0.55) {
          const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), foliageMat);
          bush.position.set(0, 0.82, i);
          bush.castShadow = true;
          group.add(bush);
        }
        scene.add(group);
      });

      // Materials
      const woodMat = new THREE.MeshStandardMaterial({
        color: 0xc69c72,
        roughness: 0.55,
        metalness: 0.05,
      });
      const darkMetalMat = new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.4,
        metalness: 0.6,
      });
      const cushionMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.8 });
      const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });

      function createChair() {
        const chair = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.46), cushionMat);
        seat.position.y = 0.46;
        seat.castShadow = true;
        seat.receiveShadow = true;
        chair.add(seat);
        const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.06), woodMat);
        backrest.position.set(0, 0.68, -0.2);
        backrest.castShadow = true;
        chair.add(backrest);
        const legGeo = new THREE.CylinderGeometry(0.02, 0.018, 0.46, 8);
        const offsets: [number, number][] = [
          [-0.18, -0.18],
          [0.18, -0.18],
          [-0.18, 0.18],
          [0.18, 0.18],
        ];
        offsets.forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(legGeo, darkMetalMat);
          leg.position.set(lx, 0.23, lz);
          leg.castShadow = true;
          chair.add(leg);
        });
        return chair;
      }

      function createTableware(shape: TableShape) {
        const props = new THREE.Group();
        const positions =
          shape === "round"
            ? [
                [-0.25, 0],
                [0.25, 0],
              ]
            : shape === "square"
              ? [
                  [-0.3, -0.25],
                  [0.3, 0.25],
                  [-0.25, 0.3],
                ]
              : [
                  [-0.55, -0.22],
                  [0, 0.22],
                  [0.55, -0.22],
                  [-0.2, 0.22],
                ];
        positions.forEach(([px, pz]) => {
          const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.02, 20), ceramicMat);
          plate.position.set(px, 0.79, pz);
          plate.castShadow = true;
          props.add(plate);
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 0.09, 16), ceramicMat);
          cup.position.set(px + 0.14, 0.825, pz - 0.06);
          cup.castShadow = true;
          props.add(cup);
        });
        return props;
      }

      type TableObj = {
        group: import("three").Group;
        statusRing: import("three").Mesh<import("three").RingGeometry, import("three").MeshBasicMaterial>;
        propsGroup: import("three").Group;
        badge: HTMLDivElement;
        anchorPos: import("three").Vector3;
      };

      const tableObjects: Record<string, TableObj> = {};
      const interactiveMeshes: import("three").Mesh[] = [];

      function updateBadgeHTML(table: TableData) {
        const obj = tableObjects[table.id];
        if (!obj) return;
        const st = STATUS[table.status];
        const isSelected = selectedIdRef.current === table.id;
        obj.badge.innerHTML = `
          <div class="px-2.5 py-1.5 rounded-xl shadow-md border transition-all flex items-center gap-2 ${
            isSelected
              ? "bg-neutral-900 text-white border-neutral-900 scale-105 ring-2 ring-[#14532D]/40"
              : "bg-white/95 text-neutral-900 border-neutral-200"
          }">
            <span class="w-2 h-2 rounded-full" style="background-color: ${st.css}"></span>
            <span class="text-xs font-bold tracking-tight">${table.id}</span>
            <span class="text-[10px] font-medium ${isSelected ? "text-neutral-300" : "text-neutral-500"}">${table.seats}p</span>
          </div>
        `;
      }

      function createRestaurantTable(table: TableData) {
        const group = new THREE.Group();
        group.position.set(table.x, 0, table.z);

        const ringRadius = table.shape === "rect" ? 1.35 : table.shape === "square" ? 1.05 : 0.88;
        const ringGeo = new THREE.RingGeometry(ringRadius - 0.07, ringRadius, 48);
        const ringMat = new THREE.MeshBasicMaterial({
          color: STATUS[table.status].hex,
          side: THREE.DoubleSide,
        });
        const statusRing = new THREE.Mesh(ringGeo, ringMat);
        statusRing.rotation.x = -Math.PI / 2;
        statusRing.position.y = 0.012;
        group.add(statusRing);

        let topMesh: import("three").Mesh;
        if (table.shape === "round") {
          topMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 36), woodMat);
          topMesh.position.y = 0.75;
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 16), darkMetalMat);
          pole.position.y = 0.375;
          pole.castShadow = true;
          group.add(pole);
          const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.03, 24), darkMetalMat);
          base.position.y = 0.015;
          group.add(base);
        } else if (table.shape === "square") {
          topMesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 1.15), woodMat);
          topMesh.position.y = 0.75;
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 16), darkMetalMat);
          pole.position.y = 0.375;
          pole.castShadow = true;
          group.add(pole);
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.6), darkMetalMat);
          base.position.y = 0.015;
          group.add(base);
        } else {
          topMesh = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 1.05), woodMat);
          topMesh.position.y = 0.75;
          [-0.55, 0.55].forEach((px) => {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 16), darkMetalMat);
            pole.position.set(px, 0.375, 0);
            pole.castShadow = true;
            group.add(pole);
            const base = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.55), darkMetalMat);
            base.position.set(px, 0.015, 0);
            group.add(base);
          });
        }
        topMesh.castShadow = true;
        topMesh.receiveShadow = true;
        group.add(topMesh);

        if (table.shape === "round") {
          const chairCoords = [
            { x: -0.78, z: 0, rot: Math.PI / 2 },
            { x: 0.78, z: 0, rot: -Math.PI / 2 },
          ];
          chairCoords.forEach((c) => {
            const chair = createChair();
            chair.position.set(c.x, 0, c.z);
            chair.rotation.y = c.rot;
            group.add(chair);
          });
        } else if (table.shape === "square") {
          const chairCoords = [
            { x: 0, z: -0.76, rot: 0 },
            { x: 0, z: 0.76, rot: Math.PI },
            { x: -0.76, z: 0, rot: Math.PI / 2 },
            { x: 0.76, z: 0, rot: -Math.PI / 2 },
          ];
          chairCoords.forEach((c) => {
            const chair = createChair();
            chair.position.set(c.x, 0, c.z);
            chair.rotation.y = c.rot;
            group.add(chair);
          });
        } else {
          const chairCoords = [
            { x: -0.55, z: -0.72, rot: 0 },
            { x: 0.55, z: -0.72, rot: 0 },
            { x: -0.55, z: 0.72, rot: Math.PI },
            { x: 0.55, z: 0.72, rot: Math.PI },
            { x: -1.14, z: 0, rot: Math.PI / 2 },
            { x: 1.14, z: 0, rot: -Math.PI / 2 },
          ];
          chairCoords.forEach((c) => {
            const chair = createChair();
            chair.position.set(c.x, 0, c.z);
            chair.rotation.y = c.rot;
            group.add(chair);
          });
        }

        const propsGroup = createTableware(table.shape);
        propsGroup.visible = table.status === "occupied";
        group.add(propsGroup);

        const hitGeo = new THREE.CylinderGeometry(ringRadius, ringRadius, 1.1, 16);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitbox = new THREE.Mesh(hitGeo, hitMat);
        hitbox.position.y = 0.55;
        hitbox.userData = { tableId: table.id };
        group.add(hitbox);
        interactiveMeshes.push(hitbox);

        const badge = document.createElement("div");
        badge.setAttribute("data-table-badge", "true");
        badge.className =
          "absolute -translate-x-1/2 -translate-y-full pointer-events-auto cursor-pointer transition-transform duration-150 hover:-translate-y-[106%] hover:scale-[1.04]";
        badge.addEventListener("click", (e) => {
          e.stopPropagation();
          selectTable(table.id);
        });
        labelsEl.appendChild(badge);

        tableObjects[table.id] = {
          group,
          statusRing,
          propsGroup,
          badge,
          anchorPos: new THREE.Vector3(table.x, 1.25, table.z),
        };
        updateBadgeHTML(table);
        scene.add(group);
      }

      function selectTable(id: string) {
        setSelectedId(id);
        const table = tablesRef.current.find((t) => t.id === id);
        if (!table) return;
        cameraTransition = {
          targetPos: new THREE.Vector3(table.x + 2.6, 5.2, table.z + 4.4),
          targetLook: new THREE.Vector3(table.x + 0.6, 0.4, table.z),
        };
      }

      tablesRef.current.forEach(createRestaurantTable);

      sceneApiRef.current = {
        focusTable: (id: string) => {
          const table = tablesRef.current.find((t) => t.id === id);
          if (!table) return;
          cameraTransition = {
            targetPos: new THREE.Vector3(table.x + 2.6, 5.2, table.z + 4.4),
            targetLook: new THREE.Vector3(table.x + 0.6, 0.4, table.z),
          };
        },
        setCameraPreset: (preset) => {
          if (preset === "isometric") {
            cameraTransition = {
              targetPos: new THREE.Vector3(0, 10.5, 12.5),
              targetLook: new THREE.Vector3(0, 0.4, 0),
            };
          } else if (preset === "top") {
            cameraTransition = {
              targetPos: new THREE.Vector3(0, 15.5, 0.5),
              targetLook: new THREE.Vector3(0, 0, 0),
            };
          } else {
            cameraTransition = {
              targetPos: new THREE.Vector3(-8.5, 5.5, 7.5),
              targetLook: new THREE.Vector3(-1.5, 0.5, -0.5),
            };
          }
        },
        refreshTable: (table) => {
          const obj = tableObjects[table.id];
          if (!obj) return;
          obj.statusRing.material.color.setHex(STATUS[table.status].hex);
          obj.propsGroup.visible = table.status === "occupied";
          updateBadgeHTML(table);
        },
        setSelected: (id) => {
          // refresh badges to reflect selection
          tablesRef.current.forEach((t) => updateBadgeHTML(t));
          // also mark none
          if (!id) {
            tablesRef.current.forEach((t) => updateBadgeHTML(t));
          }
        },
      };

      // Raycasting
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let hoveredTableId: string | null = null;
      let pointerDownPos = { x: 0, y: 0 };

      const onPointerMove = (e: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const intersects = raycaster.intersectObjects(interactiveMeshes, false);
        if (intersects.length > 0) {
          hoveredTableId = (intersects[0].object.userData.tableId as string) ?? null;
          renderer.domElement.style.cursor = "pointer";
        } else {
          hoveredTableId = null;
          renderer.domElement.style.cursor = "default";
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
      };

      const onPointerUp = (e: PointerEvent) => {
        const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (dist > 6) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest("[data-ui-overlay]") || target?.closest("[data-table-badge]")) return;
        const rect = container.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const intersects = raycaster.intersectObjects(interactiveMeshes, false);
        if (intersects.length > 0) {
          const hitId = intersects[0].object.userData.tableId as string | undefined;
          if (hitId) selectTable(hitId);
        }
      };

      renderer.domElement.addEventListener("pointermove", onPointerMove);
      renderer.domElement.addEventListener("pointerdown", onPointerDown);
      renderer.domElement.addEventListener("pointerup", onPointerUp);

      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w <= 0 || h <= 0) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      });
      resizeObserver.observe(container);

      let frameId = 0;
      const tempVec = new THREE.Vector3();
      const animate = () => {
        frameId = requestAnimationFrame(animate);

        if (cameraTransition) {
          camera.position.lerp(cameraTransition.targetPos, 0.07);
          controls.target.lerp(cameraTransition.targetLook, 0.07);
          if (
            camera.position.distanceTo(cameraTransition.targetPos) < 0.05 &&
            controls.target.distanceTo(cameraTransition.targetLook) < 0.05
          ) {
            cameraTransition = null;
          }
        }

        Object.entries(tableObjects).forEach(([id, obj]) => {
          const isHovered = hoveredTableId === id || selectedIdRef.current === id;
          const targetY = isHovered ? 0.06 : 0;
          obj.group.position.y += (targetY - obj.group.position.y) * 0.15;
        });

        controls.update();
        renderer.render(scene, camera);

        Object.entries(tableObjects).forEach(([, obj]) => {
          tempVec.copy(obj.anchorPos);
          tempVec.y += obj.group.position.y;
          tempVec.project(camera);
          if (tempVec.z > 1) {
            obj.badge.style.display = "none";
            return;
          }
          const rect = container.getBoundingClientRect();
          const x = (tempVec.x * 0.5 + 0.5) * rect.width;
          const y = (-tempVec.y * 0.5 + 0.5) * rect.height;
          obj.badge.style.display = "block";
          obj.badge.style.left = `${x}px`;
          obj.badge.style.top = `${y}px`;
        });
      };
      animate();

      cleanup = () => {
        cancelAnimationFrame(frameId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener("pointermove", onPointerMove);
        renderer.domElement.removeEventListener("pointerdown", onPointerDown);
        renderer.domElement.removeEventListener("pointerup", onPointerUp);
        controls.dispose();
        // dispose scene resources
        scene.traverse((obj) => {
          const mesh = obj as import("three").Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const material = (mesh as { material?: import("three").Material | import("three").Material[] }).material;
          if (Array.isArray(material)) material.forEach((m) => m.dispose());
          else if (material) material.dispose();
        });
        renderer.dispose();
        if (renderer.domElement.parentNode === canvasHost) {
          canvasHost.removeChild(renderer.domElement);
        }
        Object.values(tableObjects).forEach((o) => o.badge.remove());
        sceneApiRef.current = null;
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  // keep scene badges in sync when tables change (status updates)
  useEffect(() => {
    tables.forEach((t) => sceneApiRef.current?.refreshTable(t));
  }, [tables]);

  const selectedTable = tables.find((t) => t.id === selectedId) ?? null;

  const counts = {
    available: tables.filter((t) => t.status === "available").length,
    occupied: tables.filter((t) => t.status === "occupied").length,
    reserved: tables.filter((t) => t.status === "reserved").length,
  };

  function updateTableStatus(id: string, newStatus: TableStatus) {
    setTables((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const next: TableData = { ...t, status: newStatus, orders: t.orders.map((o) => ({ ...o })) };
        if (newStatus === "available") {
          next.guest = "Siap Digunakan";
          next.duration = "-";
          next.orders = [];
        } else if (newStatus === "reserved" && t.guest === "Siap Digunakan") {
          next.guest = "Reservasi Tamu";
          next.duration = "20:00 WITA";
        } else if (newStatus === "occupied" && t.guest === "Siap Digunakan") {
          next.guest = "Walk-in Guest";
          next.duration = "Baru saja";
        }
        // sync to scene immediately via ref for the animation loop
        const updatedTables = prev.map((x) => (x.id === id ? next : x));
        tablesRef.current = updatedTables;
        sceneApiRef.current?.refreshTable(next);
        return next;
      })
    );
  }

  function addSampleOrder(id: string) {
    setTables((prev) => {
      const pickBase = SAMPLE_MENUS[Math.floor(Math.random() * SAMPLE_MENUS.length)];
      const updated = prev.map((t) => {
        if (t.id !== id) return t;
        const next: TableData = { ...t, orders: t.orders.map((o) => ({ ...o })) };
        if (next.status !== "occupied") {
          next.status = "occupied";
          if (next.guest === "Siap Digunakan") {
            next.guest = "Walk-in Guest";
            next.duration = "Baru saja";
          }
        }
        const existing = next.orders.find((o) => o.name === pickBase.name);
        if (existing) existing.qty += 1;
        else next.orders.push({ ...pickBase });
        return next;
      });
      tablesRef.current = updated;
      const changed = updated.find((t) => t.id === id);
      if (changed) sceneApiRef.current?.refreshTable(changed);
      return updated;
    });
  }

  function clearTable(id: string) {
    updateTableStatus(id, "available");
  }

  function handlePreset(preset: "isometric" | "top" | "lounge") {
    setActivePreset(preset);
    sceneApiRef.current?.setCameraPreset(preset);
  }

  function closeInspector() {
    setSelectedId(null);
    tablesRef.current.forEach((t) => sceneApiRef.current?.refreshTable(t));
  }

  const total = selectedTable
    ? selectedTable.orders.reduce((acc, item) => acc + item.qty * item.price, 0)
    : 0;

  return (
    <section
      aria-label="Floor Plan 3D"
      className="relative h-[620px] overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#EFECE6]"
    >
      <div ref={containerRef} className="absolute inset-0">
        <div ref={canvasHostRef} className="absolute inset-0" />
        <div ref={labelsRef} className="pointer-events-none absolute inset-0 overflow-hidden" />
      </div>

      {/* Top overlay */}
      <div
        data-ui-overlay
        className="pointer-events-none absolute left-4 right-4 top-4 z-10 flex flex-wrap items-start justify-between gap-3"
      >
        <div className="pointer-events-auto flex items-center gap-5 rounded-2xl border border-neutral-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#14532D] animate-pulse" />
              <h2 className="text-sm font-bold tracking-tight text-neutral-900">FLOOR PLAN 3D</h2>
            </div>
            <p className="mt-0.5 text-xs text-neutral-500">Klik meja untuk melihat detail & status</p>
          </div>
          <div className="hidden h-8 w-px bg-neutral-200 sm:block" />
          <div className="hidden items-center gap-4 text-xs font-medium sm:flex">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#14532D]" />
              <span className="text-neutral-600">Tersedia:</span>
              <span className="font-bold text-neutral-900">{counts.available}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-neutral-900" />
              <span className="text-neutral-600">Terisi:</span>
              <span className="font-bold text-neutral-900">{counts.occupied}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              <span className="text-neutral-600">Dipesan:</span>
              <span className="font-bold text-neutral-900">{counts.reserved}</span>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-neutral-200 bg-white/95 p-1.5 shadow-sm backdrop-blur-md">
          {(["isometric", "top", "lounge"] as const).map((preset) => {
            const label = preset === "isometric" ? "Isometric" : preset === "top" ? "Top-Down" : "Sudut Jendela";
            return (
              <button
                key={preset}
                type="button"
                onClick={() => handlePreset(preset)}
                className={cn(
                  "rounded-xl px-3 py-1.5 text-xs font-semibold transition",
                  activePreset === preset
                    ? "bg-neutral-900 text-white"
                    : "text-neutral-600 hover:bg-neutral-100"
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom hint */}
      <div className="pointer-events-none absolute bottom-4 left-4 z-10 hidden md:block">
        <div className="rounded-xl border border-neutral-200 bg-white/90 px-3.5 py-2 text-[11px] text-neutral-600 shadow-sm backdrop-blur">
          <span className="font-semibold text-neutral-900">Kontrol:</span> Klik Kiri + Geser untuk memutar &bull; Scroll
          untuk Zoom &bull; Klik Kanan + Geser untuk menggeser area
        </div>
      </div>

      {/* Inspector panel */}
      <aside
        data-ui-overlay
        className={cn(
          "absolute bottom-4 right-4 top-20 z-20 flex w-80 max-w-[calc(100%-2rem)] flex-col justify-between rounded-2xl border border-neutral-200 bg-white/95 p-5 shadow-xl backdrop-blur-md transition-transform duration-300 ease-out",
          selectedTable ? "translate-x-0" : "translate-x-[120%]"
        )}
      >
        {selectedTable && (
          <>
            <div className="overflow-y-auto pr-1 [scrollbar-color:#D1D5DB_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-[5px]">
              <div className="flex items-start justify-between border-b border-neutral-200 pb-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    {selectedTable.zone}
                  </span>
                  <h3 className="mt-0.5 text-xl font-bold text-neutral-900">
                    {selectedTable.name} ({selectedTable.id})
                  </h3>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Kapasitas {selectedTable.seats} Kursi • Bentuk {selectedTable.shape.toUpperCase()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeInspector}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-neutral-200 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
                  aria-label="Tutup panel"
                >
                  ✕
                </button>
              </div>

              <div className="mt-4">
                <label className="mb-2 block text-xs font-semibold text-neutral-700">Status Meja</label>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-neutral-100 p-1">
                  {(["available", "occupied", "reserved"] as const).map((st) => {
                    const active = selectedTable.status === st;
                    const label = st === "available" ? "Tersedia" : st === "occupied" ? "Terisi" : "Dipesan";
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateTableStatus(selectedTable.id, st)}
                        className={cn(
                          "rounded-lg py-1.5 text-xs transition",
                          active
                            ? "bg-white font-bold text-neutral-900 shadow-sm"
                            : "font-semibold text-neutral-500 hover:text-neutral-800"
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl border border-neutral-200/80 bg-neutral-50 p-3">
                <div>
                  <p className="text-[11px] text-neutral-500">Keterangan / Tamu</p>
                  <p className="mt-0.5 text-xs font-bold text-neutral-900">{selectedTable.guest}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-neutral-500">Durasi</p>
                  <p className="mt-0.5 text-xs font-bold text-neutral-900">{selectedTable.duration}</p>
                </div>
              </div>

              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-700">Pesanan Aktif</span>
                  <button
                    type="button"
                    onClick={() => addSampleOrder(selectedTable.id)}
                    className="text-[11px] font-semibold text-[#14532D] hover:underline"
                  >
                    + Tambah Menu
                  </button>
                </div>
                <div className="max-h-48 space-y-2 overflow-y-auto [scrollbar-color:#D1D5DB_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-300 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-[5px]">
                  {selectedTable.orders.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-neutral-200 py-6 text-center">
                      <p className="text-xs text-neutral-400">Belum ada pesanan aktif</p>
                    </div>
                  ) : (
                    selectedTable.orders.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2"
                      >
                        <div>
                          <p className="text-xs font-semibold text-neutral-900">{item.name}</p>
                          <p className="text-[11px] text-neutral-500">
                            {item.qty}x @ {formatRupiah(item.price)}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-neutral-900">
                          {formatRupiah(item.qty * item.price)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-neutral-200 pt-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-500">Total Tagihan</span>
                <span className="text-base font-bold text-neutral-900">{formatRupiah(total)}</span>
              </div>
              <button
                type="button"
                onClick={() => clearTable(selectedTable.id)}
                className="w-full rounded-xl bg-[#14532D] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0F3D22]"
              >
                Selesaikan & Kosongkan Meja
              </button>
            </div>
          </>
        )}
      </aside>
    </section>
  );
}
