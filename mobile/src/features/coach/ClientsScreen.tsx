import { useIsFocused, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import { workoutsWord } from "@/domain/formatters";
import { useDb, useSync } from "@/providers";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { Button, EmptyState, Modal, ScreenContainer, ScreenHeader, showToast } from "@/ui";
import { keepDraftsOf } from "./clientPlanDraft";
import { inviteLink, useCoachApi, type ClientList } from "./coachApi";
import { setIsCoach } from "./coachStore";
import { CardTitle, LoadState, message, Note, shortDate, useCard } from "./parts";

const DAY = 24 * 60 * 60 * 1000;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

function lastWorkout(iso: string | null): string {
  if (!iso) return "Jeszcze bez treningu";
  const days = Math.round((midnight(new Date()) - midnight(new Date(iso))) / DAY);
  return `Ostatni trening: ${days <= 0 ? "dziś" : days === 1 ? "wczoraj" : `${days} dni temu`}`;
}

function thisWeek(dates: string[]): string {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)).getTime();
  const n = dates.filter((d) => new Date(d).getTime() >= monday).length;
  return `${n} ${workoutsWord(n)} w tym tygodniu`;
}

/** "Podopieczni" (ADR 074, PWA ClientsScreen): who the coach works with, and the invitations nobody has used yet. Online only. */
export function ClientsScreen() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const card = useCard();
  const router = useRouter();
  const api = useCoachApi();
  const focused = useIsFocused();
  const { offline } = useSync();
  const { userId: coachId } = useDb();
  const [list, setList] = useState<ClientList | null>(null);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState<{ code: string; expiresAt: string } | null>(null);
  const [busy, setBusy] = useState(false);

  /** An answer after logging out must not make the next account a coach. */
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);
  const load = useCallback(
    () =>
      api.clients().then(
        (l) => {
          setList(l);
          keepDraftsOf(coachId, l.clients.map((person) => person.userId));
          setError("");
          if (mounted.current) setIsCoach(l.clients.length + l.invites.length > 0);
        },
        (e) => setError(message(e)),
      ),
    [api, coachId],
  );
  // Again after each visit to a person: their plan or the cooperation may have changed.
  useEffect(() => {
    if (focused && !offline) void load();
  }, [focused, offline, load]);

  const add = async () => {
    setBusy(true);
    try {
      setInvite(await api.createInvite());
      if (mounted.current) setIsCoach(true); // "Podopieczni" appears in the menu
      void load();
    } catch (e) {
      showToast(message(e));
    }
    setBusy(false);
  };
  const cancel = (id: string) => api.endLink(id).then(load, (e) => showToast(message(e)));
  const share = (code: string) =>
    Share.share({ message: `Zostań moim podopiecznym w GymGate: ${inviteLink(code)}\nKod do wpisania w aplikacji: ${code}` }).catch(() => showToast("Nie udało się wysłać. Przepisz kod."));
  const back = () => (router.canGoBack() ? router.back() : router.replace("/home"));

  return (
    <ScreenContainer>
      <ScreenHeader title="Podopieczni" onBack={back} />
      {!list ? (
        offline ? (
          <EmptyState title="Podopieczni wymagają połączenia z internetem." />
        ) : (
          <LoadState error={error} onRetry={() => { setError(""); void load(); }} />
        )
      ) : (
        <>
          {list.clients.length === 0 ? (
            <EmptyState title="Nie masz jeszcze podopiecznych" description="Wyślij komuś kod. Gdy się zgodzi, ułożysz tej osobie plan, a ona zobaczy zmiany u siebie." />
          ) : null}
          {list.clients.map(({ linkId, userId, firstName, lastName, ...person }) => (
            <Pressable
              key={linkId}
              accessibilityRole="button"
              testID={`client-${userId}`}
              onPress={() => router.push({ pathname: "/client", params: { linkId, userId, firstName, lastName } })}
              style={card}
            >
              <CardTitle>{`${firstName} ${lastName}`}</CardTitle>
              <Note tone="textSub">{`${lastWorkout(person.lastWorkoutAt)} · ${thisWeek(person.recentWorkouts)}`}</Note>
              <Note>{person.activePlanName ? `Aktywny plan: ${person.activePlanName}` : "Bez aktywnego planu"}</Note>
            </Pressable>
          ))}
          {list.invites.map((i) => (
            <View key={i.id} style={styles.invite}>
              <View style={styles.flex}>
                <Note>{`Zaproszenie czeka, ważne do ${shortDate(i.expiresAt)}`}</Note>
              </View>
              <Button variant="ghost" testID={`invite-cancel-${i.id}`} accessibilityLabel="Anuluj zaproszenie" onPress={() => void cancel(i.id)}>
                Anuluj
              </Button>
            </View>
          ))}
          <Button testID="client-add" size="lg" fullWidth loading={busy} disabled={offline} onPress={() => void add()} style={styles.add}>
            Dodaj podopiecznego
          </Button>
        </>
      )}

      <Modal isOpen={invite !== null} onClose={() => setInvite(null)} title="Wyślij zaproszenie" maxWidth="sm">
        {invite ? (
          <>
            <Text style={[styles.text, { color: c.textSub }]}>
              {`Kod jest dla jednej osoby i działa do ${shortDate(invite.expiresAt)}. W aplikacji wpisuje się go w Ustawieniach, w wierszu „Trener”.`}
            </Text>
            <Text selectable style={[styles.code, display(800, true), { color: c.text }]}>
              {invite.code}
            </Text>
            <Button testID="invite-share" fullWidth onPress={() => void share(invite.code)}>
              Wyślij link
            </Button>
          </>
        ) : null}
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  invite: { flexDirection: "row", alignItems: "center", gap: 12 },
  add: { marginTop: 16 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  code: { fontFamily: pwaBarlow[800], fontSize: 30, lineHeight: 38, letterSpacing: 3, textAlign: "center", marginVertical: 16 },
});
