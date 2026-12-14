import type { FriendIntent, FriendReply } from "@rpg/protocol";
import { friendReply } from "@rpg/protocol";

function button(title: string, name: string, run: () => void) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = title;
  if (name) {
    element.setAttribute("aria-label", `${title} ${name}`);
  }
  element.addEventListener("click", run);
  return element;
}

function row(name: string, ...controls: HTMLButtonElement[]) {
  const item = document.createElement("div");
  item.className = "topline";
  const label = document.createElement("span");
  label.textContent = name;
  item.append(label, ...controls);
  return item;
}

export function friendPanel(
  send: (intent: FriendIntent) => void,
  meet: (name: string) => HTMLButtonElement,
  update: () => void,
  onAdded: () => void
) {
  const root = document.querySelector("#friends");
  const open = document.querySelector("#people-open");
  const notice = document.querySelector("#friend-message");
  if (!(root && open && notice)) {
    throw new Error("Missing friend controls");
  }
  let state: FriendReply | undefined;
  const refresh = () => {
    for (const element of document.querySelectorAll<HTMLButtonElement>(
      "[data-friend]"
    )) {
      const name = element.getAttribute("data-friend");
      element.hidden = Boolean(
        state?.outgoing.includes(name ?? "") ||
          state?.incoming.some((peer) => peer.name === name) ||
          state?.friends.some((peer) => peer.name === name)
      );
    }
    update();
  };
  return {
    add(name: string) {
      const element = button("Add friend", name, () =>
        send({ action: "request", name })
      );
      element.setAttribute("data-friend", name);
      return element;
    },
    refresh,
    reset() {
      state = undefined;
      root.replaceChildren();
      notice.textContent = "";
      open.removeAttribute("data-requests");
    },
    receive(raw: unknown) {
      const parsed = friendReply.safeParse(raw);
      if (!parsed.success) {
        return;
      }
      state = parsed.data;
      const { incoming, outgoing, friends, visible, message } = state;
      root.replaceChildren();
      notice.textContent = message;
      if (message === "Friend added.") {
        onAdded();
      }
      if (incoming.length) {
        open.setAttribute("data-requests", String(incoming.length));
      } else {
        open.removeAttribute("data-requests");
      }
      const heading = document.createElement("h2");
      heading.textContent = `Friends · ${friends.length}`;
      const help = document.createElement("p");
      help.textContent = visible
        ? "Friends can see when you’re online and invite you to a party."
        : "Hidden. Online status and friend invites are off both ways.";
      root.append(
        heading,
        help,
        button(visible ? "Hide online status" : "Show online status", "", () =>
          send({ action: "visibility", visible: !visible })
        )
      );
      for (const { name, token } of incoming) {
        root.append(
          row(
            `${name} wants to be friends.`,
            button("Accept friend", name, () =>
              send({ action: "accept", token })
            ),
            button("Decline", name, () => send({ action: "decline", token }))
          )
        );
      }
      for (const name of outgoing) {
        root.append(row(`${name} · Request sent`));
      }
      for (const { name, online } of friends) {
        const remove = button("Remove", name, () =>
          send({ action: "remove", name })
        );
        root.append(
          row(
            `${name} · ${online ? "Online" : "Unavailable"}`,
            ...(online ? [meet(name), remove] : [remove])
          )
        );
      }
      refresh();
    },
  };
}
