/** Towns where LocalMiles is open for bookings. Every other destination shows as "Coming soon". */
export const LIVE_DESTINATIONS = ["rishikesh"];

export const isLive = (destinationSlug: string) => LIVE_DESTINATIONS.includes(destinationSlug);
