import { Suspense } from "react";
import MonthView from "./components/MonthView";

export default function Home() {
  return (
    <Suspense fallback={null}>
      <MonthView />
    </Suspense>
  );
}
