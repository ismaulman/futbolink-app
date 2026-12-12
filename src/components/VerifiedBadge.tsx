// Sello de verificado: el mismo que usa la web (verificado-sello.png).
// Con cuenta real y un userId, se muestra SOLO si el perfil está verificado de verdad en la
// plataforma (/user/:id/verification-status → isVerified, lo mismo que mira la web), no por
// tener la trayectoria revisada. Sin userId (o en el modo demo) se muestra si `show` es true.
import { useEffect, useState } from "react";
import { Image } from "react-native";
import { useTranslation } from "react-i18next";
import * as api from "../api";

const SEAL = require("../../assets/verified.png");

type Props = { size?: number; userId?: string | null; show?: boolean };

export default function VerifiedBadge({ size = 16, userId, show = true }: Props) {
  const { t } = useTranslation();
  const real = !!userId && /^[0-9a-f-]{36}$/i.test(String(userId)) && api.hasSession();
  const [ok, setOk] = useState<boolean | null>(real ? api.cachedIsVerified(String(userId)) : null);
  useEffect(() => {
    if (!real) return;
    let alive = true;
    api.fetchIsVerified(String(userId)).then((v) => alive && setOk(v));
    return () => {
      alive = false;
    };
  }, [real, userId]);
  if (real ? !ok : !show) return null;
  return <Image source={SEAL} style={{ width: size, height: size }} resizeMode="contain" accessibilityLabel={t("a11y.verified")} />;
}
