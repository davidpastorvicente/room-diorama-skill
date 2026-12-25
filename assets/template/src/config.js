// Everything that changes from one room to another, apart from the geometry in room.js.
export const CONFIG = {
  title: '__TITLE__',
  lang: '__LANG__', // UI language, see i18n.js ('en', 'es'; add more there)
  location: { name: '__CITY__', lat: __LAT__, lon: __LON__, timeZone: '__TZ__' },
  // Compass bearing (degrees, clockwise from north) of the plan's -Z direction ("plan top").
  // 0 = -Z points north, 90 = -Z points east… Drives where the sun comes in.
  planNorth: __NORTH__,
  weatherRefreshMinutes: 15,
  storageKey: '__SLUG__', // localStorage prefix for the furniture layout
  routine: {
    wake: 8, // local hours, decimals allowed
    sleep: 0.5,
    // fraction of each window covered by its roller blind (0 = fully up, 1 = fully down)
    blind: { night: 1, day: 0 },
  },
};
