# Illustrated campaign locations

`location-data.js` owns six location definitions. A definition has a title,
regional pin, a `backdropAsset(state)` selector, and an ordered list of scaled
hotspots with occupants and actions. Percent pin coordinates are relative to the
art; the phone layout also lists hotspots as large touch targets.

`location-scene.js` renders the scene, regional map, drawers, and dialogue. It
takes a view of the active company plus callbacks to the existing camp action
handlers. The pure projection reads the appropriate chapter variant and does
not write any campaign record. Programs should add real routes and outcomes to
the campaign engine first, then map those facts here. Opening a location is an
inspection, not travel; the war table still owns marching and battle orders.

Named company members use the existing priced dialogue and trust handlers.
Optional visitor replies do not grant evidence, political support, access, or
resources. Settlement actions lead to the authoritative briefing or road
choice. Never add an occupant based on a portrait or position in the artwork.

## Settlement and landmark coverage

The original nine world-map nodes each have a town view. Millbrook and
Oakenshield keep their separate ford and toll-clearing views; Lower Bend Ferry
and the Crossing also have nearby settlements. The four named fortified
locations (Gate Ward, Riverbend, Ironpeak, Sunscar) have separate castle views.
The Training Grounds use the unchanged company drill and recruit actions.
Future destinations are look-only until a campaign rule opens them. Closed
routes cannot be reopened by browsing a picture.

`../scenery.js` binds existing story and road interactions to local artwork:
the hiring hall, Millbrook’s successive stops, the council, the smithy, the
shuttered yard, and camp treatment. Reuse its palette and actor portraits,
and bind replies to their existing campaign or company authorizers.
