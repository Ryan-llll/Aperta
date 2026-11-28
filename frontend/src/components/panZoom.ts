import { type PointerEvent, useEffect, useRef, useState } from "react";

interface View {
  x: number;
  y: number;
  k: number; // zoom factor
}
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

/**
 * Zoom and pan for the SVG: mouse wheel or +/− zooms around the pointer, dragging pans,
 * arrow keys pan, 0 resets. The transform is applied to one <g>, so the layout itself never changes.
 */
export function usePanZoom() {
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const zoomAt = (factor: number, cx: number, cy: number) =>
    setView((v) => {
      const k = clampZoom(v.k * factor);
      return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
    });

  const toSvgPoint = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const pt = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM()?.inverse());
    return { x: pt.x, y: pt.y };
  };

  // Ctrl/⌘ + wheel (and trackpad pinch) zooms. Plain scrolling still scrolls the page.
  // Attached natively because React's wheel listener is passive and cannot preventDefault.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: globalThis.WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const p = toSvgPoint(svg, e.clientX, e.clientY);
      zoomAt(e.deltaY < 0 ? 1.12 : 0.89, p.x, p.y);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  });

  return {
    svgRef,
    view,
    transform: `translate(${view.x} ${view.y}) scale(${view.k})`,
    zoomIn: (cx: number, cy: number) => zoomAt(1.25, cx, cy),
    zoomOut: (cx: number, cy: number) => zoomAt(0.8, cx, cy),
    reset: () => setView({ x: 0, y: 0, k: 1 }),
    onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
      drag.current = { x: e.clientX, y: e.clientY, moved: false };
    },
    onPointerMove: (e: PointerEvent<SVGSVGElement>) => {
      if (!drag.current || e.buttons !== 1) return;
      const svg = e.currentTarget;
      const a = toSvgPoint(svg, drag.current.x, drag.current.y);
      const b = toSvgPoint(svg, e.clientX, e.clientY);
      if (Math.hypot(b.x - a.x, b.y - a.y) > 2) {
        if (!drag.current.moved) svg.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, moved: true };
        setView((v) => ({ ...v, x: v.x + b.x - a.x, y: v.y + b.y - a.y }));
      }
    },
    onPointerUp: () => {
      setTimeout(() => (drag.current = null), 0);
    },
    wasDrag: () => drag.current?.moved === true,
    /** Moves the map so the point (px, py) sits at (cx, cy) in view units. */
    centerOn: (px: number, py: number, cx: number, cy: number) => setView((v) => ({ ...v, x: cx - px * v.k, y: cy - py * v.k })),
    pan: (dx: number, dy: number) => setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy })),
  };
}

