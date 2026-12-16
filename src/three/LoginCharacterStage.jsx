import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { disposeObject3D } from './disposeThree';

export function LoginCharacterStage({
  theme = 'light',
  isTyping = false,
  isPasswordFocused = false,
  showPassword = false,
  hasError = false,
}) {
  const mountRef = useRef(null);
  const typingRef = useRef(isTyping);
  const pwFocusRef = useRef(isPasswordFocused);
  const showPwRef = useRef(showPassword);
  const errorRef = useRef(hasError);

  useEffect(() => {
    typingRef.current = isTyping;
  }, [isTyping]);

  useEffect(() => {
    pwFocusRef.current = isPasswordFocused;
  }, [isPasswordFocused]);

  useEffect(() => {
    showPwRef.current = showPassword;
  }, [showPassword]);

  useEffect(() => {
    errorRef.current = hasError;
  }, [hasError]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 360;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(0, 0.7, 6.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    // Warm studio lighting
    scene.add(new THREE.AmbientLight(0xfff5e4, theme === 'dark' ? 0.95 : 1.15));
    const keyLight = new THREE.DirectionalLight(0xffe7ba, 1.9);
    keyLight.position.set(3, 5, 5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xe5a93b, 2.0, 12);
    rimLight.position.set(-3, 2, 2);
    scene.add(rimLight);

    // Stage pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.65, 0.22, 48),
      new THREE.MeshStandardMaterial({
        color: theme === 'dark' ? 0x261b18 : 0x4a0e14,
        metalness: 0.35,
        roughness: 0.45,
      })
    );
    pedestal.position.y = -1.35;
    scene.add(pedestal);

    const pedestalRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.035, 12, 64),
      new THREE.MeshStandardMaterial({
        color: 0xe5a93b,
        metalness: 0.8,
        roughness: 0.22,
      })
    );
    pedestalRim.rotation.x = Math.PI / 2;
    pedestalRim.position.y = -1.24;
    scene.add(pedestalRim);

    // Stylized 3D Rudra Chef Character
    const chef = new THREE.Group();
    scene.add(chef);

    const maroonMat = new THREE.MeshStandardMaterial({
      color: 0x7a1c24,
      roughness: 0.5,
      metalness: 0.12,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe5a93b,
      metalness: 0.82,
      roughness: 0.22,
    });
    const creamMat = new THREE.MeshStandardMaterial({
      color: 0xfffbf4,
      roughness: 0.4,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xf1c29b,
      roughness: 0.55,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1f1512,
      roughness: 0.4,
    });

    // Body (chef coat)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.72, 1.25, 32), maroonMat);
    torso.position.y = -0.45;
    chef.add(torso);

    // Gold collar & buttons
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 10, 32), goldMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.16;
    chef.add(collar);

    for (let i = 0; i < 3; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), goldMat);
      btn.position.set(0, -0.08 - i * 0.24, 0.59 + i * 0.035);
      chef.add(btn);
    }

    // Head group (tracks pointer)
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.62;
    chef.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 32, 32), skinMat);
    headGroup.add(head);

    // Eyes
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), darkMat);
    leftEye.position.set(-0.17, 0.06, 0.46);
    const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), darkMat);
    rightEye.position.set(0.17, 0.06, 0.46);
    headGroup.add(leftEye, rightEye);

    // Stylized mustache
    const stacheL = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.11, 6, 12), darkMat);
    stacheL.rotation.z = 1.25;
    stacheL.position.set(-0.09, -0.1, 0.49);
    const stacheR = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.11, 6, 12), darkMat);
    stacheR.rotation.z = -1.25;
    stacheR.position.set(0.09, -0.1, 0.49);
    headGroup.add(stacheL, stacheR);

    // Chef Hat (Toque)
    const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.49, 0.24, 32), creamMat);
    hatBand.position.y = 0.46;
    const hatPuff = new THREE.Mesh(new THREE.SphereGeometry(0.54, 28, 24), creamMat);
    hatPuff.scale.set(1.06, 0.85, 1.06);
    hatPuff.position.y = 0.82;
    const hatGoldStripe = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.025, 10, 36), goldMat);
    hatGoldStripe.rotation.x = Math.PI / 2;
    hatGoldStripe.position.y = 0.36;
    headGroup.add(hatBand, hatPuff, hatGoldStripe);

    // Left waving arm
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.68, 0.02, 0);
    const leftSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.46, 8, 16), maroonMat);
    leftSleeve.position.y = -0.22;
    const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), skinMat);
    leftHand.position.y = -0.5;
    leftArm.add(leftSleeve, leftHand);
    chef.add(leftArm);

    // Right arm holding golden serving cloche
    const rightArm = new THREE.Group();
    rightArm.position.set(0.68, -0.02, 0.05);
    const rightSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.44, 8, 16), maroonMat);
    rightSleeve.rotation.z = 0.45;
    rightSleeve.position.set(0.18, -0.16, 0.1);
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.4, 0.05, 32), goldMat);
    tray.position.set(0.36, -0.25, 0.28);
    const cloche = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      goldMat
    );
    cloche.position.set(0.36, -0.23, 0.28);
    const clocheKnob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), maroonMat);
    clocheKnob.position.set(0.36, 0.12, 0.28);
    rightArm.add(rightSleeve, tray, cloche, clocheKnob);
    chef.add(rightArm);

    // Floating warm spice/steam particles
    const pCount = 36;
    const pBase = new Float32Array(pCount * 3);
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.1 + Math.random() * 1.1;
      const x = Math.cos(a) * r;
      const y = (Math.random() - 0.3) * 2.5;
      const z = Math.sin(a) * r * 0.6;
      pBase[i * 3] = x;
      pBase[i * 3 + 1] = y;
      pBase[i * 3 + 2] = z;
      pPos[i * 3] = x;
      pPos[i * 3 + 1] = y;
      pPos[i * 3 + 2] = z;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xe5a93b,
      size: 0.08,
      transparent: true,
      opacity: 0.7,
    });
    const particles = new THREE.Points(pGeo, pMat);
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
        const w = Math.max(220, entry.contentRect.width);
        const h = Math.max(220, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    const goldColor = new THREE.Color(0xe5a93b);
    const errorColor = new THREE.Color(0xef4444);

    // Smooth interpolated state for arm cover/peek & head shake
    let coverBlend = 0;
    let peekBlend = 0;
    let errorBlend = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      pointer.x += (pointer.tx - pointer.x) * 0.08;
      pointer.y += (pointer.ty - pointer.y) * 0.08;

      const wantCover = pwFocusRef.current && !showPwRef.current ? 1 : 0;
      const wantPeek = showPwRef.current ? 1 : 0;
      const wantError = errorRef.current ? 1 : 0;

      coverBlend += (wantCover - coverBlend) * 0.14;
      peekBlend += (wantPeek - peekBlend) * 0.14;
      errorBlend += (wantError - errorBlend) * 0.18;

      const bounce = typingRef.current ? Math.abs(Math.sin(t * 7)) * 0.08 : Math.sin(t * 2) * 0.035;
      chef.position.y = -0.1 + bounce;
      chef.rotation.y = pointer.x * 0.22 + Math.sin(t * 0.8) * 0.05;

      // Head tracks pointer (or tilts away when covering eyes, leans in when peeking, shakes on error)
      const errorShake = Math.sin(t * 22) * 0.24 * errorBlend;
      headGroup.rotation.y =
        pointer.x * 0.24 * (1 - coverBlend * 0.6) + errorShake;
      headGroup.rotation.x =
        pointer.y * 0.16 - coverBlend * 0.18 + peekBlend * 0.12;
      headGroup.rotation.z = Math.sin(t * 18) * 0.1 * errorBlend;

      // Natural eye blink (or wide eyes when password is visible)
      const blinkCycle = t % 3.6;
      const eyeScaleY = blinkCycle > 3.45 && peekBlend < 0.5 ? 0.12 : 1 + peekBlend * 0.22;
      leftEye.scale.y = eyeScaleY;
      rightEye.scale.y = eyeScaleY;

      // Left arm smoothly moves from friendly wave -> covering eyes -> lowered peek
      const waveRotZ = 2.45 + Math.sin(t * 3.2) * 0.22;
      const coverRotZ = 2.65;
      leftArm.rotation.z = waveRotZ * (1 - coverBlend) + coverRotZ * coverBlend - peekBlend * 0.45;
      leftArm.rotation.x = coverBlend * -1.05;
      leftArm.position.x = -0.68 + coverBlend * 0.28;
      leftArm.position.y = 0.02 + coverBlend * 0.42;
      leftArm.position.z = coverBlend * 0.36;

      // Rim light shifts to crimson on wrong ID/password
      rimLight.color.copy(goldColor).lerp(errorColor, errorBlend);
      rimLight.intensity = 2.0 + errorBlend * 2.2;

      rightArm.position.y = -0.02 + Math.sin(t * 2.4) * 0.04;

      // Floating spice particles
      const attr = pGeo.getAttribute('position');
      for (let i = 0; i < pCount; i++) {
        attr.array[i * 3 + 1] = pBase[i * 3 + 1] + Math.sin(t * 1.1 + i) * 0.18;
      }
      attr.needsUpdate = true;
      particles.rotation.y = t * 0.18;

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
  }, [theme]);

  return (
    <div className="relative rounded-2xl border border-[var(--surface-border)] bg-gradient-to-b from-[var(--surface-card)] to-[var(--surface-elevated)]/70 p-4 shadow-sm overflow-hidden">
      <div
        ref={mountRef}
        className="w-full h-[300px] sm:h-[340px]"
        aria-label="Interactive 3D Rudra Inn Chef character"
      />
      <div className="text-center pt-1 pb-1">
        <p className="font-display font-bold text-xs uppercase tracking-widest text-[var(--brand-gold-dark)] dark:text-[var(--brand-gold-bright)]">
          Rudra Inn · Kitchen &amp; Floor
        </p>
      </div>
    </div>
  );
}
