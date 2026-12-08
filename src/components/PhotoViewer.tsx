import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Dimensions, FlatList, Image, Modal, Pressable, StatusBar, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "./AppText";

// Visor de fotos: pantalla completa, deslizar para los costados y cerrar.
export default function PhotoViewer({ photos, index, onClose }: { photos: string[]; index: number | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, height } = Dimensions.get("window");
  const [current, setCurrent] = useState(0);
  const list = useRef<FlatList<string>>(null);
  useEffect(() => {
    if (index !== null) setCurrent(index);
  }, [index]);
  return (
    <Modal visible={index !== null} animationType="fade" transparent onRequestClose={onClose}>
      <StatusBar hidden />
      <View style={styles.bg}>
        {index !== null && (
          <FlatList
            ref={list}
            data={photos}
            horizontal
            pagingEnabled
            initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            keyExtractor={(u, i) => `${u}-${i}`}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setCurrent(Math.round(e.nativeEvent.contentOffset.x / width))}
            renderItem={({ item }) => (
              <Pressable onPress={onClose} style={{ width, height, alignItems: "center", justifyContent: "center" }}>
                <Image source={{ uri: item }} style={{ width, height: height * 0.8 }} resizeMode="contain" />
              </Pressable>
            )}
          />
        )}
        <Pressable onPress={onClose} hitSlop={12} style={[styles.close, { top: insets.top + 10 }]}>
          <Ionicons name="close" size={26} color="#fff" />
        </Pressable>
        {photos.length > 1 && (
          <Text style={[styles.count, { bottom: insets.bottom + 20 }]}>
            {current + 1} / {photos.length}
          </Text>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: "rgba(0,0,0,0.95)" },
  close: { position: "absolute", right: 16, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  count: { position: "absolute", alignSelf: "center", color: "#fff", fontSize: 14, fontWeight: "600" },
});
