// Fila de jugador para listas (buscador, Recruit Match, postulantes): lo que se lee de un vistazo.
// Foto · nombre (con verificado) · bandera, posición corta y edad · a la derecha el escudo del
// club o "Sin club". Nada más: el resto está en el perfil.
import { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";
import { tc } from "../i18n";
import { COLORS } from "../theme";
import PressableScale from "../ui/PressableScale";
import Avatar from "./Avatar";
import Crest, { NoClubCrest } from "./Crest";
import Flag from "./Flag";
import Text from "./AppText";
import VerifiedBadge from "./VerifiedBadge";

export type PlayerRowData = {
  id: string;
  name: string;
  photo: string | null;
  position: string; // posición (jugador) o puesto (staff)
  isPlayer: boolean;
  age: number | null;
  country: string;
  club: string; // "" = sin club
  clubLogo?: string | null;
  verified?: boolean;
  score?: number | null; // compatibilidad 0-100 (Recruit Match)
  available?: boolean;
};

export function ClubMark({ club, logo, size = 30 }: { club: string; logo?: string | null; size?: number }) {
  const { t } = useTranslation();
  const none = !club.trim();
  return (
    <View style={styles.club}>
      {none ? <NoClubCrest size={size} /> : <Crest name={club} logo={logo ?? undefined} size={size} />}
      <Text style={[styles.clubName, none && styles.noClub]} numberOfLines={1}>
        {none ? t("pr.noClub") : club}
      </Text>
    </View>
  );
}

export default function PlayerRow({
  p,
  onPress,
  first,
  rank,
  right,
}: {
  p: PlayerRowData;
  onPress: () => void;
  first?: boolean;
  rank?: number;
  right?: ReactNode; // reemplaza el escudo (por ejemplo, el botón de guardar en demo)
}) {
  const { t } = useTranslation();
  const line = [p.age ? t("pr.age", { n: p.age }) : "", tc(p.position)].filter(Boolean).join(" · ");
  return (
    <PressableScale onPress={onPress} scaleTo={0.98} style={[styles.row, !first && styles.line]} accessibilityLabel={p.name}>
      {rank !== undefined && <Text style={[styles.rank, rank <= 3 && styles.rankTop]}>{rank}</Text>}
      <View>
        <Avatar name={p.name} uri={p.photo ?? undefined} size={50} />
        {typeof p.score === "number" && p.score > 0 && (
          <View style={styles.score}>
            <Text style={styles.scoreText}>{Math.round(p.score)}%</Text>
          </View>
        )}
      </View>
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>
            {p.name}
          </Text>
          <VerifiedBadge size={15} userId={p.id} show={p.verified} />
        </View>
        <View style={styles.metaRow}>
          {!!p.country && <Flag country={p.country} size={13} />}
          <Text style={styles.meta} numberOfLines={1}>
            {line}
          </Text>
          {p.available && (
            <View style={styles.avail}>
              <Text style={styles.availText}>{t("rh.available")}</Text>
            </View>
          )}
        </View>
      </View>
      {right ?? <ClubMark club={p.club} logo={p.clubLogo} />}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  rank: { width: 20, textAlign: "center", fontSize: 15, fontWeight: "700", color: COLORS.subtle },
  rankTop: { color: COLORS.primaryDark },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  name: { fontSize: 15, fontWeight: "700", color: COLORS.ink, flexShrink: 1 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  meta: { fontSize: 13, color: COLORS.muted, flexShrink: 1 },
  avail: { paddingHorizontal: 6, height: 18, borderRadius: 9, backgroundColor: COLORS.primarySoft, justifyContent: "center" },
  availText: { fontSize: 10, fontWeight: "700", color: COLORS.primaryDark },
  club: { width: 60, alignItems: "center", gap: 3 },
  clubName: { fontSize: 10, color: COLORS.muted, maxWidth: 60, textAlign: "center" },
  noClub: { color: COLORS.subtle },
  score: { position: "absolute", bottom: -4, alignSelf: "center", paddingHorizontal: 5, height: 16, borderRadius: 8, backgroundColor: COLORS.primary, justifyContent: "center" },
  scoreText: { fontSize: 9, fontWeight: "800", color: COLORS.white },
});
