export const THEME_KEY = "quanto-gastei:tema";

/** Roda antes da primeira pintura para o tema escuro não piscar claro. */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch{}`;
