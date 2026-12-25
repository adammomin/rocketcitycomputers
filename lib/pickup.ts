const city = "Madison, AL";
const phone = "(571) 343-0243";

// Public pickup details only. Shipping and returns have separate private settings.
export const pickup = {
  business: "FallSoft Computer",
  city,
  address: `8470 Hwy 72 W, ${city} 35758`,
  phone,
  tel: "tel:+1" + phone.replace(/\D/g, ""),
} as const;

export const pickupSummary = [
  pickup.business,
  pickup.address,
  pickup.phone,
].join(" · ");
