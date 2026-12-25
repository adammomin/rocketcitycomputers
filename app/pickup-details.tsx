import { pickup } from "../lib/pickup";

export default function PickupDetails() {
  return (
    <address className="pickup-details">
      <b>Pickup by appointment · {pickup.business}</b>
      <span>{pickup.address}</span>
      <a href={pickup.tel}>{pickup.phone}</a>
    </address>
  );
}
