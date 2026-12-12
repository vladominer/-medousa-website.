"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type * as THREE_NS from "three";
import type { HomeKey } from "./three/homes";

const HOMES: { key: HomeKey; name: string; short: string; line: string; browse: string; href: string }[] = [
  { key: "villa", name: "Modern Villa", short: "Villa", line: "Glass, timber and a lit pool", browse: "Browse luxury homes", href: "/listings?category=luxury&status=any" },
  { key: "house", name: "Family House", short: "House", line: "Porch, fireplace and garden", browse: "Browse family homes", href: "/listings?type=Single+Family" },
  { key: "penthouse", name: "City Penthouse", short: "Penthouse", line: "Skyline views from the top floor", browse: "Browse condominiums", href: "/listings?type=Condominium" },
];

type Mode = "outside" | "entering" | "inside" | "leaving";

/**
 * Homepage hero with an interactive 3D scene: visitors choose a home, watch the camera circle it,
 * and can step inside to look around. Falls back to the photo when WebGL is unavailable.
 */
export function Hero3D({ fallback, children }: { fallback: React.ReactNode; children: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const api = useRef<{ choose: (k: HomeKey) => void; enter: () => void; leave: () => void; turn: (d: number) => void } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [home, setHome] = useState<HomeKey>("villa");
  const [mode, setMode] = useState<Mode>("outside");
  const [fade, setFade] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      const { createWorld } = await import("./three/homes");
      if (disposed) return;

      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const small = window.innerWidth < 768;
      let renderer: THREE_NS.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: !small, powerPreference: "high-performance" });
      } catch {
        setFailed(true);
        return;
      }
      const shadows = !small && (navigator.hardwareConcurrency ?? 8) > 4;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = shadows;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      const canvas = renderer.domElement;
      canvas.className = "absolute inset-0 h-full w-full";
      canvas.setAttribute("aria-hidden", "true");
      el.appendChild(canvas);

      const world = createWorld(shadows);
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 900);
      let model = world.get("villa");
      model.group.visible = true;

      // ---------------------------------------------------------- state
      let mode: Mode = "outside";
      let introStart = 0;
      let yaw = 0, pitch = -0.04, userTurn = 0, lastInteract = -99;
      let px = 0, py = 0;
      const look = new THREE.Vector3().copy(model.target);
      let offset = 1; // 1 = composition shifted for text, 0 = centred
      let flight: null | { curve: THREE_NS.CatmullRomCurve3; from: THREE_NS.Vector3; to: THREE_NS.Vector3; t0: number; dur: number; off0: number; off1: number; done: () => void } = null;
      const clock = new THREE.Clock();
      const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

      const outsidePose = (t: number, out: THREE_NS.Vector3) => {
        const e = reduce ? 1 : ease(Math.min(1, (t - introStart) / 3.8));
        const a = model.baseAngle + (reduce ? 0 : Math.sin((t - introStart) * 0.07) * 0.38) + px * 0.06;
        const r = model.radius * (1.75 - 0.75 * e);
        const h = model.height * (2.3 - 1.3 * e) + py * 1.2;
        return out.set(model.target.x + Math.sin(a) * r, model.target.y + h, model.target.z + Math.cos(a) * r);
      };
      const insidePos = () => model.entry[model.entry.length - 1];
      const insideLook = (out: THREE_NS.Vector3) => {
        const p = insidePos();
        return out.set(p.x + Math.sin(yaw) * 6 * Math.cos(pitch), p.y + Math.sin(pitch) * 6, p.z - Math.cos(yaw) * 6 * Math.cos(pitch));
      };

      // ---------------------------------------------------------- sizing
      let w = 1, h = 1;
      const resize = () => {
        w = el.clientWidth;
        h = el.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();

      // ---------------------------------------------------------- controls
      const tmp = new THREE.Vector3();
      const enter = () => {
        if (mode !== "outside") return;
        mode = "entering";
        setMode("entering");
        yaw = model.insideYaw;
        userTurn = 0;
        pitch = -0.04;
        const t = clock.getElapsedTime();
        flight = {
          curve: new THREE.CatmullRomCurve3([camera.position.clone(), ...model.entry.map((v) => v.clone())]),
          from: look.clone(), to: insideLook(new THREE.Vector3()), t0: t, dur: reduce ? 0.01 : 3.4, off0: offset, off1: 0,
          done: () => { mode = "inside"; setMode("inside"); },
        };
      };
      const leave = () => {
        if (mode !== "inside") return;
        mode = "leaving";
        setMode("leaving");
        const t = clock.getElapsedTime();
        introStart = t - 3.8; // land at the regular orbit, no zoom
        const end = outsidePose(t + (reduce ? 0 : 3.0), new THREE.Vector3());
        flight = {
          curve: new THREE.CatmullRomCurve3([camera.position.clone(), ...[...model.entry].reverse().slice(1).map((v) => v.clone()), end]),
          from: look.clone(), to: model.target.clone(), t0: t, dur: reduce ? 0.01 : 3.0, off0: offset, off1: 1,
          done: () => { mode = "outside"; setMode("outside"); },
        };
      };
      const choose = (k: HomeKey) => {
        if (k === model.key) return;
        setFade(true);
        setTimeout(() => {
          if (disposed) return;
          model.group.visible = false;
          model = world.get(k);
          model.group.visible = true;
          flight = null;
          mode = "outside";
          setMode("outside");
          offset = 1;
          introStart = clock.getElapsedTime();
          look.copy(model.target);
          setFade(false);
        }, reduce ? 0 : 450);
      };
      const turn = (d: number) => {
        userTurn += d;
        lastInteract = clock.getElapsedTime();
      };
      api.current = { choose, enter, leave, turn };

      let drag: { x: number; y: number } | null = null;
      const onDown = (e: PointerEvent) => {
        if (mode !== "inside") return;
        drag = { x: e.clientX, y: e.clientY };
        canvas.setPointerCapture(e.pointerId);
      };
      const onMove = (e: PointerEvent) => {
        if (drag && mode === "inside") {
          userTurn -= (e.clientX - drag.x) * 0.0055;
          pitch = Math.max(-0.5, Math.min(0.35, pitch + (e.clientY - drag.y) * 0.003));
          drag = { x: e.clientX, y: e.clientY };
          lastInteract = clock.getElapsedTime();
        } else if (e.pointerType === "mouse") {
          const r = el.getBoundingClientRect();
          px = ((e.clientX - r.left) / r.width - 0.5) * 2;
          py = ((e.clientY - r.top) / r.height - 0.5) * 2;
        }
      };
      const onUp = () => { drag = null; };
      canvas.addEventListener("pointerdown", onDown);
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerup", onUp);

      // ---------------------------------------------------------- loop (paused when off-screen or hidden)
      let visible = true, raf = 0, first = true;
      const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) loop(); }, { threshold: 0.01 });
      io.observe(el);
      const onVis = () => { if (!document.hidden) loop(); };
      document.addEventListener("visibilitychange", onVis);

      const frame = () => {
        const t = clock.getElapsedTime();
        if (flight) {
          const p = Math.min(1, (t - flight.t0) / flight.dur);
          const e = ease(p);
          camera.position.copy(flight.curve.getPoint(e));
          look.lerpVectors(flight.from, flight.to, e);
          offset = flight.off0 + (flight.off1 - flight.off0) * e;
          if (p >= 1) { const f = flight; flight = null; f.done(); }
        } else if (mode === "outside") {
          camera.position.copy(outsidePose(t, tmp));
          look.lerp(model.target, 0.08);
        } else if (mode === "inside") {
          const idle = t - lastInteract > 4 && !reduce;
          yaw = model.insideYaw + userTurn + (idle ? Math.sin((t - lastInteract - 4) * 0.12) * 0.7 : 0);
          camera.position.copy(insidePos());
          look.lerp(insideLook(tmp), 0.12);
        }
        camera.lookAt(look);
        // wider lens inside rooms
        const fovOut = w < 768 ? 55 : 42, fovIn = w < 768 ? 78 : 66;
        const fovT = mode === "inside" || mode === "entering" ? fovIn : fovOut;
        if (Math.abs(camera.fov - fovT) > 0.05) { camera.fov += (fovT - camera.fov) * 0.04; camera.updateProjectionMatrix(); }
        // composition: on wide screens shift the home to the right of the headline, on phones above it
        if (w >= 1024) camera.setViewOffset(w, h, -w * 0.16 * offset, 0, w, h);
        else camera.setViewOffset(w, h, 0, h * 0.1 * offset, w, h);
        model.tick(t);
        renderer.render(world.scene, camera);
        if (first) { first = false; setReady(true); }
      };
      const loop = () => {
        cancelAnimationFrame(raf);
        const step = () => {
          if (!visible || document.hidden || disposed) return;
          frame();
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      };
      introStart = 0;
      loop();

      cleanup = () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        canvas.removeEventListener("pointerdown", onDown);
        world.dispose();
        renderer.dispose();
        canvas.remove();
        api.current = null;
      };
    })().catch(() => setFailed(true));

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  // arrow keys look around while inside
  useEffect(() => {
    if (mode !== "inside") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") api.current?.turn(0.25);
      else if (e.key === "ArrowRight") api.current?.turn(-0.25);
      else if (e.key === "Escape") api.current?.leave();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  const live = ready && !failed;
  const inside = mode === "inside" || mode === "entering";
  const current = HOMES.find((x) => x.key === home)!;
  const pick = (k: HomeKey) => {
    if (k === home) return;
    setHome(k);
    api.current?.choose(k);
  };

  return (
    <section className="relative isolate flex min-h-[100svh] items-end overflow-hidden bg-charcoal pb-10 pt-32 text-white sm:pb-16">
      <div className="absolute inset-0 -z-30">{fallback}</div>
      <div
        ref={wrap}
        className={`absolute inset-0 -z-20 transition-opacity duration-[1200ms] ${live && !fade ? "opacity-100" : "opacity-0"} ${mode === "inside" ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
      />
      <div className={`pointer-events-none absolute inset-0 -z-10 transition-opacity duration-700 ${inside ? "opacity-0" : "opacity-100"} bg-gradient-to-b from-black/45 via-black/5 to-black/70 lg:bg-gradient-to-r lg:from-black/60 lg:via-black/15 lg:to-transparent`} />

      {/* headline + search, hidden while inside */}
      <div className={`container-x transition-all duration-700 ${mode === "outside" || mode === "leaving" ? "opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`}>
        {live && (
      <div
        className={`relative z-10 mb-8 transition-opacity duration-500 lg:absolute lg:right-10 lg:top-1/2 lg:mb-0 lg:w-[300px] lg:-translate-y-1/2 xl:right-14 ${mode === "outside" ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <div className="bg-black/35 p-3 backdrop-blur-md lg:p-5">
          <p className="eyebrow hidden !text-white/70 lg:block">Explore in 3D</p>
          <div role="radiogroup" aria-label="Choose a home to explore in 3D" className="grid grid-cols-3 gap-2 lg:mt-3 lg:grid-cols-1">
            {HOMES.map((x) => (
              <button
                key={x.key}
                type="button"
                role="radio"
                aria-checked={home === x.key}
                aria-label={`${x.name}: ${x.line}`}
                onClick={() => pick(x.key)}
                className={`border px-3 py-2.5 text-center lg:text-left transition lg:px-4 lg:py-3 ${home === x.key ? "border-white bg-white text-charcoal" : "border-white/30 hover:border-white/80"}`}
              >
                <span className="block text-[12px] font-semibold uppercase tracking-[0.14em]"><span className="sm:hidden">{x.short}</span><span className="hidden sm:inline">{x.name}</span></span>
                <span className={`hidden text-xs lg:block ${home === x.key ? "text-charcoal/70" : "text-white/70"}`}>{x.line}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => { if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "smooth" }); api.current?.enter(); }} className="btn-primary mt-3 w-full !py-3">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M3 21V9l9-6 9 6v12" /><path d="M9 21v-7h6v7" /></svg>
            Step inside
          </button>
          <p className="mt-2 text-center text-[11px] text-white/60 lg:text-left">Illustrative 3D models — not actual listings.</p>
        </div>
      </div>
        )}
        {children}
      </div>

      {live && (
        <>
          {/* inside controls */}
          <div className={`absolute inset-x-0 top-[calc(100svh-19rem)] z-10 transition-all duration-700 sm:top-auto sm:bottom-0 ${mode === "inside" ? "opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}>
            <div className="container-x flex flex-col items-center gap-4 pb-10 sm:pb-14">
              <p className="font-serif text-4xl drop-shadow sm:text-5xl">Inside the {current.name}</p>
              <p className="text-sm text-white/80">Drag to look around{" "}<span className="hidden sm:inline">· or use the arrow keys</span></p>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => api.current?.leave()} className="btn-light !py-3">← Back outside</button>
                <Link href={current.href} className="btn-primary !py-3">{current.browse} →</Link>
              </div>
              <p className="text-[11px] text-white/60">Illustrative 3D model — not an actual listing.</p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
