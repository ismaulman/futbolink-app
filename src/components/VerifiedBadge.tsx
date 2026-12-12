// Sello de verificado: el mismo que usa la web (verificado-sello.png).
import { Image } from "react-native";
import { useTranslation } from "react-i18next";

const SEAL = require("../../assets/verified.png");

export default function VerifiedBadge({ size = 16 }: { size?: number }) {
  const { t } = useTranslation();
  return <Image source={SEAL} style={{ width: size, height: size }} resizeMode="contain" accessibilityLabel={t("a11y.verified")} />;
}
