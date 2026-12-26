import { useCallback, useEffect, useState } from "react";
import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import { fonts, useTheme } from "@/theme";
import { Button } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { messageOf, photoSrc, pickPhoto, useGymPhotoApi } from "./gymPhotoApi";

/** "Moje zdjęcie" in the photo window: the user's own photo of the machine for this exercise in this gym (#502, PWA GymPhoto). */
export function GymPhoto({ exerciseId, gymId, side }: { exerciseId: string; gymId: string; /** Side of the square the photo fits in. */ side: number }) {
  const c = useTheme().theme.colors;
  const api = useGymPhotoApi(exerciseId, gymId);
  const [image, setImage] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "failed" | "ready" | "busy">("loading");
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = useCallback(
    () =>
      api.load().then(
        (loaded) => {
          setImage(loaded);
          setState("ready");
        },
        (e) => {
          setError(messageOf(e));
          setState("failed");
        },
      ),
    [api],
  );
  useEffect(() => void load(), [load]);

  const run = async (change: () => Promise<string | null>) => {
    setState("busy");
    setError(null);
    try {
      setImage(await change());
      setIsDeleting(false);
    } catch (e) {
      setError(messageOf(e));
    }
    setState("ready");
  };
  const add = (from: "camera" | "library") =>
    run(async () => {
      const picked = await pickPhoto(from);
      return picked ? api.save(picked) : image;
    });

  const busy = state === "busy";
  const text = [styles.text, { color: c.textSub }];
  return (
    <View style={styles.box} testID="gym-photo">
      {state === "loading" ? <Text style={[text, styles.center]}>Wczytuję zdjęcie</Text> : null}
      {image ? (
        <Image
          source={{ uri: photoSrc(image) }}
          accessibilityLabel="Moje zdjęcie maszyny"
          contentFit="contain"
          style={{ width: side, height: side, alignSelf: "center" }}
        />
      ) : null}
      {state !== "loading" && state !== "failed" && !image ? (
        <Text style={text}>Dodaj zdjęcie maszyny, na której robisz to ćwiczenie na tej siłowni. Widzisz je tylko Ty.</Text>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={[text, { color: c.error }]}>
          {error}
        </Text>
      ) : null}
      {state === "loading" ? null : state === "failed" ? (
        <Button
          variant="secondary"
          onPress={() => {
            setState("loading");
            setError(null);
            void load();
          }}
        >
          Spróbuj ponownie
        </Button>
      ) : isDeleting ? (
        <>
          <Button variant="danger" loading={busy} onPress={() => void run(async () => (await api.remove(), null))}>
            Usuń zdjęcie
          </Button>
          <Button variant="secondary" disabled={busy} onPress={() => setIsDeleting(false)}>
            Zostaw
          </Button>
        </>
      ) : (
        <>
          <Button variant={image ? "secondary" : "primary"} loading={busy} onPress={() => void add("camera")}>
            {image ? "Zrób nowe" : "Zrób zdjęcie"}
          </Button>
          <Button variant="secondary" disabled={busy} onPress={() => void add("library")}>
            Wybierz z galerii
          </Button>
          {image ? (
            <Button variant="ghost" disabled={busy} onPress={() => (setError(null), setIsDeleting(true))}>
              Usuń
            </Button>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  center: { textAlign: "center", paddingVertical: 24 },
});
