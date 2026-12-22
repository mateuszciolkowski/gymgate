import { z } from "zod";

/** Push services of Chrome, Safari, Firefox and Edge. The server calls these addresses, so nothing else is accepted. */
const PROVIDERS = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

const isProviderAddress = (address: string): boolean => {
  if (!URL.canParse(address)) return false;
  const url = new URL(address);
  return url.protocol === "https:" && !url.port && !url.username && !url.password && PROVIDERS.some((p) => p.test(url.hostname));
};

export const deviceSchema = z.object({
  body: z.object({ address: z.string().max(2000).refine(isProviderAddress, "Ta przeglądarka nie obsługuje powiadomień GymGate") }),
});
