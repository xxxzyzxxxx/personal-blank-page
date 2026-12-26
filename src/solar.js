const RAD=Math.PI/180;
const normalizeDegrees=value=>((value%360)+360)%360;
const normalizeLongitude=value=>((value+180)%360+360)%360-180;

// Approximate apparent subsolar point from UTC. Accuracy is comfortably
// within the soft visual terminator used by the globe shader.
export function solarCoordinates(date=new Date()) {
  const julian=date.getTime()/86400000+2440587.5;
  const days=julian-2451545.0;
  const meanLongitude=normalizeDegrees(280.460+0.9856474*days);
  const anomaly=normalizeDegrees(357.528+0.9856003*days)*RAD;
  const eclipticLongitude=(meanLongitude+1.915*Math.sin(anomaly)+.020*Math.sin(2*anomaly))*RAD;
  const obliquity=(23.439-.0000004*days)*RAD;
  const rightAscension=Math.atan2(Math.cos(obliquity)*Math.sin(eclipticLongitude),Math.cos(eclipticLongitude))/RAD;
  const declination=Math.asin(Math.sin(obliquity)*Math.sin(eclipticLongitude))/RAD;
  const sidereal=normalizeDegrees(280.46061837+360.98564736629*(julian-2451545.0));
  return {latitude:declination,longitude:normalizeLongitude(rightAscension-sidereal)};
}
