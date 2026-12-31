import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import { photoSrc } from "@/features/workouts/gymPhotoApi";
import { useTheme } from "@/theme";
import { Icon } from "@/ui";

/** The small photo of a machine, or a camera where there is none yet (PWA MachineThumb). */
export function MachineThumb({ thumb, size = 56 }: { thumb: string | null; size?: number }) {
  const c = useTheme().theme.colors;
  const box = { width: size, height: size, borderRadius: size < 40 ? 8 : 12 };
  if (thumb) return <Image source={{ uri: photoSrc(thumb) }} accessible={false} contentFit="cover" style={box} />;
  return (
    <View style={[box, styles.empty, { backgroundColor: c.surface2 }]}>
      <Icon name="camera" size={22} color={c.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({ empty: { alignItems: "center", justifyContent: "center" } });
