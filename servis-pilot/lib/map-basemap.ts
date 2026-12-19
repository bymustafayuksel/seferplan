import type L from 'leaflet';
import {maplibreGL} from '@maplibre/maplibre-gl-leaflet';
import {setWorkerUrl} from 'maplibre-gl';

setWorkerUrl(new URL('maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url).toString());

export function addBasemap(map:L.Map){
 return maplibreGL({style:'https://tiles.openfreemap.org/styles/liberty'}).addTo(map);
}
