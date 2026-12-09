import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, ScrollViewInstance, Share, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import PhotoViewer from "../components/PhotoViewer";
import VideoList from "../components/VideoList";
import { API_URL } from "../api";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import { haptic } from "../ui/feedback";

// Noticias de la web (/News), igual que futbolink.net/News y /news-viewer/:id:
// pestañas por categoría con contador, buscador, "Lo más destacado", tiempo de lectura,
// compartir, "Me interesa", más noticias y las visitas (solo para el admin).
type News = {
  id: string;
  title: string;
  subtitle?: string | null;
  description: string;
  imageUrl?: string | null;
  category?: string | null;
  tag?: string | null;
  tags?: string[] | null;
  author?: string | null;
  featured?: boolean;
  date?: string;
  viewsCount?: number;
  videoUrls?: string[] | null;
  photoUrls?: string[] | null;
};

const WEB = "https://www.futbolink.net";
const SUCCESS = "Casos de éxito";
const ALL = "Todas";
const CATEGORIES = [ALL, SUCCESS, "Mercado", "Transferencias", "Oportunidades", "Fútbol", "FutboLink", "Internacional"];
const CATEGORY_COLOR: Record<string, string> = {
  [ALL]: "#173f20",
  [SUCCESS]: "#b7791f",
  Mercado: "#347d25",
  Transferencias: "#7c3aed",
  Oportunidades: "#0891b2",
  Fútbol: "#2563eb",
  FutboLink: "#d97706",
  Internacional: "#e11d48",
};
const LABEL_KEY: Record<string, string> = {
  [ALL]: "categoryAll",
  Mercado: "categoryMarket",
  Transferencias: "categoryTransfers",
  Oportunidades: "categoryOpportunities",
  Fútbol: "categoryFootball",
  FutboLink: "categoryFutbolink",
  Internacional: "categoryInternational",
};
const colorOf = (c?: string | null) => CATEGORY_COLOR[c || ALL] || "#347d25";

// "Me interesa" y visitas ya contadas: viven mientras la app está abierta (la web usa el navegador).
const liked = new Set<string>();
const viewed = new Set<string>();

const URL_RE = /(https?:\/\/[^\s)]+)/g;
// Texto de la noticia sin etiquetas HTML, con los links tocables.
const plain = (html?: string | null) =>
  (html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h\d|li|div)>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/gi, "$2 ($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
const oneLine = (s?: string | null) => plain(s).replace(/\s+/g, " ");
const readMin = (n: News) => Math.max(1, Math.ceil(plain(n.description).split(/\s+/).filter(Boolean).length / 200));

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

const useN = () => {
  const { t, i18n } = useTranslation();
  const n = (k: string, o?: Record<string, unknown>) => t(`nws.${k}`, o);
  const label = (c: string) => (LABEL_KEY[c] ? n(LABEL_KEY[c]) : c);
  const date = (d?: string, long = false) =>
    d ? new Date(d).toLocaleDateString(i18n.language, { day: "numeric", month: long ? "long" : "short", year: "numeric" }) : "";
  return { n, label, date, lang: i18n.language };
};

function Chip({ c }: { c: string }) {
  const { label } = useN();
  return (
    <View style={[styles.chipColor, { backgroundColor: colorOf(c) }]}>
      <Text style={styles.chipColorText}>{label(c)}</Text>
    </View>
  );
}

function Views({ v, dark }: { v?: number; dark?: boolean }) {
  const { lang } = useN();
  if (typeof v !== "number") return null;
  return (
    <View style={[styles.views, dark && styles.viewsDark]}>
      <Ionicons name="eye-outline" size={12} color={dark ? COLORS.white : COLORS.muted} />
      <Text style={[styles.viewsText, dark && { color: COLORS.white }]}>{v.toLocaleString(lang)}</Text>
    </View>
  );
}

// ------------------------------------------------------------ tarjetas
function HeroCard({ item, big, isAdmin, onPress }: { item: News; big?: boolean; isAdmin?: boolean; onPress: () => void }) {
  const { date } = useN();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.hero, big ? styles.heroBig : styles.heroSmall, pressed && styles.pressed]}>
      {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: "#1c4a2a" }]} />}
      <LinearGradient colors={["transparent", "rgba(0,0,0,0.82)"]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0.25 }} end={{ x: 0, y: 1 }} />
      <View style={styles.heroTop}>
        {!!item.category && <Chip c={item.category} />}
        {isAdmin && <Views v={item.viewsCount} dark />}
      </View>
      <View style={styles.heroBottom}>
        <Text style={[styles.heroTitle, !big && { fontSize: 17, lineHeight: 22 }]} numberOfLines={big ? 3 : 2}>
          {item.title}
        </Text>
        {big && !!oneLine(item.subtitle) && (
          <Text style={styles.heroSub} numberOfLines={2}>
            {oneLine(item.subtitle)}
          </Text>
        )}
        <Text style={styles.heroMeta}>{[date(item.date), `${readMin(item)} min`].filter(Boolean).join(" · ")}</Text>
      </View>
    </Pressable>
  );
}

function NewsCard({ item, isAdmin, onPress }: { item: News; isAdmin?: boolean; onPress: () => void }) {
  const { date, n } = useN();
  const preview = oneLine(item.subtitle) || oneLine(item.description);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View>
        {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={styles.cardImg} resizeMode="cover" /> : <View style={[styles.cardImg, styles.cardImgEmpty]}><Ionicons name="newspaper-outline" size={30} color={COLORS.subtle} /></View>}
        {!!item.category && (
          <View style={styles.cardChip}>
            <Chip c={item.category} />
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={3}>
          {item.title}
        </Text>
        {!!preview && (
          <Text style={styles.cardSub} numberOfLines={2}>
            {preview}
          </Text>
        )}
        <View style={styles.cardFoot}>
          <Text style={styles.readMore}>{n("readArticle")} →</Text>
          <View style={styles.row}>
            <Text style={styles.meta}>{[date(item.date), `${readMin(item)} min`].filter(Boolean).join(" · ")}</Text>
            {isAdmin && <Views v={item.viewsCount} />}
          </View>
        </View>
      </View>
    </Pressable>
  );
}

// ------------------------------------------------------------ botón "Me interesa"
function InterestButton({ id, on, setOn }: { id: string; on: boolean; setOn: (v: boolean) => void }) {
  const { n } = useN();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      onPress={() => {
        const next = !on;
        next ? liked.add(id) : liked.delete(id);
        setOn(next);
        if (next) {
          haptic.success();
          scale.value = withSequence(withTiming(1.25, { duration: 110 }), withSpring(1, { damping: 7, stiffness: 260 }));
        } else haptic.tap();
      }}
      style={[styles.interest, on && styles.interestOn]}
    >
      <Animated.View style={anim}>
        <Ionicons name={on ? "thumbs-up" : "thumbs-up-outline"} size={18} color={on ? COLORS.white : "#2f641d"} />
      </Animated.View>
      <Text style={[styles.interestText, on && { color: COLORS.white }]}>{on ? n("interested") : n("interest")}</Text>
    </Pressable>
  );
}

function ShareRow({ item, on, setOn }: { item: News; on: boolean; setOn: (v: boolean) => void }) {
  const { n } = useN();
  const url = `${WEB}/news-viewer/${item.id}`;
  const msg = encodeURIComponent(`${item.title}\n\n${url}`);
  const opts: { key: string; icon: any; color: string; go: () => void }[] = [
    { key: "WhatsApp", icon: "logo-whatsapp", color: "#25a244", go: () => Linking.openURL(`https://wa.me/?text=${msg}`) },
    { key: "LinkedIn", icon: "logo-linkedin", color: "#0a66c2", go: () => Linking.openURL(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`) },
    { key: "Facebook", icon: "logo-facebook", color: "#1877f2", go: () => Linking.openURL(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`) },
    { key: "X", icon: "logo-x", color: "#111827", go: () => Linking.openURL(`https://twitter.com/intent/tweet?text=${encodeURIComponent(item.title)}&url=${encodeURIComponent(url)}`) },
    { key: "more", icon: "share-outline", color: COLORS.muted, go: () => Share.share({ message: `${item.title}\n\n${url}`, url }).catch(() => undefined) },
  ];
  return (
    <View style={styles.shareBox}>
      <InterestButton id={item.id} on={on} setOn={setOn} />
      <View style={styles.shareRow}>
        <Text style={styles.shareLabel}>{n("share")}</Text>
        {opts.map((o) => (
          <Pressable key={o.key} accessibilityLabel={o.key} onPress={() => (haptic.tap(), o.go())} style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}>
            <Ionicons name={o.icon} size={18} color={o.color} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// ------------------------------------------------------------ la noticia
function Article({ item, all, isAdmin, onOpen, onBack, onOpenMarket }: { item: News; all: News[]; isAdmin?: boolean; onOpen: (n: News) => void; onBack: () => void; onOpenMarket?: () => void }) {
  const { n, date, lang } = useN();
  const [full, setFull] = useState<News>(item);
  const [viewer, setViewer] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [isLiked, setLiked] = useState(liked.has(item.id));
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    setFull(item);
    setLiked(liked.has(item.id));
    scroll.current?.scrollTo({ y: 0, animated: false });
    fetch(`${API_URL}/News/${item.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.id && setFull((cur) => ({ ...cur, ...d })))
      .catch(() => undefined);
    // Visita: una por noticia mientras la app está abierta; las del admin no suman (como en la web).
    if (!isAdmin && !viewed.has(item.id)) {
      viewed.add(item.id);
      fetch(`${API_URL}/News/${item.id}/view`, { method: "POST" }).catch(() => undefined);
    }
  }, [item.id, isAdmin]);

  const photos = (full.photoUrls ?? []).filter(Boolean);
  const gallery = [full.imageUrl, ...photos].filter(Boolean) as string[];
  const related = useMemo(() => {
    const others = all.filter((x) => x.id !== full.id);
    const same = others.filter((x) => full.category && x.category === full.category);
    return [...same, ...others.filter((x) => !same.includes(x))].slice(0, 3);
  }, [all, full.id, full.category]);

  return (
    <View style={styles.flex}>
      <View style={styles.progressTrack}>
        <View style={[styles.progressBar, { width: `${progress}%` }]} />
      </View>
      <ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => {
          const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
          const max = contentSize.height - layoutMeasurement.height;
          setProgress(max > 0 ? Math.min(100, Math.max(0, (contentOffset.y / max) * 100)) : 0);
        }}
      >
        <Animated.View entering={FadeIn.duration(200)} key={full.id}>
          <Pressable onPress={onBack} hitSlop={8} style={styles.backRow}>
            <Ionicons name="chevron-back" size={18} color={COLORS.primaryDark} />
            <Text style={styles.backText}>{n("allNews")}</Text>
          </Pressable>
          <Text style={[styles.kicker, { color: full.category ? colorOf(full.category) : "#3e7b26" }]}>{full.category || full.tag || n("pageTitle")}</Text>
          <Text style={styles.title}>{full.title}</Text>
          {!!oneLine(full.subtitle) && <Text style={styles.subtitle}>{oneLine(full.subtitle)}</Text>}
          {!!full.imageUrl && (
            <Pressable onPress={() => setViewer(0)}>
              <Image source={{ uri: full.imageUrl }} style={styles.cover} resizeMode="cover" />
            </Pressable>
          )}
          <View style={styles.metaRow}>
            {!!date(full.date, true) && (
              <View style={styles.row}>
                <Ionicons name="calendar-outline" size={14} color={COLORS.muted} />
                <Text style={styles.meta}>{date(full.date, true)}</Text>
              </View>
            )}
            {!!full.author && <Text style={styles.meta}>· {n("by", { name: full.author })}</Text>}
            <Text style={styles.meta}>· {n("minRead", { n: readMin(full) })}</Text>
            {isAdmin && typeof full.viewsCount === "number" && (
              <View style={[styles.row, { marginLeft: "auto" }]}>
                <Ionicons name="eye-outline" size={14} color={COLORS.muted} />
                <Text style={styles.meta}>{n("views", { n: full.viewsCount.toLocaleString(lang) })}</Text>
              </View>
            )}
          </View>
          <ShareRow item={full} on={isLiked} setOn={setLiked} />

          {!!full.tags?.length && (
            <View style={[styles.rowWrap, { marginTop: 16 }]}>
              {full.tags.map((tg, i) => (
                <View key={`${tg}-${i}`} style={styles.tagPill}>
                  <View style={styles.tagDot} />
                  <Text style={styles.tagText}>{tg}</Text>
                </View>
              ))}
            </View>
          )}
          <RichText text={plain(full.description)} />

          {!!full.videoUrls?.length && (
            <>
              <Text style={styles.section}>{n("videos")}</Text>
              <VideoList urls={full.videoUrls} />
            </>
          )}
          {photos.length > 0 && (
            <>
              <Text style={styles.section}>{n("gallery")}</Text>
              <View style={styles.grid}>
                {photos.map((u, i) => (
                  <Pressable key={u + i} onPress={() => setViewer((full.imageUrl ? 1 : 0) + i)} style={styles.thumb}>
                    <Image source={{ uri: u }} style={styles.thumbImg} resizeMode="cover" />
                  </Pressable>
                ))}
              </View>
            </>
          )}

          <View style={{ marginTop: 22 }}>
            <ShareRow item={full} on={isLiked} setOn={setLiked} />
          </View>

          {/* Mercado */}
          <Pressable onPress={onOpenMarket} disabled={!onOpenMarket} style={({ pressed }) => [styles.marketBox, pressed && styles.pressed]}>
            <Text style={styles.kicker}>{n("marketLabel")}</Text>
            <Text style={styles.marketBoxTitle}>{n("marketQ")}</Text>
            <Text style={styles.cardSub}>{n("marketText")}</Text>
            {!!onOpenMarket && <Text style={[styles.readMore, { marginTop: 12, fontSize: 15 }]}>{n("exploreOffers")} →</Text>}
          </Pressable>

          {related.length > 0 && (
            <View style={{ marginTop: 26 }}>
              <Text style={styles.kicker}>{n("keepReading")}</Text>
              <Text style={styles.h2}>{n("moreNews")}</Text>
              {related.map((r) => (
                <Pressable key={r.id} onPress={() => (haptic.tap(), onOpen(r))} style={({ pressed }) => [styles.relRow, pressed && styles.pressed]}>
                  {r.imageUrl ? <Image source={{ uri: r.imageUrl }} style={styles.relImg} resizeMode="cover" /> : <View style={[styles.relImg, styles.cardImgEmpty]} />}
                  <View style={styles.flex}>
                    {!!r.category && <Text style={[styles.relCat, { color: colorOf(r.category) }]}>{r.category}</Text>}
                    <Text style={styles.relTitle} numberOfLines={3}>
                      {r.title}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.endRow}>
            <Pressable onPress={onBack} hitSlop={8}>
              <Text style={styles.readMore}>← {n("allNews")}</Text>
            </Pressable>
            <Text style={styles.brandFoot}>FutboLink News</Text>
          </View>
        </Animated.View>
      </ScrollView>
      <PhotoViewer photos={gallery} index={viewer} onClose={() => setViewer(null)} />
    </View>
  );
}

// ------------------------------------------------------------ listado
export default function NoticiasScreen({ isAdmin, onOpenMarket }: { isAdmin?: boolean; onOpenMarket?: () => void }) {
  const { n, label } = useN();
  const [items, setItems] = useState<News[] | null>(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<News | null>(null);
  const [cat, setCat] = useState(ALL);
  const [query, setQuery] = useState("");
  const listRef = useRef<ScrollViewInstance>(null);

  const load = () => {
    setError(false);
    fetch(`${API_URL}/News`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((list: News[]) => {
        const seen = new Set<string>();
        setItems(
          (Array.isArray(list) ? list : [])
            .filter((x) => x?.id && !seen.has(x.id) && (seen.add(x.id), true))
            .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? ""))),
        );
      })
      .catch(() => {
        setItems([]);
        setError(true);
      });
  };
  useEffect(load, []);

  const news = items ?? [];
  const q = query.trim().toLowerCase();
  const searching = q.length > 0;
  const filtered = useMemo(
    () =>
      news.filter((x) => {
        if (cat !== ALL && x.category !== cat) return false;
        if (q && !`${x.title} ${x.subtitle ?? ""} ${plain(x.description)}`.toLowerCase().includes(q)) return false;
        return true;
      }),
    [news, cat, q],
  );
  const showFeatured = cat === ALL && !searching;
  const featured = useMemo(() => {
    const manual = news.filter((x) => x.featured);
    return (manual.length ? manual : news).slice(0, 3);
  }, [news]);
  const featuredIds = new Set(featured.map((x) => x.id));
  const latest = showFeatured ? filtered.filter((x) => !featuredIds.has(x.id)) : filtered;
  const count = (c: string) => (c === ALL ? news.length : news.filter((x) => x.category === c).length);
  const pick = (c: string) => {
    haptic.select();
    setCat(c);
    listRef.current?.scrollTo({ y: 0, animated: true });
  };
  const reset = () => {
    setCat(ALL);
    setQuery("");
  };

  if (open) return <Article item={open} all={news} isAdmin={isAdmin} onOpen={setOpen} onBack={() => setOpen(null)} onOpenMarket={onOpenMarket} />;

  return (
    <ScrollView ref={listRef} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <Text style={styles.pageSub}>{n("pageSubtitle")}</Text>
      <View style={styles.search}>
        <Ionicons name="search" size={16} color={COLORS.subtle} />
        <TextInput value={query} onChangeText={setQuery} placeholder={n("searchPlaceholder")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} returnKeyType="search" />
        {!!query && (
          <Pressable onPress={() => setQuery("")} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={COLORS.subtle} />
          </Pressable>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsWrap} contentContainerStyle={styles.tabs}>
        {CATEGORIES.map((c) => {
          const on = cat === c;
          const k = count(c);
          if (c === SUCCESS && k === 0 && !on) return null;
          return (
            <Pressable key={c} onPress={() => pick(c)} style={[styles.tab, on && styles.tabOn]}>
              {c === SUCCESS && <Ionicons name="star" size={12} color={on ? "#d97706" : "#9ca3af"} />}
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{label(c)}</Text>
              {k > 0 && (
                <View style={[styles.tabCount, on && styles.tabCountOn]}>
                  <Text style={[styles.tabCountText, on && { color: "#166534" }]}>{k}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      {items === null && <ActivityIndicator style={styles.loader} color={COLORS.primary} />}
      {items !== null && news.length === 0 && (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>{n(error ? "errorLoadingNews" : "noNewsAvailable")}</Text>
          <Text style={styles.cardSub}>{n("tryAgainLater")}</Text>
          {error && (
            <Pressable onPress={load} hitSlop={8} style={{ marginTop: 10 }}>
              <Text style={styles.readMore}>{n("retry")}</Text>
            </Pressable>
          )}
        </View>
      )}

      {news.length > 0 && (
        <>
          {showFeatured && featured[0] && (
            <View>
              <Text style={styles.sectionKicker}>{n("mostFeaturedTitle")}</Text>
              <Animated.View entering={FadeInDown.duration(250)}>
                <HeroCard item={featured[0]} big isAdmin={isAdmin} onPress={() => setOpen(featured[0])} />
              </Animated.View>
              {featured.length > 1 && (
                <View style={styles.heroPair}>
                  {featured.slice(1, 3).map((x, i) => (
                    <Animated.View key={x.id} entering={FadeInDown.delay(60 * (i + 1)).duration(250)} style={styles.flex}>
                      <HeroCard item={x} isAdmin={isAdmin} onPress={() => setOpen(x)} />
                    </Animated.View>
                  ))}
                </View>
              )}
            </View>
          )}

          <View style={[styles.sectionHead, showFeatured && { marginTop: 24 }]}>
            <Text style={[styles.sectionKicker, { marginBottom: 0, flex: 1 }]} numberOfLines={1}>
              {searching ? `“${query.trim()}”` : cat === ALL ? n("latestTitle") : cat === SUCCESS ? SUCCESS : `${n("newsOfCategoryPrefix")} ${label(cat)}`}
            </Text>
            {(cat !== ALL || searching) && (
              <Pressable onPress={reset} hitSlop={8}>
                <Text style={styles.readMore}>{n("viewAll")} →</Text>
              </Pressable>
            )}
          </View>
          {latest.length > 0 ? (
            latest.map((x, i) => (
              <Animated.View key={x.id} entering={FadeInDown.delay(Math.min(i, 8) * 30).duration(220)}>
                <NewsCard item={x} isAdmin={isAdmin} onPress={() => setOpen(x)} />
              </Animated.View>
            ))
          ) : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>{searching ? n("noSearch") : n("noNewsInCategory")}</Text>
              <Pressable onPress={reset} hitSlop={8} style={{ marginTop: 8 }}>
                <Text style={styles.readMore}>{n("viewAllNews")}</Text>
              </Pressable>
            </View>
          )}

          {cat === ALL && !searching && (
            <Pressable onPress={onOpenMarket} disabled={!onOpenMarket} style={({ pressed }) => [styles.pressedWrap, pressed && styles.pressed]}>
              <LinearGradient colors={["#10241a", "#1c4a2a"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
                <Text style={styles.bannerKicker}>{n("marketBannerKicker")}</Text>
                <Text style={styles.bannerTitle}>{n("marketBannerTitle")}</Text>
                <Text style={styles.bannerText}>{n("marketBannerText")}</Text>
                {!!onOpenMarket && (
                  <View style={styles.bannerBtn}>
                    <Text style={styles.bannerBtnText}>{n("exploreMarket")} →</Text>
                  </View>
                )}
              </LinearGradient>
            </Pressable>
          )}

          <View style={styles.footer}>
            <Text style={styles.brandFoot2}>FutboLink News</Text>
            <Text style={[styles.meta, { textAlign: "center", marginTop: 2 }]}>{n("footerTagline")}</Text>
            <View style={[styles.rowWrap, { justifyContent: "center", marginTop: 12 }]}>
              {CATEGORIES.slice(1).map((c) => (
                <Pressable key={c} onPress={() => pick(c)} style={styles.footPill}>
                  <View style={[styles.tagDot, { backgroundColor: colorOf(c) }]} />
                  <Text style={styles.footPillText}>{label(c)}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 5 },
  rowWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  content: { padding: 16, paddingBottom: 48 },
  pressed: { opacity: 0.85 },
  pressedWrap: { marginTop: 22 },
  loader: { marginTop: 30 },
  pageSub: { fontSize: 15, lineHeight: 21, color: COLORS.muted, marginBottom: 12 },
  search: { height: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: "#d5dbd0", backgroundColor: COLORS.white },
  searchInput: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  tabsWrap: { marginHorizontal: -16, marginTop: 10, marginBottom: 16, borderBottomWidth: 1, borderBottomColor: "#d5dbd0" },
  tabs: { paddingHorizontal: 12 },
  tab: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 11, borderBottomWidth: 3, borderBottomColor: "transparent", marginBottom: -1 },
  tabOn: { borderBottomColor: "#3e7b26" },
  tabText: { fontSize: 14, fontWeight: "600", color: "#4b5563" },
  tabTextOn: { fontWeight: "800", color: "#2f641d" },
  tabCount: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 10, backgroundColor: "#f3f4f6" },
  tabCountOn: { backgroundColor: "#dcfce7" },
  tabCountText: { fontSize: 10, fontWeight: "800", color: "#6b7280" },
  sectionKicker: { fontSize: 13, fontWeight: "800", color: "#2f641d", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10 },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  hero: { borderRadius: 22, overflow: "hidden", backgroundColor: "#1c4a2a", justifyContent: "space-between" },
  heroBig: { height: 340 },
  heroSmall: { height: 210 },
  heroPair: { flexDirection: "row", gap: 10, marginTop: 10 },
  heroTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", padding: 12 },
  heroBottom: { padding: 14 },
  heroTitle: { fontSize: 23, lineHeight: 28, fontWeight: "800", color: COLORS.white, letterSpacing: -0.3 },
  heroSub: { fontSize: 14, lineHeight: 19, color: "rgba(255,255,255,0.85)", marginTop: 6 },
  heroMeta: { fontSize: 12, color: "rgba(255,255,255,0.75)", marginTop: 8 },
  chipColor: { alignSelf: "flex-start", paddingHorizontal: 9, paddingVertical: 4, borderRadius: RADIUS.pill },
  chipColorText: { fontSize: 11, fontWeight: "800", color: COLORS.white },
  views: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: RADIUS.pill, backgroundColor: "#f1f4ef" },
  viewsDark: { backgroundColor: "rgba(255,255,255,0.22)" },
  viewsText: { fontSize: 11, fontWeight: "800", color: COLORS.muted },
  card: { borderRadius: 18, backgroundColor: COLORS.white, overflow: "hidden", marginBottom: 14, borderWidth: 1, borderColor: "#e4e8e2", ...SHADOW.card },
  cardImg: { width: "100%", aspectRatio: 16 / 10, backgroundColor: "#eef3ea" },
  cardImgEmpty: { alignItems: "center", justifyContent: "center", backgroundColor: "#eef3ea" },
  cardChip: { position: "absolute", top: 12, left: 12 },
  cardBody: { padding: 14 },
  cardTitle: { fontSize: 17, lineHeight: 23, fontWeight: "800", color: "#10241a" },
  cardSub: { fontSize: 14, lineHeight: 20, color: COLORS.muted, marginTop: 4 },
  cardFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12, gap: 8 },
  readMore: { fontSize: 13, fontWeight: "800", color: "#347d25" },
  meta: { fontSize: 12, color: COLORS.subtle },
  emptyBox: { alignItems: "center", padding: 24, borderRadius: 18, borderWidth: 1, borderStyle: "dashed", borderColor: "#d7e2d9", backgroundColor: COLORS.white },
  emptyTitle: { fontSize: 15, fontWeight: "700", color: "#173f20", textAlign: "center" },
  banner: { borderRadius: 18, padding: 18 },
  bannerKicker: { fontSize: 13, fontWeight: "700", color: "#9bd68a" },
  bannerTitle: { fontSize: 19, lineHeight: 24, fontWeight: "800", color: COLORS.white, marginTop: 4 },
  bannerText: { fontSize: 14, lineHeight: 20, color: "rgba(255,255,255,0.75)", marginTop: 6 },
  bannerBtn: { alignSelf: "flex-start", marginTop: 14, paddingHorizontal: 16, paddingVertical: 9, borderRadius: RADIUS.pill, backgroundColor: COLORS.white },
  bannerBtnText: { fontSize: 14, fontWeight: "800", color: "#10241a" },
  footer: { marginTop: 30, paddingTop: 20, borderTopWidth: 1, borderTopColor: "#dce5de", alignItems: "center" },
  brandFoot2: { fontSize: 14, fontWeight: "800", color: "#10241a" },
  footPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: "#e2e8e3", backgroundColor: COLORS.white },
  footPillText: { fontSize: 10, fontWeight: "800", color: "#6b7280", textTransform: "uppercase", letterSpacing: 0.4 },
  // noticia
  progressTrack: { height: 3, backgroundColor: "transparent" },
  progressBar: { height: 3, backgroundColor: "#3e7b26" },
  backRow: { flexDirection: "row", alignItems: "center", marginBottom: 14 },
  backText: { fontSize: 14, fontWeight: "700", color: COLORS.primaryDark },
  kicker: { fontSize: 14, fontWeight: "700", color: "#3e7b26" },
  title: { fontSize: 27, lineHeight: 32, fontWeight: "800", color: "#10241a", letterSpacing: -0.4, marginTop: 6 },
  subtitle: { fontSize: 17, lineHeight: 24, color: "#5c6b60", marginTop: 10 },
  cover: { width: "100%", aspectRatio: 16 / 10, borderRadius: 14, marginTop: 18, backgroundColor: "#eef3ea" },
  metaRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#e6ebe3" },
  shareBox: { gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#e6ebe3" },
  shareRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  shareLabel: { fontSize: 13, fontWeight: "800", color: "#4b5563", marginRight: 2 },
  shareBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: "#e4e8e2", backgroundColor: COLORS.white, alignItems: "center", justifyContent: "center" },
  interest: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, height: 42, paddingHorizontal: 18, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: "#cfe3c8", backgroundColor: COLORS.white },
  interestOn: { backgroundColor: "#2f641d", borderColor: "#2f641d" },
  interestText: { fontSize: 14, fontWeight: "800", color: "#2f641d" },
  tagPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill, backgroundColor: "#f3faf5" },
  tagDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#347d25" },
  tagText: { fontSize: 12, fontWeight: "700", color: "#2f641d" },
  body: { fontSize: 17, lineHeight: 27, color: "#1f2a22", marginTop: 16 },
  link: { color: COLORS.primaryDark, textDecorationLine: "underline" },
  section: { fontSize: 18, fontWeight: "800", color: "#173f20", marginTop: 24, marginBottom: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  thumb: { width: "48.5%", aspectRatio: 4 / 3, borderRadius: 12, overflow: "hidden" },
  thumbImg: { width: "100%", height: "100%" },
  marketBox: { marginTop: 24, padding: 18, borderRadius: 18, borderWidth: 1, borderColor: "#e4e8e2", backgroundColor: "#f6f8f5" },
  marketBoxTitle: { fontSize: 21, lineHeight: 26, fontWeight: "800", color: "#0b1220", marginTop: 6 },
  h2: { fontSize: 22, fontWeight: "800", color: "#10241a", marginTop: 2, marginBottom: 12 },
  relRow: { flexDirection: "row", gap: 12, alignItems: "center", marginBottom: 14 },
  relImg: { width: 110, aspectRatio: 16 / 10, borderRadius: 12, backgroundColor: "#eef3ea" },
  relCat: { fontSize: 12, fontWeight: "700" },
  relTitle: { fontSize: 15, lineHeight: 20, fontWeight: "800", color: "#10241a", marginTop: 2 },
  endRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 24, paddingTop: 16, borderTopWidth: 1, borderTopColor: "#dfe8e1" },
  brandFoot: { fontSize: 12, fontWeight: "700", color: COLORS.subtle },
});
