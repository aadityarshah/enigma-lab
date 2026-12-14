// Dev helper, loaded in the browser pane to click through a guided journey: answers the questions and does
// each card's task. Usage: const { drive } = await import('/tools/browser_drive.js'); await drive('ch4');
const w = (ms) => new Promise((r) => setTimeout(r, ms));
export async function drive(ch, { fresh = true, dump = null } = {}) {
  // A hidden browser pane stops requestAnimationFrame, which would stall every animation: use timers instead.
  window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16);
  
  const sec = "#" + ch;
  const q = (s) => document.querySelector(sec + " " + s), qa = (s) => [...document.querySelectorAll(sec + " " + s)];
  const btn = (t) => qa("button").find((b) => b.textContent.trim().startsWith(t) && !b.disabled);
  const click = async (t, ms = 400) => { const b = btn(t); if (b) { b.click(); await w(ms); return true; } return false; };
  const out = [];
  location.hash = ch; await w(900);
  const N = qa(".seg").length;
  for (let c = 0; c < N; c++) {
    const title = q(".ltitle")?.textContent, cont = () => q(".lbar .primary");
    if (dump) {
      // Text the learner sees on this card (widgets' buttons, drums and grids stripped).
      const st = q(".lstage").cloneNode(true);
      st.querySelectorAll("button, svg, .drum, .ringlayer, .drums, .keys, .lamps").forEach((e) => e.remove());
      st.querySelectorAll("details > :not(summary)").forEach((e) => e.remove());
      const hidden = [...q(".lstage").querySelectorAll(".together")].length && q(".lstage").classList.contains("hide-together");
      if (hidden) st.querySelectorAll(".together").forEach((e) => e.remove());
      st.querySelectorAll("p,div,li,tr,h3,summary").forEach((e) => e.append(" / "));
      dump.push(`## ${c + 1} ${title}\nSAY: ${q(".lcol").innerText.replace(/\s+/g, " ")}\nFIG: ${st.textContent.replace(/\s+/g, " ").replace(/( \/)+/g, " /").slice(0, 500)}`);
    }
    for (const o of qa(".lopt")) { if (o.disabled) continue; o.click(); await w(100); if (o.classList.contains("good")) break; }
    const gate = q(".lstat")?.textContent || "";
    if (cont().disabled) {
      if (/Follow 3 letters/.test(gate)) { for (let i = 0; i < 3; i++) { qa(".ptable button.pcell")[i].click(); await w(150); } }
      else if (/Trace 2 letters/.test(gate)) { const cells = qa(".ptable button.pcell"); for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) { cells[i].click(); await w(100); if (!cont().disabled) break; } }
      else if (/Try one relabelling/.test(gate)) { await click("relabel c1", 300); }
      else if (/Press 3 keys/.test(gate)) { for (let i = 0; i < 3; i++) { qa(".keys button")[i].click(); await w(3200); } }
      else if (/window letter/.test(gate)) { qa(".rotctl .ctl button")[0].click(); await w(1800); }
      else if (/ring setting/.test(gate)) { qa(".rotctl .ctl button")[2].click(); await w(1800); }
      else if (/Make M turn/.test(gate)) { await click("Put N just", 1500); await click("Press a key", 2500); await click("Press a key", 2500); }
      else if (/double step/.test(gate)) { await click("Set up a double", 1500); await click("Press a key", 2500); await click("Press a key", 2500); }
      else if (/Peel S/.test(gate)) { await click("Peel off S"); await click("Peel off the outer"); }
      else if (/relation 2/.test(gate)) { await click("Add relation 2"); }
      else if (/single cycles|survivor|Find χ/.test(gate)) { for (let r = 2; r <= 6; r++) await click("Add relation " + r, 200); await click("Keep only"); }
      else if (/Rename by/.test(gate)) { await click("Rename by", 1000); }
      else if (/Peek|Turn the dial/.test(gate)) { await click("Peek", 1800); }
      else if (/Run the/.test(gate)) { qa(".tabs button")[/Day D/.test(gate) ? 3 : 0].click(); await w(300); await click("Run the", 2800); }
      else if (/rotors really did/.test(gate)) { await click("Show what", 6500); }
      else if (/Find the p|p where/.test(gate)) { await click("Scan", 5500); }
      else if (/values of r/.test(gate)) { const s = q("input[type=range]"); for (const v of [1, 4, 7]) { s.value = v; s.dispatchEvent(new Event("input")); await w(250); } }
      else if (/Check every/.test(gate)) { await click("Check every", 2500); }
      else if (/test message/.test(gate)) { await click("Type it", 4500); }
      else if (/alignment|intercept, then a key|Fix all the rings/.test(gate)) {
        const { hiddenDay } = await import("/site/lib/machines.js");
        const { keys } = hiddenDay(); const chips = qa(".ind"), letters = qa(".letters button");
        for (let j = 0; j < keys.length && cont().disabled; j++) { const k = keys[j]; if (k[0] === k[1] && k[1] === k[2]) { chips[j].click(); await w(80); letters[k[0]].click(); await w(150); } }
      }
      else out.push("NO-HANDLER " + gate);
    }
    out.push(`${c + 1} ${title} | locked:${cont().disabled}`);
    if (cont().disabled) break;
    cont().click(); await w(600);
  }
  return out;
}
