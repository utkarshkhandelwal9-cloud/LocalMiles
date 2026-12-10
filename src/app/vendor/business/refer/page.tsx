"use client";

import { useBusiness } from "@/components/vendor/business/useBusiness";
import { VendorRefer } from "@/components/vendor/VendorRefer";

export default function BusinessRefer() {
  const { data } = useBusiness();
  return <VendorRefer businessName={data.profile.name} />;
}
