import type { SafetyIntent, SafetyReply } from "@rpg/protocol";
import { reportReason, safetyReply } from "@rpg/protocol";

function text(tag: "p" | "h2" | "div", value: string) {
  const element = document.createElement(tag);
  element.textContent = value;
  return element;
}
function button(label: string, action: () => void) {
  const control = document.createElement("button");
  control.type = "button";
  control.textContent = label;
  control.onclick = action;
  return control;
}
function recentItem(
  item: SafetyReply["recent"][number],
  send: (intent: SafetyIntent) => void
) {
  const { name, channel, ref, sample } = item;
  const row = text("div", `${name} · ${channel} · ${sample}`);
  const controls = text("div", "");
  if (item.reported) {
    controls.append("Reported");
  } else {
    const reason = document.createElement("select");
    reason.setAttribute("aria-label", `Report reason for ${name}`);
    for (const value of reportReason.options) {
      reason.add(new Option(value, value));
    }
    controls.append(
      reason,
      button("Report", () =>
        send({
          action: "report",
          ref,
          reason: reportReason.parse(reason.value),
        })
      )
    );
  }
  if (!item.muted) {
    controls.append(button("Mute", () => send({ action: "mute", ref })));
  }
  row.append(controls);
  return row;
}
export function safetyPanel(send: (intent: SafetyIntent) => void) {
  const panel = document.querySelector<HTMLDetailsElement>("#safety");
  const message = document.querySelector("#safety-message");
  const body = document.querySelector("#safety-body");
  if (!(panel && message && body)) {
    throw new Error("Missing safety controls");
  }
  let selected: string | undefined;
  const showRecent = (recent: SafetyReply["recent"]) => {
    body.append(text("h2", "Recent interactions"));
    if (!recent.length) {
      body.append(text("p", "Nothing to report."));
    }
    for (const item of recent) {
      const row = recentItem(item, send);
      body.append(row);
      if (item.ref === selected) {
        panel.open = true;
        row.querySelector("select")?.focus();
        row.scrollIntoView({ block: "center" });
        selected = undefined;
      }
    }
    if (selected) {
      selected = undefined;
      panel.open = true;
      message.textContent = "Message unavailable.";
      message.scrollIntoView({ block: "center" });
    }
  };
  return {
    inspect(ref: string) {
      selected = ref;
      document.querySelector<HTMLButtonElement>("#people-open")?.click();
    },
    reset() {
      selected = undefined;
      panel.open = false;
      panel.hidden = true;
      body.replaceChildren();
      message.textContent = "";
    },
    receive(raw: unknown) {
      const result = safetyReply.safeParse(raw);
      if (!result.success) {
        return;
      }
      const { data } = result;
      panel.hidden = false;
      body.replaceChildren();
      message.textContent = data.message;
      for (const { id, status } of data.decisions) {
        const row = text(
          "div",
          `Signals and chat · ${status} · ${id.slice(0, 8)}`
        );
        if (status === "Restricted") {
          row.append(button("Appeal", () => send({ action: "appeal", id })));
        }
        body.append(row);
      }
      for (const { name, ref } of data.mutes) {
        const row = text("div", `${name} · Muted for you`);
        row.append(button("Unmute", () => send({ action: "unmute", ref })));
        body.append(row);
      }
      for (const { id, closed } of data.receipts) {
        body.append(
          text(
            "p",
            "Receipt " +
              id.slice(0, 8) +
              " · " +
              (closed ? "Reviewed" : "Pending")
          )
        );
      }
      showRecent(data.recent);
    },
  };
}
