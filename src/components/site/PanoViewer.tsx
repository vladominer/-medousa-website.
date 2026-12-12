"use client";
import { useEffect, useRef, useState } from "react";
import { imgSrc } from "@/lib/format";

/** Interactive 360° view of an equirectangular (2:1) photo: drag to look around, scroll or pinch to zoom. */
export function PanoViewer({ url, label }: { url: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let gone = false;
    let stop = () => {};
    (async () => {
      const THREE = await import("three");
      if (gone) return;
      const renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const canvas = renderer.domElement;
      canvas.className = "absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing";
      el.appendChild(canvas);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin("anonymous");
      const tex = await loader.loadAsync(imgSrc(url, 4096));
      if (gone) { tex.dispose(); renderer.dispose(); return; }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const geo = new THREE.SphereGeometry(50, 64, 40);
      geo.scale(-1, 1, 1); // view from inside
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      scene.add(new THREE.Mesh(geo, mat));

      let lon = 0, lat = 0, vLon = 0, idleSince = performance.now();
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const resize = () => {
        renderer.setSize(el.clientWidth, el.clientHeight, false);
        camera.aspect = el.clientWidth / el.clientHeight;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();

      const pts = new Map<number, { x: number; y: number }>();
      let pinch = 0;
      const down = (e: PointerEvent) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); canvas.setPointerCapture(e.pointerId); idleSince = Infinity; };
      const move = (e: PointerEvent) => {
        const p = pts.get(e.pointerId);
        if (!p) return;
        if (pts.size === 2) {
          const [a, b] = [...pts.values()];
          const d0 = Math.hypot(a.x - b.x, a.y - b.y);
          pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const [c, d] = [...pts.values()];
          const d1 = Math.hypot(c.x - d.x, c.y - d.y);
          if (pinch) zoom((d0 - d1) * 0.08);
          pinch = 1;
          return;
        }
        const k = camera.fov / 600;
        vLon = -(e.clientX - p.x) * k;
        lon += vLon;
        lat = Math.max(-85, Math.min(85, lat + (e.clientY - p.y) * k));
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      };
      const up = (e: PointerEvent) => { pts.delete(e.pointerId); pinch = 0; if (!pts.size) idleSince = performance.now(); };
      const zoom = (d: number) => { camera.fov = Math.max(35, Math.min(95, camera.fov + d)); camera.updateProjectionMatrix(); };
      const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(e.deltaY * 0.03); };
      const key = (e: KeyboardEvent) => {
        if (e.key === "ArrowLeft") { lon -= 10; e.stopPropagation(); }
        if (e.key === "ArrowRight") { lon += 10; e.stopPropagation(); }
        if (e.key === "ArrowUp") lat = Math.min(85, lat + 8);
        if (e.key === "ArrowDown") lat = Math.max(-85, lat - 8);
      };
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointercancel", up);
      canvas.addEventListener("wheel", wheel, { passive: false });
      el.addEventListener("keydown", key, true);

      let raf = 0;
      const target = new THREE.Vector3();
      const tick = () => {
        if (!pts.size) {
          vLon *= 0.92;
          lon += vLon;
          if (!reduce && performance.now() - idleSince > 2500) lon += 0.03;
        }
        const phi = THREE.MathUtils.degToRad(90 - lat), theta = THREE.MathUtils.degToRad(lon);
        target.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
        camera.lookAt(target);
        renderer.render(scene, camera);
        raf = requestAnimationFrame(tick);
      };
      tick();
      setState("ready");
      stop = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        el.removeEventListener("keydown", key, true);
        geo.dispose(); mat.dispose(); tex.dispose(); renderer.dispose();
        canvas.remove();
      };
    })().catch(() => !gone && setState("failed"));
    return () => { gone = true; stop(); };
  }, [url]);

  return (
    <div ref={box} tabIndex={0} role="application" aria-label={`360° view: ${label}. Drag or use the arrow keys to look around.`} className="relative h-full w-full outline-none">
      {state === "loading" && <p className="absolute inset-0 grid place-items-center text-sm text-white/70">Loading 360° view…</p>}
      {state === "failed" && <p className="absolute inset-0 grid place-items-center text-sm text-white/70">This 360° photo could not be displayed.</p>}
      {state === "ready" && <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/50 px-3 py-1.5 text-xs">Drag to look around · scroll to zoom</p>}
    </div>
  );
}
