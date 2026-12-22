/** Roda antes da pintura: tela de carregamento uma vez por aba. */
export const INTRO_SCRIPT = `(function(){try{
if(location.hash)return;
if(sessionStorage.getItem('intro-seen'))return;
sessionStorage.setItem('intro-seen','1');
document.documentElement.dataset.intro='play';
}catch(e){}})();`;
