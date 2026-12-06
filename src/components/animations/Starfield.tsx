/**
 * The background: a field of very small stars on near-black.
 *
 * Replaces GrowthField's vines and PagodaScene (CRI-22). Built the same way GrowthField
 * was, and for the same reason: server-rendered SVG animated purely in CSS, so the
 * background costs no client JavaScript and no canvas paint loop on a page whose whole
 * point is to feel calm.
 *
 * The positions come from a seeded generator rather than `Math.random()`. That is not
 * fussiness — an unseeded field would differ between the server render and the client
 * hydration, and React would log a mismatch for every star. A fixed seed also means the
 * sky is the same sky on every deploy, so it can be art-directed rather than rerolled.
 */

/**
 * mulberry32 — small, fast, and good enough for scattering dots. Deterministic for a given
 * seed, which is the only property that matters here.
 */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Star = { cx: number; cy: number; r: number; opacity: number; twinkle: boolean; delay: number };

/**
 * One depth plane. Fewer, larger, brighter stars in front; many tiny dim ones behind.
 *
 * The stars themselves never move and never change brightness — they are anchored to the
 * sky (Aaron, 2026-12-06: "completely fixed anchor and position, only the glow shifts").
 * An earlier version slid each layer for parallax and faded twinkling stars out and back,
 * and both read as the sky wobbling. Depth now comes only from size and brightness, and
 * twinkle is a separate halo behind a star that breathes while the star sits still.
 */
type Layer = {
  count: number;
  radius: [number, number];
  opacity: [number, number];
  twinkleRate: number;
};

const LAYERS: Layer[] = [
  { count: 190, radius: [0.35, 0.75], opacity: [0.18, 0.42], twinkleRate: 0.08 },
  { count: 90, radius: [0.55, 1.0], opacity: [0.3, 0.6], twinkleRate: 0.16 },
  { count: 34, radius: [0.8, 1.45], opacity: [0.45, 0.85], twinkleRate: 0.3 },
];

/** The field is generated once at module load, not per render. */
const FIELD: Star[][] = LAYERS.map((layer, layerIndex) => {
  const random = seededRandom(0xc9 + layerIndex * 977);
  return Array.from({ length: layer.count }, () => {
    const [minRadius, maxRadius] = layer.radius;
    const [minOpacity, maxOpacity] = layer.opacity;
    return {
      cx: Math.round(random() * 1000 * 100) / 100,
      cy: Math.round(random() * 1000 * 100) / 100,
      r: Math.round((minRadius + random() * (maxRadius - minRadius)) * 100) / 100,
      opacity: Math.round((minOpacity + random() * (maxOpacity - minOpacity)) * 100) / 100,
      twinkle: random() < layer.twinkleRate,
      // Spread over a long cycle so no two halos pulse together — a synchronised sky
      // reads as a blinking error rather than as depth.
      delay: Math.round(random() * 9000) / 1000,
    };
  });
});

/**
 * Shooting stars. Each one enters the atmosphere moving sideways and is pulled down
 * toward the bottom of the page, which stands in for the ground — so the path is a
 * ballistic arc: near-horizontal at the start, bending steeper as it falls, never
 * straight and never rising.
 *
 * A thrown object's path IS a parabola, and a quadratic Bézier is exactly a parabola, so
 * the arc is one `Q` command with no approximation: start point, end point, and a control
 * point at the start plus half the initial velocity (see `arc` below).
 *
 * The streak itself is three dashes sliding along that path, sharing one head position
 * and getting longer and dimmer behind it — a cheap taper that makes it read as a bright
 * head burning out into a tail rather than as a moving line.
 */
type ShootingStar = {
  path: string;
  delay: number;
  duration: number;
};

/** Units of `pathLength` the streak travels over. The dashes are measured in the same units. */
const PATH_UNITS = 100;

/**
 * How many distinct shooting stars there are, and the spacing between them. One falls
 * every 8–10 seconds somewhere in the sky (Aaron, 2026-12-06). They share one cycle — the
 * sum of all the gaps — and each is offset into it, so the rhythm holds forever instead of
 * drifting into clumps, while six different arcs keep it from feeling like a loop.
 */
const SHOOTING_STAR_COUNT = 6;
const GAP_SECONDS: [number, number] = [8, 10];

const SHOOTING_STARS: ShootingStar[] = (() => {
  const random = seededRandom(0x5e7);
  const f = (n: number) => Math.round(n * 10) / 10;

  const gaps = Array.from(
    { length: SHOOTING_STAR_COUNT },
    () => GAP_SECONDS[0] + random() * (GAP_SECONDS[1] - GAP_SECONDS[0]),
  );
  const cycle = f(gaps.reduce((sum, gap) => sum + gap, 0));

  let delay = 3; // the first one comes early, so a visitor actually sees one
  return gaps.map((gap) => {
    const direction = random() < 0.5 ? 1 : -1;
    // Horizontal distance covered, in viewBox units (the field is 1000 wide). Short: a
    // distant meteor crosses a small patch of sky, it does not cross the screen.
    const run = 140 + random() * 120;
    // Initial downward slope: shallow, it is mostly going sideways when it appears.
    const entrySlope = 0.06 + random() * 0.12;
    // How much gravity adds by the end, as a share of the run. This is the curve.
    const sag = 0.14 + random() * 0.16;

    // Start in the upper part of the sky, on the side it travels away from, so the whole
    // arc stays on screen.
    const x0 = direction === 1 ? 60 + random() * 600 : 340 + random() * 600;
    const y0 = 40 + random() * 420;
    const x2 = x0 + direction * run;
    const y2 = y0 + run * (entrySlope + sag);
    // Quadratic Bézier control point for a parabola: P0 + (T/2)·v0.
    const x1 = x0 + (direction * run) / 2;
    const y1 = y0 + (run * entrySlope) / 2;

    const star = {
      path: `M${f(x0)} ${f(y0)} Q${f(x1)} ${f(y1)} ${f(x2)} ${f(y2)}`,
      delay: f(delay),
      duration: cycle,
    };
    delay += gap;
    return star;
  });
})();

/** Head, body, tail: [dash length, stroke width, opacity]. Same head, longer and fainter behind. */
const STREAK: [number, number, number][] = [
  [22, 0.45, 0.12],
  [10, 0.65, 0.3],
  [3, 0.9, 0.65],
];

export function Starfield({ className }: { className?: string }) {
  return (
    <div
      // `h-lvh` rather than `inset-0`: on phones the viewport grows and shrinks as the
      // address bar hides and shows on scroll. A box that follows it would re-fit the
      // `slice` viewBox on every change and visibly shift every star. Sizing to the
      // largest viewport keeps the sky the same size for the whole visit.
      className={`starfield pointer-events-none fixed inset-x-0 top-0 -z-10 h-lvh ${className ?? ""}`}
      aria-hidden="true"
    >
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1000 1000"
        // `slice` rather than `meet`: the field should always cover the viewport, and
        // cropping a random scatter is invisible where letterboxing would not be.
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <defs>
          {/* Only the front layer is bloomed. Blurring 300 dots would cost more than the
              whole rest of the page; blurring 34 of them is what makes the sky read as
              lit rather than as dust. */}
          <filter id="star-bloom" x="-300%" y="-300%" width="700%" height="700%">
            <feGaussianBlur stdDeviation="1.1" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* The twinkle halo: soft light falling off from the centre. A gradient fill
              instead of a blur filter, so 40-odd breathing halos cost nothing to paint. */}
          <radialGradient id="star-halo">
            <stop offset="0%" stopColor="var(--foreground)" stopOpacity="0.9" />
            <stop offset="35%" stopColor="var(--foreground)" stopOpacity="0.25" />
            <stop offset="100%" stopColor="var(--foreground)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {FIELD.map((stars, layerIndex) => (
          <g key={layerIndex}>
            {stars.map((star, starIndex) => (
              <g key={starIndex}>
                {/* Halo first, so the star is drawn on top of its own glow. */}
                {star.twinkle && (
                  <circle
                    cx={star.cx}
                    cy={star.cy}
                    r={Math.round(star.r * 5 * 100) / 100}
                    fill="url(#star-halo)"
                    className="star-halo"
                    style={
                      { ["--twinkle-delay" as string]: `${star.delay}s` } as React.CSSProperties
                    }
                  />
                )}
                <circle
                  cx={star.cx}
                  cy={star.cy}
                  r={star.r}
                  fill="var(--foreground)"
                  filter={layerIndex === 2 ? "url(#star-bloom)" : undefined}
                  opacity={star.opacity}
                />
              </g>
            ))}
          </g>
        ))}

        {/* Shooting stars. Drawn last so they pass in front of the field. */}
        <g className="shooting-stars">
          {SHOOTING_STARS.map((shootingStar, i) => (
            <g
              key={i}
              style={
                {
                  ["--shoot-delay" as string]: `${shootingStar.delay}s`,
                  ["--shoot-duration" as string]: `${shootingStar.duration}s`,
                } as React.CSSProperties
              }
            >
              {STREAK.map(([length, width, opacity]) => (
                <path
                  key={length}
                  d={shootingStar.path}
                  pathLength={PATH_UNITS}
                  className="shooting-star"
                  style={
                    {
                      strokeWidth: width,
                      // One dash, then a gap longer than the whole path, so only one
                      // dash is ever on it.
                      strokeDasharray: `${length} ${PATH_UNITS * 3}`,
                      ["--streak-length" as string]: length,
                      ["--streak-opacity" as string]: opacity,
                    } as React.CSSProperties
                  }
                />
              ))}
            </g>
          ))}
        </g>
      </svg>

      {/* Two washes over the stars, both extremely faint and both still. The vignette
          stops the field reaching the corners, which is what keeps it feeling like a sky
          rather than wallpaper; the crimson is the only colour on the page that is not type. */}
      <div className="starfield-vignette absolute inset-0" />
      <div className="starfield-ember absolute inset-0" />
    </div>
  );
}
