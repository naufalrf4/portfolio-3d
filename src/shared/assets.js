// All registered media belong to this site. Keep assets independent of the calling route.
export const asset = (name) => '/assets/' + name;

// Pages and browsers cache these stable paths for a day. The catalog test
// computes the revision from the complete set of desktop and phone posters.
export const scenePoster = (name) => asset(name + '.webp?v=50296a5aa3');
export const studio = scenePoster('studio');
export const studioTouch = scenePoster('studio-touch');
