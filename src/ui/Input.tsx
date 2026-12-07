import { Ionicons } from "@expo/vector-icons";
import { forwardRef, useState } from "react";
import { Pressable, StyleSheet, TextInput, TextInputProps, View, type TextInputInstance } from "react-native";
import Animated, { interpolateColor, useAnimatedStyle, useDerivedValue, withTiming } from "react-native-reanimated";
import Text from "../components/AppText";
import { COLORS, FONT, RADIUS } from "../theme";

type Props = TextInputProps & {
  label: string;
  error?: string;
  // Muestra el ojito para ver la contraseña.
  password?: boolean;
};

// Campo con etiqueta flotante (como LinkedIn o Instagram): la etiqueta está
// adentro del campo y sube al escribir; el borde se pone verde al enfocarlo.
const Input = forwardRef<TextInputInstance, Props>(function Input({ label, error, password, value, onFocus, onBlur, style, ...rest }, ref) {
  const [focused, setFocused] = useState(false);
  const [show, setShow] = useState(false);
  const up = focused || !!value;

  const t = useDerivedValue(() => withTiming(up ? 1 : 0, { duration: 160 }), [up]);
  const f = useDerivedValue(() => withTiming(focused ? 1 : 0, { duration: 160 }), [focused]);

  const labelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -11 * t.value }, { scale: 1 - 0.2 * t.value }],
  }));
  const boxStyle = useAnimatedStyle(() => ({
    borderColor: error ? COLORS.danger : interpolateColor(f.value, [0, 1], [COLORS.border, COLORS.primary]),
    backgroundColor: interpolateColor(f.value, [0, 1], [COLORS.surface, COLORS.white]),
  }));

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.box, boxStyle]}>
        <View style={styles.flex}>
          <Animated.View style={[styles.labelWrap, labelStyle]} pointerEvents="none">
            <Text style={[styles.label, focused && styles.labelFocused]}>{label}</Text>
          </Animated.View>
          <TextInput
            ref={ref}
            {...rest}
            value={value}
            secureTextEntry={password && !show}
            placeholderTextColor="transparent"
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            style={[styles.input, style]}
          />
        </View>
        {password && (
          <Pressable onPress={() => setShow((v) => !v)} hitSlop={10} style={styles.eye}>
            <Ionicons name={show ? "eye-off-outline" : "eye-outline"} size={21} color={COLORS.muted} />
          </Pressable>
        )}
      </Animated.View>
      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
});

export default Input;

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  flex: { flex: 1, justifyContent: "center" },
  box: {
    height: 58,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  labelWrap: { position: "absolute", left: 0, transformOrigin: "left center" },
  label: { fontSize: 16, color: COLORS.muted },
  labelFocused: { color: COLORS.primaryDark },
  input: {
    fontFamily: FONT.regular,
    fontSize: 16,
    color: COLORS.ink,
    paddingTop: 16,
    paddingBottom: 2,
    height: 54,
    outlineWidth: 0, // web: sin el recuadro azul del navegador
  },
  eye: { paddingLeft: 10 },
  error: { fontSize: 13, color: COLORS.danger, marginTop: 6, marginLeft: 4 },
});
