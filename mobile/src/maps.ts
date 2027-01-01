type Destination = { name: string; lat: number; lon: number; address?: string };

/** Opens the Google Maps app if it is installed, otherwise the browser. Starts from where the phone is. */
export function directionsUrl({ name, lat, lon, address }: Destination) {
  // The town is added because a street name on its own could match a different town.
  const to = !address ? `${lat},${lon}` : address.toLowerCase().includes(name.toLowerCase()) ? address : `${address}, ${name}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(to)}&dir_action=navigate`;
}
