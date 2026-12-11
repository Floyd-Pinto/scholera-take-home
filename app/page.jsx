import { Suspense } from "react";
import Frame from "./frame";

export default function Page() {
  return <Suspense fallback={<p>Loading…</p>}><Frame page="modules" /></Suspense>;
}
