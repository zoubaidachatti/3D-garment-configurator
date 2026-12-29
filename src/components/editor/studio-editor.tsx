"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Compass,
  Copy,
  Move3D,
  Redo2,
  RotateCcw,
  Shirt,
  Sparkles,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import ArtworkControls from "@/components/editor/artwork-controls";
import LazyHoodieViewer from "@/components/viewer/lazy-hoodie-viewer";
import { useEditorStore } from "@/features/editor/editor-store";
import { FABRIC_PRESETS } from "@/features/editor/fabric-presets";
import {
  createSavedDesign,
  getDesignName,
  getSavedDesign,
} from "@/features/designs/api";

const GARMENT_COLORS = [
  { name: "Oat", value: "#c6bdad" },
  { name: "Chalk", value: "#e5e0d4" },
  { name: "Moss", value: "#71806a" },
  { name: "Ink", value: "#424b50" },
  { name: "Clay", value: "#a97464" },
] as const;

function GarmentColorOptions() {
  const garmentColor = useEditorStore((state) => state.garmentColor);
  const setGarmentColor = useEditorStore((state) => state.setGarmentColor);

  return (
    <div aria-label="Garment color" className="garment-colors" role="group">
      {GARMENT_COLORS.map((color) => (
        <button
          aria-label={color.name}
          aria-pressed={garmentColor === color.value}
          className="garment-color-swatch"
          data-selected={garmentColor === color.value}
          key={color.name}
          onClick={() => setGarmentColor(color.value)}
          style={{ "--swatch-color": color.value } as CSSProperties}
          title={color.name}
          type="button"
        />
      ))}
    </div>
  );
}

function FabricOptions() {
  const fabric = useEditorStore((state) => state.fabric);
  const setFabric = useEditorStore((state) => state.setFabric);

  return (
    <div aria-label="Fabric preset" className="fabric-options" role="group">
      {FABRIC_PRESETS.map((preset) => (
        <button
          aria-pressed={fabric === preset.id}
          className="fabric-option"
          data-selected={fabric === preset.id}
          key={preset.id}
          onClick={() => setFabric(preset.id)}
          type="button"
        >
          <span
            aria-hidden="true"
            className={`fabric-swatch fabric-swatch-${preset.id}`}
            style={{ backgroundColor: preset.color }}
          />
          <span className="fabric-option-copy">
            <strong>{preset.name}</strong>
            <span>{preset.detail}</span>
          </span>
          {fabric === preset.id && (
            <span aria-hidden="true" className="fabric-selected-mark">
              ✓
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function StudioPanel() {
  const selectedColorName = useEditorStore(
    (state) =>
      GARMENT_COLORS.find((color) => color.value === state.garmentColor)?.name ??
      "Custom",
  );

  return (
    <div className="panel-content">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">Your garment</div>
          <h2>Everyday hoodie</h2>
        </div>
        <span className="model-pill">Sample 01</span>
      </div>

      <section className="panel-section" aria-labelledby="garment-section">
        <div className="section-title" id="garment-section">
          Garment <span className="section-index">01 / 03</span>
        </div>
        <div className="garment-summary">
          <div className="garment-summary-copy">
            <strong>Classic zip hoodie</strong>
            <span>Relaxed fit · unisex</span>
          </div>
          <span className="garment-icon" aria-hidden="true">
            <Shirt size={19} strokeWidth={1.5} />
          </span>
        </div>
        <div className="garment-color-row">
          <div className="garment-color-label">
            <span>Garment color</span>
            <small>{selectedColorName}</small>
          </div>
          <GarmentColorOptions />
        </div>
        <div className="model-note">
          <span className="model-note-icon" aria-hidden="true">
            <Sparkles size={15} strokeWidth={1.7} />
          </span>
          <p>
            One color applies across the garment. This model doesn’t expose
            reliable separate meshes for sleeves, hood, or cuffs.
          </p>
        </div>
      </section>

      <section className="panel-section" aria-labelledby="fabric-section">
        <div className="section-title" id="fabric-section">
          Fabric <span className="section-index">02 / 03</span>
        </div>
        <FabricOptions />
        <p className="fabric-footnote">Surface and weave preview in studio light</p>
      </section>

      <section className="panel-section" aria-labelledby="artwork-section">
        <div className="section-title" id="artwork-section">
          Artwork <span className="section-index">03 / 03</span>
        </div>
        <ArtworkControls />
      </section>
    </div>
  );
}

export default function StudioEditor() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const reset = useEditorStore((state) => state.reset);
  const loadSnapshot = useEditorStore((state) => state.loadSnapshot);
  const canUndo = useEditorStore((state) => state.past.length > 0);
  const canRedo = useEditorStore((state) => state.future.length > 0);

  useEffect(() => {
    const designId = new URLSearchParams(window.location.search).get("design");
    if (!designId) {
      return;
    }

    let active = true;
    getSavedDesign(designId)
      .then((design) => {
        if (!active) {
          return;
        }
        loadSnapshot({
          garmentColor: design.garmentColor,
          fabric: design.fabric,
          print: design.print,
        });
        setShareUrl(
          `${window.location.origin}/?design=${encodeURIComponent(design.id)}`,
        );
        setSaveMessage("Shared look loaded");
      })
      .catch((reason: unknown) => {
        if (active) {
          setSaveMessage(
            reason instanceof Error ? reason.message : "That saved look couldn’t be loaded.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, [loadSnapshot]);

  async function saveCurrentDesign() {
    const state = useEditorStore.getState();
    const snapshot = {
      garmentColor: state.garmentColor,
      fabric: state.fabric,
      print: state.print,
    };

    setIsSaving(true);
    setSaveMessage("");
    try {
      const design = await createSavedDesign(snapshot, getDesignName(snapshot));
      setShareUrl(
        `${window.location.origin}/?design=${encodeURIComponent(design.id)}`,
      );
      setSaveMessage("Saved to the public gallery");
    } catch (reason) {
      setSaveMessage(
        reason instanceof Error ? reason.message : "The look couldn’t be saved.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function copyShareLink() {
    if (!shareUrl) {
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setSaveMessage("Share link copied");
    } catch {
      setSaveMessage("Clipboard access is unavailable in this browser.");
    }
  }

  return (
    <main className="studio-shell">
      <header className="studio-header">
        <Link aria-label="Atelier, home" className="brand-lockup" href="/">
          <span className="brand-mark" aria-hidden="true">
            <Shirt size={17} strokeWidth={1.8} />
          </span>
          <span className="brand-name">atelier</span>
        </Link>
        <div className="header-center" aria-label="Design workflow">
          <span />
          The garment lab · drop 01
          <span />
        </div>
        <div className="header-actions">
          <Link className="gallery-nav-link" href="/gallery">
            Gallery
          </Link>
          <Button
            aria-label="Undo last change"
            className="history-button"
            disabled={!canUndo}
            onClick={undo}
            size="icon"
            title="Undo"
            variant="ghost"
          >
            <Undo2 size={16} />
          </Button>
          <Button
            aria-label="Redo last change"
            className="history-button"
            disabled={!canRedo}
            onClick={redo}
            size="icon"
            title="Redo"
            variant="ghost"
          >
            <Redo2 size={16} />
          </Button>
          <Button
            aria-label="Reset design"
            className="history-button reset-button"
            disabled={!canUndo}
            onClick={reset}
            size="icon"
            title="Reset design"
            variant="ghost"
          >
            <RotateCcw size={15} />
          </Button>
          <Button
            className="header-save"
            disabled={isSaving}
            onClick={() => void saveCurrentDesign()}
            title="Save this look to the public gallery"
          >
            {isSaving ? "Saving…" : "Save look"}
          </Button>
          {shareUrl && (
            <Button
              aria-label="Copy share link"
              className="share-link-button"
              onClick={() => void copyShareLink()}
              size="icon"
              title="Copy share link"
              type="button"
              variant="outline"
            >
              <Copy size={14} />
            </Button>
          )}
        </div>
      </header>
      {saveMessage && (
        <div
          aria-live="polite"
          className="save-feedback"
          role="status"
        >
          {saveMessage}
          {shareUrl && (
            <input
              aria-label="Share link"
              className="share-url-input"
              onFocus={(event) => event.currentTarget.select()}
              readOnly
              value={shareUrl}
            />
          )}
        </div>
      )}

      <div className="studio-main">
        <section className="viewer-column" aria-label="3D garment preview">
          <div className="viewer-heading">
            <div>
              <div className="eyebrow">The garment lab / drop 01</div>
              <h1>
                Make it <span>yours.</span>
              </h1>
            </div>
            <div className="preview-meta">Live 3D preview</div>
          </div>

          <div className="viewer-stage">
            <div className="viewer-label viewer-label-top">
              <span className="viewer-label-dot" />
              Form study · 01
            </div>
            <LazyHoodieViewer />
            <div className="viewer-label viewer-label-bottom">
              <Move3D size={13} strokeWidth={1.7} />
              Drag to explore
            </div>
            <div className="viewer-label viewer-label-bottom-right">
              <Compass size={13} strokeWidth={1.7} />
              360°
            </div>
          </div>
          <div className="viewer-caption">
            <span>Zip-front hoodie / unisex</span>
            <span>Prototype preview</span>
          </div>
        </section>

        <aside
          aria-label="Garment details"
          className="studio-panel"
          data-open={isDrawerOpen}
        >
          <button
            aria-expanded={isDrawerOpen}
            className="mobile-drawer-toggle"
            onClick={() => setIsDrawerOpen((open) => !open)}
            type="button"
          >
            <span className="mobile-drawer-toggle-copy">
              <strong>Build your hoodie</strong>
              <span>Choose a fabric, add your signature</span>
            </span>
            <span className="mobile-drawer-toggle-icon" aria-hidden="true">
              {isDrawerOpen ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
            </span>
          </button>
          <StudioPanel />
          <div className="panel-spacer" />
          <footer className="panel-footer">
            <div className="panel-footer-label">
              <span className="keycap">↔</span>
              Drag to rotate
              <span className="keycap">⌕</span>
              Scroll to zoom
              <CircleHelp size={13} aria-hidden="true" />
            </div>
          </footer>
        </aside>
        {isDrawerOpen && (
          <button
            aria-label="Close garment details"
            className="mobile-scrim"
            onClick={() => setIsDrawerOpen(false)}
            type="button"
          />
        )}
      </div>
    </main>
  );
}
