import { Suspense } from "react";
import YearView from "../components/YearView";

export default function YearPage() {
  return (
    <Suspense fallback={null}>
      <YearView />
    </Suspense>
  );
}
