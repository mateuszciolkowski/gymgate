import { useState } from "react";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { resolveUploadUrl } from "@/api/uploadUrl";
import { localVideoUri } from "@/features/exercises/videoCache";
import { fonts, useTheme } from "@/theme";
import { Modal } from "@/ui";

/** Looping, muted demo video; mounted only while the modal is open so nothing loads before the tap. */
function VideoPlayerView({ url }: { url: string }) {
  const { theme } = useTheme();
  const local = localVideoUri(url);
  const player = useVideoPlayer(local ?? url, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  if (status === "error")
    return (
      <Text style={[styles.error, { color: theme.colors.textMuted }]}>
        {local ? "Nie udało się wczytać filmiku" : "Filmik niedostępny offline"}
      </Text>
    );
  return <VideoView player={player} nativeControls={false} contentFit="contain" style={[styles.video, { borderColor: theme.colors.border }]} />;
}

/** "Zobacz filmik" under the exercise photos (PWA ExerciseVideoButton). Renders nothing without a video. */
export function ExerciseVideoButton({ videoUrl, exerciseName }: { videoUrl?: string | null; exerciseName: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  if (!videoUrl) return null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={[styles.button, { backgroundColor: c.surface2 }]}
        testID="exercise-video-button"
      >
        <Text style={[styles.label, { color: c.text }]}>Zobacz filmik</Text>
      </Pressable>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={exerciseName}>
        <View>{open ? <VideoPlayerView url={resolveUploadUrl(videoUrl)} /> : null}</View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 12, paddingVertical: 12, alignItems: "center" },
  label: { fontFamily: fonts.dmSans[600], fontSize: 14 },
  video: { width: "100%", aspectRatio: 1, borderRadius: 12, borderWidth: 1, backgroundColor: "#fff" },
  error: { fontFamily: fonts.dmSans[600], fontSize: 14, textAlign: "center", paddingVertical: 32 },
});
