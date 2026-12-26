// One folder per city holds its landmark paintings: public/landmarks/<art>/.
// The server lists the image files in that folder as index.json; the first file
// (sorted by name) is also the cover shown on the city card. When a folder has
// no images the single legacy file below is used instead.
const COVERS = Object.freeze({
  temple:'temple',pearl:'pearl',tokyo:'tokyo',marina:'marina',opera:'opera',basil:'basil',bigben:'bigben',
  eiffel:'eiffel',pyramids:'pyramids',burj:'burj',gateway:'gateway',liberty:'liberty',griffith:'griffith',palace:'palace',masp:'masp',
  table:'table',lagos:'lagos',diamond:'diamond',papeete:'papeete',skytower:'skytower',russky:'russky',bayterek:'bayterek',redeemer:'redeemer',
  obelisco:'obelisco',watarun:'watarun',petronas:'petronas',redfort:'redfort',nuuk:'nuuk',colosseum:'colosseum',hagia:'hagia',hallgrims:'hallgrims'
});
const DIR='/personal-blank-page/public/landmarks/';

// New cities default to a folder named after their key; the map only pins legacy names.
export function landmarkImage(type) { return `${DIR}${COVERS[type] ?? type}/01.png`; }
export function galleryListingUrl(type) { return `${DIR}${COVERS[type] ?? type}/index.json`; }

// listing: the server's index.json (array of URLs) or null when unavailable.
export function galleryImages(type, listing) {
  if (Array.isArray(listing) && listing.length) return listing;
  return [landmarkImage(type)];
}

// Caption from a file name: "02-eiffel-dusk.jpg" → "02 eiffel dusk".
export function galleryCaption(file) {
  return decodeURIComponent(file.split('/').pop()).replace(/\.[a-z]+$/i,'').replace(/[-_]+/g,' ');
}
