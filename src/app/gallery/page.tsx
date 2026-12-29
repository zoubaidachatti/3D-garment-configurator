import type { Metadata } from "next";
import GalleryClient from "@/components/gallery/gallery-client";

export const metadata: Metadata = {
  title: "Design Gallery — Atelier",
  description: "Browse and reopen saved hoodie designs.",
};

export default function GalleryPage() {
  return <GalleryClient />;
}
