import type { BusinessType, BusinessVendorData, StayType, StayVendorData } from "./types";
import { newId } from "./store";

/** What a vendor tells us at sign-up. Shared by the sign-up forms and by loading a real account onto a new device. */
export interface ListingInput {
  name: string;
  type: string;
  destinationSlug: string;
  area: string;
  address: string;
  mapsUrl?: string;
  description: string;
  email: string;
  phone: string;
  status?: "live" | "in-review";
}

export function newStaysData(l: ListingInput & { checkIn: string; checkOut: string; rooms?: { name: string; sleeps: number; bed: string; basePrice: number; units: number }[] }): StayVendorData {
  return {
    property: {
      name: l.name,
      type: l.type as StayType,
      destinationSlug: l.destinationSlug,
      area: l.area,
      address: l.address,
      mapsUrl: l.mapsUrl || undefined,
      description: l.description,
      checkIn: l.checkIn,
      checkOut: l.checkOut,
      contactEmail: l.email,
      contactPhone: l.phone,
      amenities: [],
      photos: [],
      status: l.status ?? "in-review",
    },
    rooms: (l.rooms ?? []).map((r) => ({ id: newId("room"), size: "", features: [], ...r })),
    inventory: {},
    rates: {},
  };
}

export function newBusinessData(l: ListingInput & { hours: string }, radiusM: number): BusinessVendorData {
  return {
    profile: {
      name: l.name,
      type: l.type as BusinessType,
      destinationSlug: l.destinationSlug,
      area: l.area,
      address: l.address,
      mapsUrl: l.mapsUrl || undefined,
      description: l.description,
      hours: l.hours,
      contactEmail: l.email,
      contactPhone: l.phone,
      status: l.status ?? "in-review",
    },
    offers: [],
    redemptions: [],
    geo: { location: null, approved: null, status: "unset", zoneIds: [], radiusM, notifyNearby: true },
    geoStats: {},
  };
}

/** The first room a new hotel gets, from the number of rooms and starting price on the sign-up form. */
export function starterRoom(type: string, units: number, basePrice: number) {
  const hostel = type === "Hostel";
  return { name: hostel ? "Dorm bed" : "Standard Room", sleeps: hostel ? 1 : 2, bed: hostel ? "Bunk bed" : "Double bed", basePrice, units };
}
