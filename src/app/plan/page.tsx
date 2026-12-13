import type { Metadata } from "next";
import { Suspense } from "react";
import { TripBuilder } from "@/components/plan/TripBuilder";

export const metadata: Metadata = {
  title: "Plan a trip",
  description: "Build a day-by-day plan around your stay and the passport perks you'll unlock.",
};

export default function PlanPage() {
  return (
    <Suspense>
      <TripBuilder />
    </Suspense>
  );
}
