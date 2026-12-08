import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Image, Linking, Modal, Platform, Pressable, StatusBar, StyleSheet, View } from "react-native";
import * as ScreenOrientation from "expo-screen-orientation";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useTranslation } from "react-i18next";
import { parseVideo } from "../video";
import { COLORS, RADIUS } from "../theme";

type Props = { urls: string[]; onRemove?: (url: string) => void };

// Reproductor a pantalla completa dentro de la app: se puede girar el teléfono.
export function VideoPlayerModal({ id, onClose }: { id: string | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!id || Platform.OS === "web") return;
    ScreenOrientation.unlockAsync().catch(() => {});
    return () => {
      ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
    };
  }, [id]);
  return (
    <Modal visible={!!id} animationType="fade" supportedOrientations={["portrait", "landscape"]} onRequestClose={onClose}>
      <StatusBar hidden />
      <View style={styles.modal}>
        {!!id && (
          <WebView
            source={{ uri: `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1&fs=1` }}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            allowsFullscreenVideo
            javaScriptEnabled
            style={styles.web}
          />
        )}
        <Pressable onPress={onClose} hitSlop={12} style={[styles.close, { top: insets.top + 8 }]}>
          <Ionicons name="close" size={26} color="#fff" />
        </Pressable>
      </View>
    </Modal>
  );
}

// Videos del perfil: miniatura de YouTube con botón de play; al tocar se reproduce acá mismo.
export default function VideoList({ urls, onRemove }: Props) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState<string | null>(null);
  return (
    <View style={styles.list}>
      {urls.map((raw) => {
        const video = parseVideo(raw);
        if (!video) return null;
        return (
          <View key={raw} style={styles.item}>
            <Pressable
              onPress={() => (Platform.OS === "web" ? Linking.openURL(video.url) : setPlaying(video.id))}
              accessibilityLabel={t("video.watch")}
              style={styles.thumbBox}
            >
              <Image source={{ uri: video.thumbnail }} style={styles.thumb} resizeMode="cover" />
              <View style={styles.play}>
                <Ionicons name="play" size={22} color={COLORS.white} />
              </View>
            </Pressable>
            {onRemove && (
              <Pressable
                onPress={() => onRemove(raw)}
                hitSlop={8}
                accessibilityLabel={t("video.remove")}
                style={styles.remove}
              >
                <Ionicons name="close-circle" size={24} color={COLORS.ink} />
              </Pressable>
            )}
          </View>
        );
      })}
      <VideoPlayerModal id={playing} onClose={() => setPlaying(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  item: { position: "relative" },
  thumbBox: {
    aspectRatio: 16 / 9,
    borderRadius: RADIUS.md,
    overflow: "hidden",
    backgroundColor: COLORS.divider,
    alignItems: "center",
    justifyContent: "center",
  },
  thumb: { ...StyleSheet.absoluteFill },
  modal: { flex: 1, backgroundColor: "#000", justifyContent: "center" },
  web: { flex: 1, backgroundColor: "#000" },
  close: { position: "absolute", left: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  play: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  remove: { position: "absolute", top: 6, right: 6, backgroundColor: COLORS.white, borderRadius: RADIUS.pill },
});
