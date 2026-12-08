/** Roda no <head> antes de pintar: quem escolheu o modo escuro não vê a tela piscar clara. */
export const SCRIPT_TEMA = `try{if(localStorage.getItem("tema")==="escuro")document.documentElement.dataset.tema="escuro"}catch(e){}`;
