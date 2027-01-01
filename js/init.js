// ?type= picks the font pairing (display, text, mono). v12 adds four pairings for the personal portfolio (round seven):
//   1 salon       Zodiak (Fontshare), Switzer (Fontshare), Martian Mono
//   2 signal      Syne, Familjen Grotesk, Syne Mono (Syne was drawn for an arts centre in Paris)
//   3 brush       Boska italic (Fontshare), Satoshi (Fontshare), Fragment Mono
//   4 note        Instrument Serif, Geist, Geist Mono
// Signal and Storm open the page. Zero restores Ysabeau or Gesso. ?palette=1..5 picks a colour palette the same way (CSS below, GL colours in the script).
(function () {
var G = 'https://fonts.googleapis.com/css2?', F = 'https://api.fontshare.com/v2/css?';
var T = {
ysabeau: [G + 'family=Ysabeau:wght@200..600&family=Ysabeau+Office:wght@300..600'],
bricolage: [G + 'family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,200..800'],
fraunces: [G + 'family=Fraunces:ital,opsz,wght,SOFT,WONK@0,144,300,100,1'],
salon: [F + 'f[]=zodiak@300,400&f[]=switzer@400,500,600', G + 'family=Martian+Mono:wght@300..500'],
signal: [G + 'family=Orbitron:wght@400..700&family=Syne:wght@400..800&family=Syne+Mono&family=Familjen+Grotesk:wght@400..700'],
brush: [F + 'f[]=boska@301,401&f[]=satoshi@400,500,700'],
note: [G + 'family=Instrument+Serif:ital@0;1&family=Geist:wght@300..700&family=Geist+Mono:wght@400..500']
};
var Q = new URLSearchParams(location.search), k = Q.get('type') || '2';
var hero = 'eclipse';
if (['plume','eclipse','tide'].indexOf(hero) !== -1) document.documentElement.dataset.hero = hero;
k = ({ 1: 'salon', 2: 'signal', 3: 'brush', 4: 'note' })[k] || k; if (!T[k]) k = 'ysabeau';
document.documentElement.setAttribute('data-type', k);
// Only fetch alternate font pairings when ?type= asks for something other than the default "signal" theme.
if (k !== 'signal') {
  T[k].forEach(function (u) {
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = u + '&display=swap';
    l.media = 'print';
    l.onload = function () { l.media = 'all'; };
    document.head.appendChild(l);
  });
}
var pk = +(Q.get('palette') || '2'); if (pk >= 1 && pk <= 5) document.documentElement.setAttribute('data-palette', pk);
var reduced = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || Q.get('static') === '1';
if (!reduced && 'WebGL2RenderingContext' in window) document.documentElement.classList.add('gl-boot');
})();
