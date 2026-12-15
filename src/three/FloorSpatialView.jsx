import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { disposeObject3D } from './disposeThree';

const STATUS_HEX = {
  available: 0x16a34a,
  ordering: 0xd97706,
  preparing: 0xea580c,
  ready: 0x10b981,
  'bill-requested': 0xe11d48,
};

const STATUS_HEIGHT = {
  available: 0.24,
  ordering: 0.36,
  preparing: 0.46,
  ready: 0.56,
  'bill-requested': 0.64,
};

const STATUS_LABEL = {
  available: 'Available',
  ordering: 'Ordering',
  preparing: 'Preparing',
  ready: 'Ready to Serve',
  'bill-requested': 'Bill Requested',
};

function createBadgeTexture(code, isDark) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 88;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 88);
    ctx.fillStyle = isDark ? 'rgba(24, 10, 14, 0.94)' : 'rgba(255, 252, 247, 0.96)';
    ctx.strokeStyle = '#C89B3C';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(12, 10, 232, 68, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isDark ? '#F7E396' : '#4A0D16';
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(code, 128, 44);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const FloorSpatialView = ({
  tables,
  orders,
  selectedTableCode,
  onSelectTable,
  theme,
  motionIntensity,
}) => {
  const mountRef = useRef(null);
  const [hoveredInfo, setHoveredInfo] = useState(null);

  const tablesRef = useRef(tables);
  const ordersRef = useRef(orders);
  const selectedRef = useRef(selectedTableCode);
  const onSelectRef = useRef(onSelectTable);
  const intensityRef = useRef(motionIntensity);

  useEffect(() => {
    tablesRef.current = tables;
    ordersRef.current = orders;
    selectedRef.current = selectedTableCode;
    onSelectRef.current = onSelectTable;
    intensityRef.current = motionIntensity;
  }, [tables, orders, selectedTableCode, onSelectTable, motionIntensity]);

  const sceneSyncRef = useRef(null);

  const activeOrderCountByTable = useMemo(() => {
    const map = new Map();
    for (const o of orders) {
      if (!o.settled) {
        map.set(o.tableCode, (map.get(o.tableCode) ?? 0) + 1);
      }
    }
    return map;
  }, [orders]);

  useEffect(() => {
    sceneSyncRef.current?.();
  }, [tables, selectedTableCode, theme]);

  useEffect(() => {
    if (motionIntensity === 'off') return;
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 300;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 7.2, 8.6);
    camera.lookAt(0, 0.25, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xfff5e4, theme === 'dark' ? 1.15 : 1.5));
    const dirLight = new THREE.DirectionalLight(0xf7d87c, 1.9);
    dirLight.position.set(5, 11, 6);
    scene.add(dirLight);

    const fillLight = new THREE.PointLight(0x7c1d2b, 1.5, 24);
    fillLight.position.set(-6, 4, -4);
    scene.add(fillLight);

    // Architectural floor plinth
    const bayGeo = new THREE.BoxGeometry(11.8, 0.14, 6.8);
    const bayMat = new THREE.MeshStandardMaterial({
      color: theme === 'dark' ? 0x180a0e : 0xf2e9dc,
      roughness: 0.78,
      metalness: 0.06,
    });
    const bayMesh = new THREE.Mesh(bayGeo, bayMat);
    bayMesh.position.y = -0.07;
    scene.add(bayMesh);

    const grid = new THREE.GridHelper(
      11.4,
      14,
      theme === 'dark' ? 0x5c3424 : 0xc89b3c,
      theme === 'dark' ? 0x2f181e : 0xe4d7c5
    );
    grid.position.y = 0.01;
    scene.add(grid);

    const nodesGroup = new THREE.Group();
    scene.add(nodesGroup);

    const nodeMap = new Map();
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(-99, -99);
    const pointerPx = { x: 0, y: 0 };

    const syncNodes = () => {
      const currentTables = tablesRef.current;
      const cols = Math.max(4, Math.ceil(Math.sqrt(currentTables.length * 1.6)));
      const rows = Math.max(1, Math.ceil(currentTables.length / cols));
      const spacingX = Math.min(2.15, 10.2 / Math.max(1, cols));
      const spacingZ = Math.min(2.1, 5.4 / Math.max(1, rows));

      const activeIds = new Set(currentTables.map((t) => t.id));

      for (const [id, entry] of nodeMap.entries()) {
        if (!activeIds.has(id)) {
          nodesGroup.remove(entry.group);
          disposeObject3D(entry.group);
          nodeMap.delete(id);
        }
      }

      currentTables.forEach((tbl, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        const x = (col - (cols - 1) / 2) * spacingX;
        const z = (row - (rows - 1) / 2) * spacingZ;
        const targetH = STATUS_HEIGHT[tbl.status] ?? 0.24;
        const statusColor = STATUS_HEX[tbl.status] ?? 0x16a34a;

        let entry = nodeMap.get(tbl.id);
        if (!entry) {
          const g = new THREE.Group();
          g.position.set(x, 0, z);
          g.scale.set(0.01, 0.01, 0.01);

          // Brass base ring
          const baseMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.34, 0.05, 24),
            new THREE.MeshStandardMaterial({
              color: 0xc89b3c,
              metalness: 0.75,
              roughness: 0.25,
            })
          );
          baseMesh.position.y = 0.025;
          g.add(baseMesh);

          // Status pedestal column
          const pedestal = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.18, 1, 20),
            new THREE.MeshStandardMaterial({
              color: statusColor,
              roughness: 0.35,
              metalness: 0.25,
            })
          );
          g.add(pedestal);

          const isRoom = tbl.code.toLowerCase().includes('room');
          const topPlate = new THREE.Mesh(
            isRoom
              ? new THREE.BoxGeometry(1.04, 0.09, 0.84)
              : new THREE.CylinderGeometry(0.56, 0.56, 0.08, 32),
            new THREE.MeshStandardMaterial({
              color: theme === 'dark' ? 0x2c1419 : 0x4a0d16,
              roughness: 0.28,
              metalness: 0.38,
            })
          );
          topPlate.userData = { tableId: tbl.id };
          g.add(topPlate);

          // Mini chairs around dining tables
          const chairsGroup = new THREE.Group();
          if (!isRoom) {
            const seatCount = Math.min(6, Math.max(2, tbl.seats || 4));
            const chairGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16);
            const chairMat = new THREE.MeshStandardMaterial({
              color: theme === 'dark' ? 0x4b242c : 0x7c5c46,
              roughness: 0.5,
            });
            for (let c = 0; c < seatCount; c++) {
              const ang = (c / seatCount) * Math.PI * 2;
              const chair = new THREE.Mesh(chairGeo, chairMat);
              chair.position.set(Math.cos(ang) * 0.72, 0, Math.sin(ang) * 0.72);
              chairsGroup.add(chair);
            }
          }
          g.add(chairsGroup);

          // Warm status lantern orb on tabletop
          const lamp = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 16, 16),
            new THREE.MeshStandardMaterial({
              color: statusColor,
              emissive: statusColor,
              emissiveIntensity: 0.65,
              roughness: 0.2,
            })
          );
          g.add(lamp);

          // Selection / attention ring
          const ringGeo = new THREE.RingGeometry(0.68, 0.78, 36);
          ringGeo.rotateX(-Math.PI / 2);
          const ring = new THREE.Mesh(
            ringGeo,
            new THREE.MeshBasicMaterial({
              color: 0xe5c158,
              transparent: true,
              opacity: 0,
              side: THREE.DoubleSide,
            })
          );
          ring.position.y = 0.025;
          g.add(ring);

          const sprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: createBadgeTexture(tbl.code, theme === 'dark'),
              transparent: true,
              depthTest: false,
            })
          );
          sprite.scale.set(1.02, 0.36, 1);
          g.add(sprite);

          nodesGroup.add(g);
          entry = {
            group: g,
            pedestal,
            topPlate,
            chairsGroup,
            lamp,
            ring,
            labelSprite: sprite,
            tableId: tbl.id,
            targetPos: new THREE.Vector3(x, 0, z),
            targetHeight: targetH,
            status: tbl.status,
          };
          nodeMap.set(tbl.id, entry);
        } else {
          entry.targetPos.set(x, 0, z);
          entry.targetHeight = targetH;
          entry.status = tbl.status;
          entry.pedestal.material.color.setHex(statusColor);
          entry.lamp.material.color.setHex(statusColor);
          entry.lamp.material.emissive.setHex(statusColor);

          const newTex = createBadgeTexture(tbl.code, theme === 'dark');
          entry.labelSprite.material.map?.dispose();
          entry.labelSprite.material.map = newTex;
          entry.labelSprite.material.needsUpdate = true;
        }
      });
    };

    sceneSyncRef.current = syncNodes;
    syncNodes();

    let hoveredTableId = null;
    const cameraTarget = { x: 0, y: 7.2 };

    const updatePointer = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerPx.x = e.clientX - rect.left;
      pointerPx.y = e.clientY - rect.top;
      pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const onPointerMove = (e) => {
      updatePointer(e);
      cameraTarget.x = pointerNdc.x * 0.6;
      cameraTarget.y = 7.2 - pointerNdc.y * 0.35;
    };

    const onPointerLeave = () => {
      pointerNdc.set(-99, -99);
      hoveredTableId = null;
      setHoveredInfo(null);
      cameraTarget.x = 0;
      cameraTarget.y = 7.2;
    };

    const onClick = () => {
      if (!hoveredTableId) return;
      const tbl = tablesRef.current.find((t) => t.id === hoveredTableId);
      if (tbl) onSelectRef.current(tbl);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('click', onClick);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(280, entry.contentRect.width);
        const h = Math.max(220, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      const mult = intensityRef.current === 'full' ? 1 : 0.35;

      camera.position.x += (cameraTarget.x * mult - camera.position.x) * 0.06;
      camera.position.y += (cameraTarget.y - camera.position.y) * 0.06;
      camera.lookAt(0, 0.25, 0);

      raycaster.setFromCamera(pointerNdc, camera);
      const pickables = Array.from(nodeMap.values()).map((n) => n.topPlate);
      const hits = raycaster.intersectObjects(pickables, false);
      const hitId = hits.length > 0 ? hits[0].object.userData.tableId : null;

      if (hitId !== hoveredTableId) {
        hoveredTableId = hitId;
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'default';
        if (hitId) {
          const tbl = tablesRef.current.find((t) => t.id === hitId);
          if (tbl) {
            const activeOrders = ordersRef.current.filter(
              (o) => o.tableCode === tbl.code && !o.settled
            ).length;
            setHoveredInfo({ table: tbl, activeOrders, x: pointerPx.x, y: pointerPx.y });
          }
        } else {
          setHoveredInfo(null);
        }
      } else if (hitId) {
        setHoveredInfo((prev) =>
          prev ? { ...prev, x: pointerPx.x, y: pointerPx.y } : null
        );
      }

      for (const entry of nodeMap.values()) {
        entry.group.position.lerp(entry.targetPos, 0.12);
        entry.group.scale.x += (1 - entry.group.scale.x) * 0.14;
        entry.group.scale.y += (1 - entry.group.scale.y) * 0.14;
        entry.group.scale.z += (1 - entry.group.scale.z) * 0.14;

        const nextH = entry.pedestal.scale.y + (entry.targetHeight - entry.pedestal.scale.y) * 0.12;
        entry.pedestal.scale.y = nextH;
        entry.pedestal.position.y = nextH / 2;
        entry.topPlate.position.y = nextH + 0.04;
        entry.chairsGroup.position.y = nextH * 0.55;
        entry.lamp.position.y = nextH + 0.16;
        entry.labelSprite.position.y = nextH + 0.54;

        const tbl = tablesRef.current.find((t) => t.id === entry.tableId);
        const isSelected = tbl?.code === selectedRef.current;
        const isHovered = entry.tableId === hoveredTableId;
        const ringMat = entry.ring.material;

        if (isSelected || isHovered || entry.status === 'bill-requested') {
          ringMat.opacity = isSelected
            ? 0.92
            : entry.status === 'bill-requested'
              ? 0.45 + Math.sin(elapsed * 4) * 0.25
              : 0.65;
          ringMat.color.setHex(
            entry.status === 'bill-requested' && !isSelected ? 0xfb7185 : 0xe5c158
          );
        } else {
          ringMat.opacity += (0 - ringMat.opacity) * 0.12;
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      sceneSyncRef.current = null;
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('click', onClick);
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [theme, motionIntensity]);

  if (motionIntensity === 'off') {
    return (
      <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] p-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
          {tables.map((t) => {
            const count = activeOrderCountByTable.get(t.code) ?? 0;
            const isSel = t.code === selectedTableCode;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTable(t)}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  isSel
                    ? 'border-[var(--brand-gold)] ring-2 ring-[var(--brand-gold)]/25 bg-[var(--surface-elevated)]'
                    : 'border-[var(--surface-border)] bg-[var(--surface-bg)] hover:border-[var(--brand-gold)]/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm tabular-nums">{t.code}</span>
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{
                      backgroundColor: `#${(STATUS_HEX[t.status] ?? 0x16a34a).toString(16).padStart(6, '0')}`,
                    }}
                  />
                </div>
                <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">{t.zone}</p>
                <p className="text-[11px] font-medium mt-1">
                  {STATUS_LABEL[t.status]}
                  {count > 0 ? ` · ${count} ord` : ''}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-72 sm:h-80 rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] overflow-hidden shadow-sm">
      <div ref={mountRef} className="w-full h-full" />

      {/* Legend */}
      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[var(--surface-card)]/90 backdrop-blur-md border border-[var(--surface-border)] text-[11px] pointer-events-none shadow-sm">
        {Object.keys(STATUS_LABEL).map((st) => (
          <span key={st} className="inline-flex items-center gap-1.5 font-medium">
            <span
              className="w-2 h-2 rounded-full"
              style={{
                backgroundColor: `#${STATUS_HEX[st].toString(16).padStart(6, '0')}`,
              }}
            />
            {STATUS_LABEL[st]}
          </span>
        ))}
      </div>

      {/* Hover Tooltip */}
      {hoveredInfo && (
        <div
          className="absolute z-20 pointer-events-none px-3.5 py-2.5 rounded-xl border border-[var(--brand-gold)]/60 bg-[var(--surface-card)]/95 backdrop-blur-md shadow-xl text-xs min-w-[170px]"
          style={{
            left: Math.min(Math.max(12, hoveredInfo.x + 14), 520),
            top: Math.max(12, hoveredInfo.y - 74),
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-display font-bold tabular-nums">{hoveredInfo.table.code}</span>
            <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
              {hoveredInfo.table.seats} seats
            </span>
          </div>
          <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
            {hoveredInfo.table.zone}
          </div>
          <div className="mt-1 font-semibold text-[var(--brand-maroon)] dark:text-[var(--brand-gold-bright)]">
            {STATUS_LABEL[hoveredInfo.table.status]}
            {hoveredInfo.activeOrders > 0 && (
              <span className="ml-1.5 tabular-nums">· {hoveredInfo.activeOrders} active</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
