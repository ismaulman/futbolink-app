// Mapa de búsquedas, como el de la web: un punto verde por país con la cantidad de búsquedas
// adentro. Al tocar un país se ven sus búsquedas abajo y se abre la que elijas.
// El mapa es Leaflet + OpenStreetMap (lo mismo que la web) dentro de la app.
import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { FlatList, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useTranslation } from "react-i18next";
import { Offer } from "../data";
import { tc } from "../i18n";
import { coordsOf } from "../mapCoords";
import { COLORS, RADIUS } from "../theme";
import { haptic } from "../ui/feedback";
import Text from "./AppText";
import Flag from "./Flag";
import { OfferLogo } from "./OfferCard";

type Group = { country: string; lat: number; lng: number; offers: Offer[] };

const mapHtml = (groups: Group[]) => `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;background:#eef2ee}.leaflet-control-attribution{font-size:9px}</style></head>
<body><div id="m"></div><script>
var groups=${JSON.stringify(groups.map((g) => ({ c: g.country, lat: g.lat, lng: g.lng, n: g.offers.length })))};
var map=L.map('m',{zoomControl:false,worldCopyJump:true}).setView([25,5],2);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap',maxZoom:8}).addTo(map);
groups.forEach(function(g){
  var s=g.n>=100?52:g.n>=10?46:40;
  var icon=L.divIcon({className:'',iconSize:[s,s],iconAnchor:[s/2,s/2],
    html:'<div style="width:'+s+'px;height:'+s+'px;border-radius:50%;background:#3e7b26;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;color:#fff;font:800 14px Arial,sans-serif">'+g.n+'</div>'});
  L.marker([g.lat,g.lng],{icon:icon}).addTo(map).on('click',function(){
    map.flyTo([g.lat,g.lng],4,{duration:.6});
    window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(g.c);
  });
});
if(groups.length){var b=L.latLngBounds(groups.map(function(g){return [g.lat,g.lng]}));map.fitBounds(b,{padding:[40,40],maxZoom:4});}
</script></body></html>`;

export default function OffersMap({ open, offers, onClose, onOpenOffer }: { open: boolean; offers: Offer[]; onClose: () => void; onOpenOffer: (o: Offer) => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState<string | null>(null);

  const groups = useMemo(() => {
    const by = new Map<string, Group>();
    for (const o of offers) {
      const c = coordsOf(o.country);
      if (!c) continue;
      const g = by.get(o.country) ?? { country: o.country, lat: c[0], lng: c[1], offers: [] };
      g.offers.push(o);
      by.set(o.country, g);
    }
    return [...by.values()].sort((a, b) => b.offers.length - a.offers.length);
  }, [offers]);
  const html = useMemo(() => mapHtml(groups), [groups]);
  const sel = groups.find((g) => g.country === picked) ?? null;

  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <View style={styles.head}>
          <Pressable onPress={onClose} hitSlop={10} style={styles.headBtn} accessibilityLabel={t("common.close")}>
            <Ionicons name="close" size={24} color={COLORS.ink} />
          </Pressable>
          <Text style={styles.title}>{t("map.title")}</Text>
          <View style={styles.headBtn} />
        </View>

        {Platform.OS === "web" ? (
          // La versión web de la app (solo para pruebas) no tiene mapa: se ve la lista de países.
          <FlatList
            data={groups}
            keyExtractor={(g) => g.country}
            contentContainerStyle={{ padding: 16, gap: 8 }}
            renderItem={({ item }) => (
              <Pressable onPress={() => setPicked(item.country)} style={styles.countryRow}>
                <Flag country={item.country} size={18} />
                <Text style={styles.countryName}>{tc(item.country)}</Text>
                <View style={styles.count}>
                  <Text style={styles.countText}>{item.offers.length}</Text>
                </View>
              </Pressable>
            )}
          />
        ) : (
          <WebView
            source={{ html, baseUrl: "https://futbolink.net" }}
            originWhitelist={["*"]}
            onMessage={(e) => {
              haptic.select();
              setPicked(e.nativeEvent.data);
            }}
            style={{ flex: 1 }}
          />
        )}

        {!sel && <Text style={[styles.hint, { bottom: insets.bottom + 16 }]}>{t("map.hint", { n: offers.length })}</Text>}

        {!!sel && (
          <Animated.View entering={FadeInDown.duration(220)} style={[styles.panel, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <View style={styles.panelHead}>
              <Flag country={sel.country} size={18} />
              <Text style={styles.panelTitle}>{tc(sel.country)}</Text>
              <Text style={styles.panelCount}>{t("map.count", { count: sel.offers.length })}</Text>
              <Pressable onPress={() => setPicked(null)} hitSlop={10}>
                <Ionicons name="close" size={20} color={COLORS.muted} />
              </Pressable>
            </View>
            <FlatList
              data={sel.offers}
              keyExtractor={(o) => o.id}
              style={{ maxHeight: 280 }}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => {
                    haptic.tap();
                    onClose();
                    onOpenOffer(item);
                  }}
                  style={({ pressed }) => [styles.offerRow, pressed && { opacity: 0.6 }]}
                >
                  <OfferLogo offer={item} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.offerTitle} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text style={styles.offerMeta} numberOfLines={1}>
                      {[item.region, tc(item.category)].filter(Boolean).join(" · ")}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.subtle} />
                </Pressable>
              )}
            />
          </Animated.View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.white },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, height: 50 },
  headBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 17, fontWeight: "800", color: COLORS.ink },
  hint: { position: "absolute", alignSelf: "center", fontSize: 13, fontWeight: "600", color: COLORS.ink, backgroundColor: COLORS.white, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, overflow: "hidden" },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 14, borderTopWidth: 1, borderColor: COLORS.border },
  panelHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  panelTitle: { fontSize: 17, fontWeight: "800", color: COLORS.ink },
  panelCount: { flex: 1, fontSize: 13, color: COLORS.muted },
  offerRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border },
  offerTitle: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  offerMeta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  countryRow: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border },
  countryName: { flex: 1, fontSize: 15, fontWeight: "600", color: COLORS.ink },
  count: { minWidth: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.brand, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  countText: { fontSize: 13, fontWeight: "800", color: COLORS.white },
});
