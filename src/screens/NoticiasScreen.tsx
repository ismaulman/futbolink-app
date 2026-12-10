import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  ScrollViewInstance,
  Share,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown, FadeInUp, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import PhotoViewer from "../components/PhotoViewer";
import VideoList from "../components/VideoList";
import { API_URL } from "../api";
import { timeAgo } from "../i18n/format";
import { COLORS, FONT, RADIUS, SHADOW } from "../theme";
import { haptic } from "../ui/feedback";
import { track } from "../analytics";

// Noticias de la web (/News) con diseño de app: categorías arriba, destacadas en carrusel,
// feed de publicaciones y la noticia con foto a pantalla completa. Mismos datos y reglas
// que la web: categorías, destacadas, buscador, compartir, "Me interesa", más noticias,
// la visita que suma al abrir y las visitas que solo ve el admin.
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
const LOGO = require("../../assets/futbolink-logo.png");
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
const newsUrl = (id: string) => `${WEB}/news-viewer/${id}`;
const shareNews = (n: News) => Share.share({ message: `${n.title}\n\n${newsUrl(n.id)}`, url: newsUrl(n.id) }).catch(() => undefined);
const whatsapp = (n: News) => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(`${n.title}\n\n${newsUrl(n.id)}`)}`).catch(() => undefined);

function RichText({ text }: { text: string }) {
  return (
    <Text style={styles.body}>
      {text.split(URL_RE).map((p, i) =>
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
  const ago = (d?: string) => (d ? timeAgo(t, Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 36e5))) : "");
  const date = (d?: string) => (d ? new Date(d).toLocaleDateString(i18n.language, { day: "numeric", month: "long", year: "numeric" }) : "");
  return { n, label, ago, date, lang: i18n.language };
};

// Botón "Me interesa" con rebote.
function LikeButton({ on, onToggle, compact }: { on: boolean; onToggle: () => void; compact?: boolean }) {
  const { n } = useN();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      hitSlop={6}
      onPress={() => {
        if (!on) {
          haptic.success();
          scale.value = withSequence(withTiming(1.35, { duration: 110 }), withSpring(1, { damping: 6, stiffness: 260 }));
        } else haptic.tap();
        onToggle();
      }}
      style={compact ? styles.action : [styles.likePill, on && styles.likePillOn]}
    >
      <Animated.View style={anim}>
        <Ionicons name={on ? "thumbs-up" : "thumbs-up-outline"} size={compact ? 21 : 19} color={compact ? (on ? COLORS.primaryDark : COLORS.ink) : on ? COLORS.white : COLORS.primaryDark} />
      </Animated.View>
      <Text style={compact ? [styles.actionText, on && { color: COLORS.primaryDark }] : [styles.likePillText, on && { color: COLORS.white }]}>{on ? n("interested") : n("interest")}</Text>
    </Pressable>
  );
}

function Views({ v, light }: { v?: number; light?: boolean }) {
  const { lang } = useN();
  if (typeof v !== "number") return null;
  return (
    <View style={[styles.views, light && styles.viewsLight]}>
      <Ionicons name="eye-outline" size={13} color={light ? COLORS.white : COLORS.muted} />
      <Text style={[styles.viewsText, light && { color: COLORS.white }]}>{v.toLocaleString(lang)}</Text>
    </View>
  );
}

// ------------------------------------------------------------ publicación del feed
function Post({ item, isAdmin, onOpen }: { item: News; isAdmin?: boolean; onOpen: () => void }) {
  const { n, label, ago } = useN();
  const [on, setOn] = useState(liked.has(item.id));
  const preview = oneLine(item.subtitle) || oneLine(item.description);
  return (
    <View style={styles.post}>
      <View style={styles.postHead}>
        <View style={styles.avatar}>
          <Image source={LOGO} style={styles.avatarLogo} resizeMode="contain" />
        </View>
        <View style={styles.flex}>
          <Text style={styles.postAuthor}>FutboLink News</Text>
          <Text style={styles.postMeta} numberOfLines={1}>
            {!!item.category && <Text style={{ color: colorOf(item.category), fontWeight: "700" }}>{label(item.category)}</Text>}
            {item.category ? " · " : ""}
            {ago(item.date)} · {n("minShort", { n: readMin(item) })}
          </Text>
        </View>
        {isAdmin && <Views v={item.viewsCount} />}
      </View>
      <Pressable onPress={onOpen}>
        <Text style={styles.postTitle}>{item.title}</Text>
        {!!preview && (
          <Text style={styles.postText} numberOfLines={2}>
            {preview}
          </Text>
        )}
      </Pressable>
      {!!item.imageUrl && (
        <Pressable onPress={onOpen} style={({ pressed }) => pressed && styles.pressed}>
          <Image source={{ uri: item.imageUrl }} style={styles.postImg} resizeMode="cover" />
        </Pressable>
      )}
      <View style={styles.actions}>
        <LikeButton
          compact
          on={on}
          onToggle={() => {
            const next = !on;
            next ? liked.add(item.id) : liked.delete(item.id);
            setOn(next);
          }}
        />
        <Pressable hitSlop={6} onPress={() => (haptic.tap(), shareNews(item))} style={styles.action}>
          <Ionicons name="paper-plane-outline" size={20} color={COLORS.ink} />
          <Text style={styles.actionText}>{n("share")}</Text>
        </Pressable>
        <Pressable hitSlop={6} onPress={onOpen} style={[styles.action, { marginLeft: "auto" }]}>
          <Text style={[styles.actionText, { color: COLORS.primaryDark }]}>{n("readArticle")}</Text>
          <Ionicons name="chevron-forward" size={16} color={COLORS.primaryDark} />
        </Pressable>
      </View>
    </View>
  );
}

// ------------------------------------------------------------ destacadas (carrusel)
function Featured({ items, isAdmin, onOpen }: { items: News[]; isAdmin?: boolean; onOpen: (n: News) => void }) {
  const { label, ago } = useN();
  const { width } = useWindowDimensions();
  const w = width - 40;
  const [page, setPage] = useState(0);
  return (
    <View>
      <ScrollView
        horizontal
        decelerationRate="fast"
        snapToInterval={w + 10}
        snapToAlignment="start"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}
        onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / (w + 10)))}
        scrollEventThrottle={32}
      >
        {items.map((x) => (
          <Pressable key={x.id} onPress={() => (haptic.tap(), onOpen(x))} style={({ pressed }) => [styles.feat, { width: w }, pressed && styles.pressed]}>
            {x.imageUrl ? <Image source={{ uri: x.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <LinearGradient colors={["#1c4a2a", "#10241a"]} style={StyleSheet.absoluteFill} />}
            <LinearGradient colors={["rgba(0,0,0,0.05)", "rgba(0,0,0,0.85)"]} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0.3 }} end={{ x: 0, y: 1 }} />
            <View style={styles.featTop}>
              {!!x.category && (
                <View style={[styles.featChip, { backgroundColor: colorOf(x.category) }]}>
                  <Text style={styles.featChipText}>{label(x.category)}</Text>
                </View>
              )}
              {isAdmin && <Views v={x.viewsCount} light />}
            </View>
            <View style={styles.featBottom}>
              <Text style={styles.featTitle} numberOfLines={3}>
                {x.title}
              </Text>
              <Text style={styles.featMeta}>
                {ago(x.date)} · {readMin(x)} min
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      {items.length > 1 && (
        <View style={styles.dots}>
          {items.map((x, i) => (
            <View key={x.id} style={[styles.dot, i === page && styles.dotOn]} />
          ))}
        </View>
      )}
    </View>
  );
}

function MarketCard({ onPress }: { onPress?: () => void }) {
  const { n } = useN();
  if (!onPress) return null;
  return (
    <Pressable onPress={() => (haptic.tap(), onPress())} style={({ pressed }) => [styles.marketWrap, pressed && styles.pressed]}>
      <LinearGradient colors={["#10241a", "#1c4a2a"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.market}>
        <View style={styles.marketIcon}>
          <Ionicons name="briefcase" size={20} color="#9bd68a" />
        </View>
        <View style={styles.flex}>
          <Text style={styles.marketKicker}>{n("marketBannerKicker")}</Text>
          <Text style={styles.marketTitle}>{n("marketBannerTitle")}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={COLORS.white} />
      </LinearGradient>
    </Pressable>
  );
}

// ------------------------------------------------------------ la noticia
function Article({ item, all, isAdmin, onOpen, onBack, onOpenMarket }: { item: News; all: News[]; isAdmin?: boolean; onOpen: (n: News) => void; onBack: () => void; onOpenMarket?: () => void }) {
  const { n, label, date, lang } = useN();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [full, setFull] = useState<News>(item);
  const [viewer, setViewer] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [solid, setSolid] = useState(false);
  const [on, setOn] = useState(liked.has(item.id));
  const scroll = useRef<ScrollViewInstance>(null);
  const heroH = full.imageUrl ? Math.round(width * 0.78) : 0;

  useEffect(() => {
    setFull(item);
    setOn(liked.has(item.id));
    setSolid(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
    fetch(`${API_URL}/News/${item.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.id && setFull((cur) => ({ ...cur, ...d })))
      .catch(() => undefined);
    track("news_opened", { category: item.category ?? "" });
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
    return [...same, ...others.filter((x) => !same.includes(x))].slice(0, 6);
  }, [all, full.id, full.category]);
  const toggle = () => {
    const next = !on;
    next ? liked.add(full.id) : liked.delete(full.id);
    setOn(next);
  };
  const dark = !solid && !!full.imageUrl;

  return (
    <View style={styles.flex}>
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        contentContainerStyle={{ paddingBottom: 110 }}
        onScroll={(e) => {
          const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
          const max = contentSize.height - layoutMeasurement.height;
          setProgress(max > 0 ? Math.min(100, Math.max(0, (contentOffset.y / max) * 100)) : 0);
          setSolid(contentOffset.y > heroH - 70);
        }}
      >
        {full.imageUrl ? (
          <Pressable onPress={() => setViewer(0)}>
            <Image source={{ uri: full.imageUrl }} style={{ width, height: heroH, backgroundColor: "#1c4a2a" }} resizeMode="cover" />
            <LinearGradient colors={["rgba(0,0,0,0.45)", "transparent"]} style={[StyleSheet.absoluteFill, { height: 120 }]} />
          </Pressable>
        ) : (
          <View style={{ height: 56 }} />
        )}
        <Animated.View entering={FadeInUp.duration(260)} key={full.id} style={[styles.sheet, !full.imageUrl && { marginTop: 0 }]}>
          {!!full.category && (
            <View style={[styles.catPill, { backgroundColor: colorOf(full.category) + "1A" }]}>
              <View style={[styles.catDot, { backgroundColor: colorOf(full.category) }]} />
              <Text style={[styles.catPillText, { color: colorOf(full.category) }]}>{label(full.category)}</Text>
            </View>
          )}
          <Text style={styles.title}>{full.title}</Text>
          {!!oneLine(full.subtitle) && <Text style={styles.subtitle}>{oneLine(full.subtitle)}</Text>}

          <View style={styles.byline}>
            <View style={styles.avatar}>
              <Image source={LOGO} style={styles.avatarLogo} resizeMode="contain" />
            </View>
            <View style={styles.flex}>
              <Text style={styles.postAuthor}>{full.author || "FutboLink News"}</Text>
              <Text style={styles.postMeta}>
                {date(full.date)} · {n("minRead", { n: readMin(full) })}
              </Text>
            </View>
            {isAdmin && typeof full.viewsCount === "number" && (
              <View style={styles.views}>
                <Ionicons name="eye-outline" size={13} color={COLORS.muted} />
                <Text style={styles.viewsText}>{n("views", { n: full.viewsCount.toLocaleString(lang) })}</Text>
              </View>
            )}
          </View>

          {!!full.tags?.length && (
            <View style={styles.tagsRow}>
              {full.tags.map((tg, i) => (
                <Text key={`${tg}-${i}`} style={styles.hashtag}>
                  #{tg.replace(/\s+/g, "")}
                </Text>
              ))}
            </View>
          )}

          <RichText text={plain(full.description)} />

          {!!full.videoUrls?.length && (
            <View style={{ marginTop: 22 }}>
              <Text style={styles.blockTitle}>{n("videos")}</Text>
              <VideoList urls={full.videoUrls} />
            </View>
          )}
        </Animated.View>

        {photos.length > 0 && (
          <View style={{ marginTop: 8 }}>
            <Text style={[styles.blockTitle, { paddingHorizontal: 20 }]}>{n("gallery")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
              {photos.map((u, i) => (
                <Pressable key={u + i} onPress={() => setViewer((full.imageUrl ? 1 : 0) + i)}>
                  <Image source={{ uri: u }} style={styles.galleryImg} resizeMode="cover" />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        <View style={{ paddingHorizontal: 4, marginTop: 18 }}>
          <MarketCard onPress={onOpenMarket} />
        </View>

        {related.length > 0 && (
          <View style={{ marginTop: 22 }}>
            <Text style={[styles.blockTitle, { paddingHorizontal: 20 }]}>{n("moreNews")}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
              {related.map((r) => (
                <Pressable key={r.id} onPress={() => (haptic.tap(), onOpen(r))} style={({ pressed }) => [styles.rel, pressed && styles.pressed]}>
                  {r.imageUrl ? (
                    <Image source={{ uri: r.imageUrl }} style={styles.relImg} resizeMode="cover" />
                  ) : (
                    <View style={[styles.relImg, styles.relImgEmpty]}>
                      <Ionicons name="newspaper-outline" size={26} color={COLORS.subtle} />
                    </View>
                  )}
                  {!!r.category && <Text style={[styles.relCat, { color: colorOf(r.category) }]}>{label(r.category)}</Text>}
                  <Text style={styles.relTitle} numberOfLines={3}>
                    {r.title}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
      </ScrollView>

      {/* barra de arriba: flota sobre la foto y se vuelve blanca al bajar */}
      <View style={[styles.topBar, !dark && styles.topBarSolid]}>
        <Pressable onPress={onBack} hitSlop={8} style={[styles.roundBtn, !dark && styles.roundBtnSolid]}>
          <Ionicons name="chevron-back" size={22} color={dark ? COLORS.white : COLORS.ink} />
        </Pressable>
        {!dark ? (
          <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)} style={styles.flex}>
            <Text style={styles.topTitle} numberOfLines={1}>
              {full.title}
            </Text>
          </Animated.View>
        ) : (
          <View style={styles.flex} />
        )}
        <Pressable onPress={() => (haptic.tap(), shareNews(full))} hitSlop={8} style={[styles.roundBtn, !dark && styles.roundBtnSolid]}>
          <Ionicons name="share-outline" size={20} color={dark ? COLORS.white : COLORS.ink} />
        </Pressable>
        <View style={[styles.progress, { width: `${progress}%` }]} />
      </View>

      {/* barra de abajo, siempre a mano */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <LikeButton on={on} onToggle={toggle} />
        <Pressable onPress={() => (haptic.tap(), whatsapp(full))} style={styles.circle} accessibilityLabel="WhatsApp">
          <Ionicons name="logo-whatsapp" size={20} color="#25a244" />
        </Pressable>
        <Pressable
          onPress={() => (haptic.tap(), Linking.openURL(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(newsUrl(full.id))}`))}
          style={styles.circle}
          accessibilityLabel="LinkedIn"
        >
          <Ionicons name="logo-linkedin" size={20} color="#0a66c2" />
        </Pressable>
        <Pressable onPress={() => (haptic.tap(), shareNews(full))} style={styles.circle} accessibilityLabel={n("share")}>
          <Ionicons name="paper-plane-outline" size={19} color={COLORS.ink} />
        </Pressable>
      </View>

      <PhotoViewer photos={gallery} index={viewer} onClose={() => setViewer(null)} />
    </View>
  );
}

// ------------------------------------------------------------ pantalla
export default function NoticiasScreen({ isAdmin, onOpenMarket, onBack, onReadingChange }: { isAdmin?: boolean; onOpenMarket?: () => void; onBack?: () => void; onReadingChange?: (reading: boolean) => void }) {
  const { n, label } = useN();
  const [items, setItems] = useState<News[] | null>(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<News | null>(null);
  const [cat, setCat] = useState(ALL);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const listRef = useRef<ScrollViewInstance>(null);

  const load = () =>
    fetch(`${API_URL}/News`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((list: News[]) => {
        const seen = new Set<string>();
        setError(false);
        setItems(
          (Array.isArray(list) ? list : [])
            .filter((x) => x?.id && !seen.has(x.id) && (seen.add(x.id), true))
            .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? ""))),
        );
      })
      .catch(() => {
        setItems((cur) => cur ?? []);
        setError(true);
      });
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    onReadingChange?.(!!open);
  }, [open]);
  useEffect(() => () => onReadingChange?.(false), []);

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
  const feed = showFeatured ? filtered.filter((x) => !featuredIds.has(x.id)) : filtered;
  const count = (c: string) => (c === ALL ? news.length : news.filter((x) => x.category === c).length);
  const pick = (c: string) => {
    haptic.select();
    setCat(c);
    listRef.current?.scrollTo({ y: 0, animated: true });
  };

  if (open) return <Article item={open} all={news} isAdmin={isAdmin} onOpen={setOpen} onBack={() => setOpen(null)} onOpenMarket={onOpenMarket} />;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        {!!onBack && (
          <Pressable onPress={onBack} hitSlop={8} style={styles.headerBtn}>
            <Ionicons name="chevron-back" size={24} color={COLORS.ink} />
          </Pressable>
        )}
        <Text style={styles.headerTitle}>{n("pageTitle")}</Text>
        <Pressable
          onPress={() => {
            haptic.tap();
            if (searchOpen) setQuery("");
            setSearchOpen(!searchOpen);
          }}
          hitSlop={8}
          style={[styles.headerBtn, { marginLeft: "auto" }]}
        >
          <Ionicons name={searchOpen ? "close" : "search"} size={22} color={COLORS.ink} />
        </Pressable>
      </View>
      {searchOpen && (
        <Animated.View entering={FadeInDown.duration(180)} style={styles.searchWrap}>
          <View style={styles.search}>
            <Ionicons name="search" size={16} color={COLORS.subtle} />
            <TextInput autoFocus value={query} onChangeText={setQuery} placeholder={n("searchPlaceholder")} placeholderTextColor={COLORS.subtle} style={styles.searchInput} returnKeyType="search" />
          </View>
        </Animated.View>
      )}

      <View style={styles.chipsBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {CATEGORIES.map((c) => {
            const on = cat === c;
            const k = count(c);
            if (c !== ALL && k === 0 && !on) return null;
            return (
              <Pressable key={c} onPress={() => pick(c)} style={[styles.chip, on && { backgroundColor: c === ALL ? COLORS.ink : colorOf(c), borderColor: "transparent" }]}>
                {c === SUCCESS ? <Ionicons name="star" size={12} color={on ? COLORS.white : "#d97706"} /> : c !== ALL && <View style={[styles.catDot, { backgroundColor: on ? COLORS.white : colorOf(c) }]} />}
                <Text style={[styles.chipText, on && { color: COLORS.white }]}>{label(c)}</Text>
                {k > 0 && <Text style={[styles.chipCount, on && { color: "rgba(255,255,255,0.8)" }]}>{k}</Text>}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        ref={listRef}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        {items === null && <ActivityIndicator style={{ marginTop: 40 }} color={COLORS.primary} />}
        {items !== null && news.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name="newspaper-outline" size={40} color={COLORS.subtle} />
            <Text style={styles.emptyTitle}>{n(error ? "errorLoadingNews" : "noNewsAvailable")}</Text>
            <Text style={styles.emptyText}>{n("tryAgainLater")}</Text>
            {error && (
              <Pressable onPress={load} hitSlop={8} style={{ marginTop: 10 }}>
                <Text style={styles.linkStrong}>{n("retry")}</Text>
              </Pressable>
            )}
          </View>
        )}

        {news.length > 0 && showFeatured && featured.length > 0 && (
          <View style={{ paddingTop: 12, paddingBottom: 4 }}>
            <Featured items={featured} isAdmin={isAdmin} onOpen={setOpen} />
          </View>
        )}

        {news.length > 0 && (searching || cat !== ALL) && (
          <View style={styles.filterRow}>
            <Text style={styles.filterText} numberOfLines={1}>
              {searching ? `“${query.trim()}”` : cat === SUCCESS ? SUCCESS : `${n("newsOfCategoryPrefix")} ${label(cat)}`} · {feed.length}
            </Text>
            <Pressable onPress={() => (setCat(ALL), setQuery(""))} hitSlop={8}>
              <Text style={styles.linkStrong}>{n("viewAll")}</Text>
            </Pressable>
          </View>
        )}

        {news.length > 0 && feed.length === 0 && (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{searching ? n("noSearch") : n("noNewsInCategory")}</Text>
          </View>
        )}

        {feed.map((x, i) => (
          <View key={x.id}>
            <Animated.View entering={FadeInDown.delay(Math.min(i, 6) * 40).duration(240)}>
              <Post item={x} isAdmin={isAdmin} onOpen={() => (haptic.tap(), setOpen(x))} />
            </Animated.View>
            {i === 2 && showFeatured && <MarketCard onPress={onOpenMarket} />}
          </View>
        ))}
        {feed.length > 0 && feed.length < 3 && showFeatured && <MarketCard onPress={onOpenMarket} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F3F4F1" },
  flex: { flex: 1 },
  pressed: { opacity: 0.88 },
  header: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 4, backgroundColor: COLORS.white },
  headerBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 28, fontWeight: "800", color: COLORS.ink, letterSpacing: -0.6, marginLeft: 4 },
  searchWrap: { paddingHorizontal: 16, paddingBottom: 8, backgroundColor: COLORS.white },
  search: { height: 42, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface },
  searchInput: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 15, color: COLORS.ink, padding: 0 },
  chipsBar: { backgroundColor: COLORS.white, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 13, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  chipText: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  chipCount: { fontSize: 12, fontWeight: "600", color: COLORS.subtle },
  catDot: { width: 7, height: 7, borderRadius: 4 },
  // destacadas
  feat: { height: 300, borderRadius: 22, overflow: "hidden", justifyContent: "space-between", backgroundColor: "#1c4a2a" },
  featTop: { flexDirection: "row", justifyContent: "space-between", padding: 14 },
  featChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill },
  featChipText: { fontSize: 12, fontWeight: "800", color: COLORS.white },
  featBottom: { padding: 18 },
  featTitle: { fontSize: 23, lineHeight: 28, fontWeight: "800", color: COLORS.white, letterSpacing: -0.3 },
  featMeta: { fontSize: 13, color: "rgba(255,255,255,0.8)", marginTop: 8 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 10, marginBottom: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#cfd6cc" },
  dotOn: { width: 18, backgroundColor: COLORS.primary },
  // feed
  post: { backgroundColor: COLORS.white, marginTop: 8, paddingTop: 14 },
  postHead: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  avatarLogo: { width: 22, height: 24 },
  postAuthor: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  postMeta: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  postTitle: { fontSize: 17, lineHeight: 23, fontWeight: "800", color: "#10241a", paddingHorizontal: 16, marginTop: 12 },
  postText: { fontSize: 15, lineHeight: 21, color: "#3f4a42", paddingHorizontal: 16, marginTop: 4 },
  postImg: { width: "100%", aspectRatio: 1.25, marginTop: 12, backgroundColor: "#eef3ea" },
  actions: { flexDirection: "row", alignItems: "center", gap: 18, paddingHorizontal: 16, paddingVertical: 12 },
  action: { flexDirection: "row", alignItems: "center", gap: 6 },
  actionText: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  views: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.pill, backgroundColor: COLORS.surface },
  viewsLight: { backgroundColor: "rgba(0,0,0,0.35)" },
  viewsText: { fontSize: 12, fontWeight: "700", color: COLORS.muted },
  marketWrap: { marginHorizontal: 12, marginTop: 8 },
  market: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 18 },
  marketIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: "rgba(155,214,138,0.15)", alignItems: "center", justifyContent: "center" },
  marketKicker: { fontSize: 12, fontWeight: "700", color: "#9bd68a" },
  marketTitle: { fontSize: 15, lineHeight: 20, fontWeight: "800", color: COLORS.white, marginTop: 2 },
  filterRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 12 },
  filterText: { flex: 1, fontSize: 14, fontWeight: "700", color: COLORS.muted },
  linkStrong: { fontSize: 14, fontWeight: "800", color: COLORS.primaryDark },
  empty: { alignItems: "center", gap: 6, padding: 30 },
  emptyTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink, textAlign: "center" },
  emptyText: { fontSize: 14, color: COLORS.muted, textAlign: "center" },
  // noticia
  sheet: { marginTop: -24, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: COLORS.white, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 10 },
  catPill: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill },
  catPillText: { fontSize: 12, fontWeight: "800" },
  title: { fontSize: 27, lineHeight: 33, fontWeight: "800", color: "#10241a", letterSpacing: -0.5, marginTop: 12 },
  subtitle: { fontSize: 17, lineHeight: 24, color: "#5c6b60", marginTop: 10 },
  byline: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 18, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  hashtag: { fontSize: 14, fontWeight: "700", color: COLORS.primaryDark },
  body: { fontSize: 17, lineHeight: 28, color: "#1f2a22", marginTop: 16 },
  link: { color: COLORS.primaryDark, textDecorationLine: "underline" },
  blockTitle: { fontSize: 19, fontWeight: "800", color: COLORS.ink, marginBottom: 12 },
  galleryImg: { width: 220, height: 160, borderRadius: 14, backgroundColor: "#eef3ea" },
  rel: { width: 200 },
  relImg: { width: 200, height: 125, borderRadius: 14, backgroundColor: "#eef3ea" },
  relImgEmpty: { alignItems: "center", justifyContent: "center" },
  relCat: { fontSize: 12, fontWeight: "800", marginTop: 8 },
  relTitle: { fontSize: 15, lineHeight: 20, fontWeight: "800", color: "#10241a", marginTop: 2 },
  topBar: { position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  topBarSolid: { backgroundColor: COLORS.white, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  topTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  roundBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(0,0,0,0.35)", alignItems: "center", justifyContent: "center" },
  roundBtnSolid: { backgroundColor: COLORS.surface },
  progress: { position: "absolute", left: 0, bottom: 0, height: 3, backgroundColor: COLORS.primary },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 10, backgroundColor: COLORS.white, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, ...SHADOW.card },
  likePill: { flex: 1, height: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: RADIUS.pill, borderWidth: 1.5, borderColor: "#cfe3c8", backgroundColor: COLORS.white },
  likePillOn: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
  likePillText: { fontSize: 15, fontWeight: "800", color: COLORS.primaryDark },
  circle: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center" },
});
