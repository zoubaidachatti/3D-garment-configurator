"use client";

import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  PRINT_DESIGN_LIMITS,
  useEditorStore,
} from "@/features/editor/editor-store";

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 6000;
const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_PRINT_DIMENSION = 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];

function trimTransparentPadding(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return canvas;
  }

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let left = canvas.width;
  let top = canvas.height;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      if (data[(y * canvas.width + x) * 4 + 3] <= 8) {
        continue;
      }

      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }

  if (right < left || bottom < top) {
    return canvas;
  }

  const padding = Math.ceil(Math.max(right - left + 1, bottom - top + 1) * 0.03);
  const cropLeft = Math.max(0, left - padding);
  const cropTop = Math.max(0, top - padding);
  const cropRight = Math.min(canvas.width, right + padding + 1);
  const cropBottom = Math.min(canvas.height, bottom + padding + 1);

  if (
    cropLeft === 0 &&
    cropTop === 0 &&
    cropRight === canvas.width &&
    cropBottom === canvas.height
  ) {
    return canvas;
  }

  const cropped = document.createElement("canvas");
  cropped.width = cropRight - cropLeft;
  cropped.height = cropBottom - cropTop;
  cropped
    .getContext("2d")
    ?.drawImage(
      canvas,
      cropLeft,
      cropTop,
      cropped.width,
      cropped.height,
      0,
      0,
      cropped.width,
      cropped.height,
    );
  return cropped;
}

function prepareArtwork(file: File) {
  return new Promise<{ dataUrl: string; aspectRatio: number }>(
    (resolve, reject) => {
      createImageBitmap(file)
        .then((image) => {
          if (
            image.width > MAX_IMAGE_DIMENSION ||
            image.height > MAX_IMAGE_DIMENSION ||
            image.width * image.height > MAX_IMAGE_PIXELS
          ) {
            image.close();
            reject(new Error("Choose an image up to 6,000 px per side."));
            return;
          }

          const ratio = Math.min(
            1,
            MAX_PRINT_DIMENSION / Math.max(image.width, image.height),
          );
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.width * ratio));
          canvas.height = Math.max(1, Math.round(image.height * ratio));

          const context = canvas.getContext("2d");
          if (!context) {
            image.close();
            reject(new Error("This image couldn’t be prepared. Try another."));
            return;
          }

          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          image.close();
          const printCanvas = trimTransparentPadding(canvas);
          const aspectRatio = printCanvas.width / printCanvas.height;
          if (aspectRatio < 0.25 || aspectRatio > 4) {
            reject(new Error("Artwork must be no more than 4× wider or taller."));
            return;
          }
          resolve({
            dataUrl: printCanvas.toDataURL("image/webp", 0.92),
            aspectRatio,
          });
        })
        .catch(() =>
          reject(new Error("This image couldn’t be opened. Try a PNG, JPG, or WebP.")),
        );
    },
  );
}

export default function ArtworkControls() {
  const inputRef = useRef<HTMLInputElement>(null);
  const print = useEditorStore((state) => state.print);
  const setPrint = useEditorStore((state) => state.setPrint);
  const updatePrint = useEditorStore((state) => state.updatePrint);
  const [error, setError] = useState("");

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    setError("");

    if (!file) {
      return;
    }

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Choose a PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError("Artwork must be 8 MB or smaller.");
      return;
    }

    try {
      const artwork = await prepareArtwork(file);
      setPrint({
        ...artwork,
        name: file.name,
        x: 0,
        y: 0,
        scale: 0.085,
        rotation: 0,
      });
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "This image couldn’t be prepared. Try another.",
      );
    }
  }

  return (
    <div className="artwork-controls">
      <input
        ref={inputRef}
        accept={ACCEPTED_TYPES.join(",")}
        aria-label="Choose print artwork"
        className="visually-hidden"
        onChange={handleFileChange}
        tabIndex={-1}
        type="file"
      />

      {print ? (
        <>
          <div className="artwork-file">
            <span className="artwork-thumbnail">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="" src={print.dataUrl} />
            </span>
            <span className="artwork-file-copy">
              <strong title={print.name}>{print.name}</strong>
              <span>Front chest print</span>
            </span>
            <Button
              aria-label="Remove print artwork"
              onClick={() => {
                setPrint(null);
                setError("");
              }}
              size="icon"
              title="Remove artwork"
              type="button"
              variant="ghost"
            >
              <Trash2 size={15} />
            </Button>
          </div>

          <label className="print-slider">
            <span>
              Across chest{" "}
              <output>
                {print.x < 0 ? "Left" : print.x > 0 ? "Right" : "Center"}
              </output>
            </span>
            <input
              aria-label="Print horizontal position"
              max={PRINT_DESIGN_LIMITS.x}
              min={-PRINT_DESIGN_LIMITS.x}
              onChange={(event) => updatePrint({ x: Number(event.target.value) })}
              step="0.002"
              type="range"
              value={print.x}
            />
          </label>

          <label className="print-slider">
            <span>
              Height{" "}
              <output>
                {print.y < 0 ? "Lower" : print.y > 0 ? "Higher" : "Center"}
              </output>
            </span>
            <input
              aria-label="Print vertical position"
              max={PRINT_DESIGN_LIMITS.y}
              min={-PRINT_DESIGN_LIMITS.y}
              onChange={(event) => updatePrint({ y: Number(event.target.value) })}
              step="0.005"
              type="range"
              value={print.y}
            />
          </label>

          <label className="print-slider">
            <span>
              Size{" "}
              <output>
                {Math.round(
                  (print.scale / PRINT_DESIGN_LIMITS.scale.max) * 100,
                )}
                %
              </output>
            </span>
            <input
              aria-label="Print size"
              max={PRINT_DESIGN_LIMITS.scale.max}
              min={PRINT_DESIGN_LIMITS.scale.min}
              onChange={(event) =>
                updatePrint({ scale: Number(event.target.value) })
              }
              step="0.005"
              type="range"
              value={print.scale}
            />
          </label>
          <Button
            className="artwork-replace"
            onClick={() => inputRef.current?.click()}
            type="button"
            variant="outline"
          >
            <ImagePlus size={15} />
            Replace artwork
          </Button>
          <p className="artwork-footnote">
            Position and size stay within the front chest print area.
          </p>
        </>
      ) : (
        <div className="artwork-empty">
          <div className="artwork-empty-copy">
            <strong>Make it yours</strong>
            <span>Upload a logo or image for the front chest.</span>
          </div>
          <Button
            className="artwork-upload"
            onClick={() => inputRef.current?.click()}
            type="button"
            variant="outline"
          >
            <ImagePlus size={15} />
            Upload artwork
          </Button>
          <p className="artwork-footnote">PNG, JPG, or WebP · Up to 8 MB</p>
        </div>
      )}

      <p aria-live="polite" className="artwork-error" role="status">
        {error}
      </p>
    </div>
  );
}
