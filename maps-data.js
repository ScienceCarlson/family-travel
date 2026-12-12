// Public map data. Coordinates are WGS84 (lat, lng), checked against OpenStreetMap / Wikipedia. No private values here.
const PLACES = {
  hnl:      { name: "Daniel K. Inouye International Airport (HNL)", lat: 21.3211, lng: -157.9184, isl: "oahu" },
  hilton:   { name: "Hilton Hawaiian Village, Waikiki", lat: 21.2827, lng: -157.8374, isl: "oahu" },
  iolani:   { name: "ʻIolani Palace", lat: 21.3068, lng: -157.8588, isl: "oahu" },
  homa:     { name: "Honolulu Museum of Art", lat: 21.3042, lng: -157.8481, isl: "oahu" },
  pali:     { name: "Nuʻuanu Pali Lookout", lat: 21.3670, lng: -157.7930, isl: "oahu" },
  diamond:  { name: "Diamond Head State Monument", lat: 21.2625, lng: -157.8068, isl: "oahu" },
  lagoon:   { name: "Duke Kahanamoku Lagoon", lat: 21.2824, lng: -157.8393, isl: "oahu" },
  pearl:    { name: "Pearl Harbor Visitor Center", lat: 21.3675, lng: -157.9385, isl: "oahu" },
  bowfin:   { name: "USS Bowfin Submarine Museum & Park", lat: 21.3686, lng: -157.9394, isl: "oahu" },
  missouri: { name: "Battleship Missouri Memorial", lat: 21.3622, lng: -157.9533, isl: "oahu" },
  bishop:   { name: "Bishop Museum", lat: 21.3331, lng: -157.8707, isl: "oahu" },
  aquarium: { name: "Waikiki Aquarium", lat: 21.2657, lng: -157.8217, isl: "oahu" },
  zoo:      { name: "Honolulu Zoo", lat: 21.2712, lng: -157.8189, isl: "oahu" },
  ogg:      { name: "Kahului Airport (OGG)", lat: 20.8957, lng: -156.4341, isl: "maui" },
  honuakai: { name: "OUTRIGGER Honua Kai Resort & Spa", lat: 20.9442, lng: -156.6909, isl: "maui" },
  costco:   { name: "Costco Kahului", lat: 20.8877, lng: -156.4482, isl: "maui" },
  blackrock:{ name: "Black Rock (Puʻu Kekaʻa), Kāʻanapali", lat: 20.9266, lng: -156.6967, isl: "maui" },
  whalers:  { name: "Whalers Village", lat: 20.9214, lng: -156.6948, isl: "maui" },
  butterfly:{ name: "Maui Butterfly Farm", lat: 20.8118, lng: -156.6227, isl: "maui" },
  olowalu:  { name: "Olowalu reef and beach", lat: 20.8108, lng: -156.6222, isl: "maui" },
  leodas:   { name: "Leoda's Kitchen & Pie Shop", lat: 20.8114, lng: -156.6220, isl: "maui" },
  mauiocean:{ name: "Maui Ocean Center", lat: 20.7928, lng: -156.5119, isl: "maui" },
  pineapple:{ name: "Maui Pineapple Tour (Haliʻimaile)", lat: 20.8679, lng: -156.3410, isl: "maui" },
  huinoeau: { name: "Hui Noʻeau Visual Arts Center", lat: 20.8705, lng: -156.3216, isl: "maui" },
  makawao:  { name: "Makawao town", lat: 20.8539, lng: -156.3104, isl: "maui" },
  kanaha:   { name: "Kanaha Beach Park", lat: 20.9004, lng: -156.4400, isl: "maui" },
  iao:      { name: "ʻĪao Valley State Monument", lat: 20.8806, lng: -156.5471, isl: "maui" }
};
// kind: "booked" or "idea". "name" overrides the place name where a pin covers more than one thing.
const DAY_PINS = {
  d12: [
    { p: "hnl", kind: "booked", name: "Honolulu airport (HNL)", when: "10:37 PM HST", note: "Alaska AS941 from Seattle lands. Ride to the Hilton is not booked." },
    { p: "hilton", kind: "booked", when: "Late check-in", note: "Night 1 of 4" }
  ],
  d13: [
    { p: "hilton", kind: "booked", when: "All day", note: "Night 2 of 4" },
    { p: "iolani", kind: "idea", when: "Morning", note: "Tours run Tue–Sat only" },
    { p: "homa", kind: "idea", when: "Midday", note: "Open Wed–Sun" },
    { p: "pali", kind: "idea", when: "Afternoon", note: "Site of the 1795 Battle of Nuʻuanu; very windy" },
    { p: "diamond", kind: "idea", when: "Early", note: "Reservations open Feb 11" },
    { p: "lagoon", kind: "idea", when: "Any time", note: "Calm water at the hotel" }
  ],
  d14: [
    { p: "hilton", kind: "booked", name: "Waikiki Starlight Luau + Hilton Hawaiian Village", when: "5:30 PM HST", note: "Golden Circle seating on the Great Lawn. Night 3 of 4" },
    { p: "pearl", kind: "idea", name: "USS Arizona Memorial program / Pearl Harbor Visitor Center", when: "Morning", note: "Arizona tickets are not booked yet; the visitor center and museums are free" },
    { p: "bowfin", kind: "idea", when: "Late morning", note: "Walk aboard a WWII submarine" },
    { p: "missouri", kind: "idea", when: "Late morning", note: "Where Japan signed the surrender" }
  ],
  d15: [
    { p: "hilton", kind: "booked", when: "All day", note: "Night 4 of 4. Ask for late check-out" },
    { p: "bishop", kind: "idea", when: "Any time", note: "Hawaiian history, science and planetarium" },
    { p: "aquarium", kind: "idea", when: "Any time", note: "By Kapiʻolani Park" },
    { p: "zoo", kind: "idea", when: "Any time", note: "Next to the aquarium" }
  ],
  d16: [
    { p: "hilton", kind: "booked", name: "Hilton Hawaiian Village check-out", when: "11:00 AM", note: "Bags at the bell desk" },
    { p: "hnl", kind: "booked", name: "Honolulu airport (HNL)", when: "5:33 PM HST", note: "Alaska AS1156 to Maui. Leave for the airport around 3:30 PM" },
    { p: "ogg", kind: "booked", name: "Kahului airport (OGG) + Budget Tesla pickup", when: "Lands 6:18 PM, car 6:30 PM", note: "Budget Model 3 or similar, booked through Costco Travel" },
    { p: "honuakai", kind: "booked", when: "About 7:30 PM", note: "Night 1 of 4; 45–60 min drive from OGG" },
    { p: "costco", kind: "idea", when: "Evening", note: "Groceries for the suite kitchen" }
  ],
  d17: [
    { p: "honuakai", kind: "booked", when: "All day", note: "Night 2 of 4" },
    { p: "blackrock", kind: "idea", name: "Black Rock: snorkel and sunset cliff-dive ceremony", when: "Before 10 AM; sunset", note: "Stay on the south side of the point. Be on the sand 30 min before the ceremony" },
    { p: "whalers", kind: "idea", when: "Afternoon", note: "Walkable shops and food" }
  ],
  d18: [
    { p: "butterfly", kind: "booked", when: "9:00–9:45 AM HST", note: "No sunscreen, sanitizer or soap before entering. Check in at the butterfly sign 5 min early" },
    { p: "honuakai", kind: "booked", when: "Evening", note: "Night 3 of 4" },
    { p: "olowalu", kind: "idea", when: "10:00 AM", note: "Turtles are common on calm mornings" },
    { p: "leodas", kind: "idea", when: "Lunch", note: "Next door to the farm" },
    { p: "mauiocean", kind: "idea", when: "Afternoon", note: "The Costco package includes 2 passes" }
  ],
  d19: [
    { p: "pineapple", kind: "booked", when: "9:30–11:00 AM HST", note: "Signed waiver for each guest; closed-toe shoes; arrive 15 min early" },
    { p: "honuakai", kind: "booked", when: "Evening", note: "Night 4 of 4" },
    { p: "huinoeau", kind: "idea", when: "11:30 AM", note: "Open daily 9 AM–4 PM" },
    { p: "makawao", kind: "idea", when: "Lunch", note: "Old paniolo town with galleries" },
    { p: "kanaha", kind: "idea", when: "Afternoon", note: "Lifeguarded family beach" }
  ],
  d20: [
    { p: "honuakai", kind: "booked", name: "Honua Kai check-out", when: "11:00 AM", note: "" },
    { p: "ogg", kind: "booked", name: "Kahului airport (OGG): Budget return and flight", when: "Car back 5:00 PM; flight 7:05 PM HST", note: "Alaska AS1165 to Honolulu, then the overnight flight to Seattle" },
    { p: "iao", kind: "idea", when: "Late morning", note: "Site of the 1790 Battle of Kepaniwai; reservations open 30 days ahead" },
    { p: "kanaha", kind: "idea", when: "Afternoon", note: "5 minutes from the airport" }
  ],
  d21: []
};
// Verified pin spots for the road trip stops; applied over the city-level coordinates in data.js.
const STOP_GEO = {
  chs:  [32.7522, -79.8747, "Fort Sumter"],
  york: [37.2306, -76.5035, "Yorktown Battlefield Visitor Center"],
  ric:  [37.5356, -77.4455, "American Civil War Museum, Tredegar"],
  fred: [38.2927, -77.4691, "Fredericksburg Battlefield Visitor Center"],
  dc:   [38.9000, -77.0293, "National Museum of Women in the Arts"],
  hafe: [39.3231, -77.7295, "John Brown's Fort"],
  anti: [39.4678, -77.7313, "Antietam Visitor Center"],
  gett: [39.8115, -77.2260, "Gettysburg Museum and Visitor Center"],
  her:  [40.2881, -76.6610, "Hershey's Chocolate World"],
  vafo: [40.1013, -75.4226, "Valley Forge Visitor Center"],
  phl:  [39.9489, -75.1500, "Independence Hall"],
  morr: [40.7963, -74.4668, "Ford Mansion"],
  weeh: [40.7703, -74.0169, "Hamilton Park, the duel site"],
  nyc:  [40.7081, -74.0122, "Trinity Church (Hamilton's grave)"],
  alb:  [42.6414, -73.7596, "Schuyler Mansion"],
  roc:  [43.1532, -77.6280, "Susan B. Anthony House"],
  sf:   [42.9108, -76.8002, "Women's Rights National Historical Park"],
  aub:  [42.9115, -76.5637, "Harriet Tubman Home"],
  con:  [42.4489, -71.2754, "Minute Man Visitor Center"],
  bos:  [42.3600, -71.0562, "Faneuil Hall (Freedom Trail)"],
  capitol:  [38.8897, -77.0089, "U.S. Capitol (Visitor Center, East Front)"],
  loc:      [38.8886, -77.0047, "Library of Congress, Thomas Jefferson Building"],
  folger:   [38.8894, -77.0031, "Folger Shakespeare Library"],
  poehouse: [39.2913, -76.6331, "Poe House, 203 N Amity St"],
  poegrave: [39.2899, -76.6233, "Westminster Burying Ground"],
  baltlit:  [39.2876, -76.6418, "H.L. Mencken House, Union Square"]
};
STOPS.forEach(function (s) { var g = STOP_GEO[s.id]; if (g) { s.lat = g[0]; s.lon = g[1]; s.site = g[2]; } });
