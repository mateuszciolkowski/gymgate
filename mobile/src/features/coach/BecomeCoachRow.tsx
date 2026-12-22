import { useRouter } from "expo-router";
import { Row } from "@/features/settings/SettingsRow";
import { useTheme } from "@/theme";
import { Icon } from "@/ui";
import { useIsCoach } from "./coachStore";

/** Ustawienia → "Zostań trenerem": the way in before the menu shows "Podopieczni" (ADR 074). */
export function BecomeCoachRow() {
  const router = useRouter();
  const isCoach = useIsCoach();
  return (
    <Row
      testID="settings-clients"
      icon={<Icon name="user" color={useTheme().theme.colors.textSub} />}
      label={isCoach ? "Podopieczni" : "Zostań trenerem"}
      desc="Układaj plany innym osobom"
      onPress={() => router.push("/clients")}
    />
  );
}
