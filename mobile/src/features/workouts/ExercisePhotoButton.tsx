import { useState } from "react";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
 * `labeled` is the big labeled button of a workout's exercise card.
 */
export function ExercisePhotoButton({
  photos,
  exerciseName,
  labeled = false,
}: {
  photos?: Photos;
  exerciseName: string;
  labeled?: boolean;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  if (!photos || photos.length === 0) return null;
  return (
    <>
      <Pressable
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Pokaż zdjęcie"
        testID="item-photo"
        onPress={() => setOpen(true)}
        style={[
          labeled ? [styles.labeled, { borderColor: c.borderMed }] : styles.button,
          { backgroundColor: c.surface2 },
        ]}
      >
        <Icon name="photo" size={labeled ? 16 : 13} color={labeled ? c.text : c.textSub} />
        {labeled ? <Text style={[styles.label, { color: c.text }]}>Pokaż zdjęcie</Text> : null}
      </Pressable>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={exerciseName}>
        <View style={styles.list}>
          {sortPhotosByStage(photos).map((p) => (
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
  labeled: {
    alignSelf: "flex-start",
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  label: { fontFamily: fonts.dmSans[600], fontSize: 13 },
  list: { gap: 12 },
  stage: {
    fontFamily: fonts.dmSans[600],
    fontSize: 11,
    lineHeight: 16.5,
    marginBottom: 6,
  },
  image: { width: "100%", aspectRatio: 4 / 3, borderRadius: 12, borderWidth: 1 },
});
