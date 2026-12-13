import type { DirectoryQuery, HomeIntent, HomeSummary } from "@rpg/protocol";
import { action, display, part, picture } from "./panel-elements";

type Send = (intent: HomeIntent) => void;
function listing(home: HomeSummary, send: Send) {
  const row = part("div", "");
  row.className = "farm-line";
  const title = part("strong", home.name);
  title.append(part("small", `${display(home.motif)} lantern`));
  const pin = action(home.pinned ? "★" : "☆", () =>
    send({ action: "favorite", id: home.id, pin: !home.pinned })
  );
  pin.className = "pin";
  pin.setAttribute(
    "aria-label",
    `${home.pinned ? "Unpin" : "Pin"} ${home.name}`
  );
  pin.setAttribute("aria-pressed", String(home.pinned));
  row.append(
    picture(home.motif),
    title,
    pin,
    action("Visit", () => send({ action: "visit", id: home.id }))
  );
  return row;
}
function empty(query: DirectoryQuery) {
  if (query.name) {
    return "This home is unavailable.";
  }
  if (query.after) {
    return "No more homes.";
  }
  if (query.mode === "favorites") {
    return "Pin a public home to find it here.";
  }
  return "No public homes to show yet.";
}
export function directory(send: Send) {
  const panel = part("section", "");
  const search = document.createElement("form");
  const input = document.createElement("input");
  input.type = "search";
  input.placeholder = "Exact player name";
  input.setAttribute("aria-label", input.placeholder);
  input.autocomplete = "off";
  input.autocapitalize = "off";
  input.spellcheck = false;
  input.maxLength = 24;
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "Search";
  search.append(input, submit);
  const tabs = part("div", "");
  tabs.className = "farm-tabs";
  const results = part("div", "");
  results.setAttribute("aria-live", "polite");
  panel.append(search, tabs, results);
  let page: DirectoryQuery = { action: "list", mode: "browse" };
  let entries: HomeSummary[] = [];
  function render() {
    const focus = document.activeElement;
    const index =
      focus instanceof HTMLButtonElement
        ? Array.from(results.querySelectorAll("button")).indexOf(focus)
        : -1;
    results.replaceChildren(...entries.map((home) => listing(home, send)));
    if (entries.length === 0) {
      results.append(part("p", empty(page)));
    }
    const last = entries.at(-1);
    if (last && entries.length === 12 && page.mode === "browse") {
      results.append(
        action("Next page", () =>
          load({ action: "list", mode: "browse", after: last.id })
        )
      );
    }
    if (index >= 0) {
      (results.querySelectorAll("button")[index] ?? input).focus({
        preventScroll: true,
      });
    }
  }
  function load(query: DirectoryQuery) {
    page = query;
    entries = [];
    if (!query.name) {
      input.value = "";
    }
    results.replaceChildren(part("p", "Finding homes…"));
    for (const button of tabs.children) {
      button.setAttribute(
        "aria-pressed",
        String(!query.name && button.textContent === display(query.mode))
      );
    }
    send(query);
  }
  search.onsubmit = (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (name.length < 2) {
      entries = [];
      results.replaceChildren(part("p", "Enter the full player name."));
      return;
    }
    load({ action: "list", mode: "browse", name });
  };
  for (const mode of ["browse", "favorites", "random"] as const) {
    tabs.append(action(display(mode), () => load({ action: "list", mode })));
  }
  function show(query: DirectoryQuery, homes: HomeSummary[]) {
    if (
      query.mode === page.mode &&
      query.name === page.name &&
      query.after === page.after
    ) {
      entries = homes;
      render();
    }
  }
  return {
    panel,
    show,
    start(home?: HomeSummary) {
      if (home) {
        page = { action: "list", mode: "browse", name: home.name };
        input.value = home.name;
        entries = [home];
        render();
      } else {
        load({ action: "list", mode: "browse" });
      }
    },
    hide(id: string) {
      if (entries.some((entry) => entry.id === id)) {
        entries = entries.filter((entry) => entry.id !== id);
        render();
      }
    },
    pin(id: string, pinned: boolean) {
      entries = entries
        .map((home) => (home.id === id ? { ...home, pinned } : home))
        .filter((home) => page.mode !== "favorites" || home.pinned);
      render();
    },
  };
}
