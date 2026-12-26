// Pembuatan WebGLRenderer dan penerapan tingkat grafis. WebGL saja; WebGPU sengaja tidak dipakai.
import { PCFShadowMap, SRGBColorSpace, WebGLRenderer } from "../../vendor/three.js";

export class GraphicsError extends Error { constructor(m) { super(m); this.name = "GraphicsError"; } }

export class Renderer {
  constructor(host, perf, { onLost = () => {}, onRestored = () => {} } = {}) {
    this.host = host; this.perf = perf;
    this.canvas = document.createElement("canvas"); this.canvas.className = "view3d"; host.prepend(this.canvas);
    try { this.gl = new WebGLRenderer({ canvas: this.canvas, antialias: perf.spec.antialias, powerPreference: "high-performance", alpha: false, stencil: false }); }
    catch { this.canvas.remove(); throw new GraphicsError("Browser ini tidak mendukung grafis 3D (WebGL). Coba perbarui Chrome atau Safari."); }
    this.gl.outputColorSpace = SRGBColorSpace; this.gl.shadowMap.type = PCFShadowMap; this.gl.shadowMap.enabled = perf.spec.shadows;
    this.canvas.addEventListener("webglcontextlost", (this.lost = (e) => { e.preventDefault(); if (!this.closed) onLost(); }));
    this.canvas.addEventListener("webglcontextrestored", (this.back = () => { if (!this.closed) onRestored(); }));
    this.observer = new ResizeObserver(() => this.fit()); this.observer.observe(host); this.fit();
  }
  fit() {
    this.width = Math.max(1, this.host.clientWidth); this.height = Math.max(1, this.host.clientHeight);
    this.gl.setPixelRatio(this.perf.pixelRatio(devicePixelRatio)); this.gl.setSize(this.width, this.height, false);
    this.onFit?.(this.width, this.height);
  }
  render(scene, camera) { this.gl.render(scene, camera); }
  get stats() { const { render, memory } = this.gl.info; return { calls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures }; }
  destroy() { this.closed = true; this.observer.disconnect(); this.gl.dispose(); this.gl.forceContextLoss(); this.canvas.remove(); }
}
