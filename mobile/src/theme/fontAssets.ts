import { ArchivoBlack_400Regular } from "@expo-google-fonts/archivo-black/400Regular";
import { Barlow_400Regular } from "@expo-google-fonts/barlow/400Regular";
import { Barlow_500Medium } from "@expo-google-fonts/barlow/500Medium";
import { Barlow_600SemiBold } from "@expo-google-fonts/barlow/600SemiBold";
import { Barlow_700Bold } from "@expo-google-fonts/barlow/700Bold";
import { Barlow_800ExtraBold } from "@expo-google-fonts/barlow/800ExtraBold";
import { Barlow_900Black } from "@expo-google-fonts/barlow/900Black";
import { BarlowCondensed_600SemiBold } from "@expo-google-fonts/barlow-condensed/600SemiBold";
import { BarlowCondensed_700Bold } from "@expo-google-fonts/barlow-condensed/700Bold";
import { BarlowCondensed_800ExtraBold } from "@expo-google-fonts/barlow-condensed/800ExtraBold";
import { BarlowCondensed_900Black } from "@expo-google-fonts/barlow-condensed/900Black";
import { ChakraPetch_700Bold } from "@expo-google-fonts/chakra-petch/700Bold";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_400Regular_Italic } from "@expo-google-fonts/dm-sans/400Regular_Italic";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { IBMPlexMono_600SemiBold } from "@expo-google-fonts/ibm-plex-mono/600SemiBold";
import { InterTight_800ExtraBold } from "@expo-google-fonts/inter-tight/800ExtraBold";

// big-shoulders-display (0.2.x, the last release under that name) has no per-weight entry points; require the one file.
const BigShouldersDisplay_900Black: number = require("@expo-google-fonts/big-shoulders-display/BigShouldersDisplay_900Black.ttf");

/**
 * Passed to expo-font `useFonts`. Same weights as the PWA loads via @fontsource; the last five are the crazy-theme
 * display fonts (ADR 032), one weight each.
 */
export const fontAssets = {
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
  Barlow_700Bold,
  Barlow_800ExtraBold,
  Barlow_900Black,
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
  BarlowCondensed_800ExtraBold,
  BarlowCondensed_900Black,
  DMSans_400Regular,
  DMSans_400Regular_Italic,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
  ChakraPetch_700Bold,
  IBMPlexMono_600SemiBold,
  BigShouldersDisplay_900Black,
  ArchivoBlack_400Regular,
  InterTight_800ExtraBold,
};
