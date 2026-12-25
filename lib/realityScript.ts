import { NIGHT_END, NIGHT_START } from "./reality";

/** Preferências de versões antigas do site (tema, movimento e som), que não valem mais. */
const OLD_COOKIES = ["reality", "reality-pick", "motion", "sound"];

/**
 * Roda antes da pintura: a página já nasce na realidade da hora, sem clarão.
 * É a versão em texto de realityForHour. Também apaga os cookies antigos.
 */
export const REALITY_SCRIPT = `(function(){var h=new Date().getHours();
document.documentElement.dataset.reality=h>=${NIGHT_START}||h<${NIGHT_END}?'vazio':'ceu';
try{
${OLD_COOKIES.map((name) => `document.cookie='${name}=; path=/; max-age=0';`).join("\n")}
}catch(e){}})();`;

/** Vem logo depois do de cima nas páginas de jogos: lá é sempre o espaço, e o relógio não mexe. */
export const GAMES_SCRIPT = `(function(d){d.area='jogos';d.reality='vazio';})(document.documentElement.dataset);`;
