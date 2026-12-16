import { useState } from "react";
import { Image } from "expo-image";
import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { API_BASE } from "@/api/config";
import { resolvePhotoUrl } from "@/domain/photoCache";
import { sortPhotosByStage } from "@/domain/photoOrder";
import type { WorkoutItem } from "@/domain/types";
import { fonts, useTheme } from "@/theme";
import { Icon, Modal } from "@/ui";

type Photos = NonNullable<WorkoutItem["exercise"]["photos"]>;

const STAGE_LABELS: Record<string, string> = {
  START: "Pozycja startowa",
  MIDDLE: "Pozycja pośrednia",
  END: "Pozycja końcowa",
};

/**
 * "Pokaż zdjęcie" button plus its photo modal (PWA ExercisePhotoButton). Renders nothing without photos.
 * `thumbnail` shows the first photo itself as the button, in the workout card and the exercise details (#297).
 */
export function ExercisePhotoButton({
  photos,
  exerciseName,
  thumbnail = false,
  size = 40,
}: {
  photos?: Photos;
  exerciseName: string;
  thumbnail?: boolean;
  /** Side of the thumbnail. */
  size?: number;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  if (!photos || photos.length === 0) return null;
  const sorted = sortPhotosByStage(photos);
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
        {thumbnail ? (
          <Image
            source={{ uri: resolvePhotoUrl(sorted[0]!.photoUrl, API_BASE) }}
            cachePolicy="disk"
            contentFit="cover"
            style={styles.thumbnailImage}
          />
        ) : (
          <Icon name="photo" size={13} color={c.textSub} />
        )}
      </Pressable>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={exerciseName}>
        <View style={styles.list}>
          {sorted.map((p) => (
            <View key={p.id}>
              {photos.length > 1 ? (
                <Text style={[styles.stage, { color: c.textMuted }]}>
                  {STAGE_LABELS[p.photoStage] ?? p.photoStage}
                </Text>
              ) : null}
              <Image
                source={{ uri: resolvePhotoUrl(p.photoUrl, API_BASE) }}
                cachePolicy="disk"
                accessibilityLabel={STAGE_LABELS[p.photoStage] ?? p.photoStage}
                contentFit="contain"
                style={[styles.image, { borderColor: c.border }]}
              />
            </View>
          ))}
        </View>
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
  list: { gap: 12 },
  stage: {
    fontFamily: fonts.dmSans[600],
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 6,
  },
  image: { width: "100%", aspectRatio: 4 / 3, borderRadius: 12, borderWidth: 1 },
});
