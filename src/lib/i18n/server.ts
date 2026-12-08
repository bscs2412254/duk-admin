import { cookies } from "next/headers";
import { makeT, type TFunction } from "@/lib/i18n";
import { parsePreferences, type Preferences } from "@/lib/preferences";

export async function getPreferences(): Promise<Preferences> {
  const store = await cookies();
  return parsePreferences((name) => store.get(name)?.value);
}

/** The translate function for server components, in the current user's language. */
export async function getT(): Promise<TFunction> {
  const { locale } = await getPreferences();
  return makeT(locale);
}
