import { ReactNode } from "react";
import { Pressable, PressableProps, StyleProp, ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { haptic } from "./feedback";

const APressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  // Cuánto se achica al tocar (0.97 = 3%). Con 0.98 o más es una tarjeta: no se achica,
  // solo se aclara un poco, como en las apps profesionales (LinkedIn, Mail).
  scaleTo?: number;
  // Tipo de vibración al tocar; "none" para no vibrar. Las tarjetas no vibran.
  feel?: "tap" | "press" | "select" | "none";
};

const IN = { duration: 70 };
const OUT = { duration: 160 };

// Botón o tarjeta con respuesta sobria al tocar: los botones se achican apenas (sin rebote)
// y las tarjetas se aclaran. Nada de saltos ni resortes.
export default function PressableScale({ style, children, scaleTo = 0.97, feel, onPressIn, onPressOut, onPress, disabled, ...rest }: Props) {
  const card = scaleTo >= 0.98;
  const target = card ? 1 : Math.max(scaleTo, 0.96);
  const v = useSharedValue(0);
  const anim = useAnimatedStyle(() =>
    card ? { opacity: 1 - v.value * 0.35 } : { transform: [{ scale: 1 - v.value * (1 - target) }] },
  );
  const vibe = feel ?? (card ? "none" : "tap");

  return (
    <APressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        v.value = withTiming(1, IN);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        v.value = withTiming(0, OUT);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (vibe !== "none") haptic[vibe]();
        onPress?.(e);
      }}
      style={[style, anim]}
    >
      {children}
    </APressable>
  );
}
