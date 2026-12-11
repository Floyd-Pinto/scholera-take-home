"use client";
import { useEffect, useState } from "react";

// Loads course data once, and gives screens a send() function for changes.
export function useCourse(api) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(api)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(setData)
      .catch(() => setError("Could not load the course. Refresh to try again."));
  }, [api]);

  async function send(action, fields) {
    fields.set("action", action);
    const res = await fetch(api, { method: "POST", body: fields }).catch(() => null);
    const result = await res?.json().catch(() => null);
    if (!res?.ok) throw new Error(result?.error ?? "Could not reach the server.");
    setData(result);
  }

  return { data, error, send };
}
