'use client';
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Crosshair } from 'lucide-react';
import { addBasemap } from '@/lib/map-basemap';
import type { Position, Stop } from '@/lib/domain';

const vehicleSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>`;

export default function LiveMap({ stop, position }: { stop?: Stop; position?: Position }) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const centered = useRef(false);

  useEffect(() => {
    if (!element.current) return;
    map.current = L.map(element.current, {
      scrollWheelZoom: true,
      touchZoom: true,
      dragging: true,
    }).setView([stop?.latitude ?? 40.735, stop?.longitude ?? 31.604], 14);
    addBasemap(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => {
      map.current?.remove();
      map.current = null;
      centered.current = false;
    };
  }, []); // map owns its DOM for the mounted trip

  useEffect(() => {
    if (!map.current || !layer.current) return;
    layer.current.clearLayers();
    const points: L.LatLngTuple[] = [];
    if (stop) {
      const point: L.LatLngTuple = [stop.latitude, stop.longitude];
      points.push(point);
      L.circleMarker(point, {
        radius: 9,
        color: '#FFFFFF',
        weight: 3,
        fillColor: '#0F172A',
        fillOpacity: 1,
      })
        .bindTooltip('Biniş durağı')
        .addTo(layer.current);
    }
    if (position) {
      const point: L.LatLngTuple = [position.latitude, position.longitude];
      points.push(point);
      L.circle(point, {
        radius: Math.min(position.accuracy, 300),
        color: '#D97706',
        weight: 1.4,
        fillOpacity: 0.1,
      }).addTo(layer.current);
      L.marker(point, {
        icon: L.divIcon({
          className: 'vehicle-marker',
          html: vehicleSvg,
          iconSize: [42, 42],
          iconAnchor: [21, 21],
        }),
      })
        .bindTooltip('Servis aracı · son konum')
        .addTo(layer.current);
    }
    if (points.length && !centered.current) {
      map.current.fitBounds(L.latLngBounds(points).pad(0.4), { maxZoom: 15 });
      if (position) centered.current = true;
    }
  }, [stop, position]);

  return (
    <div className="map-wrap">
      <div className="map" ref={element} aria-label="Biniş durağı ve servis aracının son konumu" />
      {position ? (
        <button
          type="button"
          className="map-recenter"
          onClick={() =>
            map.current?.setView([position.latitude, position.longitude], map.current.getZoom(), {
              animate: true,
            })
          }
        >
          <Crosshair size={16} aria-hidden="true" /> Araca dön
        </button>
      ) : null}
    </div>
  );
}
