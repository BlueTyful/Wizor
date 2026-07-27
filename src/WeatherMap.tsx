import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

// Correction de l'icône par défaut de Leaflet sous React
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

interface WeatherMapProps {
  lat: number;
  lon: number;
  cityName: string;
  temp: number;
  unitSymbol: string;
  onLocationSelect: (lat: number, lon: number) => void;
}

// Composant interne pour recentrer la carte quand les coordonnées changent
function MapRecenter({ lat, lon }: { lat: number; lon: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lon], 10, { duration: 1.5 });
  }, [lat, lon, map]);
  return null;
}

// Composant interne pour intercepter les clics sur la carte
function MapClickHandler({ onLocationSelect }: { onLocationSelect: (lat: number, lon: number) => void }) {
  useMapEvents({
    click: (e) => {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function WeatherMap({ lat, lon, cityName, temp, unitSymbol, onLocationSelect }: WeatherMapProps) {
  return (
    <div className="map-wrapper">
      <MapContainer center={[lat, lon]} zoom={10} scrollWheelZoom={false} className="leaflet-container-custom">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[lat, lon]}>
          <Popup>
            <strong>{cityName}</strong><br />
            {temp}{unitSymbol}
          </Popup>
        </Marker>
        <MapRecenter lat={lat} lon={lon} />
        <MapClickHandler onLocationSelect={onLocationSelect} />
      </MapContainer>
    </div>
  );
}