import type { Chapter, QuestIntent } from "@rpg/protocol";

export const reactions = {
  mira: "I’ve inked the missing tower back onto my map. Look for its steps at Sunken Quay.",
  bram: "That answering bell means people are still down there. I’ll keep ringing until they’re home.",
  elara:
    "Silver sand in the roots! Elder Bloom grew a living map of the shore we lost.",
};

export function shorePage(
  account: Chapter["shore"],
  atLantern: boolean,
  victory: number,
  send: (intent: QuestIntent) => void
) {
  const page = document.createElement("section");
  page.className = "shore-page";
  const title = document.createElement("h2");
  title.textContent = "The lost shore";
  const source = document.createElement("small");
  const story = document.createElement("p");
  page.append(title, source, story);
  if (account) {
    source.textContent =
      account === "aftermath"
        ? "My journal · I followed the light from Lantern Walk."
        : "My journal · I traced silver sand along the bank.";
    story.textContent =
      "The bell guides stranded travelers home from the city beneath the pond. Elder Bloom held sand from the lost shore in its roots. The guardian keeps the crossing open so nobody is left behind.";
    const lead = document.createElement("strong");
    lead.textContent = "Next expedition · Sunken Quay, below the bell tower.";
    page.append(lead);
  } else {
    source.textContent = "Mira’s tower · Bram’s reply · Elara’s compass";
    if (atLantern) {
      story.textContent = victory
        ? "Light from Lantern Walk catches silver sand in the shape of the missing tower. The sprout bends as the bell rings back."
        : "Silver sand under the lantern outlines the missing tower. The sprout bends as the bell rings back.";
      const combine = document.createElement("button");
      combine.type = "button";
      combine.className = "primary";
      combine.textContent = "Combine clues";
      combine.onclick = () => {
        combine.disabled = true;
        send({ id: "shore", action: "combine" });
      };
      page.append(combine);
    } else {
      story.textContent =
        "Travel to Willowbrook crossing on the map. Stand beside the worksite lantern and examine the sand. Even an unfinished bridge holds a trace.";
    }
  }
  return page;
}
