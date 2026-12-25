import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { MapPin, Navigation, Search, X, Loader2 } from 'lucide-react';

// Fix Leaflet default marker icon path issue in Vite
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

// Default fallback city: New Delhi [lat, lng]
const DEFAULT_CITY_LAT_LNG = [28.6139, 77.209];

// Custom icon creator
const createCustomPin = (color = '#4f46e5') => {
  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="background-color: ${color}; width: 28px; height: 28px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.3); border: 2px solid #ffffff;">
        <div style="width: 10px; height: 10px; background-color: #ffffff; border-radius: 50%;"></div>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
};

// Component to handle map clicks and drop a pin
const MapClickHandler = ({ onLocationSelect, readOnly, onReverseGeocode }) => {
  useMapEvents({
    click(e) {
      if (readOnly) return;
      const { lat, lng } = e.latlng;
      onLocationSelect([lng, lat]);
      if (onReverseGeocode) onReverseGeocode(lat, lng);
    },
  });
  return null;
};

// Component to capture map instance and sync center
const MapController = ({ center, zoom, setMapInstance }) => {
  const map = useMap();

  useEffect(() => {
    if (setMapInstance) setMapInstance(map);
  }, [map, setMapInstance]);

  useEffect(() => {
    if (center && center.length === 2 && !isNaN(center[0]) && !isNaN(center[1])) {
      map.setView(center, zoom || 15);
    }
  }, [center, zoom, map]);

  return null;
};

/**
 * Reusable SimpleMap Component with Address Search & Autocomplete
 *
 * Props:
 *  value        - [lng, lat] GeoJSON coordinates (the dropped pin)
 *  onChange     - Callback ([lng, lat]) => void
 *  readOnly     - Disable click-to-pin & address search
 *  markers      - Array of item objects for the feed map view
 *  height       - CSS height string (e.g. '380px')
 *  zoom         - Initial zoom level
 *  externalCenter - [lng, lat] from parent (e.g. "Near Me" coords); drives map center
 */
export const SimpleMap = ({
  value = null,
  onChange = null,
  readOnly = false,
  markers = [],
  height = '380px',
  zoom = 14,
  externalCenter = null,
}) => {
  const [center, setCenter] = useState(DEFAULT_CITY_LAT_LNG);
  const [mapInstance, setMapInstance] = useState(null);
  const [isLocating, setIsLocating] = useState(false);

  // Address search states
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [resolvedAddress, setResolvedAddress] = useState('');
  const searchContainerRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Sync map center when externalCenter changes (e.g. "Near Me" on FeedPage)
  useEffect(() => {
    if (
      externalCenter &&
      Array.isArray(externalCenter) &&
      externalCenter.length === 2 &&
      !isNaN(externalCenter[0]) &&
      !isNaN(externalCenter[1])
    ) {
      const [lng, lat] = externalCenter;
      setCenter([lat, lng]);
      if (mapInstance) {
        mapInstance.flyTo([lat, lng], zoom || 14, { duration: 1.2 });
      }
    }
  }, [externalCenter, mapInstance, zoom]);

  // Close suggestions dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reverse geocoding (lat/lng → address string)
  const fetchReverseGeocode = useCallback(async (lat, lon) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`,
        { headers: { 'Accept-Language': 'en' } }
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.display_name) {
          setResolvedAddress(data.display_name);
          setSearchQuery(data.display_name);
        }
      }
    } catch {
      // Silently fail — reverse geocode is best-effort
    }
  }, []);

  // On mount: center on existing value, or try browser geolocation
  useEffect(() => {
    if (value && Array.isArray(value) && value.length === 2) {
      const [lng, lat] = value;
      setCenter([lat, lng]);
      if (!readOnly && !resolvedAddress) fetchReverseGeocode(lat, lng);
      return;
    }

    if (navigator.geolocation && !readOnly) {
      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setCenter([lat, lng]);
          setIsLocating(false);
          if (onChange && !value) {
            onChange([lng, lat]);
            fetchReverseGeocode(lat, lng);
          }
        },
        () => {
          setIsLocating(false);
          setCenter(DEFAULT_CITY_LAT_LNG);
        },
        { timeout: 7000, enableHighAccuracy: true }
      );
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "My Location" button handler
  const handleManualGeolocate = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser. Please type an address instead.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCenter([lat, lng]);
        setIsLocating(false);
        if (mapInstance) mapInstance.flyTo([lat, lng], 15, { duration: 1.2 });
        if (!readOnly && onChange) {
          onChange([lng, lat]);
          fetchReverseGeocode(lat, lng);
        }
      },
      () => {
        setIsLocating(false);
        alert('Could not detect your location. Please type an address in the search box above.');
      },
      { timeout: 8000, enableHighAccuracy: false }
    );
  };

  // Apply a geocoded result to the map
  const applyNewLocation = (lat, lon, displayName) => {
    setCenter([lat, lon]);
    setResolvedAddress(displayName);
    setSearchQuery(displayName);
    setIsDropdownOpen(false);
    if (mapInstance) mapInstance.flyTo([lat, lon], 16, { duration: 1.2 });
    if (!readOnly && onChange) onChange([lon, lat]);
  };

  // Forward geocode via Nominatim
  const executeAddressSearch = async (queryText) => {
    const cleanText = (queryText || searchQuery).trim();
    if (!cleanText) return;

    // Direct coordinate input: "28.6029, 77.0675"
    const coordMatch = cleanText.match(/^\s*(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)\s*$/);
    if (coordMatch) {
      const lat = parseFloat(coordMatch[1]);
      const lng = parseFloat(coordMatch[3]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        applyNewLocation(lat, lng, `${lat.toFixed(4)}, ${lng.toFixed(4)}`);
        return;
      }
    }

    if (abortControllerRef.current) abortControllerRef.current.abort();
    abortControllerRef.current = new AbortController();

    try {
      setIsSearching(true);
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(cleanText)}&limit=5&addressdetails=1`;
      const res = await fetch(url, {
        signal: abortControllerRef.current.signal,
        headers: { 'Accept-Language': 'en' },
      });

      if (res.ok) {
        const data = await res.json();
        setSuggestions(data || []);
        setIsDropdownOpen(true);

        // Auto-pick first result when user pressed Enter
        if (data?.length > 0 && queryText) {
          applyNewLocation(parseFloat(data[0].lat), parseFloat(data[0].lon), data[0].display_name);
          setIsDropdownOpen(false);
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') console.warn('Geocoding error:', err.message);
    } finally {
      setIsSearching(false);
    }
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (val.trim().length >= 3) {
      const timer = setTimeout(() => executeAddressSearch(), 400);
      return () => clearTimeout(timer);
    } else {
      setSuggestions([]);
      setIsDropdownOpen(false);
    }
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      executeAddressSearch(searchQuery);
    }
  };

  // Convert GeoJSON [lng, lat] → Leaflet [lat, lng]
  const selectedMarkerLatLng =
    value && Array.isArray(value) && value.length === 2
      ? [value[1], value[0]]
      : null;

  return (
    <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-white flex flex-col">
      {/* Search bar — only shown in editable mode */}
      {!readOnly && (
        <div className="p-3 bg-slate-50 border-b border-slate-200 relative" ref={searchContainerRef}>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={handleInputChange}
                onKeyDown={handleSearchKeyDown}
                onFocus={() => { if (suggestions.length > 0) setIsDropdownOpen(true); }}
                placeholder="Search place, landmark, or enter coordinates (lat, lng)..."
                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all shadow-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => { setSearchQuery(''); setSuggestions([]); setIsDropdownOpen(false); }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => executeAddressSearch(searchQuery)}
              disabled={isSearching || !searchQuery.trim()}
              className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all disabled:opacity-50 shrink-0"
            >
              {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">Search</span>
            </button>

            <button
              type="button"
              onClick={handleManualGeolocate}
              disabled={isLocating}
              title="Use my current location"
              className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl shadow-sm transition-all disabled:opacity-50 shrink-0"
            >
              <Navigation className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin text-indigo-600' : 'text-slate-600'}`} />
              <span className="hidden sm:inline">{isLocating ? 'Locating…' : 'My Location'}</span>
            </button>
          </div>

          {/* Autocomplete dropdown */}
          {isDropdownOpen && suggestions.length > 0 && (
            <div className="absolute left-3 right-3 top-full mt-1.5 bg-white rounded-xl shadow-xl border border-slate-200 z-50 overflow-hidden divide-y divide-slate-100 max-h-60 overflow-y-auto">
              {suggestions.map((item) => (
                <button
                  key={item.place_id}
                  type="button"
                  onClick={() => applyNewLocation(parseFloat(item.lat), parseFloat(item.lon), item.display_name)}
                  className="w-full text-left p-3 hover:bg-indigo-50/50 flex items-start gap-2.5 transition-colors group"
                >
                  <MapPin className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 line-clamp-1">{item.display_name.split(',')[0]}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{item.display_name}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {isDropdownOpen && !isSearching && searchQuery.trim().length >= 3 && suggestions.length === 0 && (
            <div className="absolute left-3 right-3 top-full mt-1.5 bg-white rounded-xl shadow-xl border border-slate-200 z-50 p-3 text-center text-xs text-slate-500">
              No places found for &ldquo;{searchQuery}&rdquo;. Try a nearby city or landmark.
            </div>
          )}
        </div>
      )}

      {/* Map container */}
      <div className="relative flex-1" style={{ height }}>
        {!readOnly && (
          <div className="absolute bottom-3 left-3 z-[400] bg-slate-900/85 backdrop-blur-md text-white text-xs px-3 py-1.5 rounded-xl shadow-lg pointer-events-none flex items-center gap-2 max-w-[80%]">
            <MapPin className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="truncate">
              {value
                ? `Pinned: ${Number(value[1]).toFixed(4)}, ${Number(value[0]).toFixed(4)}${resolvedAddress ? ` · ${resolvedAddress.split(',')[0]}` : ''}`
                : 'Click the map or search above to drop a pin'}
            </span>
          </div>
        )}

        <MapContainer
          center={center}
          zoom={zoom}
          scrollWheelZoom={true}
          style={{ height: '100%', width: '100%' }}
        >
          <MapController
            center={selectedMarkerLatLng || center}
            zoom={zoom}
            setMapInstance={setMapInstance}
          />

          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {!readOnly && (
            <MapClickHandler
              onLocationSelect={(coords) => { if (onChange) onChange(coords); }}
              onReverseGeocode={(lat, lon) => fetchReverseGeocode(lat, lon)}
              readOnly={readOnly}
            />
          )}

          {/* Dropped pin marker */}
          {selectedMarkerLatLng && (
            <Marker position={selectedMarkerLatLng} icon={createCustomPin('#4f46e5')}>
              <Popup>
                <div className="text-xs font-sans p-0.5">
                  <p className="font-bold text-slate-900">Incident Location</p>
                  {resolvedAddress && <p className="text-slate-600 mt-1 line-clamp-2">{resolvedAddress}</p>}
                  <p className="text-slate-400 text-[10px] mt-1 font-mono">
                    {selectedMarkerLatLng[0].toFixed(5)}, {selectedMarkerLatLng[1].toFixed(5)}
                  </p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Feed map markers */}
          {markers.map((item) => {
            if (!item.location?.coordinates || item.location.coordinates.length !== 2) return null;
            const [lng, lat] = item.location.coordinates;
            const markerColor = item.type === 'Lost' ? '#ef4444' : '#10b981';
            return (
              <Marker
                key={item._id || item.id}
                position={[lat, lng]}
                icon={createCustomPin(markerColor)}
              >
                <Popup>
                  <div className="p-1 max-w-[200px] text-xs font-sans">
                    {item.imageUrl && (
                      <img src={item.imageUrl} alt={item.title} className="w-full h-24 object-cover rounded-md mb-2" />
                    )}
                    <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${item.type === 'Lost' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>
                      {item.type}
                    </span>
                    <h4 className="font-semibold text-slate-900 text-sm mt-1 line-clamp-1">{item.title}</h4>
                    <p className="text-slate-500 text-xs mt-0.5 line-clamp-2">{item.description}</p>
                    <a href={`/items/${item._id || item.id}`} className="inline-block mt-2 font-medium text-indigo-600 hover:text-indigo-800">
                      View Details &rarr;
                    </a>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
};

export default SimpleMap;
