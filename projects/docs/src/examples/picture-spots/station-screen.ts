/** Stands in for a picture of your application. Take a file from your public folder instead. */
const drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"
  fill="#163a51" font-family="sans-serif" font-size="18" font-weight="600">
  <rect width="800" height="500" fill="#f4f7f8"/>
  <path d="M0 0H800V44H0Z"/><path fill="#e6eef0" d="M0 44H180V500H0Z"/>
  <path fill="#c6dfe3" d="M10 148H170V182H10Z"/>
  <text x="20" y="29" fill="#fff">South quay</text>
  <text x="24" y="91">Readings</text><text x="24" y="131">Reports</text><text x="24" y="171">Settings</text>
  <text x="210" y="96" font-size="26">Station settings</text>
  <text x="210" y="142">Name</text><text x="210" y="228">Interval</text>
  <path fill="#fff" stroke="#7c949c" stroke-width="2" d="M210 152H570V192H210ZM210 238H370V278H210Z"/>
  <text x="224" y="178" font-weight="400">South quay</text>
  <text x="224" y="264" font-weight="400">10 minutes</text>
  <path fill="#0b6e70" d="M210 430H350V474H210Z"/><text x="259" y="458" fill="#fff">Save</text>
  <path fill="#fff" stroke="#7c949c" stroke-width="2" d="M366 430H486V474H366Z"/>
  <text x="391" y="458">Discard</text>
</svg>`;

export const screen = {
  src: `data:image/svg+xml,${encodeURIComponent(drawing)}`,
  width: 800,
  height: 500,
};
