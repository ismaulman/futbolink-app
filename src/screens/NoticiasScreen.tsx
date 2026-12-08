import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import PhotoViewer from "../components/PhotoViewer";
import VideoList from "../components/VideoList";
import { API_URL } from "../api";
import { COLORS, RADIUS, SHADOW } from "../theme";

type News = {
  id: string;
  title: string;
  subtitle?: string | null;
  description: string;
  imageUrl?: string | null;
  category?: string | null;
  tag?: string | null;
  featured?: boolean;
  date?: string;
  videoUrls?: string[] | null;
  photoUrls?: string[] | null;
};

const URL_RE = /(https?:\/\/[^\s)]+)/g;
// Texto de la noticia sin etiquetas HTML, con los links tocables.
const plain = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi, "$2 ($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

function RichText({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <Text style={styles.body}>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <Text key={i} style={styles.link} onPress={() => Linking.openURL(p)}>
            {p}
          </Text>
        ) : (
          p
        ),
      )}
    </Text>
  );
}

// Noticias reales de la web (/News): portada, categoría, galería de fotos, videos y links.
export default function NoticiasScreen() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<News[] | null>(null);
  const [open, setOpen] = useState<News | null>(null);
  const [viewer, setViewer] = useState<number | null>(null);
  const [cat, setCat] = useState<string>("");

  useEffect(() => {
    fetch(`${API_URL}/News`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list: News[]) => setItems([...(list ?? [])].sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")))))
      .catch(() => setItems([]));
  }, []);

  const cats = useMemo(() => [...new Set((items ?? []).map((n) => n.category).filter(Boolean))] as string[], [items]);
  const fmt = (d?: string) => (d ? new Date(d).toLocaleDateString(i18n.language, { day: "numeric", month: "long", year: "numeric" }) : "");

  if (open) {
    const photos = (open.photoUrls ?? []).filter(Boolean);
    return (
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => setOpen(null)} hitSlop={8} style={styles.backRow}>
          <Ionicons name="chevron-back" size={18} color={COLORS.primaryDark} />
          <Text style={styles.backText}>{t("news.back")}</Text>
        </Pressable>
        {!!open.imageUrl && <Image source={{ uri: open.imageUrl }} style={styles.hero} resizeMode="cover" />}
        {!!open.category && <Text style={styles.tag}>{open.category}</Text>}
        <Text style={styles.title}>{open.title}</Text>
        {!!open.subtitle && <Text style={styles.subtitle}>{open.subtitle}</Text>}
        <Text style={styles.date}>{fmt(open.date)}</Text>
        <RichText text={plain(open.description ?? "")} />
        {photos.length > 0 && (
          <>
            <Text style={styles.section}>{t("news.gallery")}</Text>
            <View style={styles.grid}>
              {photos.map((u, i) => (
                <Pressable key={u} onPress={() => setViewer(i)} style={styles.thumb}>
                  <Image source={{ uri: u }} style={styles.thumbImg} resizeMode="cover" />
                </Pressable>
              ))}
            </View>
          </>
        )}
        {!!open.videoUrls?.length && (
          <>
            <Text style={styles.section}>{t("news.videos")}</Text>
            <VideoList urls={open.videoUrls} />
          </>
        )}
        <PhotoViewer photos={photos} index={viewer} onClose={() => setViewer(null)} />
      </ScrollView>
    );
  }

  const list = (items ?? []).filter((n) => !cat || n.category === cat);
  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {cats.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {["", ...cats].map((c) => (
            <Pressable key={c || "all"} onPress={() => setCat(c)} style={[styles.chip, cat === c && styles.chipOn]}>
              <Text style={[styles.chipText, cat === c && styles.chipTextOn]}>{c || t("common.all")}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
      {!items && <ActivityIndicator style={styles.loader} color={COLORS.primary} />}
      {items && list.length === 0 && <Text style={styles.subtitle}>{t("news.empty")}</Text>}
      {list.map((n, i) => (
        <Animated.View key={n.id} entering={FadeInDown.delay(Math.min(i, 8) * 30).duration(220)}>
          <Pressable onPress={() => setOpen(n)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
            {!!n.imageUrl && <Image source={{ uri: n.imageUrl }} style={styles.cardImg} resizeMode="cover" />}
            <View style={styles.cardBody}>
              {!!n.category && <Text style={styles.tag}>{n.category}</Text>}
              <Text style={styles.cardTitle} numberOfLines={3}>
                {n.title}
              </Text>
              {!!n.subtitle && (
                <Text style={styles.cardSub} numberOfLines={2}>
                  {n.subtitle}
                </Text>
              )}
              <Text style={styles.date}>{fmt(n.date)}</Text>
            </View>
          </Pressable>
        </Animated.View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  pressed: { opacity: 0.85 },
  loader: { marginTop: 30 },
  chips: { gap: 8, paddingBottom: 12 },
  chip: { height: 34, paddingHorizontal: 14, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, justifyContent: "center", backgroundColor: COLORS.white },
  chipOn: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  chipText: { fontSize: 13, color: COLORS.ink },
  chipTextOn: { color: COLORS.white, fontWeight: "600" },
  card: { borderRadius: RADIUS.md, backgroundColor: COLORS.white, overflow: "hidden", marginBottom: 14, ...SHADOW.card },
  cardImg: { width: "100%", aspectRatio: 16 / 9, backgroundColor: COLORS.surface },
  cardBody: { padding: 14 },
  tag: { alignSelf: "flex-start", fontSize: 11, fontWeight: "700", color: COLORS.primaryDark, backgroundColor: COLORS.primarySoft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.pill, overflow: "hidden", marginBottom: 8, textTransform: "uppercase" },
  cardTitle: { fontSize: 17, lineHeight: 23, fontWeight: "700", color: COLORS.ink },
  cardSub: { fontSize: 14, color: COLORS.muted, marginTop: 4 },
  date: { fontSize: 12, color: COLORS.subtle, marginTop: 8, marginBottom: 6 },
  backRow: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  backText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  hero: { width: "100%", aspectRatio: 16 / 9, borderRadius: RADIUS.md, marginBottom: 14, backgroundColor: COLORS.surface },
  title: { fontSize: 24, lineHeight: 30, fontWeight: "800", color: COLORS.ink },
  subtitle: { fontSize: 16, lineHeight: 22, color: COLORS.muted, marginTop: 6 },
  body: { fontSize: 16, lineHeight: 25, color: COLORS.ink, marginTop: 8 },
  link: { color: COLORS.primaryDark, textDecorationLine: "underline" },
  section: { fontSize: 17, fontWeight: "700", color: COLORS.ink, marginTop: 22, marginBottom: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  thumb: { width: "31.5%", aspectRatio: 1, borderRadius: RADIUS.sm, overflow: "hidden" },
  thumbImg: { width: "100%", height: "100%" },
});
