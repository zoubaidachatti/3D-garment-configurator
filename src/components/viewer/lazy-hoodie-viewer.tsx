"use client";

import dynamic from "next/dynamic";

function ViewerLoading() {
  return (
    <div className="viewer-loading" role="status">
      <div>
        <span className="loader-mark">
          <span className="viewer-label-dot" />
        </span>
        Preparing the studio
      </div>
    </div>
  );
}

const HoodieCanvas = dynamic(() => import("./hoodie-canvas"), {
  ssr: false,
  loading: ViewerLoading,
});

export default function LazyHoodieViewer() {
  return <HoodieCanvas />;
}
