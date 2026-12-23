import { keepPreviousData } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { api } from "~/trpc/react";

const DELAY_MS = 150;

/** Searches people and events while typing. */
export function useSearch(enabled: boolean) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const result = api.people.search.useQuery(
    { query },
    { enabled, placeholderData: keepPreviousData },
  );
  return { text, setText, result };
}
