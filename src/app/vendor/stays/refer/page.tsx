"use client";

import { useStays } from "@/components/vendor/stays/useStays";
import { VendorRefer } from "@/components/vendor/VendorRefer";

export default function StaysRefer() {
  const { data } = useStays();
  return <VendorRefer businessName={data.property.name} />;
}
