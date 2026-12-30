"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type * as THREEType from "three";
import { cn } from "@/lib/utils";
import type { TableShape } from "../schema";

export type Floor3DTableStatus = "available" | "occupied" | "reserved";

export type Floor3DTableItem = {
  key: string;
  tableNumber: number;
  code: string;
  label: string;
  zone: string;
  shape: TableShape;
  seats: number;
  x: number;
  z: number;
  rotationDeg: number;
  status?: Floor3DTableStatus;
  orderCount?: number;
};

export type Floor3DCanvasProps = {
  roomWidth: number;
  roomDepth: number;
  tables: Floor3DTableItem[];
  selectedKey?: string | null;
  onSelectTable?: (key: string | null) => void;
  title?: string;
  subtitle?: string;
  heightClassName?: string;
  overlayRight?: ReactNode;
};

type CameraPreset = "isometric" | "top";

const STATUS_HEX: Record<Floor3DTableStatus, { hex: number; css: string }> = {
  available: { hex: 0x14532d, css: "#14532D" },
  occupied: { hex: 0x111827, css: "#111827" },
  reserved: { hex: 0xd97706, css: "#D97706" },
};

function getRingHex(item: Floor3DTableItem): { hex: number; css: string } {
  const count = item.orderCount ?? 0;
  if (count >= 5) return { hex: 0x14532d, css: "#14532D" };
  if (count > 0) return { hex: 0x111827, css: "#111827" };
  const status = item.status ?? "available";
  return STATUS_HEX[status];
}

function getChairCoords(shape: TableShape, seats: number) {
  if (shape === "round") {
    const count = Math.min(6, Math.max(2, seats));
    const radius = 0.78;
    return Array.from({ length: count }, (_, idx) => {
      const angle = (idx / count) * Math.PI * 2;
      return {
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        rot: Math.atan2(-Math.cos(angle), -Math.sin(angle)),
      };
    });
  }

  if (shape === "square") {
    const coords = [
      { x: 0, z: -0.78, rot: 0 },
      { x: 0, z: 0.78, rot: Math.PI },
      { x: -0.78, z: 0, rot: Math.PI / 2 },
      { x: 0.78, z: 0, rot: -Math.PI / 2 },
    ];
    return coords.slice(0, Math.min(4, Math.max(1, seats)));
  }

  // rect
  const coords = [
    { x: -0.55, z: -0.74, rot: 0 },
    { x: 0.55, z: -0.74, rot: 0 },
    { x: -0.55, z: 0.74, rot: Math.PI },
    { x: 0.55, z: 0.74, rot: Math.PI },
    { x: -1.16, z: 0, rot: Math.PI / 2 },
    { x: 1.16, z: 0, rot: -Math.PI / 2 },
  ];
  return coords.slice(0, Math.min(6, Math.max(2, seats)));
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

type SceneApi = {
  setCameraPreset: (preset: CameraPreset) => void;
  focusTable: (key: string) => void;
  syncDynamicState: (
    items: Floor3DTableItem[],
    selected: string | null
  ) => void;
};

export function Floor3DCanvas({
  roomWidth,
  roomDepth,
  tables,
  selectedKey = null,
  onSelectTable,
  title = "3D FLOOR PLAN",
  subtitle,
  heightClassName = "h-[520px]",
  overlayRight,
}: Floor3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);

  const [activePreset, setActivePreset] = useState<CameraPreset>("isometric");

  const tablesRef = useRef<Floor3DTableItem[]>(tables);
  const selectedKeyRef = useRef<string | null>(selectedKey);
  const onSelectTableRef = useRef(onSelectTable);
  const sceneApiRef = useRef<SceneApi | null>(null);

  useEffect(() => {
    tablesRef.current = tables;
    sceneApiRef.current?.syncDynamicState(tables, selectedKeyRef.current);
  }, [tables]);

  useEffect(() => {
    selectedKeyRef.current = selectedKey;
    sceneApiRef.current?.syncDynamicState(tablesRef.current, selectedKey);
    if (selectedKey) {
      sceneApiRef.current?.focusTable(selectedKey);
    }
  }, [selectedKey]);

  useEffect(() => {
    onSelectTableRef.current = onSelectTable;
  }, [onSelectTable]);

  // Only rebuild the Three.js scene when room dimensions or table geometry/positions change.
  const geometrySignature = useMemo(
    () =>
      JSON.stringify({
        roomWidth,
        roomDepth,
        tables: tables.map((t) => ({
          key: t.key,
          shape: t.shape,
          seats: t.seats,
          x: t.x,
          z: t.z,
          rotationDeg: t.rotationDeg,
        })),
      }),
    [roomWidth, roomDepth, tables]
  );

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
      const labelsEl = labelsRef.current;
      if (!container || !canvasHost || !labelsEl) return;
      const labelsHost: HTMLDivElement = labelsEl;

      const maxSpan = Math.max(roomWidth, roomDepth, 10);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#EFECE6");
      scene.fog = new THREE.Fog("#EFECE6", maxSpan * 1.45, maxSpan * 3.1);

      const width = container.clientWidth || 800;
      const height = container.clientHeight || 520;
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
      camera.position.set(0, maxSpan * 0.88, maxSpan * 1.02);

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
      controls.maxPolarAngle = Math.PI / 2.2;
      controls.minDistance = 4.5;
      controls.maxDistance = maxSpan * 2.4;
      controls.target.set(0, 0.35, 0);

      let cameraTransition: {
        targetPos: THREEType.Vector3;
        targetLook: THREEType.Vector3;
      } | null = null;
      controls.addEventListener("start", () => {
        cameraTransition = null;
      });

      // Lights matching @example/3d-table
      const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd8d0c3, 0.9);
      hemiLight.position.set(0, 18, 0);
      scene.add(hemiLight);

      const dirLight = new THREE.DirectionalLight(0xfff9f0, 1.3);
      dirLight.position.set(maxSpan * 0.55, maxSpan * 1.05, maxSpan * 0.65);
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.width = 2048;
      dirLight.shadow.mapSize.height = 2048;
      dirLight.shadow.camera.near = 2;
      dirLight.shadow.camera.far = maxSpan * 3;
      const d = maxSpan * 0.78;
      dirLight.shadow.camera.left = -d;
      dirLight.shadow.camera.right = d;
      dirLight.shadow.camera.top = d;
      dirLight.shadow.camera.bottom = -d;
      dirLight.shadow.bias = -0.0005;
      scene.add(dirLight);

      // Floor & Outer Frame
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(roomWidth, 0.3, roomDepth),
        new THREE.MeshStandardMaterial({
          color: 0xfaf8f5,
          roughness: 0.85,
          metalness: 0.04,
        })
      );
      floor.position.y = -0.15;
      floor.receiveShadow = true;
      scene.add(floor);

      const borderFrame = new THREE.Mesh(
        new THREE.BoxGeometry(roomWidth + 0.32, 0.34, roomDepth + 0.32),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
      );
      borderFrame.position.y = -0.18;
      borderFrame.receiveShadow = true;
      scene.add(borderFrame);

      const gridSize = Math.max(roomWidth, roomDepth) - 0.4;
      const gridDivisions = Math.max(10, Math.round(gridSize * 2));
      const grid = new THREE.GridHelper(
        gridSize,
        gridDivisions,
        0xdfdbd2,
        0xeae6dd
      );
      grid.position.y = 0.004;
      scene.add(grid);

      // Shared materials
      const woodMat = new THREE.MeshStandardMaterial({
        color: 0xc69c72,
        roughness: 0.55,
        metalness: 0.05,
      });
      const darkMetalMat = new THREE.MeshStandardMaterial({
        color: 0x18181b,
        roughness: 0.45,
        metalness: 0.55,
      });
      const cushionMat = new THREE.MeshStandardMaterial({
        color: 0x27272a,
        roughness: 0.8,
      });
      const ceramicMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.2,
      });

      function createChair() {
        const chair = new THREE.Group();
        const seat = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.07, 0.45),
          cushionMat
        );
        seat.position.y = 0.46;
        seat.castShadow = true;
        seat.receiveShadow = true;
        chair.add(seat);

        const backrest = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.36, 0.06),
          woodMat
        );
        backrest.position.set(0, 0.67, -0.195);
        backrest.castShadow = true;
        chair.add(backrest);

        const legGeo = new THREE.CylinderGeometry(0.02, 0.018, 0.46, 8);
        const offsets: [number, number][] = [
          [-0.17, -0.17],
          [0.17, -0.17],
          [-0.17, 0.17],
          [0.17, 0.17],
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
                [-0.24, 0],
                [0.24, 0],
              ]
            : shape === "square"
              ? [
                  [-0.28, -0.24],
                  [0.28, 0.24],
                  [-0.22, 0.28],
                ]
              : [
                  [-0.55, -0.2],
                  [0, 0.2],
                  [0.55, -0.2],
                  [-0.2, 0.22],
                ];
        positions.forEach(([px, pz]) => {
          const plate = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.095, 0.02, 18),
            ceramicMat
          );
          plate.position.set(px, 0.79, pz);
          plate.castShadow = true;
          props.add(plate);

          const cup = new THREE.Mesh(
            new THREE.CylinderGeometry(0.042, 0.036, 0.085, 14),
            ceramicMat
          );
          cup.position.set(px + 0.13, 0.82, pz - 0.05);
          cup.castShadow = true;
          props.add(cup);
        });
        return props;
      }

      type TableObj = {
        group: THREEType.Group;
        statusRing: THREEType.Mesh<
          THREEType.RingGeometry,
          THREEType.MeshBasicMaterial
        >;
        propsGroup: THREEType.Group;
        badge: HTMLDivElement;
        anchorPos: THREEType.Vector3;
      };

      const tableObjects: Record<string, TableObj> = {};
      const interactiveMeshes: THREEType.Mesh[] = [];

      function updateBadgeHTML(
        item: Floor3DTableItem,
        selected: string | null
      ) {
        const obj = tableObjects[item.key];
        if (!obj) return;
        const ring = getRingHex(item);
        const isSelected = selected === item.key;
        const orders = item.orderCount ?? 0;

        obj.badge.innerHTML = `
          <div class="px-2.5 py-1.5 rounded-xl shadow-md border transition-all flex items-center gap-2 ${
            isSelected
              ? "bg-neutral-900 text-white border-neutral-900 scale-105 ring-2 ring-[#14532D]/40"
              : "bg-white/95 text-neutral-900 border-neutral-200"
          }">
            <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${ring.css}"></span>
            <span class="text-xs font-bold tracking-tight">${escapeHtml(item.code)}</span>
            <span class="text-[10px] font-medium ${isSelected ? "text-neutral-300" : "text-neutral-500"}">${item.seats}p</span>
            ${
              orders > 0
                ? `<span class="rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                    isSelected
                      ? "bg-[#14532D] text-white"
                      : "bg-[#14532D]/10 text-[#14532D]"
                  }">${orders}x</span>`
                : ""
            }
          </div>
        `;
      }

      function buildTable(item: Floor3DTableItem) {
        const group = new THREE.Group();
        group.position.set(item.x, 0, item.z);
        group.rotation.y = (item.rotationDeg * Math.PI) / 180;

        const ringRadius =
          item.shape === "rect" ? 1.35 : item.shape === "square" ? 1.05 : 0.88;
        const ringColor = getRingHex(item);
        const ringGeo = new THREE.RingGeometry(
          ringRadius - 0.07,
          ringRadius,
          48
        );
        const ringMat = new THREE.MeshBasicMaterial({
          color: ringColor.hex,
          side: THREE.DoubleSide,
        });
        const statusRing = new THREE.Mesh(ringGeo, ringMat);
        statusRing.rotation.x = -Math.PI / 2;
        statusRing.position.y = 0.012;
        group.add(statusRing);

        let topMesh: THREEType.Mesh;
        if (item.shape === "round") {
          topMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.62, 0.62, 0.06, 36),
            woodMat
          );
          topMesh.position.y = 0.75;
          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.05, 0.75, 16),
            darkMetalMat
          );
          pole.position.y = 0.375;
          pole.castShadow = true;
          group.add(pole);

          const base = new THREE.Mesh(
            new THREE.CylinderGeometry(0.32, 0.34, 0.03, 24),
            darkMetalMat
          );
          base.position.y = 0.015;
          group.add(base);
        } else if (item.shape === "square") {
          topMesh = new THREE.Mesh(
            new THREE.BoxGeometry(1.15, 0.06, 1.15),
            woodMat
          );
          topMesh.position.y = 0.75;
          const pole = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.06, 0.75, 16),
            darkMetalMat
          );
          pole.position.y = 0.375;
          pole.castShadow = true;
          group.add(pole);

          const base = new THREE.Mesh(
            new THREE.BoxGeometry(0.6, 0.03, 0.6),
            darkMetalMat
          );
          base.position.y = 0.015;
          group.add(base);
        } else {
          topMesh = new THREE.Mesh(
            new THREE.BoxGeometry(1.9, 0.06, 1.05),
            woodMat
          );
          topMesh.position.y = 0.75;
          [-0.55, 0.55].forEach((px) => {
            const pole = new THREE.Mesh(
              new THREE.CylinderGeometry(0.05, 0.05, 0.75, 16),
              darkMetalMat
            );
            pole.position.set(px, 0.375, 0);
            pole.castShadow = true;
            group.add(pole);

            const base = new THREE.Mesh(
              new THREE.BoxGeometry(0.45, 0.03, 0.55),
              darkMetalMat
            );
            base.position.set(px, 0.015, 0);
            group.add(base);
          });
        }

        topMesh.castShadow = true;
        topMesh.receiveShadow = true;
        group.add(topMesh);

        getChairCoords(item.shape, item.seats).forEach((c) => {
          const chair = createChair();
          chair.position.set(c.x, 0, c.z);
          chair.rotation.y = c.rot;
          group.add(chair);
        });

        const propsGroup = createTableware(item.shape);
        propsGroup.visible =
          item.status === "occupied" || (item.orderCount ?? 0) > 0;
        group.add(propsGroup);

        const hitGeo = new THREE.CylinderGeometry(
          ringRadius,
          ringRadius,
          1.15,
          16
        );
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitbox = new THREE.Mesh(hitGeo, hitMat);
        hitbox.position.y = 0.55;
        hitbox.userData = { tableKey: item.key };
        group.add(hitbox);
        interactiveMeshes.push(hitbox);

        const badge = document.createElement("div");
        badge.setAttribute("data-table-badge", "true");
        badge.className =
          "absolute -translate-x-1/2 -translate-y-full pointer-events-auto cursor-pointer transition-transform duration-150 hover:-translate-y-[106%] hover:scale-[1.04]";
        badge.addEventListener("click", (e) => {
          e.stopPropagation();
          onSelectTableRef.current?.(item.key);
        });
        labelsHost.appendChild(badge);

        tableObjects[item.key] = {
          group,
          statusRing,
          propsGroup,
          badge,
          anchorPos: new THREE.Vector3(item.x, 1.25, item.z),
        };
        updateBadgeHTML(item, selectedKeyRef.current);
        scene.add(group);
      }

      tablesRef.current.forEach(buildTable);

      sceneApiRef.current = {
        setCameraPreset: (preset) => {
          if (preset === "isometric") {
            cameraTransition = {
              targetPos: new THREE.Vector3(0, maxSpan * 0.88, maxSpan * 1.02),
              targetLook: new THREE.Vector3(0, 0.35, 0),
            };
          } else {
            cameraTransition = {
              targetPos: new THREE.Vector3(0, maxSpan * 1.32, 0.35),
              targetLook: new THREE.Vector3(0, 0, 0),
            };
          }
        },
        focusTable: (key) => {
          const item = tablesRef.current.find((t) => t.key === key);
          if (!item) return;
          cameraTransition = {
            targetPos: new THREE.Vector3(item.x + 2.6, 5.4, item.z + 4.5),
            targetLook: new THREE.Vector3(item.x + 0.4, 0.4, item.z),
          };
        },
        syncDynamicState: (items, selected) => {
          items.forEach((item) => {
            const obj = tableObjects[item.key];
            if (!obj) return;
            obj.statusRing.material.color.setHex(getRingHex(item).hex);
            obj.propsGroup.visible =
              item.status === "occupied" || (item.orderCount ?? 0) > 0;
            updateBadgeHTML(item, selected);
          });
        },
      };

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let hoveredKey: string | null = null;
      let pointerDownPos = { x: 0, y: 0 };

      const onPointerMove = (e: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const intersects = raycaster.intersectObjects(interactiveMeshes, false);
        if (intersects.length > 0) {
          hoveredKey =
            (intersects[0].object.userData.tableKey as string) ?? null;
          renderer.domElement.style.cursor = "pointer";
        } else {
          hoveredKey = null;
          renderer.domElement.style.cursor = "default";
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
      };

      const onPointerUp = (e: PointerEvent) => {
        const dist = Math.hypot(
          e.clientX - pointerDownPos.x,
          e.clientY - pointerDownPos.y
        );
        if (dist > 6) return;
        const target = e.target as HTMLElement | null;
        if (
          target?.closest("[data-ui-overlay]") ||
          target?.closest("[data-table-badge]")
        ) {
          return;
        }

        const rect = container.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const intersects = raycaster.intersectObjects(interactiveMeshes, false);
        if (intersects.length > 0) {
          const hitKey = intersects[0].object.userData.tableKey as
            | string
            | undefined;
          if (hitKey) {
            onSelectTableRef.current?.(hitKey);
          }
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

        Object.entries(tableObjects).forEach(([key, obj]) => {
          const isHighlighted =
            hoveredKey === key || selectedKeyRef.current === key;
          const targetY = isHighlighted ? 0.06 : 0;
          obj.group.position.y += (targetY - obj.group.position.y) * 0.15;
        });

        controls.update();
        renderer.render(scene, camera);

        const rect = container.getBoundingClientRect();
        Object.values(tableObjects).forEach((obj) => {
          tempVec.copy(obj.anchorPos);
          tempVec.y += obj.group.position.y;
          tempVec.project(camera);
          if (tempVec.z > 1) {
            obj.badge.style.display = "none";
            return;
          }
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
        scene.traverse((obj) => {
          const mesh = obj as THREEType.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = (
            mesh as {
              material?: THREEType.Material | THREEType.Material[];
            }
          ).material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else if (mat) mat.dispose();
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
  }, [geometrySignature, roomWidth, roomDepth]);

  function handlePreset(preset: CameraPreset) {
    setActivePreset(preset);
    sceneApiRef.current?.setCameraPreset(preset);
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative w-full overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#EFECE6]",
        heightClassName
      )}
    >
      <div ref={canvasHostRef} className="absolute inset-0 z-0" />
      <div
        ref={labelsRef}
        className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
      />

      {/* Top HUD */}
      <div
        data-ui-overlay="true"
        className="pointer-events-none absolute top-3 right-3 left-3 z-20 flex flex-wrap items-center justify-between gap-2.5"
      >
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white/95 px-3.5 py-2 shadow-sm backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#14532D]" />
              <h3 className="text-xs font-bold tracking-tight text-neutral-900 uppercase">
                {title}
              </h3>
            </div>
            <p className="mt-0.5 text-[11px] text-neutral-500">
              {subtitle ??
                `${tables.length} Meja • Ruangan ${roomWidth}m × ${roomDepth}m`}
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-neutral-200 bg-white/95 p-1 shadow-sm backdrop-blur-md">
          <button
            type="button"
            onClick={() => handlePreset("isometric")}
            className={cn(
              "rounded-xl px-2.5 py-1.5 text-xs font-semibold transition",
              activePreset === "isometric"
                ? "bg-neutral-900 text-white"
                : "text-neutral-600 hover:bg-neutral-100"
            )}
          >
            Isometric 3D
          </button>
          <button
            type="button"
            onClick={() => handlePreset("top")}
            className={cn(
              "rounded-xl px-2.5 py-1.5 text-xs font-semibold transition",
              activePreset === "top"
                ? "bg-neutral-900 text-white"
                : "text-neutral-600 hover:bg-neutral-100"
            )}
          >
            Top-Down (Denah)
          </button>
        </div>
      </div>

      {/* Bottom hint */}
      <div
        data-ui-overlay="true"
        className="pointer-events-none absolute bottom-3 left-3 z-20 hidden sm:block"
      >
        <div className="rounded-xl border border-neutral-200 bg-white/90 px-3 py-1.5 text-[11px] text-neutral-600 shadow-sm backdrop-blur">
          Klik Kiri + Geser: Putar &bull; Scroll: Zoom &bull; Klik Meja: Detail
        </div>
      </div>

      {overlayRight}
    </div>
  );
}
