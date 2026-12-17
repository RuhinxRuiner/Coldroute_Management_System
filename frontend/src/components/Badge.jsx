// Status pill with a coloured dot. Unknown words fall back to grey.
const TONES = {
  DELIVERED: "green", APPROVED: "green", RECEIVED: "green", FULFILLED: "green", NONE: "green",
  IN_TRANSIT: "blue", PLANNED: "blue",
  PENDING: "orange", MINOR: "orange",
  CANCELLED: "red", REJECTED: "red", CRITICAL: "red",
  CARRIER: "red", SUPPLIER: "orange",
  // features 4-6
  ON_TIME: "green", SAFE: "green", DELAYED: "red", AT_RISK: "red",
};
const nice = (v) => String(v).toLowerCase().replace("_", " ").replace(/^\w/, (c) => c.toUpperCase());

export default function Badge({ value }) {
  return <span className={`badge ${TONES[value] ?? "grey"}`}><i />{nice(value)}</span>;
}
