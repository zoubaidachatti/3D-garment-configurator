"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeft, Copy, ExternalLink, Shirt } from "lucide-react";
import { listSavedDesigns } from "@/features/designs/api";
import type { DesignSummary } from "@/features/designs/api";

const FABRIC_LABELS = {
  cotton: "Cotton",
  fleece: "Fleece",
  denim: "Denim",
} as const;

export default function GalleryClient() {
  const [designs, setDesigns] = useState<DesignSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState("");

  useEffect(() => {
    let active = true;
    listSavedDesigns()
      .then((items) => {
        if (active) {
          setDesigns(items);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error ? reason.message : "The gallery couldn’t load.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function copyShareLink(id: string) {
    const url = `${window.location.origin}/?design=${encodeURIComponent(id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
    } catch {
      setError("Clipboard access is unavailable in this browser.");
    }
  }

  return (
    <main className="gallery-shell">
      <header className="gallery-header">
        <Link className="gallery-back" href="/">
          <ArrowLeft size={15} />
          Back to the studio
        </Link>
        <Link aria-label="Atelier, home" className="brand-lockup" href="/">
          <span className="brand-mark" aria-hidden="true">
            <Shirt size={17} strokeWidth={1.8} />
          </span>
          <span className="brand-name">atelier</span>
        </Link>
      </header>

      <section className="gallery-content">
        <div className="eyebrow">Saved by the community</div>
        <div className="gallery-title-row">
          <div>
            <h1>Design gallery</h1>
            <p>Every saved look, ready to revisit or make your own.</p>
          </div>
          <Link className="gallery-create-link" href="/">
            Create a look
            <ExternalLink size={14} />
          </Link>
        </div>

        {isLoading ? (
          <p aria-live="polite" className="gallery-message" role="status">
            Gathering saved looks…
          </p>
        ) : error ? (
          <p aria-live="polite" className="gallery-message gallery-error" role="alert">
            {error}
          </p>
        ) : designs.length === 0 ? (
          <div className="gallery-empty">
            <span className="garment-icon" aria-hidden="true">
              <Shirt size={20} strokeWidth={1.5} />
            </span>
            <strong>No saved looks yet</strong>
            <p>Make a design in the studio, then save it to see it here.</p>
            <Link className="gallery-primary-link" href="/">
              Open the studio
            </Link>
          </div>
        ) : (
          <div className="gallery-grid">
            {designs.map((design) => (
              <article className="gallery-card" key={design.id}>
                <div
                  aria-label={`Hoodie color ${design.garmentColor}`}
                  className="gallery-card-swatch"
                  style={{ "--garment-color": design.garmentColor } as CSSProperties}
                >
                  <Shirt aria-hidden="true" size={76} strokeWidth={0.85} />
                  {design.hasPrint && <span className="gallery-print-mark" />}
                </div>
                <div className="gallery-card-copy">
                  <div className="eyebrow">
                    {FABRIC_LABELS[design.fabric]} ·{" "}
                    {new Date(design.createdAt).toLocaleDateString()}
                  </div>
                  <h2>{design.name}</h2>
                  <p>{design.hasPrint ? design.printName : "No print artwork"}</p>
                  <div className="gallery-card-actions">
                    <Link
                      className="gallery-primary-link"
                      href={`/?design=${encodeURIComponent(design.id)}`}
                    >
                      Open design
                    </Link>
                    <button
                      aria-label={`Copy share link for ${design.name}`}
                      className="gallery-copy-button"
                      onClick={() => void copyShareLink(design.id)}
                      title={copiedId === design.id ? "Link copied" : "Copy share link"}
                      type="button"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                  {copiedId === design.id && (
                    <span aria-live="polite" className="gallery-copied" role="status">
                      Share link copied
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
