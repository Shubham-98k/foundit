/**
 * Resilient multi-tier Geolocation resolver:
 * Tier 1: HTML5 browser geolocation (fast, low accuracy / cached)
 * Tier 2: HTML5 browser geolocation (high accuracy)
 * Tier 3: Network IP-based Geolocation (ipwhois, freeipapi, ipapi)
 * Tier 4: Fallback city default (New Delhi / NYC)
 */

const FALLBACK_DEFAULT = {
  lat: 28.6139,
  lng: 77.2090,
  city: 'Delhi',
  source: 'default',
};

// IP Geolocation fallback query
export const fetchIpLocation = async () => {
  const providers = [
    async () => {
      const res = await fetch('https://ipwhois.app/json/', { signal: AbortSignal.timeout(4000) });
      const data = await res.json();
      if (data && data.latitude && data.longitude) {
        return {
          lat: parseFloat(data.latitude),
          lng: parseFloat(data.longitude),
          city: data.city || data.region || 'Nearby',
          source: 'ip',
        };
      }
      throw new Error('Invalid ipwhois response');
    },
    async () => {
      const res = await fetch('https://freeipapi.com/api/json', { signal: AbortSignal.timeout(4000) });
      const data = await res.json();
      if (data && data.latitude && data.longitude) {
        return {
          lat: parseFloat(data.latitude),
          lng: parseFloat(data.longitude),
          city: data.cityName || 'Nearby',
          source: 'ip',
        };
      }
      throw new Error('Invalid freeipapi response');
    },
    async () => {
      const res = await fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(4000) });
      const data = await res.json();
      if (data && data.latitude && data.longitude) {
        return {
          lat: parseFloat(data.latitude),
          lng: parseFloat(data.longitude),
          city: data.city || 'Nearby',
          source: 'ip',
        };
      }
      throw new Error('Invalid ipapi response');
    },
  ];

  for (const provider of providers) {
    try {
      const result = await provider();
      return result;
    } catch {
      // Try next provider
    }
  }

  return FALLBACK_DEFAULT;
};

// HTML5 Geolocation with Promise
const getHtml5Position = (options) => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      return reject(new Error('Geolocation unsupported'));
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
};

/**
 * Universal getBestUserLocation:
 * Always resolves to a valid coordinate object: { lat, lng, city, source }
 */
export const getBestUserLocation = async () => {
  // Tier 1: Fast cached / standard HTML5 position
  try {
    const pos = await getHtml5Position({
      enableHighAccuracy: false,
      timeout: 5000,
      maximumAge: 300000, // 5 min cached
    });
    return {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      source: 'gps',
    };
  } catch (err) {
    // Continue to Tier 2
  }

  // Tier 2: Try high accuracy with short timeout
  try {
    const pos = await getHtml5Position({
      enableHighAccuracy: true,
      timeout: 4000,
      maximumAge: 60000,
    });
    return {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      source: 'gps_high',
    };
  } catch (err) {
    // Continue to Tier 3
  }

  // Tier 3: IP Geolocation (works when macOS/browser blocks location permissions or times out)
  try {
    const ipLoc = await fetchIpLocation();
    if (ipLoc && ipLoc.lat && ipLoc.lng) {
      return ipLoc;
    }
  } catch (err) {
    // Continue to Tier 4
  }

  // Tier 4: Fallback Default
  return FALLBACK_DEFAULT;
};
