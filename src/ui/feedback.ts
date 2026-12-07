// Vibración (haptics) y sonidos cortos, como en las apps modernas.
// Vibración: en cada toque importante. Sonido: solo en momentos clave
// (enviar, éxito), suave y respetando el modo silencio del teléfono.
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from "expo-audio";
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

let soundsOn = true;
let hapticsOn = true;

export function setSoundsEnabled(on: boolean) {
  soundsOn = on;
}
export function setHapticsEnabled(on: boolean) {
  hapticsOn = on;
}
export const soundsEnabled = () => soundsOn;
export const hapticsEnabled = () => hapticsOn;

const run = (fn: () => Promise<void>) => {
  if (!hapticsOn || Platform.OS === "web") return;
  fn().catch(() => {});
};

export const haptic = {
  // Toque de botón o tarjeta.
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  // Botón principal (publicar, enviar, ingresar).
  press: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  // Cambiar de pestaña, elegir una opción.
  select: () => run(() => Haptics.selectionAsync()),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};

const SOURCES = {
  pop: require("../../assets/sounds/pop.wav"),
  success: require("../../assets/sounds/success.wav"),
  tick: require("../../assets/sounds/tick.wav"),
};
export type SoundName = keyof typeof SOURCES;

const players: Partial<Record<SoundName, AudioPlayer>> = {};
let modeSet = false;

export function playSound(name: SoundName) {
  if (!soundsOn) return;
  try {
    if (!modeSet) {
      modeSet = true;
      // No suena con el teléfono en silencio y no corta la música del usuario.
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers" }).catch(() => {});
    }
    let player = players[name];
    if (!player) {
      player = createAudioPlayer(SOURCES[name]);
      player.volume = 0.6;
      players[name] = player;
    }
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // El sonido es un extra: si falla, la app sigue igual.
  }
}

// Atajos para los momentos clave.
export const feedback = {
  sent: () => {
    haptic.press();
    playSound("pop");
  },
  success: () => {
    haptic.success();
    playSound("success");
  },
  toggled: () => {
    haptic.select();
    playSound("tick");
  },
};
