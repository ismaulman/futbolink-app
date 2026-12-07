// Tokens de diseño de FutboLink (ver claude/diseno-app-movil.md en el proyecto).
// Regla: cero hex sueltos en las pantallas; todo sale de acá.
export const COLORS = {
  primary: "#16a34a", // botón lleno de acción (uno por pantalla)
  primaryDark: "#15803d", // texto, links e íconos verdes sobre blanco
  primarySoft: "#f0fdf4", // chips activos, fondo de íconos, avisos
  primaryBorder: "#bbf7d0",
  brand: "#3e7b26", // verde del logo: login y registro
  onBrandLine: "rgba(255,255,255,0.2)", // separadores sobre fondo verde
  ink: "#10241a", // títulos y texto fuerte (nunca negro puro)
  muted: "#5c6b60", // texto secundario
  subtle: "#9ca3af", // placeholders, íconos inactivos
  border: "#eceef0",
  divider: "#f3f4f6",
  surface: "#f5f6f7", // inputs y chips inactivos
  black: "#000000", // botón "Continuar con Apple"
  google: "#4285F4", // la "G" de Google
  scrim: "rgba(16,36,26,0.04)",
  overlay: "rgba(16,36,26,0.35)", // fondo oscuro detrás de avisos
  background: "#ffffff",
  white: "#ffffff",
  warning: "#f59e0b",
  amber: "#b45309", // texto "en discusión"
  amberDark: "#92400e",
  amberSoft: "#fffbeb",
  danger: "#dc2626",
};

export const RADIUS = {
  sm: 12, // botones e inputs
  md: 18, // tarjetas
  lg: 28, // hojas y tarjetas grandes
  pill: 999, // chips y botones principales
};

// Sombras suaves (estilo premium claro). En Android se usa elevation.
export const SHADOW = {
  card: {
    shadowColor: "#0b1f14",
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  float: {
    shadowColor: "#0b1f14",
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
};

// Degradados de las tarjetas de Explorar.
export const ACCENTS: Record<string, [string, string]> = {
  green: ["#16a34a", "#3e7b26"],
  blue: ["#1d4ed8", "#1e3a8a"],
  violet: ["#7c3aed", "#5b21b6"],
  cyan: ["#0891b2", "#155e75"],
  orange: ["#ea580c", "#9a3412"],
  slate: ["#475569", "#1e293b"],
};

// Duraciones de animación (ms).
export const MOTION = { fast: 160, base: 260, slow: 420 };

// Inter (la misma fuente de la web). Se carga en App.tsx.
export const FONT = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
};
