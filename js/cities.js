/*
 * cities.js
 * Common cities mapped to IANA time-zone identifiers. Offsets are NOT stored:
 * Intl works them out for each date, so daylight saving is always current.
 * Any other IANA zone the browser supports can also be picked in the UI.
 */
(function (root) {
  const CITIES = [
    { name: "Honolulu", country: "United States", timeZone: "Pacific/Honolulu" },
    { name: "Anchorage", country: "United States", timeZone: "America/Anchorage" },
    { name: "Los Angeles", country: "United States", timeZone: "America/Los_Angeles" },
    { name: "San Francisco", country: "United States", timeZone: "America/Los_Angeles" },
    { name: "Vancouver", country: "Canada", timeZone: "America/Vancouver" },
    { name: "Phoenix", country: "United States", timeZone: "America/Phoenix" },
    { name: "Denver", country: "United States", timeZone: "America/Denver" },
    { name: "Mexico City", country: "Mexico", timeZone: "America/Mexico_City" },
    { name: "Chicago", country: "United States", timeZone: "America/Chicago" },
    { name: "New York", country: "United States", timeZone: "America/New_York" },
    { name: "Toronto", country: "Canada", timeZone: "America/Toronto" },
    { name: "Bogotá", country: "Colombia", timeZone: "America/Bogota" },
    { name: "Lima", country: "Peru", timeZone: "America/Lima" },
    { name: "Santiago", country: "Chile", timeZone: "America/Santiago" },
    { name: "Buenos Aires", country: "Argentina", timeZone: "America/Argentina/Buenos_Aires" },
    { name: "São Paulo", country: "Brazil", timeZone: "America/Sao_Paulo" },
    { name: "St. John's", country: "Canada", timeZone: "America/St_Johns" },
    { name: "Reykjavík", country: "Iceland", timeZone: "Atlantic/Reykjavik" },
    { name: "London", country: "United Kingdom", timeZone: "Europe/London" },
    { name: "Dublin", country: "Ireland", timeZone: "Europe/Dublin" },
    { name: "Lisbon", country: "Portugal", timeZone: "Europe/Lisbon" },
    { name: "Lagos", country: "Nigeria", timeZone: "Africa/Lagos" },
    { name: "Paris", country: "France", timeZone: "Europe/Paris" },
    { name: "Berlin", country: "Germany", timeZone: "Europe/Berlin" },
    { name: "Madrid", country: "Spain", timeZone: "Europe/Madrid" },
    { name: "Amsterdam", country: "Netherlands", timeZone: "Europe/Amsterdam" },
    { name: "Stockholm", country: "Sweden", timeZone: "Europe/Stockholm" },
    { name: "Warsaw", country: "Poland", timeZone: "Europe/Warsaw" },
    { name: "Cairo", country: "Egypt", timeZone: "Africa/Cairo" },
    { name: "Johannesburg", country: "South Africa", timeZone: "Africa/Johannesburg" },
    { name: "Athens", country: "Greece", timeZone: "Europe/Athens" },
    { name: "Istanbul", country: "Türkiye", timeZone: "Europe/Istanbul" },
    { name: "Nairobi", country: "Kenya", timeZone: "Africa/Nairobi" },
    { name: "Moscow", country: "Russia", timeZone: "Europe/Moscow" },
    { name: "Riyadh", country: "Saudi Arabia", timeZone: "Asia/Riyadh" },
    { name: "Tehran", country: "Iran", timeZone: "Asia/Tehran" },
    { name: "Dubai", country: "United Arab Emirates", timeZone: "Asia/Dubai" },
    { name: "Karachi", country: "Pakistan", timeZone: "Asia/Karachi" },
    { name: "Mumbai", country: "India", timeZone: "Asia/Kolkata" },
    { name: "Bengaluru", country: "India", timeZone: "Asia/Kolkata" },
    { name: "Kathmandu", country: "Nepal", timeZone: "Asia/Kathmandu" },
    { name: "Dhaka", country: "Bangladesh", timeZone: "Asia/Dhaka" },
    { name: "Bangkok", country: "Thailand", timeZone: "Asia/Bangkok" },
    { name: "Jakarta", country: "Indonesia", timeZone: "Asia/Jakarta" },
    { name: "Ho Chi Minh City", country: "Vietnam", timeZone: "Asia/Ho_Chi_Minh" },
    { name: "Singapore", country: "Singapore", timeZone: "Asia/Singapore" },
    { name: "Kuala Lumpur", country: "Malaysia", timeZone: "Asia/Kuala_Lumpur" },
    { name: "Manila", country: "Philippines", timeZone: "Asia/Manila" },
    { name: "Cebu", country: "Philippines", timeZone: "Asia/Manila" },
    { name: "Hong Kong", country: "China", timeZone: "Asia/Hong_Kong" },
    { name: "Shanghai", country: "China", timeZone: "Asia/Shanghai" },
    { name: "Taipei", country: "Taiwan", timeZone: "Asia/Taipei" },
    { name: "Perth", country: "Australia", timeZone: "Australia/Perth" },
    { name: "Seoul", country: "South Korea", timeZone: "Asia/Seoul" },
    { name: "Tokyo", country: "Japan", timeZone: "Asia/Tokyo" },
    { name: "Adelaide", country: "Australia", timeZone: "Australia/Adelaide" },
    { name: "Brisbane", country: "Australia", timeZone: "Australia/Brisbane" },
    { name: "Sydney", country: "Australia", timeZone: "Australia/Sydney" },
    { name: "Melbourne", country: "Australia", timeZone: "Australia/Melbourne" },
    { name: "Auckland", country: "New Zealand", timeZone: "Pacific/Auckland" },
  ];

  /** "America/Argentina/Buenos_Aires" -> "Buenos Aires" */
  function cityNameFromZone(timeZone) {
    const last = timeZone.split("/").pop() || timeZone;
    return last.replace(/_/g, " ");
  }

  /** Every IANA zone the browser knows, or the curated ones as a fallback. */
  function allTimeZones() {
    if (typeof Intl.supportedValuesOf === "function") {
      try {
        return Intl.supportedValuesOf("timeZone");
      } catch (e) { /* fall through */ }
    }
    return Array.from(new Set(CITIES.map((c) => c.timeZone)));
  }

  root.Cities = { CITIES, cityNameFromZone, allTimeZones };
})(typeof self !== "undefined" ? self : this);
