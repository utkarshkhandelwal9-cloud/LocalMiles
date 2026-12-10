export function VegMark({ veg }: { veg?: boolean }) {
  if (veg === undefined) return null;
  return (
    <span title={veg ? "Vegetarian" : "Non-vegetarian"} className={`mr-1 inline-flex h-3.5 w-3.5 items-center justify-center border align-[-2px] ${veg ? "border-green-700" : "border-red-700"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${veg ? "bg-green-700" : "bg-red-700"}`} />
      <span className="sr-only">{veg ? "Vegetarian" : "Non-vegetarian"}</span>
    </span>
  );
}
