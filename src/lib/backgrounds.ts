// Cenários prontos feitos só com CSS (sem imagens com direitos autorais).
// O banco guarda "preset:<id>"; uma URL normal vira imagem de fundo.
export const PRESETS: { id: string; label: string; css: string }[] = [
  { id: "noite", label: "Noite estrelada", css: "radial-gradient(ellipse at 50% 120%, #3a2a6a 0%, #141233 45%, #05060f 100%)" },
  { id: "pradaria", label: "Pradaria", css: "linear-gradient(180deg, #7cc4ff 0%, #b9e3ff 45%, #6fa64f 46%, #3f6e2b 100%)" },
  { id: "caverna", label: "Caverna", css: "radial-gradient(ellipse at 50% 30%, #4a3b2e 0%, #231a12 55%, #0b0805 100%)" },
  { id: "deserto", label: "Deserto", css: "linear-gradient(180deg, #ffb46b 0%, #ffd9a0 48%, #d9a05b 49%, #9c6a34 100%)" },
  { id: "neve", label: "Neve", css: "linear-gradient(180deg, #9fb8d6 0%, #e8f0fa 50%, #ffffff 51%, #cdd9e6 100%)" },
  { id: "vulcao", label: "Vulcão", css: "radial-gradient(ellipse at 50% 110%, #ff5a1f 0%, #8a1c0c 35%, #1c0805 75%)" },
  { id: "mar", label: "Mar", css: "linear-gradient(180deg, #2b6fb0 0%, #6fb6e8 50%, #0d4f7a 51%, #062a45 100%)" },
  { id: "cristal", label: "Cristal", css: "conic-gradient(from 200deg at 50% 60%, #0e2c3f, #2a8aa8, #a5f0ff, #2a8aa8, #0e2c3f)" },
];

export function backgroundCss(bg: string | null): string {
  if (!bg) return PRESETS[0].css;
  if (bg.startsWith("preset:")) return PRESETS.find((p) => p.id === bg.slice(7))?.css ?? PRESETS[0].css;
  return `center / cover no-repeat url("${bg.replace(/"/g, "%22")}")`;
}
