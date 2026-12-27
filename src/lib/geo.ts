// Coordonnées réelles des principales villes camerounaises couvertes par la plateforme.
// Utilisées uniquement pour situer une ville sur la carte — jamais pour prétendre à une
// position GPS exacte d'un vendeur ou d'un colis (voir jitterFromId ci-dessous).
const CITY_COORDINATES: Record<string, [number, number]> = {
  "yaounde": [3.848, 11.5021],
  "yaoundé": [3.848, 11.5021],
  "douala": [4.0511, 9.7679],
  "bafoussam": [5.4737, 10.4176],
  "kribi": [2.9333, 9.9167],
  "buea": [4.156, 9.2632],
  "garoua": [9.3017, 13.3921],
  "maroua": [10.591, 14.3159],
  "ngaoundere": [7.3167, 13.5833],
  "ngaoundéré": [7.3167, 13.5833],
  "bertoua": [4.5833, 13.6833],
  "ebolowa": [2.9, 11.15],
  "limbe": [4.0227, 9.2115],
  "edea": [3.8, 10.1333],
  "édéa": [3.8, 10.1333],
  "dschang": [5.4443, 10.0531],
  "bamenda": [5.9631, 10.1591],
  "nkongsamba": [4.9547, 9.9403],
};

const normalize = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/**
 * Retrouve les coordonnées réelles du centre d'une ville à partir d'un texte libre
 * (ex: "Yaoundé", "yaounde, quartier Bastos"). Retourne null si la ville n'est pas
 * reconnue — dans ce cas l'appelant doit exclure l'entrée plutôt que d'inventer une position.
 */
export function resolveCityCoordinates(cityText?: string | null): [number, number] | null {
  if (!cityText) return null;
  const normalized = normalize(cityText);
  const directMatch = CITY_COORDINATES[normalized];
  if (directMatch) return directMatch;

  const knownCity = Object.keys(CITY_COORDINATES).find((city) => normalized.includes(city));
  return knownCity ? CITY_COORDINATES[knownCity] : null;
}

/**
 * Décale légèrement une position (quelques centaines de mètres, de façon déterministe
 * à partir d'un identifiant) pour éviter que plusieurs vendeurs d'une même ville se
 * superposent exactement sur la carte. Reste une position approximative à l'échelle
 * de la ville, jamais une position GPS réelle du vendeur.
 */
export function jitterFromId([lat, lng]: [number, number], id: string): [number, number] {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  const angle = (hash % 360) * (Math.PI / 180);
  const radiusKm = 0.6 + (hash % 100) / 100;
  const deltaLat = (radiusKm / 111) * Math.cos(angle);
  const deltaLng = (radiusKm / (111 * Math.cos(lat * (Math.PI / 180)))) * Math.sin(angle);
  return [lat + deltaLat, lng + deltaLng];
}

/** Point médian entre deux coordonnées, pour un zoom initial qui cadre bien un trajet. */
export function midpoint([lat1, lng1]: [number, number], [lat2, lng2]: [number, number]): [number, number] {
  return [(lat1 + lat2) / 2, (lng1 + lng2) / 2];
}
