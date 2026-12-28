/**
 * The archive dragon: a Chinese dragon seen from above, one blade segment per event, head at
 * the top of the list and tail at the bottom.
 *
 * This file only draws. It knows nothing about GSAP or React, so the first frame does not
 * depend on either: if the animation never starts, the dragon is simply still (ADR-0013).
 * `use-archive-dragon.ts` is what makes it move.
 */

export type DragonAnchor = { key: string; y: number };
export type ArchiveDragon = ReturnType<typeof createArchiveDragon>;

type Point = [number, number];
type Spine = { x: number; y: number; tx: number; ty: number; w: number };
type Segment = {
  key: string;
  start: number;
  length: number;
  /** Which side the long blade points to. Alternates, so neighbours interlock. */
  side: number;
  first: boolean;
  tail: boolean;
  previous?: Segment;
  top: number;
  bottom: number;
  dark: SVGPathElement;
  red: SVGPathElement;
  hot: SVGPathElement;
};

const NS = "http://www.w3.org/2000/svg";
/** Distance between two samples of the spine, in pixels. */
const STEP = 5;
/** Radians per second. Constant on purpose: the dragon glides, it does not wriggle. */
const WAVE_SPEED = 1.15;
const SMALL_SCREEN = 760;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (value: number) => {
  const k = clamp(value, 0, 1);
  return k * k * (3 - 2 * k);
};

function add<K extends keyof SVGElementTagNameMap>(tag: K, className: string, parent: Element) {
  const node = document.createElementNS(NS, tag);
  if (className) node.setAttribute("class", className);
  parent.append(node);
  return node;
}

/** A closed outline. All outlines wind the same way, so overlapping parts never cut holes. */
function outline(points: Point[]): string {
  let area = 0;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    area += x * ny - nx * y;
  });
  if (area < 0) points.reverse();
  return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
}

export function createArchiveDragon(svg: SVGSVGElement) {
  let width = 0;
  let small = false;
  let body = 0; // half the width of the body
  let amplitude = 0;
  let waveLength = 1;
  let phase = 0;
  let flare = 0; // 0 to 1, how far fast scrolling spreads the blades
  let spine: Spine[] = [];
  let end = 0;
  let segments: Segment[] = [];
  let head: SVGGElement | null = null;
  let activeKey: string | null = null;

  /**
   * The spine is straight. Every curve is one sine wave that runs from head to tail at a
   * constant speed. With curves baked into the spine the body only swayed around them, and
   * looked like a plant in the wind. The slower second sine makes some crests larger than
   * others and travels along, so the shape holds while it moves.
   */
  const wave = (s: number) => {
    const angle = s / waveLength - phase;
    const grow = mix(0.1, 1, smooth((s - body) / (body * 9)));
    return amplitude * grow * (1 + 0.2 * Math.sin(angle * 0.37 + 1)) * Math.sin(angle);
  };

  const at = (s: number): Spine => {
    const f = clamp(s / STEP, 0, spine.length - 1.001);
    const a = spine[Math.floor(f)];
    const b = spine[Math.floor(f) + 1];
    const u = f % 1;
    const offset = wave(s);
    const slope = (wave(s + 3) - wave(s - 3)) / 6;
    const nx = a.tx - a.ty * slope;
    const ny = a.ty + a.tx * slope;
    const l = Math.hypot(nx, ny);
    return {
      x: mix(a.x, b.x, u) - a.ty * offset,
      y: mix(a.y, b.y, u) + a.tx * offset,
      tx: nx / l,
      ty: ny / l,
      w: mix(a.w, b.w, u),
    };
  };

  /** A point beside the spine; `side` is measured in body widths. */
  const beside = (s: number, side: number): Point => {
    const p = at(s);
    const over = Math.max(0, s - end);
    return [p.x - p.ty * p.w * side + p.tx * over, p.y + p.tx * p.w * side + p.ty * over];
  };

  const ribbon = (
    from: number,
    to: number,
    inner: (u: number) => number,
    outer: (u: number) => number,
    steps: number,
  ) => {
    const left: Point[] = [];
    const right: Point[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const s = mix(from, to, u);
      left.push(beside(s, inner(u)));
      right.push(beside(s, outer(u)));
    }
    return outline([...left, ...right.reverse()]);
  };

  /** A spike that leaves the edge of the body and runs out to a point behind it. */
  const spike = (
    s: number,
    base: number,
    length: number,
    from: number,
    to: number,
    inset: number,
  ) => {
    const outer: Point[] = [];
    const inner: Point[] = [];
    const tip = s + base + length;
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const v = 1 - u;
      const bend = (a: number, b: number, c: number) => v * v * a + 2 * v * u * b + u * u * c;
      outer.push(
        beside(bend(s, s + (base + length) * 0.42, tip), bend(from, mix(from, to, 0.8), to)),
      );
      inner.push(
        beside(
          bend(s + base, s + base + length * 0.3, tip),
          bend(from - Math.sign(from) * inset, mix(from, to, 0.28), to),
        ),
      );
    }
    return outline([...outer, ...inner.reverse()]);
  };

  /** The cut between two segments: one long diagonal that ends in a blade. */
  const seam = (u: number) => -1 + 2.85 * Math.pow(clamp((u - 0.6) / 0.62, 0, 1), 1.45);

  function drawSegment(g: Segment) {
    const { start, length, side, first, tail, previous } = g;
    const s = (u: number) => start + u * length;
    const open = 1 + 0.25 * flare;
    const gap = small ? 0.13 : 0.085;

    const from = previous ? (previous.start + previous.length * 0.605 - start) / length : 0;
    const to = tail ? 1 : 1.22;
    const steps = tail ? (small ? 50 : 90) : small ? 26 : 40;
    const inner: Point[] = [];
    const outer: Point[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = mix(from, to, i / steps);
      let a = -1;
      let b = 1;
      if (previous && u < 0.5) {
        const v = (s(u) - previous.start) / previous.length;
        a = Math.max(-1, -(v < 0.6 ? 9 : seam(v)) + gap);
      }
      if (!tail) {
        a = Math.max(a, seam(u));
        b = 1 + 0.85 * Math.pow(clamp((u - 0.5) / 0.72, 0, 1), 2) * open;
      }
      inner.push(beside(s(u), Math.min(a, b) * side));
      outer.push(beside(s(u), b * side));
    }

    let dark = outline([...inner, ...outer.reverse()]);
    const k = tail ? 1.05 : 1;
    const spikes = tail
      ? [[0.02, 1.6], [0.24, 1.9], [0.46, 2.3], [0.66, 2.9]] // prettier-ignore
      : [[0.04, 1.5], [0.2, 1.72], [0.37, 1.9]]; // prettier-ignore
    const backSpikes = tail
      ? [[0.12, 1.7], [0.36, 2.1], [0.57, 2.6]] // prettier-ignore
      : [[0.12, 1.35], [0.33, 1.6]]; // prettier-ignore
    for (const [u, reach] of spikes) {
      dark += spike(
        s(u),
        length * 0.15 * k,
        length * 0.2 * k,
        0.9 * side,
        reach * open * side,
        0.3,
      );
    }
    for (const [u, reach] of backSpikes) {
      dark += spike(
        s(u),
        length * 0.12 * k,
        length * 0.17 * k,
        -0.9 * side,
        -reach * open * side,
        0.3,
      );
    }

    // The red blade inside: starts at the edge, swings to the middle, runs out with the seam.
    const redFrom = first ? 0.02 : from * 0.55;
    const redTo = tail ? 0.97 : 1.06;
    const centre = (u: number) =>
      tail
        ? mix(0.45, 0.05, smooth(u * 3))
        : mix(0.62, -0.12, smooth(u / 0.42)) + 1.05 * Math.pow(clamp((u - 0.42) / 0.64, 0, 1), 1.7);
    const half = (u: number) => {
      const along = clamp(Math.pow(Math.max(0, (u - redFrom) / (redTo - redFrom)), 0.82), 0, 1);
      return (tail ? 0.5 : 0.46) * Math.pow(Math.max(0, Math.sin(Math.PI * along)), 0.85);
    };
    const edge = (sign: number) => (v: number) => {
      const u = mix(redFrom, redTo, v);
      return (centre(u) + sign * half(u)) * side;
    };
    let red = ribbon(
      s(redFrom),
      s(redTo),
      edge(-1),
      edge(1),
      tail ? (small ? 40 : 80) : small ? 18 : 30,
    );
    red += spike(
      s(tail ? 0.17 : 0.25),
      length * 0.1 * k,
      length * 0.19 * k,
      0.98 * side,
      1.62 * open * side,
      0.16,
    );
    if (!tail) {
      const line = (sign: number) => (v: number) =>
        (mix(-0.72, -0.4, v * v) + sign * 0.1 * Math.sin(Math.PI * v)) * side;
      red += ribbon(s(0.3), s(0.84), line(-1), line(1), 14);
    }

    g.dark.setAttribute("d", dark);
    g.red.setAttribute("d", red);
    g.hot.setAttribute("d", red);
  }

  /** The head, in its own units: x points forwards, y sideways, 1 is half a body width. */
  function drawHead() {
    head = add("g", "dragon-head", svg);
    const group = head;
    const d = (parts: (string | number[])[]) =>
      parts.map((p) => (typeof p === "string" ? p : p.join(" "))).join(" ");
    const both = (make: (m: number) => (string | number[])[], className: string) => {
      for (const m of [1, -1]) add("path", className, group).setAttribute("d", d(make(m)));
    };
    const redAndHot = (make: (m: number) => (string | number[])[]) => {
      both(make, "dragon-red");
      both(make, "dragon-hot is-active");
    };
    const sickle =
      (a: Point, b: Point, tip: Point, bendOut: Point, bendIn: Point) => (m: number) => {
        const f = ([x, y]: Point) => [x, y * m];
        return ["M", f(a), "Q", f(bendOut), f(tip), "Q", f(bendIn), f(b), "Z"];
      };
    const edge = "dragon-dark dragon-edge";

    // Mane: long blades towards the back
    both(sickle([-0.2, 0.8], [-1, 0.2], [-4.5, 1.05], [-1.9, 1.75], [-2.2, 0.75]), edge);
    both(sickle([0.3, 1], [-0.7, 0.6], [-3.9, 2.75], [-0.9, 2.6], [-1.5, 1.6]), edge);
    redAndHot(sickle([-0.25, 1.02], [-0.75, 0.8], [-3.1, 2.3], [-1.05, 2.05], [-1.5, 1.55]));
    both(sickle([0.8, 1], [0.05, 0.9], [-1.75, 3.05], [0.25, 2.35], [-0.5, 1.7]), edge);
    // Horns: out to the sides, bent forwards, as in the C9 mark
    // prettier-ignore
    both((m) => ["M", [-0.6, m * 0.7], "C", [-1.3, m * 2.2], [-0.45, m * 3.85], [3, m * 2.72],
      "C", [1.35, m * 2.92], [0.2, m * 2.25], [0.45, m * 0.85], "Z"], edge);
    // prettier-ignore
    redAndHot((m) => ["M", [-0.28, m * 1.25], "C", [-0.6, m * 2.3], [0.1, m * 3.3], [2.2, m * 2.9],
      "C", [1, m * 2.88], [0.05, m * 2.3], [0.08, m * 1.3], "Z"]);
    // Skull
    // prettier-ignore
    const skull = (m: number) => ["M", [3.5, 0], "Q", [3.15, 0.28 * m], [2.72, 0.52 * m],
      "Q", [2.4, 0.4 * m], [2.12, 0.62 * m], "Q", [1.75, 0.56 * m], [1.42, 0.86 * m],
      "Q", [0.85, 0.92 * m], [0.35, 1.28 * m], "Q", [-0.3, 1.62 * m], [-1.5, 1.72 * m],
      "Q", [-0.7, 1.3 * m], [-0.55, 0.85 * m], "Q", [-1, 0.85 * m], [-1.9, 0.62 * m],
      "Q", [-1.2, 0.3 * m], [-1.05, 0], "Z"];
    add("path", edge, group).setAttribute("d", d([...skull(1), ...skull(-1)]));
    // prettier-ignore
    redAndHot((m) => ["M", [2.35, m * 0.1], "Q", [1.35, m * 0.22], [0.5, m * 0.5],
      "Q", [-0.2, m * 0.78], [-1.15, m * 1.3], "Q", [-0.55, m * 0.7], [-0.35, m * 0.42],
      "Q", [0.6, m * 0.1], [2.35, m * 0.1], "Z"]);
    // prettier-ignore
    both((m) => ["M", [1.75, m * 0.36], "Q", [1.15, m * 0.42], [0.62, m * 0.92],
      "Q", [1.25, m * 0.78], [1.75, m * 0.36], "Z"], "dragon-eye");
    // prettier-ignore
    both((m) => ["M", [3, m * 0.16], "Q", [2.75, m * 0.22], [2.55, m * 0.38],
      "Q", [2.8, m * 0.36], [3, m * 0.16], "Z"], "dragon-slit");
  }

  function placeHead() {
    if (!head) return;
    const p = at(0);
    const neck = at(body * 1.6);
    const l = Math.hypot(p.x - neck.x, p.y - neck.y) || 1;
    const size = body * (small ? 0.92 : 0.98);
    const fx = ((p.x - neck.x) / l) * size;
    const fy = ((p.y - neck.y) / l) * size;
    head.setAttribute("transform", `matrix(${fx} ${fy} ${-fy} ${fx} ${p.x} ${p.y})`);
  }

  return {
    /** Draws the whole dragon once, still. `anchors` run from top to bottom. */
    build(anchors: DragonAnchor[], size: { width: number; height: number }) {
      svg.querySelectorAll(":scope > g").forEach((g) => g.remove());
      svg.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
      segments = [];
      spine = [];
      head = null;
      if (anchors.length === 0 || size.width === 0) return;

      width = size.width;
      small = width < SMALL_SCREEN;
      body = small ? 17 : clamp(width * 0.034, 32, 54);
      amplitude = small ? 14.5 : clamp(width * 0.093, 60, 160);
      waveLength = body * (small ? 4.4 : 3.4);

      const x = width * (small ? 0.855 : 0.755);
      const top = Math.max(body * 4, anchors[0].y - (small ? 190 : 400));
      const lastY = anchors[anchors.length - 1].y;
      end = lastY + (small ? 264 : 480) - top;
      const tailStart = lastY - top + (small ? 90 : 150);
      const count = Math.ceil(end / STEP) + 1;
      end = (count - 1) * STEP;
      for (let i = 0; i < count; i++) {
        const s = i * STEP;
        const taper = s < tailStart ? 1 : Math.pow(clamp((end - s) / (end - tailStart), 0, 1), 0.8);
        spine.push({
          x,
          y: top + s,
          tx: 0,
          ty: 1,
          w: body * mix(0.62, 1, smooth(s / (body * 6))) * taper,
        });
      }

      const starts = anchors.map((anchor, i) =>
        i === 0 ? body * 0.4 : (anchor.y + anchors[i - 1].y) / 2 - top,
      );
      const make = (key: string, i: number, start: number, stop: number, tail: boolean) => {
        const g = document.createElementNS(NS, "g");
        // Earlier segments lie on top of later ones, like scales.
        svg.querySelector(":scope > g")?.before(g);
        if (!g.isConnected) svg.append(g);
        const segment: Segment = {
          key,
          start,
          length: stop - start,
          side: i % 2 === 0 ? -1 : 1,
          first: i === 0,
          tail,
          previous: segments.at(-1),
          top: top + start - 200,
          bottom: top + stop + (tail ? 250 : 200),
          dark: add("path", "dragon-dark", g),
          red: add("path", "dragon-red", g),
          hot: add("path", "dragon-hot", g),
        };
        segments.push(segment);
      };
      anchors.forEach((anchor, i) =>
        make(anchor.key, i, starts[i], starts[i + 1] ?? tailStart, false),
      );
      make(anchors[anchors.length - 1].key, anchors.length, tailStart, end, true);

      drawHead();
      segments.forEach(drawSegment);
      placeHead();
      this.highlight(activeKey);
    },

    /** Moves the wave on and redraws what is on screen, nothing else. */
    advance(seconds: number, view: { top: number; bottom: number }, scrollFlare: number) {
      if (segments.length === 0) return;
      phase += seconds * WAVE_SPEED;
      flare = clamp(scrollFlare, 0, 1);
      for (const g of segments) if (g.bottom > view.top && g.top < view.bottom) drawSegment(g);
      const y = spine[0].y;
      if (y > view.top - 400 && y < view.bottom + 400) placeHead();
    },

    /** The segment beside this event glows. */
    highlight(key: string | null) {
      activeKey = key;
      for (const g of segments) g.hot.classList.toggle("is-active", g.key === key);
    },

    /** Same dragon, other events: sorting swaps the names on the segments, not the body. */
    rename(keys: string[]) {
      segments.forEach((g, i) => (g.key = keys[Math.min(i, keys.length - 1)]));
      this.highlight(activeKey);
    },
  };
}
