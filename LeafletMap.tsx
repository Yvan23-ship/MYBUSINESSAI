import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapMarker = {
  id: string;
  position: [number, number];
  label: string;
  sublabel?: string;
  color?: string;
};

export type MapPath = {
  from: [number, number];
  to: [number, number];
  /** Avancement du point mobile sur le trajet, de 0 (départ) à 1 (arrivée). */
  progress: number;
  color?: string;
  fromLabel?: string;
  toLabel?: string;
};

function dotIcon(color: string, big = false) {
  const size = big ? 30 : 20;
  return L.divIcon({
    className: "",
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.35)"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/**
 * Carte Leaflet/OpenStreetMap réutilisable : soit une liste de marqueurs (annuaire,
 * vendeurs à proximité), soit un trajet avec un point mobile (simulation de livraison).
 * Ne fait aucun appel réseau hors des tuiles OSM — les coordonnées viennent de l'appelant.
 */
export default function LeafletMap({
  markers = [],
  path,
  height = 280,
  zoom,
  center,
  onMarkerClick,
}: {
  markers?: MapMarker[];
  path?: MapPath;
  height?: number;
  zoom?: number;
  center?: [number, number];
  onMarkerClick?: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    mapRef.current = map;
    // Le conteneur peut être mesuré à 0 s'il vient d'apparaître dans un modal.
    setTimeout(() => map.invalidateSize(), 60);
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const layerGroup = L.layerGroup().addTo(map);
    const bounds: [number, number][] = [];

    markers.forEach((marker) => {
      const markerLayer = L.marker(marker.position, { icon: dotIcon(marker.color || "#065f46") })
        .bindTooltip(marker.sublabel ? `${marker.label} · ${marker.sublabel}` : marker.label, { direction: "top", offset: [0, -8] })
        .addTo(layerGroup);
      if (onMarkerClick) markerLayer.on("click", () => onMarkerClick(marker.id));
      bounds.push(marker.position);
    });

    if (path) {
      L.polyline([path.from, path.to], { color: path.color || "#065f46", weight: 3, dashArray: "6 8", opacity: 0.65 }).addTo(layerGroup);
      L.marker(path.from, { icon: dotIcon("#78716c") }).bindTooltip(path.fromLabel || "Départ", { direction: "top", offset: [0, -8] }).addTo(layerGroup);
      L.marker(path.to, { icon: dotIcon("#78716c") }).bindTooltip(path.toLabel || "Destination", { direction: "top", offset: [0, -8] }).addTo(layerGroup);
      const lat = path.from[0] + (path.to[0] - path.from[0]) * path.progress;
      const lng = path.from[1] + (path.to[1] - path.from[1]) * path.progress;
      L.marker([lat, lng], { icon: dotIcon(path.color || "#f97316", true) }).addTo(layerGroup);
      bounds.push(path.from, path.to);
    }

    if (bounds.length === 1) map.setView(bounds[0], zoom ?? 12);
    else if (bounds.length > 1) map.fitBounds(bounds, { padding: [32, 32] });
    else if (center) map.setView(center, zoom ?? 6);

    return () => { layerGroup.remove(); };
  }, [markers, path, center, zoom, onMarkerClick]);

  return <div ref={containerRef} style={{ height }} className="w-full overflow-hidden rounded-2xl" />;
}
