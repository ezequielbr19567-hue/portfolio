/** Roda antes da pintura: tela de carregamento uma vez por aba. Sem movimento ela aparece parada, não some. */
export const INTRO_SCRIPT = `(function(){try{
if(location.hash)return;
if(sessionStorage.getItem('intro-seen'))return;
sessionStorage.setItem('intro-seen','1');
var c=document.cookie||'';
var still=/(?:^|; )motion=off/.test(c)||(!/(?:^|; )motion=on/.test(c)&&matchMedia('(prefers-reduced-motion: reduce)').matches);
document.documentElement.dataset.intro=still?'still':'play';
}catch(e){}})();`;
