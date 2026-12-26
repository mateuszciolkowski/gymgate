import { useState } from "react";
import { Image } from "expo-image";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { initialWindowMetrics } from "react-native-safe-area-context";
import { ScaledText as Text } from "@/ui/ScaledText";
import { API_BASE } from "@/api/config";
import { resolvePhotoUrl } from "@/domain/photoCache";
import { sortPhotosByStage } from "@/domain/photoOrder";
import type { WorkoutItem } from "@/domain/types";
import { fonts, useTheme } from "@/theme";
import { Icon, Modal, Segments } from "@/ui";
import { GymPhoto } from "./GymPhoto";

type Photos = NonNullable<WorkoutItem["exercise"]["photos"]>;

const STAGE_LABELS: Record<string, string> = {
  START: "Pozycja startowa",
  MIDDLE: "Pozycja pośrednia",
  END: "Pozycja końcowa",
};

/** The window around the photos: its margins, padding, border and title; then a photo's label and the gap to the next one. */
const WINDOW_CHROME = 126;
const LABEL_HEIGHT = 24;
const GAP = 12;
/** The strip "Ćwiczenie | Moje zdjęcie" above the photos (#502). */
const TABS_HEIGHT = 52;
/** The own photo leaves room for its buttons under it. */
const OWN_SIDE = 260;
const TABS = [
  { id: "exercise", label: "Ćwiczenie" },
  { id: "own", label: "Moje zdjęcie" },
] as const;

/** Side of a square photo with `count` of them whole on the screen, one under another, without scrolling (#551). */
export function photoSide(window: { width: number; height: number }, insets: { top: number; bottom: number }, count: number, tabs = false): number {
  const labels = count > 1 ? count * LABEL_HEIGHT + (count - 1) * GAP : 0;
  const height = (window.height - insets.top - insets.bottom - WINDOW_CHROME - (tabs ? TABS_HEIGHT : 0) - labels) / count;
  return Math.floor(Math.min(window.width - 74, 406, height));
}

/**
 * "Pokaż zdjęcie" button plus its photo modal (PWA ExercisePhotoButton). Renders nothing without photos.
 * `own` (an exercise in a workout with a gym) adds the "Moje zdjęcie" tab, also without other photos (#502).
 * `thumbnail` shows the first photo itself as the button, in the workout card and the exercise details (#297).
 */
export function ExercisePhotoButton({
  photos,
  exerciseName,
  thumbnail = false,
  size = 40,
  own,
}: {
  photos?: Photos;
  exerciseName: string;
  thumbnail?: boolean;
  /** Side of the thumbnail. */
  size?: number;
  own?: { exerciseId: string; gymId: string };
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"exercise" | "own">("exercise");
  const window = useWindowDimensions();
  const sorted = sortPhotosByStage(photos ?? []);
  if (sorted.length === 0 && !own) return null;
  const showsOwn = own && (tab === "own" || sorted.length === 0);
  const hasTabs = !!own && sorted.length > 0;
  const side = photoSide(window, initialWindowMetrics?.insets ?? { top: 0, bottom: 0 }, sorted.length || 1, hasTabs);
  return (
    <>
      <Pressable
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Pokaż zdjęcie"
        testID="item-photo"
        onPress={() => setOpen(true)}
        style={[thumbnail ? [styles.thumbnail, { width: size, height: size, borderRadius: size / 4, borderColor: c.borderMed }] : styles.button, { backgroundColor: c.surface2 }]}
      >
        {thumbnail && sorted[0] ? (
          <Image
            source={{ uri: resolvePhotoUrl(sorted[0].photoUrl, API_BASE) }}
            cachePolicy="disk"
            contentFit="cover"
            style={styles.thumbnailImage}
          />
        ) : (
          <Icon name="photo" size={13} color={c.textSub} />
        )}
      </Pressable>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={exerciseName}>
        {hasTabs ? (
          <View style={styles.tabs}>
            <Segments quiet options={TABS} value={tab} onChange={setTab} testID="photo-tabs" />
          </View>
        ) : null}
        {showsOwn ? (
          <GymPhoto exerciseId={own.exerciseId} gymId={own.gymId} side={OWN_SIDE} />
        ) : (
          <View style={styles.list}>
            {sorted.map((p) => (
              <View key={p.id} style={styles.photo}>
                {sorted.length > 1 ? (
                  <Text style={[styles.stage, { color: c.textMuted }]}>
                    {STAGE_LABELS[p.photoStage] ?? p.photoStage}
                  </Text>
                ) : null}
                <Image
                  source={{ uri: resolvePhotoUrl(p.photoUrl, API_BASE) }}
                  cachePolicy="disk"
                  accessibilityLabel={STAGE_LABELS[p.photoStage] ?? p.photoStage}
                  contentFit="contain"
                  style={[styles.image, { width: side, height: side, borderColor: c.border }]}
                />
              </View>
            ))}
          </View>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbnail: { borderWidth: 1, overflow: "hidden" },
  thumbnailImage: { width: "100%", height: "100%" },
  tabs: { marginBottom: 12 },
  list: { gap: GAP },
  photo: { alignItems: "center" },
  stage: {
    fontFamily: fonts.dmSans[600],
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 6,
  },
  image: { borderRadius: 12, borderWidth: 1 },
});
