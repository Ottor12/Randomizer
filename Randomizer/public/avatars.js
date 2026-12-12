/**
 * File:    avatars.js
 * Author:  Jessica Ottor
 * Version: 3.1 (Iteration 3 polish)
 * Purpose: The avatar icons students can pick (simple line drawings, no
 *          image files) and a helper that draws one in a colored circle.
 *          Used on student and teacher pages.
 */
const AVATAR_ICONS = {
  star: '<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  rocket: '<path d="M12 3c3 2 4.5 5 4.5 9l-1.5 4h-6L7.5 12C7.5 8 9 5 12 3z"/><circle cx="12" cy="10" r="1.6"/><path d="M9 16l-2 3.5M15 16l2 3.5M12 17v3"/>',
  owl: '<circle cx="9" cy="10.5" r="2.4"/><circle cx="15" cy="10.5" r="2.4"/><path d="M5.5 6.5L8 8M18.5 6.5L16 8M12 13l-1 1.5h2zM6.5 11c0 5 2.5 8 5.5 8s5.5-3 5.5-8"/>',
  cat: '<path d="M5.5 4.5L8 9h8l2.5-4.5V13c0 4-3 6.5-6.5 6.5S5.5 17 5.5 13z"/><circle cx="9.5" cy="12.5" r=".6"/><circle cx="14.5" cy="12.5" r=".6"/><path d="M11 15.5h2M12 15.5v1"/>',
  dog: '<path d="M7 8.5c0-2 2-3.5 5-3.5s5 1.5 5 3.5V14c0 3-2.2 5.5-5 5.5S7 17 7 14z"/><path d="M7 8.5L4.5 13M17 8.5l2.5 4.5"/><circle cx="10" cy="11.5" r=".6"/><circle cx="14" cy="11.5" r=".6"/><path d="M11 15h2l-1 1.2z"/>',
  fox: '<path d="M4.5 5l3.5 4h8l3.5-4-1 8L12 19.5 5.5 13z"/><circle cx="9.5" cy="12" r=".6"/><circle cx="14.5" cy="12" r=".6"/><path d="M11.2 15.5h1.6"/>',
  lion: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12.5" r="4.2"/><circle cx="10.5" cy="11.5" r=".5"/><circle cx="13.5" cy="11.5" r=".5"/><path d="M11.3 14h1.4"/>',
  turtle: '<path d="M5 15c0-4 3-7 7-7s7 3 7 7z"/><path d="M19 13.5h2M6.5 15l-1 2.5M17.5 15l1 2.5M9 9.5l3 5.5 3-5.5"/>',
  fish: '<path d="M4 12c2.5-4 6-5 9-5 3.5 0 6 2.5 7 5-1 2.5-3.5 5-7 5-3 0-6.5-1-9-5z"/><path d="M4 12L2.5 8.5M4 12l-1.5 3.5"/><circle cx="16" cy="11" r=".7"/>',
  robot: '<rect x="6" y="8" width="12" height="10" rx="2"/><path d="M12 8V5M10.5 4.5h3"/><circle cx="9.5" cy="12.5" r="1"/><circle cx="14.5" cy="12.5" r="1"/><path d="M9.5 15.5h5"/>',
  planet: '<circle cx="12" cy="12" r="5"/><path d="M3.5 15.5c2-1.8 15-6.5 17-7"/>',
  book: '<path d="M4 5.5c3-1 5.5-.5 8 1.5 2.5-2 5-2.5 8-1.5V18c-3-1-5.5-.5-8 1.5-2.5-2-5-2.5-8-1.5z"/><path d="M12 7v12.5"/>',
  bolt: '<path d="M13.5 3L6 13.5h5L9.5 21 18 10h-5z"/>',
  flower: '<circle cx="12" cy="9" r="2"/><circle cx="12" cy="5.2" r="1.9"/><circle cx="15.6" cy="9" r="1.9"/><circle cx="8.4" cy="9" r="1.9"/><circle cx="12" cy="12.8" r="1.9"/><path d="M12 14.7V21M12 18.5c1.5-.3 2.5-1 3-2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>'
};

/** A round avatar: colored circle with a white line icon. size in px. */
function avatarHTML(id, color, size = 32) {
  const icon = AVATAR_ICONS[id] || AVATAR_ICONS.star;
  return `<span class="avatar" style="width:${size}px;height:${size}px;background:${color || '#2f6fb5'}">` +
    `<svg viewBox="0 0 24 24" width="${Math.round(size * 0.68)}" height="${Math.round(size * 0.68)}" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg></span>`;
}
