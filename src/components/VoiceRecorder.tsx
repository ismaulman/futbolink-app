// Grabar un audio contando la búsqueda: se transcribe en el servidor (como la web)
// y el texto se suma al cuadro para que la IA arme los pasos.
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import * as api from "../api";
import { COLORS } from "../theme";
import { haptic } from "../ui/feedback";
import Text from "./AppText";

const MAX_SECONDS = 180;

type Props = {
  live: boolean;
  disabled?: boolean;
  onText: (text: string) => void;
  onError: (msg: string) => void;
};

export default function VoiceRecorder({ live, disabled, onText, onError }: Props) {
  const { t } = useTranslation();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder, 250);
  const [transcribing, setTranscribing] = useState(false);
  const recording = state.isRecording;
  const seconds = Math.floor((state.durationMillis ?? 0) / 1000);

  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = recording ? withRepeat(withTiming(1.35, { duration: 700 }), -1, true) : withTiming(1);
  }, [recording]);
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  useEffect(() => {
    if (recording && seconds >= MAX_SECONDS) void stop();
  }, [recording, seconds]);

  const start = async () => {
    if (!live) return onError(t("voice.needAccount"));
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) return onError(t("voice.micDenied"));
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      haptic.press();
      onError("");
    } catch {
      onError(t("voice.startError"));
    }
  };

  const stop = async () => {
    try {
      await recorder.stop();
      haptic.success();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
      const uri = recorder.uri;
      if (!uri) return onError(t("voice.transcribeError"));
      setTranscribing(true);
      const text = await api.transcribeAudio(uri);
      if (!text) onError(t("voice.empty"));
      else onText(text);
    } catch (e) {
      haptic.error();
      onError((e as Error)?.message || t("voice.transcribeError"));
    } finally {
      setTranscribing(false);
    }
  };

  const label = recording
    ? `${t("sw.Stop")} · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
    : transcribing
      ? t("sw.Transcribing")
      : t("sw.Record");

  return (
    <Pressable
      onPress={() => (recording ? void stop() : void start())}
      disabled={(disabled || transcribing) && !recording}
      style={({ pressed }) => [styles.btn, recording && styles.btnRec, (disabled || transcribing) && !recording && { opacity: 0.5 }, pressed && { opacity: 0.7 }]}
      accessibilityLabel={label}
    >
      {recording ? (
        <Animated.View style={[styles.dot, dot]} />
      ) : (
        <Ionicons name={transcribing ? "hourglass-outline" : "mic"} size={18} color={COLORS.ink} />
      )}
      <Animated.View entering={FadeIn} key={recording ? "r" : transcribing ? "t" : "i"}>
        <Text style={[styles.text, recording && { color: COLORS.danger }]}>{label}</Text>
      </Animated.View>
      {recording && <View style={{ width: 2 }} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", height: 42, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.white },
  btnRec: { borderColor: "#FCA5A5", backgroundColor: "#FEF2F2" },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.danger },
  text: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
});
