"use client";
import { useEffect, useRef, useState } from "react";

/**
 * The Medousa logo as a slowly turning 3D tile. Both faces show the original logo image
 * unaltered (unlit material, no tone mapping); only the tile's edges are added.
 * Falls back to the flat logo when WebGL is unavailable.
 */
export function Logo3D({ className = "" }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let stop = () => {};
    let gone = false;
    (async () => {
      const THREE = await import("three");
      if (gone) return;
      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        return;
      }
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const canvas = renderer.domElement;
      canvas.className = "absolute inset-0 h-full w-full";
      canvas.setAttribute("aria-hidden", "true");
      el.appendChild(canvas);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
      camera.position.set(0, 0, 5.2);
      scene.add(new THREE.AmbientLight(0xffffff, 0.6));
      const key = new THREE.DirectionalLight(0xffffff, 1.6);
      key.position.set(2, 3, 4);
      scene.add(key);

      const tex = await new THREE.TextureLoader().loadAsync("/brand/medousa-logo.png");
      if (gone) { renderer.dispose(); tex.dispose(); return; }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const face = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      const edge = new THREE.MeshStandardMaterial({ color: 0xc9a36a, metalness: 0.85, roughness: 0.3 });
      const geo = new THREE.BoxGeometry(2, 2, 0.16);
      // BoxGeometry material order: +x, -x, +y, -y, +z (front), -z (back)
      const tile = new THREE.Mesh(geo, [edge, edge, edge, edge, face, face]);
      scene.add(tile);

      const resize = () => {
        const s = el.clientWidth;
        renderer.setSize(s, s, false);
      };
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();

      let hover = 0, raf = 0, visible = true;
      const onEnter = () => (hover = 1);
      const onLeave = () => (hover = 0);
      el.addEventListener("pointerenter", onEnter);
      el.addEventListener("pointerleave", onLeave);
      const clock = new THREE.Clock();
      let angle = 0.35, speed = 0.5;
      const draw = () => {
        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.elapsedTime;
        if (!reduce) {
          speed += ((hover ? 2.2 : 0.55) - speed) * 0.05;
          angle += dt * speed;
          tile.position.y = Math.sin(t * 1.1) * 0.06;
          tile.rotation.x = Math.sin(t * 0.7) * 0.12;
        }
        tile.rotation.y = angle;
        renderer.render(scene, camera);
      };
      const loop = () => {
        cancelAnimationFrame(raf);
        const step = () => {
          if (!visible || document.hidden || gone) return;
          draw();
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      };
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { clock.getDelta(); loop(); } });
      io.observe(el);
      const onVis = () => { if (!document.hidden) { clock.getDelta(); loop(); } };
      document.addEventListener("visibilitychange", onVis);
      draw();
      setLive(true);

      stop = () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        el.removeEventListener("pointerenter", onEnter);
        el.removeEventListener("pointerleave", onLeave);
        geo.dispose(); face.dispose(); edge.dispose(); tex.dispose();
        renderer.dispose();
        canvas.remove();
      };
    })().catch(() => {});
    return () => { gone = true; stop(); };
  }, []);

  return (
    <div ref={box} className={`relative aspect-square ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/medousa-logo.png" alt="Medousa Developers Realty" width={386} height={386}
        className={`absolute inset-[18%] h-[64%] w-[64%] shadow-2xl transition-opacity duration-700 ${live ? "opacity-0" : "opacity-100"}`} />
      <div className="pointer-events-none absolute inset-x-[22%] bottom-[4%] h-[8%] rounded-[50%] bg-black/30 blur-md" />
    </div>
  );
}
