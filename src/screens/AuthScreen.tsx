import { Ionicons } from "@expo/vector-icons";
import * as AppleAuthentication from "expo-apple-authentication";
import Flag from "../components/Flag";
import { ReactNode, useEffect, useRef, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type TextInputInstance } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import Text from "../components/AppText";
import { AGENCY_PUESTOS, ROLE_KEYS, Role, STAFF_PUESTOS, User } from "../data";
import Recaptcha from "../components/Recaptcha";
import { GoogleAuthButton, GoogleSignup, GoogleSignupSheet, googleReady } from "../components/GoogleSignIn";
import { ApiError, Session, login as apiLogin, requestPasswordReset, sessionFromToken } from "../api";
import { WELCOME_CLUB_LOGOS, WELCOME_PHOTOS, WELCOME_SIGNINGS } from "../welcomeShowcase";
import { COLORS, RADIUS, SHADOW } from "../theme";
import Button from "../ui/Button";
import CountryField from "../ui/CountryField";
import Input from "../ui/Input";
import PressableScale from "../ui/PressableScale";
import { feedback, haptic } from "../ui/feedback";

type Props = { onSubmit: (user: User, isNew?: boolean, session?: Session) => void };

// welcome = portada con Apple/Google/email (como LinkedIn); login = email y contraseña;
// register = alta en pasos: 0 tipo de perfil, 1 puesto, 2 tus datos, 3 seguridad.
type Stage = "welcome" | "login" | "register";
type Step = 0 | 1 | 2 | 3;

const OTHER = "__other__";
const ROLE_ICONS: Record<Role, keyof typeof Ionicons.glyphMap> = {
  player: "football-outline",
  staff: "people-outline",
  agency: "briefcase-outline",
};

const validEmail = (email: string) => /\S+@\S+\.\S+/.test(email.trim());
const nameFromEmail = (email: string, fallback: string) => {
  const base = (email.split("@")[0] || fallback).split(/[._-]/)[0];
  return base.charAt(0).toUpperCase() + base.slice(1);
};

// "G" de Google a color, dibujada con texto (sin imágenes de terceros).
function GoogleMark() {
  return (
    <View style={styles.gMark}>
      <Text style={styles.gText}>G</Text>
    </View>
  );
}

// Foto que flota suave arriba y abajo, con un leve retraso entre una y otra.
function FloatingPhoto({ source, delay, style }: { source: any; delay: number; style: object }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(-8, { duration: 2200, easing: Easing.inOut(Easing.quad) }),
          withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
      ),
    );
  }, [delay, y]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View entering={FadeInDown.delay(delay / 3).duration(600)} style={[styles.photo, style, anim]}>
      <Image source={source} style={styles.photoImg} />
    </Animated.View>
  );
}

function Chip({ icon, text, style, delay }: { icon: keyof typeof Ionicons.glyphMap; text: string; style: object; delay: number }) {
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify().damping(16)} style={[styles.chip, style]}>
      <View style={styles.chipIcon}>
        <Ionicons name={icon} size={12} color={COLORS.white} />
      </View>
      <Text style={styles.chipText}>{text}</Text>
    </Animated.View>
  );
}

// Fichaje real: escudo del club, jugador y liga.
function SignedChip({ item, style, delay }: { item: (typeof WELCOME_SIGNINGS)[number]; style: object; delay: number }) {
  const { t } = useTranslation();
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify().damping(16)} style={[styles.signed, style]}>
      <View style={styles.signedLogo}>
        <Image source={{ uri: item.logo }} style={styles.signedLogoImg} resizeMode="contain" />
      </View>
      <View>
        <Text style={styles.signedTitle} numberOfLines={1}>
          {t("auth.signedAt", { club: item.club })}
        </Text>
        <Text style={styles.signedSub} numberOfLines={1}>
          {item.player} · {item.league}
        </Text>
      </View>
    </Animated.View>
  );
}

export default function AuthScreen({ onSubmit }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState<Stage>("welcome");
  const [step, setStep] = useState<Step>(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [error, setError] = useState("");
  const [appleOk, setAppleOk] = useState(false);

  // Login
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [demoRole, setDemoRole] = useState<Role>("player");
  const [captcha, setCaptcha] = useState(false);
  const [busy, setBusy] = useState(false);
  const passRef = useRef<TextInputInstance>(null);

  // Registro
  const [role, setRole] = useState<Role>("player");
  const [puesto, setPuesto] = useState("");
  const [otherPuesto, setOtherPuesto] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [nationality, setNationality] = useState("");
  const [gender, setGender] = useState("");
  const [confirm, setConfirm] = useState("");
  const [username, setUsername] = useState("");
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "ios") return;
    AppleAuthentication.isAvailableAsync()
      .then(setAppleOk)
      .catch(() => setAppleOk(false));
  }, []);

  const go = (next: Stage, d: 1 | -1 = 1) => {
    setDir(d);
    setError("");
    setStage(next);
    setStep(0);
  };
  const fail = (msg: string) => {
    haptic.error();
    setError(msg);
  };
  const enter = (user: User, isNew = false, session?: Session) => {
    feedback.success();
    onSubmit(user, isNew, session);
  };

  // Pruebas automáticas (solo versión web abierta con ?e2e): entrar con una cuenta del servidor simulado.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined" || !window.location?.search?.includes("e2e")) return;
    (window as any).__e2eLogin = async (jwt: string) => {
      const s = await sessionFromToken(jwt);
      enter(s.user, false, s);
    };
  });

  // ---------------------------------------------------------------- acciones
  const signInApple = async () => {
    try {
      const cred = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      });
      const name = [cred.fullName?.givenName, cred.fullName?.familyName].filter(Boolean).join(" ");
      // Versión de prueba: entra como futbolista. Al conectar la plataforma, la cuenta
      // se crea o se vincula en el servidor con cred.identityToken.
      enter({ name: name || t("auth.defaultUser"), email: cred.email ?? "", role: "player" });
    } catch (e: any) {
      if (e?.code !== "ERR_REQUEST_CANCELED") fail(t("auth.errGeneric"));
    }
  };

  // Google: real cuando la app tiene sus credenciales (app publicada); si no, se avisa sin inventar nada.
  const [gSignup, setGSignup] = useState<GoogleSignup | null>(null);
  const googleSoon = () => {
    haptic.tap();
    Alert.alert(t("gsi.soonTitle"), t("gsi.soonText"));
  };

  // Inicio de sesión real contra el servidor de FutboLink (pide el captcha como la web).
  const login = () => {
    if (!validEmail(email)) return fail(t("auth.errEmail"));
    if (!password) return fail(t("auth.errPasswordLogin"));
    setError("");
    setCaptcha(true);
  };
  const loginWithCaptcha = async (captchaToken: string) => {
    setCaptcha(false);
    setBusy(true);
    try {
      const session = await apiLogin(email, password, captchaToken);
      enter(session.user, false, session);
    } catch (e) {
      const err = e as ApiError;
      if (err.message === "EMAIL_NOT_VERIFIED") fail(t("api.errNotVerified"));
      else if (err.status === 401) fail(t("api.errCredentials"));
      else if (/captcha/i.test(err.message ?? "")) fail(t("api.errCaptcha"));
      else if (err.status === 403) fail(err.message || t("api.errServer"));
      else fail(t("api.errServer"));
    } finally {
      setBusy(false);
    }
  };
  const enterDemo = () => enter({ name: nameFromEmail(email, t("auth.defaultUser")), email: email.trim(), role: demoRole, ...(demoRole === "staff" ? { intent: "RECRUIT" as const } : {}) });

  const chooseRole = (r: Role) => {
    haptic.select();
    setRole(r);
    setPuesto("");
    setDir(1);
    setError("");
    setStep(r === "player" ? 2 : 1);
  };
  const back = () => {
    setDir(-1);
    setError("");
    if (stage === "register" && step > 0) setStep(step === 2 ? (role === "player" ? 0 : 1) : ((step - 1) as Step));
    else go("welcome", -1);
  };
  const next = () => {
    if (step === 1 && !(puesto === OTHER ? otherPuesto.trim() : puesto)) return fail(t("auth.errPuesto"));
    if (step === 2) {
      if (!firstName.trim() || !lastName.trim() || !nationality.trim() || !gender) return fail(t("auth.errRequired"));
      if (!validEmail(email)) return fail(t("auth.errEmail"));
    }
    haptic.tap();
    setDir(1);
    setError("");
    setStep((step + 1) as Step);
  };
  const register = () => {
    if (password.length < 8) return fail(t("auth.errPasswordRegister"));
    if (password !== confirm) return fail(t("auth.passwordMismatch"));
    if (!accepted) return fail(t("auth.acceptTerms"));
    enter({
      name: `${firstName.trim()} ${lastName.trim()}`,
      email: email.trim(),
      role,
      phone: phone.trim(),
      nationality: nationality.trim(),
      puesto: role === "player" ? undefined : puesto === OTHER ? otherPuesto.trim() : puesto,
    }, true);
  };

  const entering = dir === 1 ? FadeInRight.duration(280) : FadeInLeft.duration(280);
  const errorText = !!error && (
    <Animated.View entering={FadeIn}>
      <Text style={styles.error}>{error}</Text>
    </Animated.View>
  );

  const SocialButtons = (
    <View style={styles.social}>
      {appleOk && <Button variant="dark" title={t("auth.apple")} icon="logo-apple" onPress={signInApple} />}
      {googleReady ? (
        <GoogleAuthButton
          onSession={(sess) => enter(sess.user, false, sess)}
          onSignup={setGSignup}
          onError={(m) => m && fail(m)}
          render={(press, gBusy) => <Button variant="outline" title={t("auth.google")} leading={<GoogleMark />} onPress={press} loading={gBusy} />}
        />
      ) : (
        <Button variant="outline" title={t("auth.google")} leading={<GoogleMark />} onPress={googleSoon} />
      )}
      <GoogleSignupSheet
        data={gSignup}
        onClose={() => setGSignup(null)}
        onDone={(sess) => {
          setGSignup(null);
          enter(sess.user, true, sess);
        }}
      />
    </View>
  );

  // ---------------------------------------------------------------- portada
  if (stage === "welcome") {
    const photos = WELCOME_PHOTOS;
    return (
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Animated.View entering={FadeIn.duration(500)} style={styles.brandRow}>
          <Image source={require("../../assets/futbolink-logo.png")} style={styles.logo} resizeMode="contain" />
          <Text style={styles.brand}>FutboLink</Text>
        </Animated.View>

        <View style={styles.hero}>
          {photos[0] && <FloatingPhoto source={photos[0]} delay={0} style={styles.p1} />}
          {photos[1] && <FloatingPhoto source={photos[1]} delay={500} style={styles.p2} />}
          {photos[2] && <FloatingPhoto source={photos[2]} delay={900} style={styles.p3} />}
          {photos[3] && <FloatingPhoto source={photos[3]} delay={1300} style={styles.p4} />}
          <SignedChip item={WELCOME_SIGNINGS[0]} style={styles.c1} delay={700} />
          <SignedChip item={WELCOME_SIGNINGS[1]} style={styles.c2} delay={1000} />
          <SignedChip item={WELCOME_SIGNINGS[2]} style={styles.c3} delay={1300} />
        </View>

        <View style={styles.welcomeBottom}>
          <Animated.View entering={FadeInDown.delay(200).duration(500)}>
            <Text style={styles.headline}>
              The football{"\n"}transfer <Text style={styles.headlineAccent}>marketplace</Text>
            </Text>
            <Text style={styles.headlineSub}>{t("auth.welcomeSub")}</Text>
          </Animated.View>
          <Animated.View entering={FadeIn.delay(450).duration(500)} style={styles.trust}>
            <View style={styles.trustLogos}>
              {WELCOME_CLUB_LOGOS.map((uri, i) => (
                <View key={uri} style={[styles.trustLogo, i > 0 && styles.trustOverlap]}>
                  <Image source={{ uri }} style={styles.trustLogoImg} resizeMode="contain" />
                </View>
              ))}
            </View>
            <Text style={styles.trustText}>{t("auth.trustClubs")}</Text>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(350).duration(500)} style={styles.actions}>
            {SocialButtons}
            <Button variant="ghost" title={t("auth.emailContinue")} icon="mail-outline" onPress={() => go("login")} />
          </Animated.View>
          <Animated.View entering={FadeIn.delay(600)}>
            <Text style={styles.joinLine}>
              {t("auth.newHere")}{" "}
              <Text style={styles.joinLink} onPress={() => go("register")}>
                {t("auth.joinNow")}
              </Text>
            </Text>
            <Text style={styles.legal}>{t("auth.legal")}</Text>
          </Animated.View>
        </View>
      </View>
    );
  }

  // ---------------------------------------------------------------- login y registro
  const Header = ({ progress }: { progress?: number }) => (
    <View style={styles.header}>
      <PressableScale onPress={back} hitSlop={10} style={styles.backBtn} accessibilityLabel={t("auth.back")}>
        <Ionicons name="chevron-back" size={24} color={COLORS.ink} />
      </PressableScale>
      {progress !== undefined ? (
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
      ) : (
        <View style={styles.headerBrandRow}>
          <Image source={require("../../assets/futbolink-logo.png")} style={styles.logoSmall} resizeMode="contain" />
          <Text style={styles.headerBrand}>FutboLink</Text>
        </View>
      )}
      <View style={styles.backBtn} />
    </View>
  );

  let body: ReactNode;
  let progress: number | undefined;

  if (stage === "login") {
    body = (
      <>
        <Text style={styles.h1}>{t("auth.signInHeading")}</Text>
        <Text style={styles.sub}>{t("auth.signInSub")}</Text>
        {SocialButtons}
        <View style={styles.orRow}>
          <View style={styles.orLine} />
          <Text style={styles.orText}>{t("auth.or")}</Text>
          <View style={styles.orLine} />
        </View>
        <Input
          label={t("auth.email")}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="username"
          autoComplete="email"
          returnKeyType="next"
          onSubmitEditing={() => passRef.current?.focus()}
        />
        <Input
          ref={passRef}
          label={t("auth.password")}
          value={password}
          onChangeText={setPassword}
          password
          textContentType="password"
          autoComplete="password"
          returnKeyType="go"
          onSubmitEditing={login}
        />
        <Pressable
          onPress={() => {
            // Igual que "¿Olvidaste tu contraseña?" de la web: llega un mail para crear una nueva.
            const mail = email.trim();
            if (!/^\S+@\S+\.\S+$/.test(mail)) {
              Alert.alert(t("auth.forgotPassword"), t("settings.passwordNeedEmail"));
              return;
            }
            requestPasswordReset(mail)
              .then(() => Alert.alert(t("auth.forgotPassword"), t("settings.passwordMailText", { email: mail })))
              .catch((e: Error) => Alert.alert(t("api.errServer"), e.message));
          }}
          hitSlop={6}
          style={{ alignSelf: "flex-start" }}
        >
          <Text style={styles.forgot}>{t("auth.forgotPassword")}</Text>
        </Pressable>
        {errorText}
        <Button title={busy ? t("api.signingIn") : t("auth.loginButton")} onPress={login} disabled={busy} style={styles.mt} />
        <Recaptcha visible={captcha} onToken={loginWithCaptcha} onCancel={() => setCaptcha(false)} />

        <Text style={styles.demoLabel}>{t("auth.demoAs")}</Text>
        <View style={styles.segment}>
          {(["player", "staff", "agency"] as Role[]).map((r) => {
            const on = demoRole === r;
            return (
              <Pressable
                key={r}
                onPress={() => {
                  haptic.select();
                  setDemoRole(r);
                }}
                style={[styles.segItem, on && styles.segOn]}
              >
                <Text style={[styles.segText, on && styles.segTextOn]}>
                  {t(r === "player" ? "auth.demoPlayer" : r === "staff" ? "auth.demoStaff" : "auth.demoAgency")}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable onPress={enterDemo} hitSlop={8} style={styles.demoEnter}>
          <Text style={styles.demoEnterText}>{t("api.enterDemo")}</Text>
        </Pressable>
        <Text style={styles.joinLine}>
          {t("auth.noAccount")}{" "}
          <Text style={styles.joinLink} onPress={() => go("register")}>
            {t("auth.joinNow")}
          </Text>
        </Text>
      </>
    );
  } else if (step === 0) {
    progress = 0.12;
    body = (
      <>
        <Text style={styles.h1}>{t("auth.chooseRoleTitle")}</Text>
        <Text style={styles.sub}>{t("auth.chooseRoleSubtitle")}</Text>
        {ROLE_KEYS.map((key, i) => (
          <Animated.View key={key} entering={FadeInDown.delay(80 * i).duration(350)}>
            <PressableScale onPress={() => chooseRole(key)} feel="none" style={styles.roleCard}>
              <View style={styles.roleIcon}>
                <Ionicons name={ROLE_ICONS[key]} size={24} color={COLORS.primaryDark} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.roleLabel}>{t(`role.${key}.label`)}</Text>
                <Text style={styles.roleDesc}>{t(`role.${key}.desc`)}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.subtle} />
            </PressableScale>
          </Animated.View>
        ))}
        <View style={styles.orRow}>
          <View style={styles.orLine} />
          <Text style={styles.orText}>{t("auth.or")}</Text>
          <View style={styles.orLine} />
        </View>
        {SocialButtons}
        <Text style={styles.joinLine}>
          {t("auth.haveAccount")}{" "}
          <Text style={styles.joinLink} onPress={() => go("login")}>
            {t("auth.loginTitle")}
          </Text>
        </Text>
      </>
    );
  } else {
    const total = role === "player" ? 2 : 3;
    const n = role === "player" ? step - 1 : step;
    progress = 0.12 + (0.88 * n) / total;
    const puestos = role === "agency" ? AGENCY_PUESTOS : STAFF_PUESTOS;
    body = (
      <>
        <Text style={styles.stepOf}>{t("auth.stepOf", { n, total })}</Text>
        {step === 1 && (
          <>
            <Text style={styles.h1}>{t("auth.step1Heading")}</Text>
            <View style={styles.options}>
              {[...puestos, ...(role === "staff" ? [OTHER] : [])].map((id) => {
                const on = puesto === id;
                return (
                  <PressableScale
                    key={id}
                    feel="select"
                    onPress={() => setPuesto(id)}
                    style={[styles.option, on && styles.optionOn]}
                  >
                    <Text style={[styles.optionText, on && styles.optionTextOn]}>
                      {id === OTHER ? t("auth.otherRole") : t(`puesto.${id}`)}
                    </Text>
                    <View style={[styles.radio, on && styles.radioOn]}>{on && <Ionicons name="checkmark" size={14} color={COLORS.white} />}</View>
                  </PressableScale>
                );
              })}
            </View>
            {puesto === OTHER && <Input label={t("auth.otherRolePlaceholder")} value={otherPuesto} onChangeText={setOtherPuesto} />}
          </>
        )}
        {step === 2 && (
          <>
            <Text style={styles.h1}>{t("auth.step2Title")}</Text>
            <View style={styles.row2}>
              <View style={styles.flex}>
                <Input label={t("auth.nameLabel")} value={firstName} onChangeText={setFirstName} textContentType="givenName" />
              </View>
              <View style={styles.flex}>
                <Input label={t("auth.lastNameLabel")} value={lastName} onChangeText={setLastName} textContentType="familyName" />
              </View>
            </View>
            <Input
              label={t("auth.email")}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
            />
            <Input label={t("auth.phoneLabel")} value={phone} onChangeText={setPhone} keyboardType="phone-pad" textContentType="telephoneNumber" />
            <CountryField label={t("auth.nationalityLabel")} value={nationality} onChange={setNationality} />
            <Text style={styles.fieldLabel}>{t("auth.genderLabel")}</Text>
            <View style={styles.segment}>
              {[
                ["male", t("auth.male")],
                ["female", t("auth.female")],
                ["other", t("auth.genderOther")],
              ].map(([v, l]) => (
                <Pressable
                  key={v}
                  onPress={() => {
                    haptic.select();
                    setGender(v);
                  }}
                  style={[styles.segItem, gender === v && styles.segOn]}
                >
                  <Text style={[styles.segText, gender === v && styles.segTextOn]}>{l}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
        {step === 3 && (
          <>
            <Text style={styles.h1}>{t("auth.step3Heading")}</Text>
            <Input label={t("auth.password")} value={password} onChangeText={setPassword} password textContentType="newPassword" />
            <Input label={t("auth.confirmPasswordLabel")} value={confirm} onChangeText={setConfirm} password textContentType="newPassword" />
            <Input label={t("auth.usernameLabel")} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
            <Text style={styles.helper}>{t("auth.usernameHelper")}</Text>
            <PressableScale feel="select" onPress={() => setAccepted((v) => !v)} style={styles.terms}>
              <View style={[styles.check, accepted && styles.checkOn]}>{accepted && <Ionicons name="checkmark" size={15} color={COLORS.white} />}</View>
              <Text style={styles.termsText}>
                {t("auth.acceptTermsPrefix")} <Text style={styles.joinLink}>{t("auth.termsLink")}</Text>
              </Text>
            </PressableScale>
          </>
        )}
        {errorText}
        <Button title={step === 3 ? t("auth.createAccount") : t("auth.continue")} onPress={step === 3 ? register : next} style={styles.mt} />
      </>
    );
  }

  const key = `${stage}-${step}`;
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Header progress={progress} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={[styles.form, { paddingBottom: Math.max(insets.bottom, 20) + 20 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View key={key} entering={entering}>
            {body}
          </Animated.View>
          <Text style={styles.note}>{t("auth.testNote")}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  demoEnter: { alignSelf: "center", marginTop: 12, paddingVertical: 6 },
  demoEnterText: { fontSize: 14, fontWeight: "600", color: COLORS.primaryDark },
  screen: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  // portada
  brandRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 24, paddingTop: 8 },
  logo: { width: 22, height: 24 },
  logoSmall: { width: 20, height: 22 },
  headerBrandRow: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  brand: { fontSize: 16, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.2 },
  hero: { flex: 1, minHeight: 260 },
  photo: { position: "absolute", borderRadius: 22, overflow: "hidden", backgroundColor: COLORS.surface, ...SHADOW.float },
  photoImg: { width: "100%", height: "100%" },
  p1: { width: "44%", height: "58%", left: "6%", top: "10%" },
  p2: { width: "36%", height: "42%", right: "7%", top: "4%" },
  p3: { width: "34%", height: "36%", right: "12%", top: "50%" },
  p4: { width: "26%", height: "26%", left: "30%", top: "64%" },
  chip: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.white,
    paddingVertical: 7,
    paddingLeft: 7,
    paddingRight: 12,
    borderRadius: RADIUS.pill,
    ...SHADOW.float,
  },
  chipIcon: { width: 20, height: 20, borderRadius: 10, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  chipText: { fontSize: 12, fontWeight: "600", color: COLORS.ink },
  c1: { left: "4%", top: "58%" },
  c2: { right: "4%", top: "38%" },
  c3: { left: "6%", top: "7%" },
  signed: {
    position: "absolute",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 7,
    paddingLeft: 7,
    paddingRight: 12,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    maxWidth: "72%",
    ...SHADOW.float,
  },
  signedLogo: { width: 30, height: 30, borderRadius: 8, backgroundColor: COLORS.white, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  signedLogoImg: { width: 24, height: 24 },
  signedTitle: { fontSize: 12, fontWeight: "700", color: COLORS.ink },
  signedSub: { fontSize: 11, color: COLORS.muted, marginTop: 1 },
  trust: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 14 },
  trustLogos: { flexDirection: "row" },
  trustLogo: { width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.white, alignItems: "center", justifyContent: "center", ...SHADOW.card },
  trustOverlap: { marginLeft: -8 },
  trustLogoImg: { width: 22, height: 22 },
  trustText: { flex: 1, fontSize: 13, fontWeight: "500", color: COLORS.muted },
  welcomeBottom: { paddingHorizontal: 24 },
  headline: { fontSize: 32, lineHeight: 37, fontWeight: "700", color: COLORS.ink, letterSpacing: -1 },
  headlineAccent: { color: COLORS.brand, fontWeight: "700" },
  kicker: { fontSize: 12, fontWeight: "700", color: COLORS.primaryDark, letterSpacing: 1.6, marginBottom: 8 },
  headlineSub: { fontSize: 15, lineHeight: 21, color: COLORS.muted, marginTop: 8 },
  actions: { marginTop: 22, gap: 10 },
  social: { gap: 10 },
  joinLine: { fontSize: 15, color: COLORS.muted, textAlign: "center", marginTop: 14 },
  joinLink: { color: COLORS.primaryDark, fontWeight: "600" },
  legal: { fontSize: 11, color: COLORS.subtle, textAlign: "center", marginTop: 12, lineHeight: 16, paddingHorizontal: 12 },
  gMark: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.white },
  gText: { fontSize: 17, fontWeight: "700", color: COLORS.google },
  // login y registro
  header: { height: 52, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 8 },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  headerBrand: { textAlign: "center", fontSize: 17, fontWeight: "700", color: COLORS.brand },
  progressTrack: { flex: 1, height: 5, borderRadius: 3, backgroundColor: COLORS.divider, overflow: "hidden" },
  progressFill: { height: 5, borderRadius: 3, backgroundColor: COLORS.primary },
  form: { paddingHorizontal: 24, paddingTop: 8, maxWidth: 520, width: "100%", alignSelf: "center" },
  h1: { fontSize: 30, lineHeight: 36, fontWeight: "700", color: COLORS.ink, letterSpacing: -0.8 },
  sub: { fontSize: 16, color: COLORS.muted, marginTop: 6, marginBottom: 22 },
  stepOf: { fontSize: 13, fontWeight: "600", color: COLORS.primaryDark, marginBottom: 6 },
  orRow: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 20 },
  orLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  orText: { fontSize: 13, color: COLORS.subtle },
  forgot: { fontSize: 15, fontWeight: "600", color: COLORS.primaryDark, marginTop: 2, marginBottom: 4 },
  error: { fontSize: 14, fontWeight: "500", color: COLORS.danger, marginTop: 8 },
  mt: { marginTop: 18 },
  demoLabel: { fontSize: 12, color: COLORS.subtle, textAlign: "center", marginTop: 26, marginBottom: 8 },
  segment: { flexDirection: "row", backgroundColor: COLORS.surface, borderRadius: RADIUS.pill, padding: 4 },
  segItem: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: RADIUS.pill },
  segOn: { backgroundColor: COLORS.white, ...SHADOW.card },
  segText: { fontSize: 14, fontWeight: "500", color: COLORS.muted },
  segTextOn: { color: COLORS.ink, fontWeight: "600" },
  roleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    marginBottom: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW.card,
  },
  roleIcon: { width: 50, height: 50, borderRadius: 16, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" },
  roleLabel: { fontSize: 17, fontWeight: "600", color: COLORS.ink },
  roleDesc: { fontSize: 13, color: COLORS.muted, marginTop: 3, lineHeight: 18 },
  options: { gap: 10, marginTop: 18, marginBottom: 6 },
  option: {
    minHeight: 56,
    paddingHorizontal: 18,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  optionOn: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  optionText: { fontSize: 16, fontWeight: "500", color: COLORS.ink, flex: 1 },
  optionTextOn: { color: COLORS.primaryDark, fontWeight: "600" },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  radioOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  row2: { flexDirection: "row", gap: 10, marginTop: 18 },
  fieldLabel: { fontSize: 14, fontWeight: "500", color: COLORS.muted, marginTop: 4, marginBottom: 8 },
  helper: { fontSize: 13, color: COLORS.muted, lineHeight: 18, marginTop: -4, marginBottom: 14 },
  terms: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 },
  check: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: COLORS.border, alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  termsText: { flex: 1, fontSize: 14, color: COLORS.ink },
  note: { fontSize: 12, color: COLORS.subtle, textAlign: "center", marginTop: 24 },
});
