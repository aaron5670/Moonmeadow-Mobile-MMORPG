import type {
  FriendIntent,
  PartyIntent,
  PeopleIntent,
  SafetyIntent,
} from "@rpg/protocol";
import { peopleReply } from "@rpg/protocol";
import { friendPanel } from "./friends";
import { partyPanel } from "./party";
import { safetyPanel } from "./safety";

export function peoplePanel(
  send: (intent: PeopleIntent) => void,
  sendParty: (intent: PartyIntent) => void,
  sendFriend: (intent: FriendIntent) => void,
  sendSafety: (intent: SafetyIntent) => void,
  onReady: () => void,
  signal: AbortSignal
) {
  const open = document.querySelector<HTMLButtonElement>("#people-open");
  const panel = document.querySelector<HTMLDialogElement>("#people");
  const list = document.querySelector("#people-list");
  const message = document.querySelector("#people-message");
  const refresh = document.querySelector("#people-refresh");
  if (!(open && panel && list && message && refresh)) {
    throw new Error("Missing player controls");
  }
  const safety = safetyPanel(sendSafety);
  const load = () => {
    list.replaceChildren();
    message.textContent = "Looking for players…";
    send({ action: "list" });
    sendFriend({ action: "list" });
    sendSafety({ action: "list" });
  };
  open.addEventListener(
    "click",
    () => {
      panel.showModal();
      load();
    },
    { signal }
  );
  const party = partyPanel(sendParty, () => open.click(), signal, onReady);
  const friends = friendPanel(
    sendFriend,
    (name) => party.invite(name, true),
    party.update,
    onReady
  );
  refresh.addEventListener("click", load, { signal });
  const section = (
    title: string,
    names: string[],
    action: "block" | "unblock"
  ) => {
    if (!names.length) {
      return;
    }
    const heading = document.createElement("h2");
    heading.textContent = title;
    list.append(heading);
    for (const name of names) {
      const row = document.createElement("div");
      row.className = "topline";
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = action === "block" ? "Block" : "Unblock";
      button.setAttribute("aria-label", `${button.textContent} ${name}`);
      button.addEventListener("click", () => {
        button.disabled = true;
        send({ action, name });
      });
      row.append(name);
      if (title === "Nearby") {
        row.append(party.invite(name), friends.add(name));
      }
      row.append(button);
      list.append(row);
    }
  };
  return {
    party,
    safety,
    friends,
    reset() {
      party.reset();
      friends.reset();
      safety.reset();
      panel.close();
      list.replaceChildren();
      message.textContent = "";
    },
    receive(raw: unknown) {
      const result = peopleReply.safeParse(raw);
      if (!(panel.open && result.success)) {
        return;
      }
      const { host, nearby, blocked } = result.data;
      list.replaceChildren();
      message.textContent = result.data.message;
      if (host && !blocked.includes(host)) {
        section("Home owner", [host], "block");
      }
      section(
        "Nearby",
        nearby.filter((name) => name !== host && !blocked.includes(name)),
        "block"
      );
      section("Blocked", blocked, "unblock");
      friends.refresh();
      if (!list.childElementCount) {
        list.textContent = "No players nearby.";
      }
    },
  };
}
