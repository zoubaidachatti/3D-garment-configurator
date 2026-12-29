export const FABRIC_PRESETS = [
  {
    id: "cotton",
    name: "Cotton",
    detail: "Everyday jersey",
    color: "#b9ad99",
    roughness: 0.92,
    normalStrength: 0.12,
  },
  {
    id: "fleece",
    name: "Fleece",
    detail: "Soft brushed pile",
    color: "#d2c8b7",
    roughness: 0.98,
    normalStrength: 0.2,
  },
  {
    id: "denim",
    name: "Denim",
    detail: "Structured twill",
    color: "#687987",
    roughness: 0.78,
    normalStrength: 0.28,
  },
] as const;

export type FabricId = (typeof FABRIC_PRESETS)[number]["id"];
export type FabricPreset = (typeof FABRIC_PRESETS)[number];

export function getFabricPreset(id: FabricId): FabricPreset {
  return FABRIC_PRESETS.find((preset) => preset.id === id) ?? FABRIC_PRESETS[0];
}
