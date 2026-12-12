import { Ionicons } from "@expo/vector-icons";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import VerifiedBadge from "../components/VerifiedBadge";
import Text from "../components/AppText";
import Avatar from "../components/Avatar";
import Crest from "../components/Crest";
import PressableScale from "../ui/PressableScale";
import { Tool } from "../components/ToolRow";
import { LANGUAGES, SOCIAL_NETWORKS, ageFrom, flagOf } from "../playerProfile";
import VideoList from "../components/VideoList";
import { currentClub, sortCareer } from "../career";
import { MY_PROFILE, Profile, User } from "../data";
import { PlayerView } from "../playerView";
import { completeness } from "../profileProgress";
import PlayerProfileScreen from "./PlayerProfileScreen";
import { COLORS, RADIUS } from "../theme";
import { useTranslation } from "react-i18next";
import { tc } from "../i18n";

type Props = {
  shareId?: string; // id real (con cuenta) para compartir el perfil
  user: User;
  profile: Profile;
  appliedCount: number;
  monthVisits?: number | null; // cuenta real: visitas al perfil de los últimos 30 días
  ownStats?: { visits: number; interested: number; saved: number } | null;
  onEdit: () => void;
  onSettings: () => void;
  verified?: boolean;
  onVerify?: () => void;
  onOpenPages?: () => void;
  onOpenCV?: () => void;
  onOpenRepresentation?: () => void;
  // Más accesos (invitar, tu mes…), al final de la lista de accesos.
  extraTools?: Tool[];
  // Jugador: su perfil se muestra igual que en la web (vista pública + completar/editar).
  ownView?: PlayerView;
  onChangePhoto?: () => void;
  onOpenCurrentClub?: (name: string) => void;
};

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

// Perfil estilo Instagram/LinkedIn: avatar + números arriba, datos en listas
// planas con divisores finos, sin cajas ni negritas pesadas.
export default function PerfilScreen({ user, profile, appliedCount, onEdit, onSettings, verified, onVerify, onOpenPages, onOpenCV, onOpenRepresentation, extraTools = [], ownView, onChangePhoto, onOpenCurrentClub, shareId, monthVisits, ownStats }: Props) {
  const { t } = useTranslation();
  const tiles = (
    [
      onOpenCV && { key: "cv", icon: "document-text-outline", title: t("cv.open"), onPress: onOpenCV },
      onOpenRepresentation && { key: "rep", icon: "briefcase-outline", title: t("rep.open"), onPress: onOpenRepresentation },
      onOpenPages && { key: "pages", icon: "business-outline", title: t("org.myPagesTitle"), onPress: onOpenPages },
      ...extraTools.map((x) => ({ key: x.key, icon: x.icon, title: x.title, onPress: x.onPress })),
    ].filter(Boolean) as { key: string; icon: keyof typeof Ionicons.glyphMap; title: string; onPress: () => void }[]
  ).map((tile, i) => (
    <Pressable key={tile.key} onPress={tile.onPress} style={({ pressed }) => [styles.tile, i > 0 && styles.tileDivider, pressed && styles.pressed]}>
      <Ionicons name={tile.icon} size={21} color={COLORS.ink} />
      <Text style={styles.tileText} numberOfLines={1}>
        {tile.title}
      </Text>
      <Ionicons name="chevron-forward" size={17} color={COLORS.subtle} />
    </Pressable>
  ));

  if ((user.role === "player" || user.role === "staff") && ownView) {
    const { percent } = completeness(user.role, user.name, profile);
    return (
      <PlayerProfileScreen
        player={ownView}
        view={ownView}
        isOwn
        embedded
        onSettings={onSettings}
        onEdit={onEdit}
        shareId={shareId}
        viewerRole="player"
        saved={false}
        proposalSent={false}
        onToggleSave={() => {}}
        onSendProposal={() => {}}
        folders={[]}
        onToggleFolder={() => {}}
        onBack={() => {}}
        onChangePhoto={onChangePhoto}
        onOpenCurrentClub={onOpenCurrentClub}
        ownStats={ownStats}
        ownBlock={
          <View style={styles.ownBlock}>
            <Pressable onPress={onEdit} style={styles.progressCard}>
              <View style={styles.progressHead}>
                <Text style={styles.progressTitle}>{t("pp.completeness", { n: percent })}</Text>
                <Text style={styles.progressLink}>{percent < 100 ? t("pp.complete") : t("profile.edit")}</Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${percent}%` }]} />
              </View>
            </Pressable>
            <View style={[styles.actions, { paddingHorizontal: 0, marginTop: 12 }]}>
              <Pressable onPress={onEdit} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
                <Text style={styles.actionText}>{t("profile.edit")}</Text>
              </Pressable>
              {!verified && (
                <Pressable onPress={onVerify} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
                  <Ionicons name="shield-checkmark-outline" size={15} color={COLORS.ink} />
                  <Text style={styles.actionText}>{t("profile.verify")}</Text>
                </Pressable>
              )}
            </View>
            <View style={styles.tiles}>{tiles}</View>
          </View>
        }
      />
    );
  }

  // Staff y agencia muestran su puesto (si es "Otro", el texto que escribió).
  const roleLabel = user.puesto
    ? t(`puesto.${user.puesto}`, { defaultValue: user.puesto })
    : t(`role.${user.role}.label`);
  const isPlayer = user.role === "player";

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topRow}>
        <Text style={styles.username}>{user.name}</Text>
        <Pressable onPress={onSettings} hitSlop={10} accessibilityLabel={t("profile.settings")}>
          <Ionicons name="settings-outline" size={24} color={COLORS.ink} />
        </Pressable>
      </View>

      <View style={styles.headerRow}>
        <PressableScale onPress={onEdit} scaleTo={0.95} style={styles.avatarWrap}>
          <Avatar name={user.name} uri={profile.photoUri} size={88} />
          {!profile.photoUri && (
            <View style={styles.avatarAdd}>
              <Ionicons name="add" size={16} color={COLORS.white} />
            </View>
          )}
        </PressableScale>
        <View style={styles.statsRow}>
          {shareId ? (
            <Stat value={monthVisits == null ? "–" : String(monthVisits)} label={t("profile.visits30")} />
          ) : (
            <>
              <Stat value={String(MY_PROFILE.views)} label={t("profile.views")} />
              <Stat value={String(MY_PROFILE.videoPlays)} label={t("profile.videos")} />
            </>
          )}
          <Stat value={String(appliedCount)} label={t("profile.applications")} />
        </View>
      </View>

      <View style={styles.bio}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{user.name}</Text>
          {verified && <VerifiedBadge size={17} />}
        </View>
        <Text style={styles.role}>
          {roleLabel}
          {isPlayer ? ` · ${tc(profile.position)}` : ""}
        </Text>
        <Text style={styles.email}>{user.email}</Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={onEdit}
          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
        >
          <Text style={styles.actionText}>{t("profile.edit")}</Text>
        </Pressable>
        <Pressable
          onPress={onVerify}
          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
        >
          <Ionicons name="shield-checkmark-outline" size={15} color={COLORS.ink} />
          <Text style={styles.actionText}>{t("profile.verify")}</Text>
        </Pressable>
      </View>

      <View style={styles.tiles}>{tiles}
      </View>

      {isPlayer ? (
        <>
          <View style={styles.facts}>
            {(
              [
                ["football", tc(profile.position)],
                ["calendar", ageFrom(profile.birthday) !== null ? t("wiz.age", { n: ageFrom(profile.birthday) }) : ""],
                ["flag", [profile.nationality, profile.secondNationality].filter(Boolean).map((c) => `${flagOf(c)} ${tc(c)}`).join("  ")],
                ["location", profile.location ? `${flagOf(profile.location)} ${tc(profile.location)}` : ""],
                ["resize", profile.heightCm ? `${profile.heightCm} cm${profile.weightKg ? ` · ${profile.weightKg} kg` : ""}` : ""],
                ["footsteps", profile.foot ? tc(profile.foot) : ""],
                ["shield", currentClub(profile.career) || t("profile.noClub")],
                ["airplane", profile.euPassport ? t("profile.euPassport") : ""],
              ] as [keyof typeof Ionicons.glyphMap, string][]
            )
              .filter(([, v]) => !!v)
              .map(([icon, v]) => (
                <View key={icon} style={styles.fact}>
                  <Ionicons name={icon} size={16} color={COLORS.primaryDark} />
                  <Text style={styles.factText} numberOfLines={1}>
                    {v}
                  </Text>
                </View>
              ))}
          </View>

          {profile.languages.length > 0 && (
            <View style={styles.inlineChips}>
              {profile.languages.map((l) => (
                <Text key={l.language} style={styles.miniChip}>
                  {l.language} · {l.level}
                </Text>
              ))}
            </View>
          )}

          {Object.entries(profile.socials).some(([, v]) => !!v) && (
            <View style={styles.socials}>
              {SOCIAL_NETWORKS.filter((n) => !!profile.socials[n.key]).map((n) => (
                <View key={n.key} style={styles.socialDot}>
                  <Ionicons name={n.icon as keyof typeof Ionicons.glyphMap} size={18} color={COLORS.ink} />
                </View>
              ))}
            </View>
          )}

          {profile.extraPhotos.length > 0 && (
            <View style={styles.extraPhotos}>
              {profile.extraPhotos.map((uri) => (
                <Image key={uri} source={{ uri }} style={styles.extraPhoto} />
              ))}
            </View>
          )}

          <Text style={styles.sectionTitle}>{t("video.title")}</Text>
          <View style={styles.list}>
            {profile.videoUrls.length === 0 ? (
              <Text style={styles.careerDetail}>{t("video.none")}</Text>
            ) : (
              <VideoList urls={profile.videoUrls} />
            )}
          </View>

          <Text style={styles.sectionTitle}>{t("profile.career")}</Text>
          <View style={styles.list}>
            {sortCareer(profile.career).map((item) => (
              <View key={item.id} style={styles.careerRow}>
                <Crest name={item.club} size={36} logo={item.logo} />
                <View style={styles.careerBody}>
                  <Text style={styles.careerClub}>{item.club}</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    {!!item.league && !!item.ligaPageLogo && <Crest name={item.league} size={14} logo={item.ligaPageLogo} />}
                    <Text style={[styles.careerDetail, { flexShrink: 1 }]}>
                      {[item.league, item.category ? tc(item.category) : ""].filter(Boolean).join(" · ")}
                      {item.league || item.category ? " · " : ""}
                      {item.start} – {item.end || t("career.present")}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </>
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t("profile.completeTitle")}</Text>
          <Text style={styles.emptyText}>
            {t("profile.completeText", {
              what:
                user.role === "agency"
                  ? t("profile.whatAgency")
                  : t("profile.whatWork"),
            })}
          </Text>
        </View>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  ownBlock: { paddingHorizontal: 16, paddingTop: 16 },
  progressCard: { padding: 14, borderRadius: RADIUS.md, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border },
  progressHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progressTitle: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  progressLink: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: COLORS.surface, marginTop: 10, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  content: { paddingBottom: 24 },
  pagesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 16,
    marginTop: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.divider,
  },
  pagesBody: { flex: 1 },
  pagesTitle: { fontSize: 15, color: COLORS.ink },
  extraTools: { marginTop: 16 },
  pagesSub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  username: { fontSize: 20, fontWeight: "500", color: COLORS.ink },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 20,
  },
  avatarWrap: { width: 88, height: 88 },
  tiles: { marginTop: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white, overflow: "hidden" },
  tile: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, height: 52 },
  tileDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border },
  tileText: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.ink },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 18 },
  fact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    maxWidth: "100%",
  },
  factText: { fontSize: 14, fontWeight: "500", color: COLORS.ink, flexShrink: 1 },
  inlineChips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
  miniChip: {
    fontSize: 13,
    color: COLORS.primaryDark,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
  },
  socials: { flexDirection: "row", gap: 8, marginTop: 12 },
  socialDot: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
  extraPhotos: { flexDirection: "row", gap: 6, marginTop: 16 },
  extraPhoto: { flex: 1, aspectRatio: 1, borderRadius: RADIUS.sm },
  avatarAdd: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    borderWidth: 3,
    borderColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  statsRow: { flex: 1, flexDirection: "row", justifyContent: "space-around" },
  stat: { alignItems: "center" },
  statValue: { fontSize: 18, fontWeight: "500", color: COLORS.ink },
  statLabel: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  bio: { paddingHorizontal: 16, marginTop: 14 },
  name: { fontSize: 15, fontWeight: "500", color: COLORS.ink },
  role: { fontSize: 14, color: COLORS.muted, marginTop: 2 },
  email: { fontSize: 13, color: COLORS.subtle, marginTop: 2 },
  actions: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    marginTop: 14,
  },
  actionButton: {
    flex: 1,
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  actionText: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  pressed: { opacity: 0.7 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "500",
    color: COLORS.ink,
    paddingHorizontal: 16,
    marginTop: 26,
    marginBottom: 4,
  },
  list: {
    marginHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  infoLabel: { fontSize: 14, color: COLORS.muted },
  infoValue: { fontSize: 14, color: COLORS.ink },
  careerRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  careerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginTop: 6,
  },
  careerBody: { flex: 1 },
  careerClub: { fontSize: 15, fontWeight: "500", color: COLORS.ink },
  careerDetail: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  langRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 16,
    marginTop: 8,
  },
  langChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  langChipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primaryBorder,
  },
  langText: { fontSize: 13, color: COLORS.muted },
  langTextActive: { color: COLORS.primaryDark },
  empty: { paddingHorizontal: 16, marginTop: 32, alignItems: "center" },
  emptyTitle: { fontSize: 16, fontWeight: "500", color: COLORS.ink },
  emptyText: {
    fontSize: 14,
    color: COLORS.muted,
    textAlign: "center",
    marginTop: 4,
  },
});
