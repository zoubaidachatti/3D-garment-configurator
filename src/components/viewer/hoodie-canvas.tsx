"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, createPortal, useThree } from "@react-three/fiber";
import {
  Center,
  ContactShadows,
  Decal,
  OrbitControls,
  useGLTF,
  useTexture,
} from "@react-three/drei";
import { Download } from "lucide-react";
import * as THREE from "three";
import { useEditorStore } from "@/features/editor/editor-store";
import type { PrintDesign } from "@/features/editor/editor-store";
import { getFabricPreset } from "@/features/editor/fabric-presets";

const MODEL_URL = "/models/hoodie-opt.glb";
const MODEL_SCALE = 2.7;

function getModelUrl() {
  if (
    process.env.NODE_ENV === "development" &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("model") === "original"
  ) {
    return "/models/hoodie.glb";
  }

  return MODEL_URL;
}

function isGarmentMesh(object: THREE.Mesh) {
  const materials = Array.isArray(object.material)
    ? object.material
    : [object.material];
  return (
    object.name.toLowerCase() === "cloth" ||
    object.geometry.name.toLowerCase() === "cloth_mesh" ||
    materials.some(
      (material) =>
        material.name.includes("Force Fleece") ||
        material.name.includes("2x2 Rib"),
    )
  );
}

function PrintArtwork({
  target,
  print,
}: {
  target: THREE.Mesh;
  print: PrintDesign;
}) {
  const texture = useTexture(print.dataUrl, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.anisotropy = 8;
    loaded.needsUpdate = true;
  });

  const maxDimension = print.scale;
  const width = maxDimension * Math.min(1, print.aspectRatio);
  const height = maxDimension * Math.min(1, 1 / print.aspectRatio);

  return createPortal(
    <Decal
      map={texture}
      position={[0.18 + print.x, -0.02 + print.y, 0.275]}
      rotation={[0, 0, 0]}
      scale={[width, height, 0.18]}
    />,
    target,
  );
}

function CaptureRenderer({
  onCaptureReady,
}: {
  onCaptureReady: (capture: (() => Promise<Blob>) | null) => void;
}) {
  const { camera, gl, scene } = useThree();

  useEffect(() => {
    onCaptureReady(() => {
      gl.render(scene, camera);
      return new Promise<Blob>((resolve, reject) => {
        gl.domElement.toBlob((blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("The preview image couldn’t be created."));
          }
        }, "image/png");
      });
    });
    return () => onCaptureReady(null);
  }, [camera, gl, onCaptureReady, scene]);

  return null;
}

function HoodieModel({ onReady }: { onReady: () => void }) {
  const { scene } = useGLTF(getModelUrl(), false, true);
  const garmentColor = useEditorStore((state) => state.garmentColor);
  const fabric = useEditorStore((state) => state.fabric);
  const print = useEditorStore((state) => state.print);
  const preset = getFabricPreset(fabric);

  const model = useMemo(() => {
    const root = scene.clone(true);

    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) {
        return;
      }

      object.castShadow = true;
      object.receiveShadow = true;
      object.material = Array.isArray(object.material)
        ? object.material.map((material) => material.clone())
        : object.material.clone();
    });

    return root;
  }, [scene]);
  const printTargetObject = model.getObjectByName("Cloth_mesh_12");
  const printTarget =
    printTargetObject instanceof THREE.Mesh ? printTargetObject : null;

  useEffect(() => {
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !isGarmentMesh(object)) {
        return;
      }

      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (const material of materials) {
        if ("color" in material && material.color instanceof THREE.Color) {
          material.color.set(garmentColor);
        }
        if ("roughness" in material && typeof material.roughness === "number") {
          material.roughness = preset.roughness;
        }
        if (
          "normalScale" in material &&
          material.normalScale instanceof THREE.Vector2
        ) {
          material.normalScale.setScalar(preset.normalStrength);
        }
      }
    });
  }, [garmentColor, model, preset.normalStrength, preset.roughness]);

  useEffect(() => {
    onReady();
  }, [onReady]);

  return (
    <group scale={MODEL_SCALE}>
      <Center>
        <primitive object={model} />
        {print && printTarget && (
          <Suspense fallback={null}>
            <PrintArtwork print={print} target={printTarget} />
          </Suspense>
        )}
      </Center>
    </group>
  );
}

useGLTF.preload(MODEL_URL, false, true);

export default function HoodieCanvas() {
  const [isReady, setIsReady] = useState(false);
  const [captureMessage, setCaptureMessage] = useState("");
  const captureRef = useRef<(() => Promise<Blob>) | null>(null);
  const handleModelReady = useCallback(() => setIsReady(true), []);
  const registerCapture = useCallback(
    (capture: (() => Promise<Blob>) | null) => {
      captureRef.current = capture;
    },
    [],
  );

  const downloadPreview = useCallback(async () => {
    try {
      const capture = captureRef.current;
      if (!capture) {
        throw new Error("The preview is still loading.");
      }

      const objectUrl = URL.createObjectURL(await capture());
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = "atelier-hoodie-design.png";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
      setCaptureMessage("Preview image downloaded");
    } catch (error) {
      setCaptureMessage(
        error instanceof Error ? error.message : "The preview image couldn’t be saved.",
      );
    }
  }, []);

  return (
    <>
      <Canvas
        aria-label="Interactive 3D preview of a hoodie"
        className="viewer-canvas"
        camera={{ fov: 32, near: 0.1, far: 40, position: [0, 0.18, 5.4] }}
        dpr={[1, 1.65]}
        fallback={
          <div className="viewer-loading" role="status">
            3D preview is unavailable in this browser.
          </div>
        }
        gl={{ alpha: true, preserveDrawingBuffer: true }}
        shadows
      >
        <CaptureRenderer onCaptureReady={registerCapture} />
        <hemisphereLight args={["#fffdf6", "#777266", 2.1]} />
        <ambientLight intensity={0.55} />
        <directionalLight
          castShadow
          intensity={2.25}
          position={[-3.4, 5, 5]}
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <directionalLight intensity={0.8} position={[4, 1.5, -2]} />
        <Suspense fallback={null}>
          <HoodieModel onReady={handleModelReady} />
          <ContactShadows
            blur={2.4}
            color="#4d5044"
            far={2.6}
            frames={1}
            opacity={0.28}
            position={[0, -1.42, 0]}
            resolution={256}
            scale={[4.7, 2.5]}
          />
        </Suspense>
        <OrbitControls
          enableDamping
          enablePan={false}
          maxDistance={8}
          maxPolarAngle={Math.PI * 0.63}
          minDistance={4.1}
          minPolarAngle={Math.PI * 0.38}
          target={[0, 0.08, 0]}
        />
      </Canvas>
      <button
        aria-label="Download preview image"
        className="viewer-download-button"
        onClick={downloadPreview}
        title="Download preview image"
        type="button"
      >
        <Download size={14} />
        <span>Download image</span>
      </button>
      <span aria-live="polite" className="visually-hidden" role="status">
        {captureMessage}
      </span>
      <div aria-hidden="true" className="viewer-loading" data-ready={isReady}>
        <div>
          <span className="loader-mark">
            <span className="viewer-label-dot" />
          </span>
          Preparing the studio
        </div>
      </div>
    </>
  );
}
