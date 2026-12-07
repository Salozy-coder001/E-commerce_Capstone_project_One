const DELIVERY_ZONES = [
  { city: 'Lagos', fee: 2500, minDays: 1, maxDays: 2, label: 'Lagos Metro (1-2 days)' },
  { city: 'Enugu', fee: 1500, minDays: 1, maxDays: 2, label: 'Enugu Hub (1-2 days)' },
  { city: 'Abuja', fee: 3500, minDays: 2, maxDays: 3, label: 'Abuja FCT (2-3 days)' },
  { city: 'Port Harcourt', fee: 3000, minDays: 2, maxDays: 3, label: 'Port Harcourt (2-3 days)' },
  { city: 'Ibadan', fee: 2800, minDays: 2, maxDays: 3, label: 'Ibadan (2-3 days)' },
  { city: 'Kano', fee: 4500, minDays: 3, maxDays: 5, label: 'Kano (3-5 days)' },
];

function computeDeliveryInfo(cityName) {
  const zone =
    DELIVERY_ZONES.find((z) => z.city.toLowerCase() === String(cityName || '').trim().toLowerCase()) ||
    DELIVERY_ZONES[0];

  const eta = new Date();
  eta.setDate(eta.getDate() + zone.maxDays);
  const estimatedDate = eta.toISOString().slice(0, 10);

  return {
    city: zone.city,
    fee: zone.fee,
    minDays: zone.minDays,
    maxDays: zone.maxDays,
    estimatedDate,
    label: zone.label,
  };
}

module.exports = { DELIVERY_ZONES, computeDeliveryInfo };
