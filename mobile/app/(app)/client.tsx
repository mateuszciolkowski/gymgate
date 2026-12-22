import { useLocalSearchParams } from "expo-router";
import { ClientScreen, type ClientParams } from "@/features/coach/ClientScreen";

export default function Client() {
  const params = useLocalSearchParams<ClientParams & Record<string, string>>();
  // Another person is another screen: nothing read for the previous one may stay.
  return <ClientScreen key={params.userId} {...params} />;
}
