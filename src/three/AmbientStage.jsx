import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { disposeObject3D } from './disposeThree';

export function AmbientStage({ theme, motionIntensity }) {
  const mountRef = useRef(null);

  useEffect(() => {
    if (motionIntensity === 'off') return;
    const container = mountRef.current;
    if (!container) return;

    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 60);
    camera.position.set(0, 0, 14);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: 'low-power',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    // Soft floating golden & maroon embers across the viewport
    const count = 64;
    const base = new Float32Array(count * 3);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 24;
      const y = (Math.random() - 0.5) * 14;
      const z = (Math.random() - 0.5) * 8 - 2;
      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      phase[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: theme === 'dark' ? 0xe6a93b : 0x9b2c35,
      size: theme === 'dark' ? 0.085 : 0.075,
      transparent: true,
      opacity: theme === 'dark' ? 0.32 : 0.22,
    });

    const points = new THREE.Points(geo, mat);
    scene.add(points);

    const onResize = () => {
      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize, { passive: true });

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const attr = geo.getAttribute('position');
      for (let i = 0; i < count; i++) {
        const ph = phase[i];
        attr.array[i * 3] = base[i * 3] + Math.sin(t * 0.22 + ph) * 0.35;
        attr.array[i * 3 + 1] = base[i * 3 + 1] + Math.cos(t * 0.28 + ph) * 0.3;
      }
      attr.needsUpdate = true;
      points.rotation.z = t * 0.012;
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [theme, motionIntensity]);

  if (motionIntensity === 'off') return null;

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 z-0 pointer-events-none no-print"
      aria-hidden="true"
    />
  );
}
