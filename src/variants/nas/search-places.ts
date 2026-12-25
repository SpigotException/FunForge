import { type Point } from "./map";

export type FoundPlace = Point & { id: string; name: string; detail: string };

type Answer = {
  features: {
    geometry: { coordinates: [number, number] };
    properties: Partial<
      Record<
        "name" | "street" | "housenumber" | "city" | "state" | "country",
        string
      >
    >;
  }[];
};

/**
 * Asks Photon, a free search for OpenStreetMap by Komoot. It asks for fair
 * use, so only search when somebody submits and not while they type.
 */
export async function searchPlaces(text: string): Promise<FoundPlace[]> {
  const query = new URLSearchParams({ q: text, lang: "de", limit: "5" });
  const response = await fetch(
    `https://photon.komoot.io/api/?${query.toString()}`,
    { signal: AbortSignal.timeout(10_000) },
  );
  if (!response.ok) throw new Error(`Photon answered ${response.status}`);
  const { features } = (await response.json()) as Answer;
  return features.map(({ geometry, properties }, index) => {
    const { name, street, housenumber, city, state, country } = properties;
    const address = [street, housenumber].filter(Boolean).join(" ");
    const title = [name, address, city].find(Boolean) ?? text;
    return {
      id: String(index),
      name: title.slice(0, 80),
      detail: [address, city, state, country]
        .filter((part) => part && part !== title)
        .join(", "),
      lng: geometry.coordinates[0],
      lat: geometry.coordinates[1],
    };
  });
}
