import { useEffect, useState } from "react";

export function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash || "#/");
  useEffect(() => {
    const onChange = () => setHash(window.location.hash || "#/");
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const raw = hash.replace(/^#/, "") || "/";
  const [pathPart, queryPart] = raw.split("?");
  const path = pathPart?.startsWith("/") ? pathPart : `/${pathPart ?? ""}`;
  const parts = path.split("/").filter(Boolean);
  const query = new URLSearchParams(queryPart ?? "");
  return { path, parts, query };
}
