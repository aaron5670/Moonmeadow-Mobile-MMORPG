export function part(tag: string, text: string) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
export function action(text: string, choose: () => void, disabled = false) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = text;
  el.disabled = disabled;
  el.onclick = choose;
  return el;
}
export function picture(key: string) {
  const icon = document.createElement("img");
  icon.src = `/assets/${key}.png`;
  icon.alt = "";
  return icon;
}
export function display(item: string) {
  return `${item.charAt(0).toUpperCase()}${item.slice(1)}`;
}
export function row(icon: string, title: string, hint: string) {
  const line = part("div", "");
  line.className = "farm-line";
  const info = part("strong", title);
  info.append(part("small", hint));
  line.append(picture(icon), info);
  return line;
}
export function countdown(at: number) {
  const clock = part("small", "");
  clock.setAttribute("data-until", String(at));
  return clock;
}
