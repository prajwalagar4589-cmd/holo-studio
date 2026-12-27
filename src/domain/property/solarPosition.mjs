// Sunlight by time of day — pure solar-position maths, no rendering.
//
// With latitude φ, solar declination δ and hour angle H, the sun's
// altitude h is given by
//   sin h = sin φ · sin δ + cos φ · cos δ · cos H
// Azimuth (clockwise from north) follows from
//   cos A = (sin δ − sin h · sin φ) / (cos h · cos φ)
// δ is approximated from the day of year (Cooper):
//   δ = 23.45° · sin(360° · (284 + N) / 365)
// H = 15° · (solarTime − 12). The plan's north direction (degrees
// clockwise from plan −Z, i.e. how far the plan is rotated from true
// north) converts the true azimuth into a scene direction.
//
// Honest limits: no neighbouring buildings, no weather, no refraction,
// and solar time ignores the equation of time and longitude/timezone.
// The scene direction is a light direction, not a daylight guarantee.

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

function requireFinite(value, label) {
  if (!Number.isFinite(value)) throw new TypeError(`${label} must be a finite number`);
}

export function solarDeclinationDeg(dayOfYear) {
  requireFinite(dayOfYear, 'dayOfYear');
  return 23.45 * Math.sin(D2R * (360 * (284 + dayOfYear) / 365));
}

/**
 * @param latitudeDeg φ in degrees (−90..90)
 * @param dayOfYear 1..365 (366 accepted, clamped by the formula)
 * @param hour solar time 0..24
 * @param northDegrees plan north: degrees clockwise from plan −Z to true north
 * @returns {declinationDeg, hourAngleDeg, altitudeDeg, azimuthDeg, isDaytime,
 *           direction:[x,y,z] unit vector pointing from scene toward the sun,
 *           lightPosition:[x,y,z] at `distance`, intensityScale 0..1}
 */
export function computeSolarPosition({ latitudeDeg, dayOfYear, hour, northDegrees = 0, distance = 30 }) {
  requireFinite(latitudeDeg, 'latitudeDeg');
  requireFinite(dayOfYear, 'dayOfYear');
  requireFinite(hour, 'hour');
  requireFinite(northDegrees, 'northDegrees');
  requireFinite(distance, 'distance');
  if (latitudeDeg < -90 || latitudeDeg > 90) throw new RangeError('latitudeDeg must be between -90 and 90');
  if (dayOfYear < 1 || dayOfYear > 366) throw new RangeError('dayOfYear must be between 1 and 366');
  if (hour < 0 || hour > 24) throw new RangeError('hour must be between 0 and 24');
  if (distance <= 0) throw new RangeError('distance must be positive');

  const phi = latitudeDeg * D2R;
  const declinationDeg = solarDeclinationDeg(dayOfYear);
  const delta = declinationDeg * D2R;
  const hourAngleDeg = 15 * (hour - 12);
  const H = hourAngleDeg * D2R;

  const sinH = Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(H);
  const altitudeDeg = Math.asin(Math.max(-1, Math.min(1, sinH))) * R2D;
  const h = altitudeDeg * D2R;

  // Azimuth clockwise from north; undefined at the poles/zenith — default 180.
  let azimuthDeg = 180;
  const denom = Math.cos(h) * Math.cos(phi);
  if (Math.abs(denom) > 1e-9) {
    const cosA = Math.max(-1, Math.min(1, (Math.sin(delta) - Math.sin(h) * Math.sin(phi)) / denom));
    azimuthDeg = Math.acos(cosA) * R2D;
    if (H > 0) azimuthDeg = 360 - azimuthDeg; // afternoon: west of north line
  }

  // Scene direction: plan −Z is 0° (north reference), +X is 90°.
  const sceneAzimuth = (azimuthDeg - northDegrees) * D2R;
  const horizontal = Math.cos(h);
  const direction = [
    horizontal * Math.sin(sceneAzimuth),
    Math.sin(h),
    -horizontal * Math.cos(sceneAzimuth),
  ];
  const isDaytime = altitudeDeg > 0;
  return {
    declinationDeg,
    hourAngleDeg,
    altitudeDeg,
    azimuthDeg,
    isDaytime,
    direction,
    lightPosition: direction.map((v) => v * distance),
    intensityScale: isDaytime ? Math.max(0, Math.min(1, Math.sin(h))) : 0,
  };
}
