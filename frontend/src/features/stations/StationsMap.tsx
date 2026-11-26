import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { NearbyStation } from '../../types';

interface Props {
  center: { lat: number; lng: number };
  centerLabel?: string;
  radiusKm: number;
  stations: NearbyStation[];
  onSelect: (id: string) => void;
}

const stationIcon = (available: number) =>
  L.divIcon({
    className: '',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div style="width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;
      background:${available > 0 ? '#10b981' : '#f59e0b'};color:#fff;font-size:16px;border:3px solid #fff;
      box-shadow:0 2px 8px rgba(0,0,0,.35)">⚡</div>`,
  });

export default function StationsMap({ center, centerLabel = 'You are here', radiusKm, stations, onSelect }: Props) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // create the map once
  useEffect(() => {
    if (!elRef.current) return;
    const map = L.map(elRef.current).setView([19.076, 72.8777], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // redraw markers whenever the search result changes
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    L.circleMarker([center.lat, center.lng], {
      radius: 8,
      color: '#ffffff',
      weight: 3,
      fillColor: '#2563eb',
      fillOpacity: 1,
    })
      .bindTooltip(centerLabel)
      .addTo(layer);

    const area = L.circle([center.lat, center.lng], {
      radius: radiusKm * 1000,
      color: '#10b981',
      weight: 1,
      fillOpacity: 0.05,
    }).addTo(layer);

    stations.forEach((s) => {
      L.marker([s.latitude, s.longitude], { icon: stationIcon(s.availableChargers) })
        .bindTooltip(`${s.name} · ${s.availableChargers}/${s.totalChargers} available`)
        .on('click', () => onSelectRef.current(s.id))
        .addTo(layer);
    });

    map.fitBounds(area.getBounds(), { padding: [20, 20] });
  }, [center.lat, center.lng, centerLabel, radiusKm, stations]);

  return <div ref={elRef} className="h-full w-full" />;
}