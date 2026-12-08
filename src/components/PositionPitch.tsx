import { useId } from "react";
import Svg, { Circle, Defs, G, Line, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from "react-native-svg";

// Misma cancha que la web (components/utils/PositionPitch.tsx): se ve la mitad donde
// juega, punto verde con halo para la principal y círculo blanco para la secundaria.
export type PitchSpot = { x: number; y: number };
const norm = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function pitchSpot(position?: string | null): PitchSpot | null {
  const p = norm(position || "");
  if (!p) return null;
  const left = /izq|left|sinistr|esquerd/.test(p);
  const right = /der|right|destr|direit/.test(p);
  if (/portero|arquero|goalkeeper|portiere|goleiro|guardameta/.test(p)) return { x: 50, y: 95 };
  if (/lateral|carrilero|fullback|full-back|terzino/.test(p)) return { x: left ? 15 : 85, y: 80 };
  if (/extremo|winger|ala\b|esterno|ponta/.test(p)) return { x: left ? 15 : right ? 85 : 50, y: 35 };
  if (/delantero|punta|striker|forward|attaccante|atacante|centrodelantero/.test(p)) return /segundo|second|seconda/.test(p) ? { x: 50, y: 25 } : { x: 50, y: 15 };
  if (/medio|volante|pivote|centrocampista|midfield|meia/.test(p)) {
    if (/defensiv|pivote|defensive|difensiv/.test(p)) return { x: 50, y: 65 };
    if (/ofensiv|offensive|attacking|trequart|enganche/.test(p)) return { x: 50, y: 35 };
    if (left) return { x: 35, y: 50 };
    if (right) return { x: 65, y: 50 };
    return { x: 50, y: 50 };
  }
  if (/defensor|defensa|central|zaguero|centre-?back|center-?back|difensore|zagueiro/.test(p)) return { x: left ? 35 : right ? 65 : 50, y: 80 };
  return null;
}

function squadLine(position?: string | null) {
  const p = norm(position || "");
  if (/portero|arquero|goalkeeper|portiere|goleiro|guardameta/.test(p)) return "gk";
  if (/lateral|carrilero|fullback|full-back|terzino/.test(p)) return "fb";
  if (/extremo|winger|ala\b|esterno|ponta/.test(p)) return "wing";
  if (/delantero|punta|striker|forward|attaccante|atacante|centrodelantero/.test(p)) return "fwd";
  if (/medio|volante|pivote|centrocampista|midfield|meia/.test(p)) return "mid";
  if (/defensor|defensa|central|zaguero|centre-?back|center-?back|difensore|zagueiro/.test(p)) return "cb";
  return "other";
}

const P = 6;
const PW = 188;
const PL = 290;
const S = PW / 68;
const H = PL + P * 2;
const WINDOW_H = 170;

export default function PositionPitch({ position, secondary, width = 150 }: { position?: string | null; secondary?: string | null; width?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const spot = pitchSpot(position);
  const second = pitchSpot(secondary);
  const line = squadLine(position);
  const zone =
    line === "gk" || line === "cb" || line === "fb" ? "defense" : line === "mid" ? "middle" : line === "wing" || line === "fwd" ? "attack" : !spot || spot.y <= 33 ? "attack" : spot.y >= 67 ? "defense" : "middle";
  const y0 = zone === "attack" ? 0 : zone === "defense" ? H - WINDOW_H : Math.round((H - WINDOW_H) / 2);
  const inWindow = (c: { cx: number; cy: number } | null) => (c && c.cy >= y0 + 4 && c.cy <= y0 + WINDOW_H - 4 ? c : null);
  const pos = (s: PitchSpot | null) => (s ? { cx: P + (s.x / 100) * PW, cy: P + (s.y / 100) * PL } : null);
  const main = inWindow(pos(spot));
  const sec = inWindow(pos(second));
  const cx = P + PW / 2;
  const stroke = "#9aa5a0";
  const boxW = 40.3 * S;
  const boxH = 16.5 * S;
  const sixW = 18.3 * S;
  const sixH = 5.5 * S;
  const R = 9.15 * S;
  const spotD = 11 * S;
  const dx = Math.sqrt(R * R - (boxH - spotD) ** 2);
  const goalEnd = (isTop: boolean) => {
    const sgn = isTop ? 1 : -1;
    const base = isTop ? P : P + PL;
    const sweep = isTop ? 0 : 1;
    return (
      <G key={isTop ? "t" : "b"}>
        <Rect x={cx - boxW / 2} y={isTop ? base : base - boxH} width={boxW} height={boxH} rx={2} />
        <Rect x={cx - sixW / 2} y={isTop ? base : base - sixH} width={sixW} height={sixH} rx={1.5} />
        <Path d={`M${cx - dx} ${base + sgn * boxH}A${R} ${R} 0 0 ${sweep} ${cx + dx} ${base + sgn * boxH}`} />
      </G>
    );
  };
  const stops =
    zone === "attack"
      ? [<Stop key="a" offset="0.78" stopColor="#fff" />, <Stop key="b" offset="1" stopColor="#fff" stopOpacity="0" />]
      : zone === "defense"
        ? [<Stop key="a" offset="0" stopColor="#fff" stopOpacity="0" />, <Stop key="b" offset="0.22" stopColor="#fff" />]
        : [
            <Stop key="a" offset="0" stopColor="#fff" stopOpacity="0" />,
            <Stop key="b" offset="0.2" stopColor="#fff" />,
            <Stop key="c" offset="0.8" stopColor="#fff" />,
            <Stop key="d" offset="1" stopColor="#fff" stopOpacity="0" />,
          ];
  return (
    <Svg width={width} height={(width * WINDOW_H) / 200} viewBox={`0 ${y0} 200 ${WINDOW_H}`}>
      <Defs>
        <RadialGradient id={`${uid}g`}>
          <Stop offset="0%" stopColor="#22c55e" stopOpacity="0.7" />
          <Stop offset="30%" stopColor="#22c55e" stopOpacity="0.4" />
          <Stop offset="65%" stopColor="#22c55e" stopOpacity="0.13" />
          <Stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id={`${uid}f`} x1="0" y1="0" x2="0" y2="1">
          {stops}
        </LinearGradient>
        <Mask id={`${uid}m`} maskUnits="userSpaceOnUse" x="0" y={y0} width="200" height={WINDOW_H}>
          <Rect x="0" y={y0} width="200" height={WINDOW_H} fill={`url(#${uid}f)`} />
        </Mask>
      </Defs>
      <G mask={`url(#${uid}m)`} fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round">
        <Rect x={P} y={P} width={PW} height={PL} rx={8} />
        <Line x1={P} y1={P + PL / 2} x2={P + PW} y2={P + PL / 2} />
        <Circle cx={cx} cy={P + PL / 2} r={R} />
        {goalEnd(true)}
        {goalEnd(false)}
      </G>
      {sec && <Circle cx={sec.cx} cy={sec.cy} r={6} fill="#ffffff" stroke="#16a34a" strokeWidth={3} />}
      {main && (
        <>
          <Circle cx={main.cx} cy={main.cy} r={46} fill={`url(#${uid}g)`} />
          <Circle cx={main.cx} cy={main.cy} r={11} fill="#22c55e" />
        </>
      )}
    </Svg>
  );
}
