import type { JsyImageIcon, JsyImageIndicator, JsyImageItem } from "@24vlh/jsy-angular/media";
import { DestroyRef, Injectable, inject } from "@angular/core";

interface Print extends JsyImageItem {
  readonly indicator: JsyImageIndicator;
  readonly icon: JsyImageIcon;
}

@Injectable()
export class HarbourPrintsService {
  private readonly lifetime = inject(DestroyRef);
  readonly prints: readonly Print[] = [
    {
      id: "light",
      title: "The night watch",
      indicator: "cursor",
      icon: "arrows",
      alt: "A striped lighthouse casts a beam over dark rocks and a blue sea.",
      caption: "Look for the lantern behind the glass.",
      ...this.art(
        "#1f3562",
        "#427f9c",
        "#102943",
        430,
        `
        <path fill="#ffe59e" opacity=".7" d="M167 98 600 36V133L167 105Z"/>
        <path fill="#1c324b" d="M0 235 99 206 247 232 312 275 0 298Z"/>
        <path fill="#fff1d2" d="M149 122H185L201 233H133Z"/>
        <path fill="#dc583f" d="M146 144H188L191 167H143ZM139 189H195L198 212H136Z"/>
        <path fill="#192b3f" d="M158 233V211Q167 201 176 211V233ZM163 177H171V186H163Z"/>
        <path fill="#ed673c" d="M138 90 167 68 196 90Z"/>
        <rect x="148" y="90" width="38" height="27" fill="#ffca63"/>
        <circle cx="167" cy="104" r="9" fill="#fffad4"/>
        <path d="M145 91H189V116H145ZM158 92V116M177 92V116M167 69V52M135 111V125H199V111M134 119H200" fill="none" stroke="#13243a" stroke-width="4"/>
        <path fill="#16293a" d="M0 249 83 227 131 249 225 234 353 294H0Z"/>`,
      ),
    },
    {
      id: "sail",
      title: "Against the wind",
      indicator: "hover",
      icon: "arrows",
      alt: "A pair of cream sails and a tiny red pennant cross a turquoise bay.",
      caption: "Follow the rigging up to the pennant.",
      ...this.art(
        "#72c8ce",
        "#07929b",
        "#154565",
        136,
        `
        <path fill="#154565" d="M0 204 84 190 185 210 303 220 0 229ZM600 152 472 192 395 221H600Z"/>
        <path fill="#fff4d7" d="M333 58Q282 157 199 233L333 219ZM348 92Q367 174 459 226L348 219Z"/>
        <path fill="#ed6841" d="M340 42 402 55 340 66ZM208 225 228 203 333 192V212Z"/>
        <path d="M340 42V253M341 67 452 244M340 51 185 244M195 235 333 221" fill="none" stroke="#153149" stroke-width="3"/>
        <path fill="#132f4d" d="M172 243H472L428 279H223Z"/>
        <path d="M221 254H424" stroke="#ffe0a6" stroke-dasharray="11 13" stroke-width="6"/>`,
      ),
    },
    {
      id: "arch",
      title: "Evening crossing",
      indicator: "always",
      icon: "magnifier",
      alt: "A yellow train crosses three arches silhouetted against the setting sun.",
      caption: "Find the lit windows on the last train.",
      ...this.art(
        "#f29980",
        "#965178",
        "#3e2e51",
        357,
        `
        <path d="M0 162H600V280H547V248A77 77 0 0 0 393 248V280H377V248A77 77 0 0 0 223 248V280H207V248A77 77 0 0 0 53 248V280H0Z" fill="#352644"/>
        <path d="M0 155H600" stroke="#352644" stroke-width="5"/>
        <path d="M84 126H354Q377 126 391 153H84Z" fill="#ffc354"/>
        <path d="M94 139H352" stroke="#352644" stroke-width="12" stroke-dasharray="15 7"/>
        <path d="M94 139H352" stroke="#fff4b7" stroke-width="9" stroke-dasharray="11 55"/>
        <path d="M0 115 56 160 77 226 119 287H0ZM600 96 537 152 493 281H600Z" fill="#261d39"/>`,
      ),
    },
  ];

  // The example builds its own prints. A catalogue can supply ordinary image URLs.
  private art(sky: string, water: string, ink: string, sun: number, scene: string) {
    const draw = (width: number) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width * 0.62}" viewBox="0 0 600 372">
        <rect width="600" height="372" fill="${sky}"/>
        <circle cx="${sun}" cy="110" r="63" fill="#ffe8aa"/>
        <path d="M0 161 82 128 175 190 326 147 431 198 600 109V260H0Z" fill="${ink}" opacity=".42"/>
        <path d="M0 214H600V372H0Z" fill="${water}"/>
        <path d="M58 62H121M90 71H145M501 96H557M483 104H527" stroke="#fff6cb" stroke-width="4" opacity=".65"/>
        <path d="M230 58Q244 52 254 66Q265 54 277 56M262 84Q271 79 277 89Q283 80 293 85" fill="none" stroke="${ink}" stroke-width="4"/>
        ${scene}
        <path stroke="#fff4cf" stroke-width="4" d="M25 306H106M81 322H173M162 295H309M318 318H442M403 301H559M486 342H584M199 354H364"/>
        <path fill="${ink}" d="M0 338 53 320 98 354 165 372H0ZM600 307 566 321 521 362 450 372H600Z"/>
      </svg>`;
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      this.lifetime.onDestroy(() => URL.revokeObjectURL(url));
      return url;
    };
    return { thumbnail: draw(600), src: draw(1800), width: 600, height: 372 };
  }
}
