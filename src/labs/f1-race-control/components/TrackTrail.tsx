import { type CSSProperties, useEffect, useRef } from "react";
import { trailOf } from "../lib/locationSample.ts";
import type { Projection } from "../lib/trackGeometry.ts";
import type { ReplayClock } from "../replay/clock.ts";
import type { LocationFeed } from "../replay/useLocationFeed.ts";

type TrackTrailProps = {
  driver: number;
  colour: string | null;
  projection: Projection;
  chunksAt: LocationFeed["chunksAt"];
  clock: ReplayClock;
};

/** The selected car's last few seconds of recorded positions, redrawn every frame outside React. */
export function TrackTrail({ driver, colour, projection, chunksAt, clock }: TrackTrailProps) {
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const draw = (time: number) => {
      const points = trailOf(chunksAt(time), driver, time).map(([x, y]) => {
        const [px, py] = projection.project(x, y);
        return `${px.toFixed(1)} ${py.toFixed(1)}`;
      });
      path.setAttribute("d", points.length > 1 ? `M${points.join("L")}` : "");
    };
    draw(clock.getTime());
    return clock.subscribeFrame(draw);
  }, [driver, chunksAt, projection, clock]);

  return (
    <path
      ref={pathRef}
      className="f1rc-trail"
      style={colour ? ({ "--f1-marker": colour } as CSSProperties) : undefined}
      aria-hidden="true"
    />
  );
}
