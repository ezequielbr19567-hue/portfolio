/** Roda antes da pintura: liga a tela de carregamento só na primeira visita da aba. */
export const INTRO_SCRIPT = `(function(){try{
if(location.hash)return;
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
if(/(?:^|; )motion=off/.test(document.cookie||''))return;
if(sessionStorage.getItem('intro-seen'))return;
sessionStorage.setItem('intro-seen','1');
document.documentElement.dataset.intro='play';
}catch(e){}})();`;
