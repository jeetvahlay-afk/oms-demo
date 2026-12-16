import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { BRAND_INFO } from '../data/seedData';
import { disposeObject3D } from './disposeThree';

const PORTAL_META = {
  customer: {
    title: 'Rudra Inn Menu',
    desc: 'Pure Veg · Rooftop Restaurant & Cafe',
  },
  kitchen: {
    title: 'Kitchen Display (KDS)',
    desc: 'Accept orders, track prep & manage stock',
  },
  admin: {
    title: 'Tables, QR & Menu Manager',
    desc: 'Manage table count, QR codes & orders',
  },
  'super-admin': {
    title: 'Super Admin Control Center',
    desc: 'Staff profiles, route middleware & live system telemetry',
  },
};

export const BrandCrestStage = ({
  portal,
  theme,
  motionIntensity,
  feedbackEvent,
  activeTableCode,
}) => {
  const mountRef = useRef(null);
  const pulseRef = useRef(0);
  const intensityRef = useRef(motionIntensity);

  useEffect(() => {
    intensityRef.current = motionIntensity;
  }, [motionIntensity]);

  useEffect(() => {
    if (feedbackEvent) {
      pulseRef.current = 1;
    }
  }, [feedbackEvent]);

  useEffect(() => {
    if (motionIntensity === 'off') return;
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 900;
    const height = container.clientHeight || 116;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 45);
    camera.position.set(0, 0, 7.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    // Warm hospitality lighting
    const ambient = new THREE.AmbientLight(0xfff4e0, theme === 'dark' ? 0.9 : 1.15);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xf6c453, 1.8);
    keyLight.position.set(4, 3, 5);
    scene.add(keyLight);

    const pulseLight = new THREE.PointLight(0xe5a93b, 1.4, 12);
    pulseLight.position.set(3.4, 0.4, 2.5);
    scene.add(pulseLight);

    // Architectural brass orbital crest
    const crestGroup = new THREE.Group();
    crestGroup.position.set(3.45, 0, -0.8);
    scene.add(crestGroup);

    const brassMat = new THREE.MeshStandardMaterial({
      color: theme === 'dark' ? 0xe5a93b : 0xc88a2b,
      metalness: 0.78,
      roughness: 0.28,
      transparent: true,
      opacity: theme === 'dark' ? 0.68 : 0.62,
    });

    const crimsonWireMat = new THREE.LineBasicMaterial({
      color: theme === 'dark' ? 0xe0a43b : 0x7a1c24,
      transparent: true,
      opacity: theme === 'dark' ? 0.48 : 0.42,
    });

    const outerTorus = new THREE.Mesh(
      new THREE.TorusGeometry(1.95, 0.022, 14, 96),
      brassMat
    );
    const innerTorus = new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.016, 12, 72),
      brassMat
    );
    innerTorus.rotation.x = 0.65;
    innerTorus.rotation.y = 0.4;

    const coreGeo = new THREE.IcosahedronGeometry(0.72, 1);
    const coreEdges = new THREE.EdgesGeometry(coreGeo);
    coreGeo.dispose();
    const coreWire = new THREE.LineSegments(coreEdges, crimsonWireMat);

    // Orbiting accent nodes on outer ring
    const nodeGeo = new THREE.SphereGeometry(0.055, 12, 12);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0xf5c451,
      emissive: 0xc88a2b,
      emissiveIntensity: 0.45,
      metalness: 0.6,
      roughness: 0.2,
    });
    const nodeA = new THREE.Mesh(nodeGeo, nodeMat);
    const nodeB = new THREE.Mesh(nodeGeo, nodeMat);
    nodeA.position.set(1.95, 0, 0);
    nodeB.position.set(-1.95, 0, 0);
    outerTorus.add(nodeA, nodeB);

    crestGroup.add(outerTorus, innerTorus, coreWire);

    // Flowing ambient particle wave across the banner
    const count = 96;
    const basePositions = new Float32Array(count * 3);
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 15;
      const y = (Math.random() - 0.5) * 3.4;
      const z = (Math.random() - 0.5) * 3.2 - 0.4;
      basePositions[i * 3] = x;
      basePositions[i * 3 + 1] = y;
      basePositions[i * 3 + 2] = z;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const ptsMat = new THREE.PointsMaterial({
      color: theme === 'dark' ? 0xf5c451 : 0xb4721d,
      size: 0.068,
      transparent: true,
      opacity: theme === 'dark' ? 0.58 : 0.42,
    });
    const particles = new THREE.Points(ptsGeo, ptsMat);
    scene.add(particles);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      pointer.tx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      pointer.ty = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(280, entry.contentRect.width);
        const h = Math.max(96, entry.contentRect.height);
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
      const t = clock.getElapsedTime();
      const mult = intensityRef.current === 'full' ? 1 : 0.4;

      pointer.x += (pointer.tx - pointer.x) * 0.055;
      pointer.y += (pointer.ty - pointer.y) * 0.055;

      if (pulseRef.current > 0.005) {
        pulseRef.current *= 0.92;
      } else {
        pulseRef.current = 0;
      }

      const pulse = pulseRef.current;

      outerTorus.rotation.z = t * 0.22 * mult + pulse * 0.45;
      outerTorus.rotation.x = Math.sin(t * 0.35) * 0.22;
      innerTorus.rotation.z = -t * 0.31 * mult;
      innerTorus.rotation.y = t * 0.24 * mult;

      coreWire.rotation.y = t * 0.38 * mult + pulse * 0.6;
      coreWire.rotation.x = Math.cos(t * 0.4) * 0.3;
      coreWire.scale.setScalar(1 + Math.sin(t * 1.4) * 0.04 + pulse * 0.18);

      crestGroup.rotation.y = pointer.x * 0.28 * mult;
      crestGroup.rotation.x = -pointer.y * 0.2 * mult;
      crestGroup.scale.setScalar(1.22 + pulse * 0.1);
      pulseLight.intensity = 1.4 + pulse * 3.2;

      const posAttr = ptsGeo.getAttribute('position');
      for (let i = 0; i < count; i++) {
        const bx = basePositions[i * 3];
        const by = basePositions[i * 3 + 1];
        const ph = phases[i];
        posAttr.array[i * 3] = bx + Math.sin(t * 0.35 + ph) * 0.22 * mult;
        posAttr.array[i * 3 + 1] = by + Math.cos(t * 0.55 + bx * 0.4 + ph) * 0.16 * mult;
      }
      posAttr.needsUpdate = true;
      particles.rotation.y = pointer.x * 0.06 * mult;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [theme, motionIntensity]);

  const meta = PORTAL_META[portal] ?? PORTAL_META.customer;

  return (
    <div className="gold-sheen-bar relative overflow-hidden rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-sm transition-colors">
      {/* Three.js Atmospheric Layer */}
      {motionIntensity !== 'off' && (
        <div
          ref={mountRef}
          className="absolute inset-0 pointer-events-none opacity-85"
          aria-hidden="true"
        />
      )}

      {/* Subtle warm radial vignette for crisp text contrast */}
      <div
        className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[var(--surface-card)]/90 via-[var(--surface-card)]/55 to-transparent"
        aria-hidden="true"
      />

      {/* Crisp Editorial Foreground */}
      <div className="relative z-10 px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 border-[var(--brand-gold)]/90 shadow-lg shrink-0 bg-[#3B0810] transition-transform duration-300 hover:scale-105">
            <img
              src={BRAND_INFO.logoPath}
              alt="Rudra Inn Logo"
              className="w-full h-full object-cover object-center scale-[1.06]"
            />
          </div>
          <div className="space-y-0.5">
            <h1 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-[var(--ink-primary)]">
              {meta.title}
            </h1>
            <p className="text-xs text-[var(--ink-secondary)]">{meta.desc}</p>
          </div>
        </div>

        <div className="flex sm:flex-col items-start sm:items-end justify-between gap-1.5 shrink-0">
          {activeTableCode ? (
            <div className="px-3.5 py-1.5 rounded-xl bg-[var(--surface-elevated)]/95 backdrop-blur-xs border border-[var(--brand-gold)]/55 text-right shadow-xs">
              <span className="block text-[10px] uppercase tracking-wider text-[var(--brand-gold-dark)] dark:text-[var(--brand-gold-bright)] font-bold">
                Active Session
              </span>
              <span className="font-display font-extrabold text-lg tabular-nums text-[var(--ink-primary)]">
                {activeTableCode}
              </span>
            </div>
          ) : (
            <div className="text-left sm:text-right">
              <span className="block font-display font-bold text-sm text-[var(--brand-gold-dark)] dark:text-[var(--brand-gold-bright)]">
                RUDRA INN
              </span>
              <span className="block text-[11px] text-[var(--ink-muted)]">
                Hotel · Rooftop · Cafe
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
