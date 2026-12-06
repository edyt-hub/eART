"use client";

import ReactGlobe from "react-globe.gl";

// next/dynamic doesn't forward refs, so the ref arrives as a normal prop
// called `globeRef` and is attached to the real globe here.
export default function GlobeCanvas(props: any) {
  const { globeRef, ...rest } = props;
  return <ReactGlobe ref={globeRef} {...rest} />;
}
