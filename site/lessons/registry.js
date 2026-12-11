// Every chapter's playground mount function, for embedding panels into lesson cards.
import { mountCh1 } from "../chapters/ch1.js";
import { mountCh2 } from "../chapters/ch2.js";
import { mountCh3 } from "../chapters/ch3.js";
import { mountRotorChapter } from "../chapters/ch4.js";
import { mountCh6 } from "../chapters/ch6.js";
import { mountCh7 } from "../chapters/ch7.js";
import { mountCh8 } from "../chapters/ch8.js";
import { mountCh9 } from "../chapters/ch9.js";
import { mountCh10 } from "../chapters/ch10.js";
import { embed } from "../lib/embed.js";

export const MOUNTS = {
  ch1: mountCh1, ch2: mountCh2, ch3: mountCh3,
  ch4: (el) => mountRotorChapter(el, { month: "sep" }),
  ch5: (el) => mountRotorChapter(el, { month: "oct" }),
  ch6: mountCh6, ch7: mountCh7, ch8: mountCh8, ch9: mountCh9, ch10: mountCh10,
};
// embedGroups(stage, "ch4", [3]) puts that chapter's group(s) into the stage.
export const embedGroups = (stage, id, idx) => embed(stage, id, MOUNTS, idx);
