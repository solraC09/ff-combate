// Navegação sem recarregar a página (o App escuta o evento "popstate").
export function goTo(path: string) {
  history.pushState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
