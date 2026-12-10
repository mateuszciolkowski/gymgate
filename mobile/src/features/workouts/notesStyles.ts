import { StyleSheet } from "react-native";
import { fonts } from "@/theme";

/** Label and text of a workout notes block, shared by the summary card and the timer card. */
export const notesStyles = StyleSheet.create({
  notesLabel: {
    fontFamily: fonts.dmSans[700],
    fontSize: 10,
    lineHeight: 15,
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  notesText: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 21 },
});
