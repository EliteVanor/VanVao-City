// V_70: fetch the 3D world's code while the entrance is on screen, so the 🚗 button opens it faster.
// The world's modules import each other three levels deep, and the browser only finds each level after
// it has the one before. `modulepreload` fetches them side by side, at low priority, without running them.

/** Every module the world needs that the page has not loaded yet (a test compares this with the real imports). */
export const WORLD_MODULES = [
  'world3d-activities-logic.js',
  'world3d-activities.js',
  'world3d-aim-logic.js',
  'world3d-album-logic.js',
  'world3d-album.js',
  'world3d-arsenal-logic.js',
  'world3d-art.js',
  'world3d-batch-logic.js',
  'world3d-batch.js',
  'world3d-board-logic.js',
  'world3d-box-logic.js',
  'world3d-clean-logic.js',
  'world3d-carsync-logic.js',
  'world3d-challenge-logic.js',
  'world3d-challenges.js',
  'world3d-houses.js',
  'world3d-rows.js',
  'world3d-walk.js', 'world3d-shade.js', 'world3d-gpu.js', 'gpu-logic.js',
  'world3d-week-logic.js',
  'world3d-theme-logic.js',
  'world3d-theme.js',
  'world3d-view-logic.js',
  'world3d-view.js',
  'world3d-boards-logic.js',
  'world3d-boards.js',
  'world3d-garage-logic.js',
  'world3d-garage.js',
  'world3d-home-logic.js', 'world3d-home.js',
  'world3d-oanquan-logic.js', 'world3d-caro-logic.js', 'world3d-cards-logic.js', 'world3d-tables-logic.js', 'world3d-tables.js',
  'world3d-kitchen-logic.js',
  'world3d-rescue-logic.js', 'world3d-rescue.js',
  'world3d-party-logic.js', 'world3d-party.js', 'world3d-friends.js',
  'world3d-range-logic.js', 'world3d-range.js',
  'world3d-neighbours-logic.js', 'world3d-hobbies-logic.js', 'world3d-neighbours.js', 'world3d-near.js',
  'world3d-story-logic.js', 'world3d-story-props.js', 'world3d-stories.js',
  'world3d-stage.js', 'world3d-strollers-logic.js', 'world3d-strollers-build.js', 'world3d-strollers.js', 'world3d-festival-logic.js', 'world3d-festival-build.js', 'world3d-festival.js',
  'world3d-tet-logic.js', 'world3d-tet-build.js', 'world3d-tet.js',
  'world3d-kitchen.js',
  'kitchen-icons.js',
  'world3d-choir-logic.js',
  'world3d-karaoke-logic.js',
  'world3d-karaoke.js',
  'world3d-drift-logic.js',
  'world3d-road-logic.js',
  'world3d-roads.js',
  'world3d-city-logic.js',
  'world3d-combat-logic.js',
  'world3d-combat.js',
  'world3d-crowd-logic.js',
  'world3d-pass-logic.js',
  'world3d-photo-logic.js',
  'world3d-photo.js',
  // V_121: out of world3d.js
  'world3d-toys.js', 'world3d-football.js', 'world3d-map.js', 'world3d-police.js', 'world3d-friend-figures.js', 'world3d-street-events.js', 'world3d-city-build.js', 'world3d-body-pose.js',
  'world3d-clip.js',
  'photo-frames.js',
  'world3d-crayon-array.js',
  'world3d-city-batch.js', 'world3d-paint-logic.js', 'world3d-paint.js', 'world3d-slices.js',
  'world3d-events.js',
  'world3d-facade-logic.js',
  'world3d-feel-logic.js',
  'world3d-fishing-logic.js',
  'world3d-fishing.js',
  'world3d-gear-logic.js',
  'world3d-gps-logic.js',
  'world3d-gun-sprite.js',
  'world3d-guide-logic.js',
  'world3d-guide.js',
  'world3d-guns.js',
  'world3d-interior-logic.js',
  'world3d-interior.js',
  'world3d-kit.js',
  'world3d-logic.js',
  'world3d-look-logic.js',
  'world3d-luckycat-logic.js',
  'world3d-luckycats.js',
  'world3d-mp-logic.js',
  'world3d-mp.js',
  'world3d-npc-step.js',
  'world3d-npcsync-logic.js',
  'world3d-outside.js',
  'world3d-night-logic.js',
  'world3d-night.js',
  'world3d-pad.js',
  'world3d-people.js',
  'world3d-police-logic.js',
  'world3d-progress-logic.js',
  'world3d-progress.js',
  'world3d-regions-logic.js',
  'world3d-regions.js',
  'world3d-ride-logic.js',
  'world3d-room-actions-logic.js',
  'world3d-seats-logic.js',
  'world3d-bus-logic.js',
  'world3d-bus.js',
  'world3d-animals-logic.js',
  'world3d-animals.js',
  'world3d-storm-logic.js',
  'world3d-storm.js',
  'world3d-streetlife-logic.js',
  'world3d-streetlife.js',
  'world3d-talk-logic.js',
  'world3d-tasks.js',
  'world3d-touch-logic.js',
  'world3d-touch.js',
  'world3d-trial-logic.js',
  'world3d-vietnam-logic.js',
  'world3d-vietnam.js',
  'world3d-weather-logic.js',
  'world3d-weather.js',
  'world3d-worldsync-logic.js',
  'world3d-wreck-logic.js',
  'world3d-wreck.js',
  'world3d.js',
];

/** Skip on a data-saving or 2G connection: there the code loads on the 🚗 press, as before. */
export function shouldPreload(connection) {
  return !connection?.saveData && !/2g/.test(connection?.effectiveType || '');
}

/** Same address as the imports: our files carry this file's ?v=, vendor files never do. */
export function moduleUrl(name, base) {
  const url = new URL(name, base);
  if (!name.startsWith('../vendor/')) url.search = new URL(base).search;
  return url.href;
}

let asked = false;
export function preloadWorld(doc = document, connection = navigator.connection, base = import.meta.url) {
  if (asked || !shouldPreload(connection)) return 0;
  asked = true;
  const head = doc.createDocumentFragment();
  for (const name of WORLD_MODULES) {
    const link = doc.createElement('link');
    link.rel = 'modulepreload';
    link.fetchPriority = 'low';
    link.href = moduleUrl(name, base);
    head.append(link);
  }
  doc.head.append(head);
  return WORLD_MODULES.length;
}
