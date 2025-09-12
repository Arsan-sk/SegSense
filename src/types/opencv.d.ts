// Minimal declaration so TypeScript recognizes the global cv object from OpenCV.js
// OpenCV.js is loaded dynamically at runtime via a script tag.
declare global {
  // eslint-disable-next-line no-var
  var cv: any;
}
export {};
