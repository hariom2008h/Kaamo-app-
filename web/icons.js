// Small original illustrations for service categories (flat style, 64x64). Shown next to the category names so that
// people who find it hard to read can still recognise the work. Unknown categories fall back to a generic tool icon.
(function () {
  const F = "#064E3B", T = "#0D9488", Y = "#F5B301", D = "#374151", L = "#E5F3EF", W = "#FFFFFF", B = "#60A5FA";
  const wheel = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${D}"/><circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="${L}"/>`;
  const svg = inner => `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${inner}</svg>`;
  const I = {
    tractor: svg(`<rect x="0" y="52" width="64" height="2" fill="${L}"/>
      <path d="M30 20h14l4 14H30z" fill="${W}" stroke="${F}" stroke-width="2"/>
      <rect x="26" y="16" width="3" height="20" fill="${F}"/><rect x="25" y="14" width="22" height="4" rx="2" fill="${F}"/>
      <path d="M10 34h40l6 10v6H10z" fill="${T}"/><rect x="10" y="28" width="20" height="10" rx="2" fill="${T}"/>
      <rect x="52" y="22" width="3" height="12" fill="${D}"/>${wheel(21, 42, 13)}${wheel(51, 47, 8)}`),
    jcb: svg(`<rect x="0" y="54" width="64" height="2" fill="${L}"/>
      <path d="M22 30h22v18H22z" fill="${Y}"/><path d="M26 16h14l4 14H26z" fill="${W}" stroke="${D}" stroke-width="2"/>
      <rect x="24" y="14" width="18" height="3" rx="1.5" fill="${D}"/>
      <path d="M22 44h26v6H22z" fill="${D}"/>
      <path d="M22 36L10 24l-6 10" fill="none" stroke="${Y}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M2 34h12l-2 10H4z" fill="${D}"/>
      <path d="M44 38l12-6 4 8" fill="none" stroke="${Y}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M54 38l8 2-2 8-8-2z" fill="${D}"/>${wheel(30, 48, 7)}${wheel(48, 48, 6)}`),
    transport: svg(`<rect x="0" y="54" width="64" height="2" fill="${L}"/>
      <rect x="2" y="18" width="38" height="28" rx="2" fill="${T}"/><rect x="6" y="22" width="30" height="3" fill="${L}" opacity=".6"/><rect x="6" y="28" width="30" height="3" fill="${L}" opacity=".6"/>
      <path d="M42 28h10l8 10v8H42z" fill="${F}"/><path d="M46 31h6l4 6H46z" fill="${B}"/>
      <rect x="2" y="44" width="58" height="4" fill="${D}"/>${wheel(14, 50, 6)}${wheel(28, 50, 6)}${wheel(52, 50, 6)}`),
    borewell: svg(`<rect x="0" y="46" width="64" height="18" fill="#D9C7A3"/><rect x="0" y="44" width="64" height="3" fill="${T}"/>
      <path d="M32 8L16 44M32 8l16 36M22 30h20" stroke="${F}" stroke-width="3" fill="none" stroke-linecap="round"/>
      <rect x="29" y="6" width="6" height="6" rx="1" fill="${Y}"/>
      <rect x="30.5" y="12" width="3" height="46" fill="${D}"/><path d="M28 58h8l-4 5z" fill="${D}"/>
      <path d="M52 24c3 4 5 7 5 10a5 5 0 01-10 0c0-3 2-6 5-10z" fill="${B}"/>`),
    plumber: svg(`<path d="M8 40h14v-8a6 6 0 016-6h12v10H30v4h-8v12H8z" fill="${T}"/>
      <rect x="6" y="38" width="18" height="5" rx="2" fill="${F}"/><rect x="36" y="24" width="5" height="16" rx="2" fill="${F}"/>
      <path d="M44 14l10-6 4 4-6 10-6-2z" fill="${D}"/><path d="M50 22l-14 20" stroke="${D}" stroke-width="5" stroke-linecap="round"/>
      <path d="M18 54c3 3 3 6 0 8-3-2-3-5 0-8z" fill="${B}"/><path d="M30 50c2 2 2 5 0 6-2-1-2-4 0-6z" fill="${B}"/>`),
    electrician: svg(`<path d="M32 6a16 16 0 00-8 30v6h16v-6a16 16 0 00-8-30z" fill="${Y}"/>
      <rect x="24" y="44" width="16" height="4" rx="2" fill="${D}"/><rect x="26" y="50" width="12" height="4" rx="2" fill="${D}"/>
      <path d="M34 12l-8 14h6l-3 10 9-15h-6z" fill="${W}"/>
      <path d="M8 20l-4-3M56 20l4-3M10 34H4M54 34h6" stroke="${Y}" stroke-width="3" stroke-linecap="round"/>`),
    construction: svg(`<path d="M10 40a22 22 0 0144 0z" fill="${Y}"/><rect x="6" y="40" width="52" height="7" rx="3" fill="${D}"/>
      <rect x="28" y="12" width="8" height="28" fill="#E09B00"/><path d="M14 34a18 18 0 016-12" stroke="${W}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
      <rect x="8" y="52" width="14" height="7" rx="1" fill="#C2410C"/><rect x="25" y="52" width="14" height="7" rx="1" fill="#C2410C"/><rect x="42" y="52" width="14" height="7" rx="1" fill="#C2410C"/>`),
    generic: svg(`<circle cx="32" cy="32" r="26" fill="${L}"/><path d="M22 42l14-14a8 8 0 0110-10l-5 5 3 3 5-5a8 8 0 01-10 10L26 46a3 3 0 01-4-4z" fill="${F}"/>`),
  };
  window.KaamoIcon = (code, size) => {
    const s = I[code] || I.generic;
    return `<span class="cicon" style="width:${size || 48}px;height:${size || 48}px">${s}</span>`;
  };
})();
