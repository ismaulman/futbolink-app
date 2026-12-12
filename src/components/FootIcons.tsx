import Svg, { G, Path } from "react-native-svg";

// Pie hábil: el mismo dibujo de la web (components/utils/FootIcons.tsx). Dos plantillas; la del pie
// que usa va en verde y la otra en gris; ambidiestro, las dos en verde.
const SOLE_PATH =
  "M7.89 1.09C7.21 1.21 6.52 1.5 5.93 1.87C5.34 2.23 4.81 2.75 4.35 3.27C3.89 3.8 3.51 4.42 3.17 5.03C2.83 5.65 2.54 6.3 2.29 6.96C2.03 7.62 1.82 8.3 1.64 8.98C1.46 9.66 1.32 10.36 1.21 11.06C1.11 11.76 1.04 12.46 1.02 13.17C0.99 13.88 1 14.59 1.05 15.29C1.1 15.99 1.2 16.7 1.32 17.39C1.44 18.09 1.61 18.78 1.78 19.47C1.94 20.15 2.13 20.84 2.33 21.52C2.52 22.2 2.75 22.87 2.94 23.55C3.14 24.23 3.34 24.9 3.52 25.59C3.7 26.27 3.88 26.96 4 27.66C4.13 28.35 4.22 29.05 4.28 29.76C4.33 30.46 4.3 31.17 4.33 31.88C4.37 32.58 4.41 33.29 4.49 33.99C4.57 34.7 4.63 35.41 4.8 36.09C4.96 36.78 5.14 37.49 5.46 38.1C5.78 38.72 6.21 39.34 6.72 39.79C7.24 40.25 7.9 40.63 8.56 40.82C9.22 41.01 9.99 41.04 10.66 40.92C11.34 40.81 12.04 40.51 12.61 40.12C13.18 39.73 13.7 39.18 14.08 38.61C14.46 38.03 14.73 37.34 14.91 36.67C15.08 35.99 15.12 35.26 15.13 34.56C15.13 33.86 15.01 33.15 14.92 32.45C14.82 31.75 14.69 31.06 14.56 30.36C14.42 29.67 14.23 28.99 14.09 28.29C13.95 27.6 13.8 26.9 13.72 26.2C13.63 25.5 13.57 24.79 13.59 24.09C13.6 23.38 13.69 22.68 13.81 21.98C13.93 21.28 14.1 20.6 14.28 19.91C14.46 19.23 14.69 18.56 14.89 17.88C15.09 17.2 15.33 16.53 15.49 15.84C15.65 15.16 15.77 14.45 15.83 13.75C15.88 13.05 15.88 12.33 15.84 11.63C15.8 10.93 15.71 10.22 15.58 9.52C15.46 8.83 15.31 8.13 15.11 7.46C14.91 6.78 14.67 6.11 14.37 5.47C14.07 4.83 13.74 4.19 13.33 3.63C12.91 3.06 12.44 2.5 11.88 2.08C11.32 1.67 10.66 1.31 9.99 1.15C9.33 0.98 8.57 0.97 7.89 1.09z";
const ON = "#16a34a";
const OFF = "rgba(128,140,133,0.35)";

export function footSide(foot?: string | null): { left: boolean; right: boolean } {
  const f = (foot || "").toLowerCase();
  if (f.startsWith("amb") || f === "both") return { left: true, right: true };
  if (f.startsWith("izq") || f === "left") return { left: true, right: false };
  if (f.startsWith("der") || f === "right") return { left: false, right: true };
  return { left: false, right: false };
}

export default function FootIcons({ foot, size = 28 }: { foot?: string | null; size?: number }) {
  const { left, right } = footSide(foot);
  return (
    <Svg viewBox="0 0 36 42" width={size * (36 / 42)} height={size}>
      <Path d={SOLE_PATH} fill={left ? ON : OFF} />
      <G transform="translate(36 0) scale(-1 1)">
        <Path d={SOLE_PATH} fill={right ? ON : OFF} />
      </G>
    </Svg>
  );
}
