"use client";

import Image from "next/image";
import { useEffect } from "react";
import type { ReactNode } from "react";
import type { ArchiveImage } from "@/lib/archive";

/** An event's image with a foil that catches light under the pointer. Nothing shows at rest. */
export function HoloImage({
  image,
  sizes,
  eager = false,
  children,
}: {
  image: ArchiveImage | null;
  sizes: string;
  eager?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="archive-foil" data-foil>
      {image ? (
        <Image
          src={image.src}
          alt={image.alt}
          fill
          sizes={sizes}
          loading={eager ? "eager" : "lazy"}
          draggable={false}
        />
      ) : (
        <Image
          src="/crimson-logo.webp"
          alt=""
          width={326}
          height={400}
          className="archive-no-image"
          draggable={false}
        />
      )}
      {children}
    </div>
  );
}

/**
 * Moves the light. One listener for all images instead of one per card: it finds the image of
 * the card under the pointer and eases `--x` and `--y` towards it, outside of React.
 */
export function useHolo() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    const lights = new Map<HTMLElement, { x: number; y: number; toX: number; toY: number }>();
    const reach = (value: number) => Math.max(-0.25, Math.min(1.25, value));
    let frame = 0;

    const follow = () => {
      for (const [foil, light] of lights) {
        light.x += (light.toX - light.x) * 0.22;
        light.y += (light.toY - light.y) * 0.22;
        foil.style.setProperty("--x", light.x.toFixed(3));
        foil.style.setProperty("--y", light.y.toFixed(3));
        const rest = Math.abs(light.toX - light.x) + Math.abs(light.toY - light.y);
        if (rest < 0.001 || !foil.isConnected) lights.delete(foil);
      }
      frame = lights.size > 0 ? requestAnimationFrame(follow) : 0;
    };

    const shine = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return;
      const foil =
        event.target.closest<HTMLElement>("[data-foil]") ??
        event.target.closest("[data-event]")?.querySelector<HTMLElement>("[data-foil]");
      if (!foil) return;
      const box = foil.getBoundingClientRect();
      const toX = reach((event.clientX - box.left) / box.width);
      const toY = reach((event.clientY - box.top) / box.height);
      const light = lights.get(foil);
      if (light) Object.assign(light, { toX, toY });
      else {
        const x = parseFloat(foil.style.getPropertyValue("--x")) || toX;
        const y = parseFloat(foil.style.getPropertyValue("--y")) || toY;
        lights.set(foil, { x, y, toX, toY });
      }
      frame ||= requestAnimationFrame(follow);
    };

    window.addEventListener("pointermove", shine, { passive: true });
    return () => {
      window.removeEventListener("pointermove", shine);
      cancelAnimationFrame(frame);
    };
  }, []);
}
