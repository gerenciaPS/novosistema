const EARTH_RADIUS_KM = 6371;

function radians(value: number) {
  return (value * Math.PI) / 180;
}

export function calcularDistanciaKm(
  origem: { latitude: number; longitude: number },
  destino: { latitude: number; longitude: number },
) {
  const latitudeDelta = radians(destino.latitude - origem.latitude);
  const longitudeDelta = radians(destino.longitude - origem.longitude);
  const latitudeOrigem = radians(origem.latitude);
  const latitudeDestino = radians(destino.latitude);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(latitudeOrigem) * Math.cos(latitudeDestino) * Math.sin(longitudeDelta / 2) ** 2;
  return Math.round(EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}
