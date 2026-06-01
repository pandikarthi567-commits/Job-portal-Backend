const geocodeLocation = async (locationText) => {
  const query = String(locationText || "").trim();

  if (!query) {
    return {
      latitude: null,
      longitude: null,
      displayName: "",
    };
  }

  try {
    const url =
      "https://nominatim.openstreetmap.org/search?" +
      new URLSearchParams({
        q: query,
        format: "jsonv2",
        limit: "1",
      }).toString();

    const response = await fetch(url, {
      headers: {
        "User-Agent": "job-portal/1.0 (support@jobportal.local)",
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`Geocoding failed with status ${response.status}`);
    }

    const data = await response.json();
    const result = Array.isArray(data) ? data[0] : null;

    if (!result) {
      return {
        latitude: null,
        longitude: null,
        displayName: query,
      };
    }

    return {
      latitude: Number(result.lat),
      longitude: Number(result.lon),
      displayName: result.display_name || query,
    };
  } catch (error) {
    console.error("GEOCODE LOCATION ERROR:", error.message);
    return {
      latitude: null,
      longitude: null,
      displayName: query,
    };
  }
};

module.exports = geocodeLocation;