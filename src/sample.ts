const html = `<!doctype html>
<html lang="en">
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="style.css">
<title>Fieldwork</title>
</head>
<body>
<header>
<b><img src="assets/mark.svg" alt="">Fieldwork</b>
<nav><a href="#studio">Studio</a><a href="#work">Projects</a><a href="#contact">Contact ↗</a></nav>
</header>
<main id="studio">
<article>
<small>INDEPENDENT DESIGN STUDIO</small>
<h1>Good work<br>grows <em>here.</em></h1>
<p>Identity, art direction and digital design for people building a more playful world.</p>
<a class="cta" href="#work">Explore our work <span>↓</span></a>
</article>
<figure><img src="assets/garden.svg" alt="Abstract paper cutout of a flower garden"></figure>
</main>
<section id="work"><b>Selected projects</b><small>2024 — 2026</small></section>
<div class="cards"><div>Soft Press <i>01</i></div><div>Common Land <i>02</i></div><div>Sun Hour <i>03</i></div></div>
<footer id="contact">Fieldwork Studio &nbsp; · &nbsp; hello@example.invalid</footer>
</body></html>`;
const css = `*{box-sizing:border-box}
body{margin:0;background:#fbf8ee;color:#1a322b;font-family:Arial,sans-serif}
header,section,main,footer,.cards{margin:0 5.5%}
header,section,nav,b,.cta{display:flex;align-items:center}
header,section{justify-content:space-between;padding:2.2em 0}
header b{font-size:2em;letter-spacing:-.065em;gap:10px}
header img{width:1.15em}
nav{gap:2.1em}
a{color:inherit;text-decoration:none}
a:hover{text-decoration:underline}
main{display:grid;grid-template-columns:1fr 1fr;align-items:center;padding:2.5vw 0 5.5vw;border-bottom:1px solid #a6aba0}
figure{margin:0}
figure img{width:100%;display:block}
small{font:600 12px monospace;letter-spacing:.14em}
h1{font:normal 7.8vw/.91 Georgia;letter-spacing:-.075em;margin:.32em 0}
p{font-size:1.6vw;line-height:1.5;max-width:80%;margin-bottom:2em}
.cta{border-radius:50px;background:#1a322b;color:white;padding:1.2em 1.8em;gap:2.4em;width:max-content}
section b{font:normal 3vw Georgia;letter-spacing:-.04em}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
.cards div{padding:1em;font:2em Georgia;min-height:12vw;background:#f5c6a7}
.cards div:nth-child(2){background:#d2db91}
.cards div:last-child{background:#b1badc}
i{float:right;font:14px monospace}
footer{padding:40px 0}
@media(max-width:740px){
header{padding:22px 0}nav{gap:10px;font-size:13px}
header b{font-size:20px}nav a:first-child{display:none}
main,.cards{grid-template-columns:1fr;gap:32px}
article{padding-top:24px}h1{font-size:15vw}p{font-size:17px}
.cta{font-size:13px}section b{font-size:6vw}small{font-size:10px}
}`;
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><g stroke="#19352c" stroke-width="8"><path d="M20 0V40M0 20H40M6 6L34 34M6 34L34 6"/></g></svg>`;
const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 570">
<rect width="600" height="570" rx="6" fill="#e0e6bb"/>
<circle cx="474" cy="113" r="70" fill="#ffba3b"/>
<path fill="#183c31" d="M0 570V345Q186 324 251 535Q304 408 228 227L249 215Q300 355 290 450Q381 293 600 311Q531 498 345 509L296 570Z"/>
<path fill="#779750" d="M312 570Q432 488 600 505V570Z"/>
<g transform="translate(223 207) rotate(-14)" fill="#fa5828">
${Array.from({ length: 12 }, (_, i) => '<ellipse cy="-88" rx="38" ry="100" transform="rotate(' + i * 30 + ')"/>').join('')}
<circle r="64" fill="#432b23"/><circle r="48" fill="#f7b83d"/></g>
<path fill="#fcf8eb" d="M418 207L429 244L466 255L429 266L418 303L407 266L370 255L407 244Z"/>
<path d="M41 388Q195 436 232 546M317 473Q393 393 552 337" fill="none" stroke="#a4b66e" stroke-width="4"/>
</svg>`;
export const sampleFiles = [
  { path: 'index.html', content: html },
  { path: 'style.css', content: css },
  { path: 'assets/garden.svg', content: art },
  { path: 'assets/mark.svg', content: mark },
];
