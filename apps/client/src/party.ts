import type { PartyIntent, PartyReply } from "@rpg/protocol";
import { PARTY_LIMIT, partyReply } from "@rpg/protocol";

function action(label: string, run: () => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", run);
  return button;
}
function roster(
  members: PartyReply["members"],
  send: (intent: PartyIntent) => void
) {
  const title = document.createElement("h2");
  title.textContent = `Party · ${members.length}/${PARTY_LIMIT}`;
  const list = document.createElement("ol");
  for (const [index, member] of members.entries()) {
    const row = document.createElement("li");
    const state = document.createElement("span");
    state.textContent = member.ready ? "Ready" : "Waiting";
    row.append(
      `${index === 0 ? "★ " : ""}${member.name}${member.self ? " (you)" : ""}`,
      state
    );
    list.append(row);
  }
  const ready = members.some((member) => member.self && member.ready);
  const controls = document.createElement("div");
  controls.append(
    action(ready ? "Not ready" : "Ready", () =>
      send({ action: "ready", value: !ready })
    ),
    action("Leave party", () => send({ action: "leave" }))
  );
  if (members[0]?.self) {
    controls.append(action("Disband", () => send({ action: "disband" })));
  }
  return [title, list, controls];
}

function routes(reply: PartyReply, send: (intent: PartyIntent) => void) {
  const panel = document.createElement("div");
  const { trip, members } = reply;
  if (trip) {
    const { token, confirmed, count } = trip;
    const label =
      trip.destination === "walk" ? "Lantern Walk" : "Moonstone Hill";
    const title = document.createElement("h2");
    title.textContent = `${label} · ${count}/${members.length} confirmed`;
    if (!confirmed) {
      panel.append(
        action("Confirm trip", () => send({ action: "confirm", token }))
      );
    }
    panel.append(
      action(confirmed ? "Cancel trip" : "Decline trip", () =>
        send({ action: "cancel", token })
      )
    );
    return [title, panel];
  }
  if (members[0]?.self) {
    const title = document.createElement("h2");
    title.textContent = "Propose a trip";
    panel.append(
      action("Lantern Walk", () =>
        send({ action: "propose", destination: "walk" })
      ),
      action("Moonstone Hill", () =>
        send({ action: "propose", destination: "hill" })
      )
    );
    return [title, panel];
  }
  return [];
}

export function partyPanel(
  send: (intent: PartyIntent) => void,
  open: () => void,
  signal: AbortSignal,
  onReady: () => void
) {
  const root = document.querySelector("#party");
  const inbox = document.querySelector<HTMLButtonElement>("#party-invite");
  const message = document.querySelector("#party-message");
  if (!(root && inbox && message)) {
    throw new Error("Missing party controls");
  }
  inbox.addEventListener("click", open, { signal });
  let travelling = false;
  let previous: PartyReply["members"] = [];
  const update = () => {
    const canInvite =
      previous.length === 0 ||
      (previous[0]?.self && previous.length < PARTY_LIMIT);
    for (const button of document.querySelectorAll<HTMLButtonElement>(
      "[data-invite]"
    )) {
      button.hidden =
        !canInvite ||
        previous.some(
          (member) => member.name === button.getAttribute("data-invite")
        );
    }
  };
  return {
    invite(name: string, remote = false) {
      const button = action(remote ? "Meet" : "Invite", () =>
        send({ action: remote ? "meet" : "invite", name })
      );
      button.setAttribute("aria-label", `${button.textContent} ${name}`);
      button.setAttribute("data-invite", name);
      return button;
    },
    update,
    travelling: () => travelling,
    reset() {
      travelling = false;
      previous = [];
      root.replaceChildren();
      inbox.hidden = true;
      message.textContent = "";
    },
    receive(raw: unknown) {
      const parsed = partyReply.safeParse(raw);
      if (!parsed.success) {
        return;
      }
      const { members, offer } = parsed.data;
      if (
        previous.some((member) => member.self && !member.ready) &&
        members.some((member) => member.self && member.ready)
      ) {
        onReady();
      }
      previous = members;
      root.replaceChildren();
      message.textContent = parsed.data.message;
      const vote = parsed.data.trip;
      travelling = Boolean(vote && vote.count === members.length);
      inbox.hidden = !(offer || (vote && !vote.confirmed));
      inbox.textContent = vote ? "Party trip" : "Party invite";
      if (offer) {
        const heading = document.createElement("h2");
        heading.textContent = `${offer.name} invites you to a party.`;
        const controls = document.createElement("div");
        controls.append(
          action("Accept", () =>
            send({ action: "accept", token: offer.token })
          ),
          action("Decline", () =>
            send({ action: "decline", token: offer.token })
          )
        );
        root.append(heading, controls);
      } else if (members.length) {
        root.append(...roster(members, send), ...routes(parsed.data, send));
      }
      update();
    },
  };
}
