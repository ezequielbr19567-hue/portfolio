import { NIGHT_END, NIGHT_START, PICK_COOKIE } from "./reality";

/**
 * Roda antes da pintura: a página já nasce na realidade certa, sem clarão.
 * É a versão em texto de realityForHour e parsePick. Também apaga os cookies antigos, que não valem mais.
 */
export const REALITY_SCRIPT = `(function(){var h=new Date().getHours(),r=h>=${NIGHT_START}||h<${NIGHT_END}?'vazio':'ceu';
try{
var m=/(?:^|; )${PICK_COOKIE}=(ceu|vazio|planta)\\.(\\d+)(?:;|$)/.exec(document.cookie);
if(m&&+m[2]>Date.now())r=m[1];
document.cookie='reality=; path=/; max-age=0';
document.cookie='motion=; path=/; max-age=0';
}catch(e){}
document.documentElement.dataset.reality=r;})();`;
