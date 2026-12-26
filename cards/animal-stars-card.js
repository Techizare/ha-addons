/* animal-stars-card  (v1.1.1, December 2026)
 *
 * A points and rewards page for a child, made for a wall touchscreen and phones.
 * Jobs earn stars. Stars are swapped for rewards. Every star ever earned also
 * warms an egg, and each egg hatches an animal to collect, with its own rarity,
 * strengths and weaknesses. Spending stars never costs the child an animal.
 *
 *   type: custom:animal-stars-card      the whole page (best as a panel view)
 *   child: Sam                          the only setting that is needed
 *
 *   type: custom:animal-stars-tile      a small tile for another page
 *   child: Sam
 *   page: /home-hub/sam                 where a tap goes
 *
 * Optional: prefix (the child's name in lower case, used to find the entities
 * below), home (adds a home button that goes there), egg_first (stars for the
 * first egg, 5), egg_every (stars for each egg after that, 20), voice (one of Home
 * Assistant's speech engines, such as tts.piper, to read the lines aloud; without
 * it the screen's own voice is used, if it has one), theme (the entity
 * whose state names a season, for party hats), prints (a map of animal id to the
 * address of its 3D print file, listed for grown-ups), and any of the entities by
 * name.
 *
 * What it reads, for prefix "sam":
 *   todo.sam_jobs        one item per job
 *   todo.sam_rewards     one item per reward
 *   todo.sam_star_log    what happened, newest last; still-open items are not ticked
 *   todo.sam_animals     one item per hatched animal, named by the child
 *   input_number.sam_stars          stars to spend
 *   input_number.sam_stars_earned   stars ever earned (drives the eggs)
 *   input_text.sam_goal, input_text.sam_buddy   uid of the reward being saved for,
 *                                    and of the animal that stands at the front
 *   script.sam_stars     the only thing that moves stars. It also decides who is a
 *                        grown-up, by login or by PIN, so this card holds no list.
 *
 * Extra fields are "key: value" lines in an item's description:
 *   job      icon, stars, when (morning | any | evening), days (0-6, Sunday 0),
 *            check: yes (a grown-up says yes first), once: yes (put away when done)
 *   reward   icon, stars, check, once
 *   log      kind (job | gift | reward), ref, icon, stars, at, by, ok, key, state:
 *            job wait > done, gift wrapped > done, reward ask > ticket > used
 *   animal   species, look (0 to 2), n (which egg), hatched
 *
 * "Done today" is never stored. A job is done if the log has it with today's date,
 * so nothing has to run at midnight and a power cut can't leave yesterday's ticks up.
 *
 * Made to be light on a Raspberry Pi: nothing moves by itself for longer than a
 * moment, only transform and opacity are animated, and it goes still two minutes
 * after the last touch.
 *
 * Lettering: Fredoka, (c) 2016 The Fredoka Project Authors, SIL Open Font License 1.1
 * (a subset is embedded so the page needs no internet, with macrons added for Māori names).
 */
(() => {
"use strict";
const VERSION = "1.1.1";

// ---------- the drawings ----------
// Every animal stands on y=172 of a 200 x 180 box and faces right. Colours come from
// four variables on the <svg>: --a body, --b shade, --c belly, --d trim.

const eye = (x, y, r = 8) => `<g class="eo"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + r * .2}" cy="${y + r * .08}" r="${r * .68}" fill="#22303a"/><circle cx="${x + r * .46}" cy="${y - r * .26}" r="${r * .25}" fill="#fff"/></g><path class="ec" d="M${x - r} ${y - r * .1}q${r} ${r * 1.1} ${r * 2} 0" fill="none" stroke="#22303a" stroke-width="3.2" stroke-linecap="round"/>`;
const cheek = (x, y, r = 7) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .66}" fill="#ff7d7d" opacity=".5"/>`;
const smile = (x, y, w = 18, h = 7) => `<path d="M${x} ${y}q${w / 2} ${h * 1.5} ${w} 0" fill="none" stroke="#22303a" stroke-width="3" stroke-linecap="round"/>`;
const leg = (x, y, w, far) => `<path d="M${x} ${y}h${w}v${166 - y}q0 6-6 6h-${w - 12}q-6 0-6-6z" fill="var(--${far ? "b" : "a"})"/>` + (far ? "" : `<g fill="var(--c)"><circle cx="${x + w * .28}" cy="169" r="3"/><circle cx="${x + w * .56}" cy="169" r="3"/><circle cx="${x + w * .84}" cy="169" r="3"/></g>`);
const spots = (list) => `<g fill="var(--b)" opacity=".55">${list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`;

const ART = {
  rex: () => `
    <path d="M74 112C56 128 34 132 8 116c3 28 28 46 70 40z" fill="var(--a)"/>
    <path d="M8 116c8 20 34 34 70 28l0 12C36 162 11 144 8 116z" fill="var(--b)" opacity=".5"/>
    <path d="M118 134h24v32q0 6-6 6h-20q-6 0-6-6z" fill="var(--b)"/>
    <path d="M82 58C62 80 54 110 60 136c4 20 22 30 44 30 26 0 42-14 42-38 0-26-8-46-22-62z" fill="var(--a)"/>
    <path d="M116 84c16 12 24 28 22 46-2 18-14 28-32 28-12-10-12-54 10-74z" fill="var(--c)"/>
    <g fill="var(--d)"><path d="M86 22l-19-7 6 25z"/><path d="M80 42l-21-1 13 22z"/><path d="M74 66l-21 2 14 20z"/><path d="M66 90l-19 7 17 15z"/></g>
    <path d="M74 50c0-26 22-40 52-40 30 0 56 12 58 34 1 18-10 28-28 30l-42 4c-24 0-40-10-40-28z" fill="var(--a)"/>
    <path d="M110 72c14 12 44 12 60-4 6-2 10-6 12-10-6 24-26 32-46 30-14-1-24-7-26-16z" fill="#8c2f39"/>
    <path d="M122 80c10 8 26 8 38 0-6 10-32 12-38 0z" fill="#ff8f8f"/>
    <path d="M150 70l4 8 5-9zM166 65l3 7 6-9z" fill="#fff"/>
    <circle cx="172" cy="36" r="2.4" fill="var(--b)"/>
    ${eye(130, 38, 10)}${cheek(112, 58, 8)}
    <path d="M134 104q14 0 16 12" fill="none" stroke="var(--b)" stroke-width="9" stroke-linecap="round"/>
    <path d="M120 106q14 2 17 14" fill="none" stroke="var(--a)" stroke-width="10" stroke-linecap="round"/><path d="M120 106q14 2 17 14" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".12"/>
    <path d="M62 138c0-16 34-20 40 0 3 10 0 20-4 24h6q6 0 6 5 0 5-6 5H74q-8 0-9-8z" fill="var(--a)"/><path d="M62 138c0-16 34-20 40 0" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".55"/>
    <g fill="var(--c)"><circle cx="88" cy="169" r="3"/><circle cx="96" cy="169" r="3"/><circle cx="104" cy="169" r="3"/></g>
    ${spots([[82, 92, 5], [74, 108, 4], [88, 112, 3], [96, 26, 4], [106, 20, 3]])}`,

  tri: () => `
    <path d="M58 78C32 84 12 102 0 128c18-4 36 0 56 12z" fill="var(--a)"/>
    ${leg(58, 126, 22, 1)}${leg(108, 126, 22, 1)}
    <path d="M26 114c0-30 28-46 66-46 34 0 54 18 54 46 0 28-22 38-56 38-40 0-64-10-64-38z" fill="var(--a)"/>
    <path d="M32 130c12 14 32 18 58 18 26 0 44-4 52-18-4 16-22 24-52 24-34 0-54-8-58-24z" fill="var(--b)" opacity=".6"/>
    ${leg(36, 128, 24)}${leg(86, 128, 24)}
    ${spots([[54, 88, 6], [70, 80, 4], [64, 102, 4], [42, 106, 4]])}
    <g fill="var(--d)"><circle cx="100" cy="62" r="9"/><circle cx="97" cy="80" r="9"/><circle cx="102" cy="98" r="9"/><circle cx="112" cy="46" r="9"/><circle cx="128" cy="36" r="9"/><circle cx="146" cy="33" r="9"/></g>
    <circle cx="134" cy="74" r="38" fill="var(--d)"/><circle cx="137" cy="76" r="28" fill="var(--c)"/>
    <path d="M150 50q2-22 22-32 2 22-6 38z" fill="#ffecbf"/><path d="M130 54q-4-20 10-34 10 18 8 34z" fill="#ffecbf"/>
    <path d="M118 80c0-20 16-32 36-30 24 2 42 24 42 46 0 6-5 10-9 12l-9 3c-6 5-14 7-24 7-22 0-36-16-36-38z" fill="var(--a)"/>
    <path d="M178 111c8-1 14-4 18-12 1 12-6 20-14 20-4 0-5-4-4-8z" fill="var(--b)"/>
    <path d="M176 68q12-4 18-16 6 16-4 28z" fill="#ffecbf"/>
    ${eye(152, 78, 9)}${cheek(142, 98, 8)}${smile(154, 102, 20, 6)}`,

  steg: () => `
    <path d="M46 92C28 104 12 102 0 90c-2 26 14 48 46 52z" fill="var(--a)"/>
    <g fill="#ffecbf"><path d="M6 100l-6-20 14 14z"/><path d="M16 109l-2-22 14 18z"/></g>
    <g fill="var(--d)"><path d="M34 94l-8-22 24 8z"/><path d="M50 82l-6-32 28 16z"/><path d="M70 74l0-40 27 24z"/><path d="M94 70l8-40 22 30z"/><path d="M118 74l16-32 13 32z"/><path d="M138 86l18-20 4 24z"/></g>
    <g fill="#fff" opacity=".22"><path d="M50 82l-6-32 12 28z"/><path d="M70 74l0-40 12 36z"/><path d="M94 70l8-40 4 38z"/><path d="M118 74l16-32-6 32z"/></g>
    ${leg(56, 128, 21, 1)}${leg(112, 128, 21, 1)}
    <path d="M22 126c4-36 38-60 78-58 36 2 56 24 56 50-2 24-28 34-68 34-38 0-62-8-66-26z" fill="var(--a)"/>
    <path d="M30 136c14 10 34 12 58 12 30 0 52-6 64-20-6 20-30 26-64 26-32 0-50-6-58-18z" fill="var(--c)"/>
    ${leg(34, 130, 23)}${leg(90, 130, 23)}
    ${spots([[60, 98, 6], [78, 90, 4], [74, 110, 5], [104, 94, 5], [118, 108, 4]])}
    <path d="M136 106c4-20 20-28 36-26 16 2 26 14 26 28 0 16-14 24-32 24-20 0-32-10-30-26z" fill="var(--a)"/>
    ${eye(168, 100, 8.5)}${cheek(154, 114, 7)}${smile(168, 116, 18, 6)}<circle cx="192" cy="102" r="1.9" fill="var(--b)"/>`,

  brach: () => `
    <path d="M44 104C24 108 8 124 0 150c18-12 36-16 54-14z" fill="var(--a)"/>
    ${leg(54, 124, 20, 1)}${leg(98, 124, 20, 1)}
    <path d="M124 108C140 92 142 66 142 44" fill="none" stroke="var(--b)" stroke-width="30" stroke-linecap="round"/>
    <path d="M30 118c0-24 26-36 56-36 14 0 24 2 34-10 6-8 8-18 8-34l28 4c2 34-4 60-18 80-10 18-30 28-54 28-32 0-54-10-54-32z" fill="var(--a)"/>
    <path d="M40 134c14 10 26 12 44 12 22 0 40-8 52-26 10-14 16-34 18-56 4 36-4 58-16 74-12 14-30 20-54 20-22 0-36-8-44-24z" fill="var(--c)"/>
    ${leg(34, 128, 22)}${leg(78, 128, 22)}
    <g fill="var(--d)"><circle cx="58" cy="98" r="6"/><circle cx="76" cy="92" r="4.5"/><circle cx="72" cy="108" r="5"/><circle cx="96" cy="96" r="5.5"/><circle cx="48" cy="114" r="4"/><circle cx="118" cy="88" r="4"/><circle cx="133" cy="66" r="4"/></g>
    <path d="M122 32c0-16 14-26 32-26 22 0 38 10 38 24 0 14-14 20-32 20-22 0-38-4-38-18z" fill="var(--a)"/>
    
    ${eye(150, 24, 8.5)}${cheek(140, 38, 6)}${smile(158, 36, 20, 5)}<circle cx="182" cy="22" r="2" fill="var(--b)"/>`,

  ptera: () => `
    <path d="M92 86C74 48 44 26 2 36c16 14 22 28 20 50 14-10 26-8 34 8 12-10 26-6 34 12z" fill="var(--a)"/>
    <path d="M92 86C74 54 44 34 2 36c40-4 68 18 88 54z" fill="var(--b)"/>
    <path d="M108 86c18-38 48-60 90-50-16 14-22 28-20 50-14-10-26-8-34 8-12-10-26-6-34 12z" fill="var(--a)"/>
    <path d="M108 86c18-32 48-52 90-50-40-4-68 18-88 54z" fill="var(--b)"/>
    <path d="M88 132q-4 14-12 18M112 132q4 14 12 18" stroke="var(--b)" stroke-width="7" stroke-linecap="round" fill="none"/>
    <ellipse cx="100" cy="108" rx="23" ry="32" fill="var(--a)"/><ellipse cx="102" cy="112" rx="14" ry="23" fill="var(--c)"/>
    <path d="M94 42C74 34 60 20 52 2c24 4 44 14 58 34z" fill="var(--d)"/>
    <path d="M118 48c18-2 38 4 54 16-16 12-36 16-54 12z" fill="var(--d)"/><path d="M120 63c18 2 34 2 52 1-16 12-36 16-54 12z" fill="#000" opacity=".12"/>
    <path d="M74 58c0-18 14-28 30-28 18 0 30 12 30 28s-12 26-30 26-30-10-30-26z" fill="var(--a)"/>
    ${eye(110, 52, 9)}${cheek(94, 68, 7)}`,

  anky: () => `
    <path d="M36 118C26 120 20 124 12 130l8 12c8-4 18-6 28-6z" fill="var(--a)"/>
    <path d="M-2 132c0-12 10-18 18-16 10 2 14 12 10 22-4 10-14 12-20 8-6-2-8-8-8-14z" fill="var(--d)"/><circle cx="8" cy="126" r="4" fill="#fff" opacity=".25"/>
    ${leg(56, 134, 22, 1)}${leg(108, 134, 22, 1)}
    <path d="M24 128c0-10 4-20 10-26h112c10 8 14 18 14 28 0 18-24 24-68 24s-68-6-68-26z" fill="var(--a)"/>
    <path d="M30 138c12 8 32 10 62 10 34 0 54-4 64-12-6 14-28 20-64 20-34 0-54-4-62-18z" fill="var(--c)"/>
    <path d="M22 118c2-32 34-54 72-54s68 22 70 54c-20 8-44 10-70 10s-52-2-72-10z" fill="var(--d)"/>
    <g fill="#ffecbf"><path d="M24 112l-14-8 18-6zM36 90l-12-14 20 4zM58 74l-4-18 16 12zM86 65l6-17 10 16zM116 69l14-14 4 18zM140 82l18-8-6 18z"/></g>
    <g fill="#000" opacity=".14"><ellipse cx="62" cy="92" rx="10" ry="7"/><ellipse cx="92" cy="84" rx="11" ry="7"/><ellipse cx="122" cy="92" rx="10" ry="7"/><ellipse cx="46" cy="110" rx="9" ry="6"/><ellipse cx="78" cy="108" rx="10" ry="6"/><ellipse cx="110" cy="108" rx="10" ry="6"/><ellipse cx="140" cy="110" rx="9" ry="6"/></g>
    <g fill="#fff" opacity=".22"><ellipse cx="60" cy="89" rx="7" ry="4"/><ellipse cx="90" cy="81" rx="8" ry="4"/><ellipse cx="120" cy="89" rx="7" ry="4"/></g>
    ${leg(38, 138, 23)}${leg(90, 138, 23)}
    <path d="M140 92l-12-14 22 4zM176 82l12-14 0 20z" fill="#ffecbf"/>
    <path d="M132 112c0-20 14-32 34-32 20 0 32 14 32 32 0 16-14 24-32 24-20 0-34-8-34-24z" fill="var(--a)"/>
    ${eye(166, 104, 9)}${cheek(150, 118, 7)}${smile(166, 120, 18, 6)}<circle cx="192" cy="108" r="1.9" fill="var(--b)"/>`,

  raptor: () => `
    <path d="M78 112C54 108 30 96 6 74c2 30 26 56 66 62z" fill="var(--a)"/>
    <g fill="var(--d)"><path d="M6 74L-2 50q14 8 18 26z"/><path d="M12 82L-8 72q14-4 24 10z"/><path d="M18 90L0 92q10-10 24-4z"/></g>
    <path d="M112 134l10 0 4 26h10q6 0 6 6t-6 6h-22q-5 0-5-6z" fill="var(--b)"/>
    <path d="M66 122c0-26 22-46 48-52 16-4 28 6 30 24 2 26-16 56-46 58-20 0-32-12-32-30z" fill="var(--a)"/>
    <path d="M122 82c10 6 14 18 8 34-6 18-20 30-36 30-6-14 4-52 28-64z" fill="var(--c)"/>
    <g fill="var(--d)"><path d="M96 26L78 6q22-2 32 14z"/><path d="M90 38L68 24q20-6 32 6z"/><path d="M90 50L68 44q16-10 30-4z"/></g>
    <path d="M88 50c0-22 18-34 42-34 32 0 62 16 64 34 1 14-14 20-34 22l-34 4c-22 2-38-8-38-26z" fill="var(--a)"/>
    <path d="M126 72c20 4 50 0 66-18-2 16-22 26-44 28-10 1-20-3-22-10z" fill="var(--b)"/>
    <path d="M150 74l3 7 5-8zM168 69l3 6 5-9z" fill="#fff"/>
    ${eye(132, 42, 10)}${cheek(114, 62, 7)}<circle cx="184" cy="42" r="2" fill="var(--b)"/>
    <g fill="var(--d)"><path d="M108 94c-6 14-4 28 4 38 6-12 6-24 4-36z"/><path d="M116 95c-2 14 2 26 11 33 4-12 2-22-3-32z"/><path d="M124 97c2 12 8 20 17 24 1-10-3-18-9-22z"/></g><path d="M106 96q22 0 32 14" stroke="var(--a)" stroke-width="10" fill="none" stroke-linecap="round"/>
    <path d="M74 126c4-18 34-16 34 4 0 12-6 18-8 30h8q6 0 6 6t-6 6H84q-6 0-6-6l2-16c-6-6-8-14-6-24z" fill="var(--a)"/><path d="M75 124c5-16 33-14 33 6" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".6"/>
    <g fill="#ffecbf"><path d="M106 160q9-8 12 4-6-3-12 0z"/><path d="M134 160q9-8 12 4-6-3-12 0z"/></g>`,

  spino: () => `
    <path d="M56 116C38 124 18 124-2 108c2 28 26 44 66 40z" fill="var(--a)"/>
    <path d="M38 118C34 76 52 34 92 22c26 12 38 34 40 66z" fill="var(--d)"/>
    <g stroke="#fff" stroke-width="3" opacity=".35" stroke-linecap="round" fill="none"><path d="M52 110C50 80 58 54 72 36"/><path d="M70 100C70 74 78 48 92 28"/><path d="M92 94c0-24 6-44 14-56"/><path d="M112 90c0-14 4-24 10-34"/></g>
    ${leg(108, 128, 20, 1)}
    <path d="M42 124c4-26 30-40 62-42 30 0 46 16 46 36 0 24-22 38-56 38-32 0-54-10-52-32z" fill="var(--a)"/>
    <path d="M52 140c14 8 28 10 44 10 24 0 44-8 52-26 0 22-22 36-54 36-20 0-36-6-42-20z" fill="var(--c)"/>
    <path d="M58 134c4-14 34-14 36 4 0 10-4 18-6 24h8q6 0 6 5t-6 5H70q-7 0-8-7z" fill="var(--a)"/><path d="M58 134c4-14 34-14 36 4" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".55"/>
    <path d="M104 92c-2-24 10-40 32-40 14 0 20 8 34 12l22 6c10 3 10 16 0 18l-40 10c-24 8-46 8-48-6z" fill="var(--a)"/>
    <path d="M144 99l48-11c4-1 6-4 6-8 4 14-4 18-12 20l-38 10c-8 1-10-8-4-11z" fill="var(--b)"/>
    <path d="M158 96l3 7 5-9zM172 93l3 6 5-8zM185 90l2 5 4-7z" fill="#fff"/>
    ${eye(134, 72, 9.5)}${cheek(120, 90, 7)}<circle cx="190" cy="74" r="2" fill="var(--b)"/>
    <path d="M136 116q14 0 16 14" stroke="var(--b)" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M122 120q14 0 16 14" stroke="var(--a)" stroke-width="10" fill="none" stroke-linecap="round"/>`,

  para: () => `
    <path d="M56 100C36 114 14 112-4 96c4 30 30 48 66 44z" fill="var(--a)"/>
    ${leg(110, 118, 20, 1)}${leg(66, 126, 20, 1)}
    <path d="M36 120c4-28 34-40 66-44 28-2 46 10 46 32 0 26-24 44-60 44-32 0-54-10-52-32z" fill="var(--a)"/>
    <path d="M50 138c14 8 26 10 40 10 26 0 46-10 56-30 0 24-24 40-58 40-18 0-32-6-38-20z" fill="var(--c)"/>
    <path d="M100 82c10-14 14-26 16-38l32 8c0 22-4 38-14 54z" fill="var(--a)"/>
    <path d="M164 34C140 12 104 4 66 10c-12 3-14 16-3 20 22 5 42 14 56 30z" fill="var(--d)"/><path d="M118 58C104 42 84 33 62 28c-3-2-5-4-5-7 22 2 46 10 66 28z" fill="#000" opacity=".12"/>
    <path d="M108 54c0-20 18-30 38-27 14 2 22 12 34 14 12 2 18 8 16 18-2 12-14 14-28 16-10 2-18 8-32 6-18-2-28-12-28-27z" fill="var(--a)"/>
    <path d="M170 74c12-1 22-4 25-13 3 12-4 20-13 20-7 0-11-3-12-7z" fill="var(--b)"/>
    ${eye(142, 49, 9)}${cheek(128, 65, 7)}${smile(148, 65, 18, 6)}<circle cx="187" cy="52" r="1.9" fill="var(--b)"/>
    ${spots([[66, 98, 6], [84, 92, 4], [82, 108, 5], [102, 100, 4], [56, 112, 4]])}
    <path d="M44 134c2-14 34-16 38 0 2 10-2 20-4 28h8q6 0 6 5t-6 5H54q-7 0-8-7z" fill="var(--a)"/><path d="M45 132c4-13 33-14 37 2" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".55"/>
    ${leg(94, 122, 20)}`,

  plesio: () => `
    <path d="M44 128C28 116 14 116 0 124c10 8 16 18 34 24z" fill="var(--b)"/>
    <path d="M34 136c2-26 32-40 66-40 26 0 40 8 48 20 10 16-6 40-52 44-36 2-64-4-62-24z" fill="var(--a)"/>
    <path d="M44 148c14 6 30 8 50 6 26-2 46-12 52-28 4 22-18 38-50 40-26 2-44-4-52-18z" fill="var(--c)"/>
    <path d="M118 118c24-4 32-26 22-50-6-14-6-26 0-36l26 10c-2 8 0 16 4 26 12 34-2 66-40 74z" fill="var(--a)"/>
    <path d="M164 48c0 8 2 14 6 22 10 30 0 60-34 70 24-14 32-36 24-64-4-12-4-20 4-28z" fill="var(--c)"/>
    ${spots([[62, 118, 6], [82, 110, 5], [80, 126, 4], [104, 114, 5], [146, 84, 4], [142, 68, 3]])}
    <path d="M126 32c0-16 12-26 30-26 22 0 38 10 38 24s-14 22-34 22-34-6-34-20z" fill="var(--a)"/>
    ${eye(154, 24, 9)}${cheek(142, 38, 6)}${smile(160, 36, 20, 6)}
    <path d="M96 142c12 2 26 12 30 26-16 2-32-4-42-16z" fill="var(--b)"/><path d="M52 142c-4 8-14 18-26 22 2-12 8-22 16-28z" fill="var(--b)"/>
    <path d="M-4 164q12-8 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 16 0v12H-4z" fill="#5cc8ea" opacity=".9"/><path d="M-4 164q12-8 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0" fill="none" stroke="#fff" stroke-width="2.5" opacity=".7"/>`,

  pachy: () => `
    <path d="M76 116C58 130 36 132 14 118c4 26 28 42 64 36z" fill="var(--a)"/>
    <path d="M114 134h22v32q0 6-6 6h-18q-6 0-6-6z" fill="var(--b)"/>
    <path d="M80 74C64 92 58 114 62 136c4 20 20 28 42 28 24 0 38-14 38-36 0-24-6-42-20-56z" fill="var(--a)"/>
    <path d="M112 90c16 10 24 24 22 40-2 16-14 26-30 26-10-10-10-48 8-66z" fill="var(--c)"/>
    
    <path d="M78 54c0-20 20-28 48-28 32 0 60 14 60 36 0 16-16 22-34 24l-32 2c-24 2-42-12-42-34z" fill="var(--a)"/><path d="M84 38C86 14 104 2 126 2c24 0 40 14 44 36-24-8-60-8-86 0z" fill="var(--d)"/><path d="M98 24c7-9 16-13 26-13" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".4"/><g fill="#ffecbf"><circle cx="84" cy="41" r="6"/><circle cx="78" cy="54" r="5.5"/><circle cx="80" cy="67" r="4.5"/><circle cx="98" cy="36" r="4.5"/><circle cx="112" cy="33" r="4"/><circle cx="126" cy="32" r="4"/><circle cx="140" cy="33" r="4"/><circle cx="154" cy="36" r="4"/><circle cx="168" cy="40" r="4.5"/></g>
    ${eye(136, 54, 10)}${cheek(116, 70, 8)}${smile(142, 72, 22, 6)}<circle cx="178" cy="58" r="2" fill="var(--b)"/>
    <path d="M130 108q14 0 16 12" fill="none" stroke="var(--b)" stroke-width="9" stroke-linecap="round"/><path d="M116 110q14 2 17 14" fill="none" stroke="var(--a)" stroke-width="10" stroke-linecap="round"/>
    <path d="M62 140c0-16 34-20 40 0 3 10 0 18-4 22h6q6 0 6 5t-6 5H74q-8 0-9-8z" fill="var(--a)"/><path d="M62 140c0-16 34-20 40 0" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".55"/>
    ${spots([[80, 104, 5], [74, 118, 4], [88, 120, 3.5]])}`,

  theri: () => `
    <path d="M70 124C52 134 36 132 20 122c4 22 22 36 54 34z" fill="var(--a)"/>
    <path d="M114 138h22v28q0 6-6 6h-18q-6 0-6-6z" fill="var(--b)"/>
    <path d="M94 48C92 78 50 98 54 138c3 20 24 28 50 28 28 0 44-12 44-34 0-32-20-46-20-82z" fill="var(--a)"/>
    <path d="M106 94c20 8 32 24 30 40-2 16-14 24-32 24-14-12-14-46 2-64z" fill="var(--c)"/>
    <g fill="var(--b)"><path d="M84 76l-14-3 5 15zM72 92l-15-1 7 14zM62 110l-14 2 8 13z"/></g>
    
    <g fill="var(--b)"><path d="M100 18L92-2q14 2 18 16z"/><path d="M110 14l0-18q12 6 10 20z"/><path d="M92 26L78 12q16-2 24 8z"/></g>
    <path d="M84 38c0-18 16-28 36-26 16 2 24 10 36 12 14 2 20 10 18 18-3 12-16 12-30 14-10 2-18 8-32 6-18-2-28-10-28-24z" fill="var(--a)"/>
    ${eye(118, 34, 9)}${cheek(104, 48, 7)}${smile(126, 48, 18, 6)}<circle cx="166" cy="36" r="1.9" fill="var(--b)"/>
    <path d="M132 100q22-6 34 8" fill="none" stroke="var(--b)" stroke-width="13" stroke-linecap="round"/><g fill="#ffecbf"><path d="M160 100q26-2 36 18-20-10-36-8z"/><path d="M162 106q22 6 26 28-14-16-30-20z"/><path d="M158 112q14 12 12 32-8-18-22-26z"/></g>
    <path d="M110 108q20-2 28 12" fill="none" stroke="var(--a)" stroke-width="14" stroke-linecap="round"/><path d="M110 108q20-2 28 12" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".14"/><g fill="#ffecbf"><path d="M134 112q24 2 32 24-18-14-34-14z"/><path d="M134 118q18 10 20 32-12-18-28-24z"/><path d="M130 122q10 14 6 34-6-20-16-28z"/></g>
    <path d="M58 142c0-14 34-18 40 0 3 10 0 16-4 20h6q6 0 6 5t-6 5H70q-8 0-9-8z" fill="var(--a)"/><path d="M58 142c0-14 34-18 40 0" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".55"/>`,
};

const cloud = (x, y, s, o = .9) => `<g transform="translate(${x} ${y}) scale(${s})" fill="var(--cloud)" opacity="${o}"><ellipse cx="0" cy="0" rx="46" ry="20"/><ellipse cx="-20" cy="-13" rx="24" ry="19"/><ellipse cx="14" cy="-18" rx="29" ry="23"/></g>`;
const palm = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path d="M-9 0C-6-50-2-96 16-140l14 5C16-94 12-50 13 0z" fill="var(--trunk)"/><g stroke="var(--trunk2)" stroke-width="4" stroke-linecap="round" fill="none"><path d="M-5-26q9 5 18 0M-3-54q9 5 17 1M2-82q8 6 16 2M9-110q7 6 14 3"/></g>
  <g fill="var(--leaf2)"><path d="M22-138C-10-168-52-162-74-128c30-14 62-12 96-4z"/><path d="M22-138c22-40 66-46 98-20-36-4-64 4-94 28z"/></g>
  <g fill="var(--leaf)"><path d="M22-138C2-178-34-190-66-176c34 4 58 18 82 44z"/><path d="M22-138C28-182 62-198 92-190 62-178 44-160 32-130z"/><path d="M22-138c34-18 76-4 90 34-26-24-56-32-92-28z"/><path d="M22-138C-6-140-36-122-42-86c18-24 38-38 68-44z"/></g></g>`;
const fern = (x, y, s, c = "leaf") => `<g transform="translate(${x} ${y}) scale(${s})" fill="var(--${c})"><path d="M0 0C-8-34-30-56-62-60c18 14 34 34 44 60z"/><path d="M0 0C-4-44-2-74-16-104-26-70-22-32-12 0z"/><path d="M0 0c2-42 14-70 42-92 0 34-10 66-30 92z"/><path d="M0 0c14-28 36-44 66-44C48-34 32-18 22 0z"/></g>`;
const rock = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-40 0c-4-22 10-40 32-42 26-2 44 14 46 42z" fill="var(--rock)"/><path d="M-30-14c4-14 14-20 26-21" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".3"/></g>`;

const SCENE = () => `<svg class="scene" viewBox="0 0 1600 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><linearGradient id="ds-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky1)"/><stop offset="1" stop-color="var(--sky2)"/></linearGradient>
  <linearGradient id="ds-gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--gr1)"/><stop offset="1" stop-color="var(--gr2)"/></linearGradient></defs>
  <rect width="1600" height="420" fill="url(#ds-sky)"/>
  <g class="day"><circle cx="640" cy="92" r="66" fill="#fff" opacity=".28"/><circle cx="640" cy="92" r="44" fill="#ffd65a"/></g>
  <g class="night"><path d="M664 48a48 48 0 1 0 28 72 40 40 0 0 1-28-72z" fill="#fff3c4"/><g fill="#fff"><circle cx="90" cy="60" r="3"/><circle cx="240" cy="120" r="2"/><circle cx="330" cy="46" r="3"/><circle cx="480" cy="90" r="2.4"/><circle cx="560" cy="170" r="2"/><circle cx="760" cy="60" r="3"/><circle cx="860" cy="130" r="2"/><circle cx="1120" cy="56" r="2.6"/><circle cx="1220" cy="140" r="2"/><circle cx="1340" cy="70" r="3"/><circle cx="1480" cy="120" r="2.4"/></g></g>
  ${cloud(300, 96, 1.1)}${cloud(820, 70, .8, .8)}${cloud(1330, 100, 1.2)}${cloud(480, 160, .6, .6)}
  <path d="M0 300C120 230 260 250 380 280 520 210 640 250 760 290 900 240 1040 270 1160 280 1300 220 1460 250 1600 290V420H0z" fill="var(--far)"/>
  <g class="volcano" data-a="erupt"><path d="M800 330C880 290 918 210 948 134q8-12 22-6 14-8 26 4 12-8 26 0 12 0 16 8c26 72 66 146 162 190z" fill="var(--vol)"/>
  <path d="M1038 140c26 72 66 146 162 190h-110c-34-52-46-120-68-196z" fill="var(--vol2)"/>
  <path d="M940 152q4-22 12-26 8-6 18 0 12-8 26 4 12-8 26 0 10 0 14 6 6 14 8 24c-8 12-16 0-22 10-6 26-16 20-18 2-8-14-14 4-20 18-6 22-18 16-18-4 0-14-10-16-14-6-6 8-14-10-12-28z" fill="#ff7a3c"/><path d="M952 128q8-6 18 0 12-8 26 4 12-8 26 0 8 0 12 4-20 10-44 8-26 0-38-16z" fill="#ffd04a"/></g>
  <path d="M0 330C160 280 320 300 520 322 760 280 980 330 1180 316 1340 296 1480 310 1600 330V420H0z" fill="var(--mid)"/>
  ${palm(130, 372, 1.25)}${palm(1490, 368, 1.35, -1)}${palm(1360, 352, .8, 1)}${palm(290, 350, .72, -1)}
  <path d="M0 356C240 330 460 344 760 348 1060 340 1320 336 1600 356V420H0z" fill="url(#ds-gr)"/>
  <g stroke="var(--tuft)" stroke-width="5" stroke-linecap="round" fill="none"><path d="M420 384l-6-12M428 384v-15M436 384l6-12M1150 392l-6-12M1158 392v-15M1166 392l6-12M700 404l-5-10M707 404v-12M714 404l5-10M1420 386l-6-12M1428 386v-15M1436 386l6-12"/></g>
  ${rock(560, 398, .5)}${rock(1240, 404, .7)}${fern(20, 424, 1.1, "leaf2")}${fern(86, 428, .8)}${fern(1580, 426, 1.15, "leaf2")}${fern(1500, 430, .8)}
</svg>`;

// The egg. c is its four colours, k how many cracks (0 to 3).
const EGG = (c, k = 0) => `<svg class="eggart" viewBox="0 0 160 190" style="--a:${c[0]};--b:${c[1]};--c:${c[2]};--d:${c[3]}" aria-hidden="true">
  <path d="M80 6c38 0 66 56 66 104 0 44-28 72-66 72s-66-28-66-72C14 62 42 6 80 6z" fill="var(--sh,#fff6df)"/>
  <path d="M112 22c22 24 34 58 34 88 0 44-28 72-66 72-22 0-40-8-52-24 66 14 104-40 84-136z" fill="var(--sh2,#e9d3a4)" opacity=".7"/>
  <g fill="var(--a)"><path d="M44 62q16-14 26 2 4 16-12 18-18 0-14-20z"/><path d="M96 96q18-10 26 6 2 18-16 18-18-4-10-24z"/><path d="M34 118q12-8 20 4 0 14-12 14-12-4-8-18z"/><circle cx="100" cy="46" r="8"/><circle cx="76" cy="146" r="11"/><circle cx="122" cy="142" r="6"/></g>
  <g fill="var(--d)"><circle cx="84" cy="88" r="6"/><circle cx="60" cy="102" r="4.5"/><circle cx="104" cy="138" r="5"/><circle cx="82" cy="28" r="5"/><circle cx="50" cy="152" r="4.5"/></g>
  <path d="M46 40c8-14 18-22 30-24" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>
  <g fill="none" stroke="#6b4a2b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${k > 0 ? '<path d="M80 60l-12 16 16 10-10 16"/>' : ""}${k > 1 ? '<path d="M84 86l22 6 8-16M74 102l-20 4-8 18"/>' : ""}${k > 2 ? '<path d="M14 104l18 10 14-12 20 14 18-12 16 14 20-14 14 12 12-10"/>' : ""}</g></svg>`;
const SHELL = `<svg class="shell" viewBox="0 0 160 80" aria-hidden="true"><path d="M14 8l18 12 14-14 20 16 18-14 16 16 20-16 14 14 12-10c4 40-26 64-66 64S10 50 14 8z" fill="var(--sh,#fff6df)"/><path d="M146 12c4 40-26 64-66 64-20 0-38-6-50-16 60 10 100-8 116-48z" fill="var(--sh2,#e9d3a4)" opacity=".7"/></svg>`;
const NEST = `<svg class="nestart" viewBox="0 0 240 90" aria-hidden="true"><ellipse cx="120" cy="76" rx="112" ry="13" fill="#000" opacity=".14"/><path d="M10 30c4 36 44 50 110 50s106-14 110-50C200 46 160 50 120 50S40 46 10 30z" fill="#a9743f"/><g fill="none" stroke-linecap="round" stroke-width="6"><path stroke="#c99355" d="M14 34c30 22 90 26 150 18M40 62c40 14 100 12 150-4M70 40c50 12 110 8 156-8"/><path stroke="#7c5128" d="M24 52c40 20 110 22 170 6M8 30L-2 20M232 32l10-12M52 72l-14 8M190 70l14 8"/><path stroke="#e2b777" d="M96 56c30 6 70 4 100-6M30 44c14 8 30 12 46 14"/></g></svg>`;

// The New Zealand set, drawn to the same rules.
const feather = (list, w = 4) => `<path d="${list.map(([x, y, dx, dy]) => `M${x} ${y}l${dx} ${dy}`).join("")}" stroke="var(--b)" stroke-width="${w}" stroke-linecap="round" fill="none" opacity=".55"/>`;
const claw = (x, c, w = 1) => `<path d="M${x} 150v14M${x} 168h${20 * w}M${x} 168l-${9 * w} 2" stroke="${c}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const goldEye = (x, y, r) => eye(x, y, r).replace('fill="#fff"', 'fill="#ffd84d"');

Object.assign(ART, {
  kiwi: () => `
    <path d="M104 140v22q0 4 4 4h16" stroke="var(--b)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M32 100l-15-1 10 11-13 5 14 7-8 9 17 1z" fill="var(--a)"/>
    <path d="M160 70c17 4 31 22 37 49-13-18-26-29-43-33z" fill="var(--d)"/><circle cx="191" cy="108" r="1.8" fill="var(--b)"/>
    <path d="M30 132C16 100 28 68 62 57c20-6 38-3 51 1 5-17 19-26 36-23 18 4 27 20 24 37-4 17-18 25-33 26-1 30-22 54-58 54-26 0-44-7-52-20z" fill="var(--a)"/>
    <path d="M30 132c14 10 32 14 52 12 28-2 48-16 58-46-1 30-22 54-58 54-26 0-44-7-52-20z" fill="var(--b)" opacity=".45"/>
    ${feather([[58, 78, -8, 11], [80, 70, -8, 12], [102, 74, -8, 12], [46, 100, -7, 12], [68, 96, -8, 13], [92, 94, -8, 13], [114, 96, -7, 12], [60, 122, -7, 9], [84, 120, -8, 11], [108, 118, -7, 11]])}
    <path d="M78 142v20q0 4 4 4h18M82 166l-12 3" stroke="var(--d)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M150 47q6-10 14-10M148 45q2-11 8-14" stroke="var(--b)" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>
    ${eye(151, 63, 9)}${cheek(138, 80, 8)}`,

  kea: () => `
    <path d="M66 122L18 160q-4 6 4 8l24 1 40-24z" fill="var(--b)"/><path d="M62 134l-32 30M76 142l-24 24" stroke="var(--a)" stroke-width="3.5" stroke-linecap="round"/>
    ${claw(112, "#5c5a4c")}
    <path d="M54 130C46 98 62 74 88 64 86 38 104 20 130 22c26 2 40 22 36 46-2 12-8 20-16 26 6 32-14 60-50 60-26 0-42-8-46-24z" fill="var(--a)"/>
    <path d="M124 92c16 6 22 22 18 38-4 14-18 22-34 23 8-16 14-38 16-61z" fill="var(--c)"/>
    <path d="M70 146c18 6 36-2 46-22 5 18-8 34-25 36-12 0-19-5-21-14z" fill="var(--d)"/>
    <path d="M60 128c-4-26 14-46 36-44 18 2 24 18 16 38-8 18-28 28-44 24-5-4-7-10-8-18z" fill="var(--b)"/>
    <path d="M74 104q8 8 18 0M94 100q7 7 15 1M70 120q8 8 18 1M90 118q8 7 16 0M76 134q8 7 17 0" stroke="var(--a)" stroke-width="3.5" stroke-linecap="round" fill="none"/>
    ${claw(90, "#777461")}
    <path d="M160 72c10-1 15 4 14 12-10 2-17-2-19-9z" fill="#2d393b"/><path d="M160 38c21-2 34 13 31 40-7-9-16-11-30-10-7-9-7-22-1-30z" fill="#45545a"/><path d="M168 45q10 3 14 12" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".35"/>
    ${feather([[112, 40, -5, 7], [104, 54, -5, 7], [120, 28, -6, 5], [116, 62, -4, 7]], 3.5)}
    ${eye(142, 48, 10)}${cheek(131, 68, 8)}`,

  tuatara: () => `
    <path d="M52 124C40 112 20 108 6 122c-10 12-4 28 10 28-6-10 2-18 12-14 12 6 20 16 36 18z" fill="var(--a)"/>
    ${leg(58, 134, 20, 1)}${leg(120, 134, 20, 1)}
    <g fill="var(--d)"><path d="M34 118l-3-15 14 10z"/><path d="M46 108l-2-17 15 11z"/><path d="M61 99l0-18 14 13z"/><path d="M78 93l3-18 12 15z"/><path d="M96 91l5-18 10 17z"/><path d="M113 92l8-16 7 18z"/><path d="M130 84l3-17 11 12z"/><path d="M143 74l6-15 8 13z"/></g>
    <path d="M28 132c2-28 30-44 66-44 32 0 54 14 56 38 0 22-26 32-60 32-36 0-62-8-62-26z" fill="var(--a)"/>
    <path d="M34 142c14 9 32 10 56 10 28 0 48-5 60-18-6 18-28 24-60 24-30 0-50-5-56-16z" fill="var(--c)"/>
    <path d="M126 112c0-26 16-42 38-40 20 2 34 18 34 34 0 18-14 26-36 26-22 0-36-6-36-20z" fill="var(--a)"/>
    <path d="M136 120c14 9 40 10 58-2-4 10-16 14-32 14-14 0-22-4-26-12z" fill="var(--c)"/>
    ${leg(36, 136, 23)}${leg(96, 136, 23)}
    ${spots([[54, 112, 5], [72, 104, 4], [68, 122, 4], [90, 108, 5], [108, 116, 4], [150, 84, 3], [138, 98, 3]])}
    ${eye(166, 94, 9)}${cheek(150, 110, 7)}<path d="M160 113q15 7 30-3" fill="none" stroke="#22303a" stroke-width="3" stroke-linecap="round"/><circle cx="191" cy="96" r="1.9" fill="var(--b)"/>`,

  pukeko: () => `
    <path d="M110 118v44M110 168h26M110 168l-14 2" stroke="#b93a2b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M40 82C32 68 18 58 2 56c4 24 14 44 34 54z" fill="#fff"/><path d="M52 72C44 54 30 44 12 42c4 18 14 34 28 44z" fill="var(--b)"/>
    <path d="M30 96c-2-24 26-40 60-40 14 0 22-6 26-18 6-18 20-26 36-23 19 3 28 20 25 36-3 14-13 22-23 25 2 34-22 58-62 58-34 0-60-12-62-38z" fill="var(--a)"/>
    <path d="M154 76c2 34-22 58-62 58-12 0-24-2-34-5 46 2 76-14 80-53z" fill="var(--c)" opacity=".7"/>
    <path d="M46 88c18-14 52-14 64 6-2 22-28 36-50 28-12-6-16-20-14-34z" fill="var(--b)"/><path d="M58 98q10 8 22 0M82 96q9 7 19 0M64 112q10 8 22 1" stroke="var(--a)" stroke-width="4" stroke-linecap="round" fill="none"/>
    <path d="M150 14c14-3 26 8 28 25l-3 9c-12-4-24-18-25-34z" fill="var(--d)"/><path d="M174 38c13 0 23 8 25 20-10 3-21 4-30 2z" fill="var(--d)"/><path d="M170 59c10 2 19 2 28-1-6 7-18 10-28 7z" fill="#b93a2b"/>
    <path d="M84 124v38M84 168h28M84 168l-14 2" stroke="#e2543a" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    ${eye(154, 46, 9)}${cheek(141, 62, 7)}`,

  hoiho: () => `
    <path d="M74 82C54 96 42 120 46 146c17-6 30-24 34-46z" fill="var(--b)"/>
    <path d="M60 98C58 44 82 12 114 12s54 32 52 86c-1 46-20 70-52 70s-52-24-54-70z" fill="var(--a)"/>
    <path d="M82 112c0-28 14-42 36-42s38 14 38 44c0 34-16 52-40 52s-34-20-34-54z" fill="var(--c)"/>
    <path d="M65 56c2-10 5-17 9-23 24-10 62-10 80 0 4 6 7 14 9 23-28-15-70-15-98 0z" fill="var(--d)"/>
    <path d="M158 50c18-3 32 3 37 14-13 6-26 6-39 2z" fill="#f0906e"/><path d="M158 64c13 4 24 4 35 1-8 8-24 11-35 5z" fill="#d06c4d"/>
    <path d="M150 88c18 8 29 30 25 56-17-6-28-24-32-44z" fill="var(--b)"/>
    <g fill="#f3a38c"><path d="M84 162h28q8 0 8 5t-8 5H80q-7 0-7-5 0-4 11-5z"/><path d="M126 162h26q8 0 8 5t-8 5h-28q-7 0-7-5 0-4 9-5z"/></g>
    ${goldEye(136, 56, 10)}${cheek(120, 76, 8)}`,

  ruru: () => `
    <path d="M54 104C48 56 72 22 108 22s60 34 54 82c-3 42-22 64-54 64s-51-22-54-64z" fill="var(--a)"/>
    <path d="M78 122c4-16 16-24 30-24s26 8 30 24c2 26-10 44-30 44s-32-18-30-44z" fill="var(--c)"/>
    <g fill="var(--a)" opacity=".75"><path d="M94 116l6 9 6-9zM112 116l6 9 6-9zM86 132l6 9 6-9zM103 132l6 9 6-9zM120 132l6 9 6-9zM95 148l6 9 6-9zM112 148l6 9 6-9z"/></g>
    <path d="M56 88c-16 24-16 54 4 76 14-16 18-48 10-74zM160 88c16 24 16 54-4 76-14-16-18-48-10-74z" fill="var(--b)"/>
    <path d="M108 44c-10-14-40-14-46 12-4 22 12 40 32 38 8-1 12-4 14-8 2 4 6 7 14 8 20 2 36-16 32-38-6-26-36-26-46-12z" fill="var(--c)"/>
    <g fill="#fff" opacity=".7"><circle cx="78" cy="36" r="2.6"/><circle cx="92" cy="30" r="2.6"/><circle cx="108" cy="28" r="2.6"/><circle cx="124" cy="30" r="2.6"/><circle cx="138" cy="36" r="2.6"/></g>
    <g class="eo"><circle cx="86" cy="68" r="18" fill="#ffd23f"/><circle cx="130" cy="68" r="18" fill="#ffd23f"/><circle cx="88" cy="69" r="11" fill="#22303a"/><circle cx="132" cy="69" r="11" fill="#22303a"/><circle cx="92" cy="64" r="4" fill="#fff"/><circle cx="136" cy="64" r="4" fill="#fff"/></g>
    <g class="ec" fill="none" stroke="#22303a" stroke-width="4" stroke-linecap="round"><path d="M72 68q14 14 28 0M116 68q14 14 28 0"/></g>
    <path d="M108 78c8 0 11 6 9 12l-9 13-9-13c-2-6 1-12 9-12z" fill="var(--d)"/>${cheek(70, 90, 7)}${cheek(146, 90, 7)}
    <g stroke="var(--d)" stroke-width="7" stroke-linecap="round"><path d="M88 165v4M97 165v4M79 165v4M121 165v4M130 165v4M139 165v4"/></g>`,

  tui: () => `
    <path d="M62 116L10 152q-6 6 2 9l26 5 46-28z" fill="var(--b)"/><path d="M56 128l-34 24M68 138l-24 20" stroke="var(--c)" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>
    ${claw(110, "#3c3a40")}
    <path d="M46 124c-4-32 20-52 50-60 0-24 18-40 40-38 22 2 36 20 33 40-2 14-10 23-19 29 4 32-16 59-54 59-32 0-48-12-50-30z" fill="var(--a)"/>
    <path d="M150 95c4 32-16 59-54 59-10 0-18-1-25-4 34-2 58-22 62-52z" fill="var(--b)" opacity=".45"/>
    <path d="M52 124c-2-26 18-44 40-42 18 2 24 18 16 36-8 18-30 28-48 24-5-5-7-11-8-18z" fill="var(--b)"/><path d="M66 104q9 8 20 0M88 100q7 7 15 1M62 120q9 8 21 1M86 118q8 7 16 0" stroke="var(--c)" stroke-width="3.5" stroke-linecap="round" fill="none"/>
    <path d="M100 66q6 10 4 20M110 72q5 8 3 17M92 72q5 7 4 14" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".55"/>
    ${claw(88, "#55525a")}
    <path d="M164 50c17-4 30 2 35 18-13-7-24-8-37-5z" fill="#3f464e"/><path d="M162 63c12-2 22-1 32 4-11 3-22 5-31 3z" fill="#2c3238"/>
    <g fill="#fff"><circle cx="142" cy="100" r="9"/><circle cx="153" cy="101" r="9"/><circle cx="147" cy="109" r="9"/></g><path d="M141 104q2 7 8 6M154 104q0 6-5 7" stroke="#cfdde2" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    ${eye(146, 54, 10)}${cheek(133, 72, 8)}`,

  kakapo: () => `
    <path d="M44 128L8 150q-4 5 3 8l30 6 26-16z" fill="var(--b)"/><path d="M42 140l-24 12M54 148l-18 10" stroke="var(--a)" stroke-width="3.5" stroke-linecap="round"/>
    ${claw(116, "#8a8478", 1.1)}
    <path d="M28 114c0-34 26-54 54-58 6-24 26-40 50-38 30 2 48 28 44 56-2 12-8 20-16 26 0 34-24 58-66 58-42 0-66-16-66-44z" fill="var(--a)"/>
    <path d="M134 100c10 20-2 48-34 57 34 0 60-22 60-57z" fill="var(--c)" opacity=".8"/>
    <path d="M42 116c-2-28 20-46 46-44 20 2 28 20 18 40-10 20-34 30-54 24-6-5-9-12-10-20z" fill="var(--b)"/>
    <path d="M58 96q9 8 20 0M82 92q8 7 17 0M52 112q9 8 21 1M78 110q9 8 19 0M60 128q9 6 19 0" stroke="var(--a)" stroke-width="4" stroke-linecap="round" fill="none"/>
    <path d="M102 38l8 5M116 26l5 7M96 54l8 3M134 24l1 7M62 78l5 6M44 98l7 4M112 122l8 3M106 138l8 2" stroke="var(--d)" stroke-width="4" stroke-linecap="round"/>
    <circle cx="146" cy="70" r="28" fill="var(--c)"/><path d="M120 62l-7-2M119 72l-8 1M122 84l-7 4" stroke="var(--c)" stroke-width="3" stroke-linecap="round"/>
    <path d="M158 82c7 0 11 4 10 11-9 2-15-3-16-9z" fill="#b9ab8d"/><path d="M156 60c20-3 31 9 27 32-6-7-14-9-26-8-7-7-7-18-1-24z" fill="#e6dabd"/>
    ${claw(88, "#a39d90", 1.1)}
    ${eye(142, 62, 9.5)}${cheek(134, 82, 8)}`,

  weta: () => `
    <path d="M166 82C178 52 184 34 170 14M174 84c14-18 24-40 22-62" stroke="var(--d)" stroke-width="3.5" stroke-linecap="round" fill="none"/>
    <path d="M96 118L66 46 50 164M50 168h-14" stroke="var(--b)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M118 128l-4 36M116 168h12M142 126l10 38M154 168h12" stroke="var(--b)" stroke-width="7" stroke-linecap="round" fill="none"/>
    <path d="M20 118c0-28 32-46 72-46 30 0 50 14 54 34 0 24-24 40-60 40-38 0-66-8-66-28z" fill="var(--a)"/>
    <path d="M24 130c12 9 32 11 62 11 26 0 46-9 58-28-4 20-26 33-58 33-34 0-56-5-62-16z" fill="var(--c)"/>
    <path d="M44 86q-10 24-2 50M66 77q-10 30-3 65M90 73q-9 32-2 70M112 76q-7 30-1 64" stroke="var(--b)" stroke-width="5" stroke-linecap="round" fill="none" opacity=".6"/>
    <path d="M124 74c18-2 32 10 34 28-2 16-14 26-30 28-8-18-10-38-4-56z" fill="var(--b)"/>
    <path d="M132 104c0-20 14-32 32-30 20 2 32 16 32 32 0 18-14 28-32 28-20 0-32-12-32-30z" fill="var(--a)"/>
    <path d="M84 116L32 36" stroke="var(--a)" stroke-width="15" stroke-linecap="round"/><path d="M84 116L32 36" stroke="#fff" stroke-width="15" stroke-linecap="round" opacity=".1"/>
    <path d="M32 36L18 164M20 168H6" stroke="var(--d)" stroke-width="8" stroke-linecap="round" fill="none"/>
    <path d="M30 60l-13-5M28 82l-13-5M25 104l-13-5M23 126l-13-5" stroke="var(--d)" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M98 128l-8 36M90 168h12" stroke="var(--d)" stroke-width="7" stroke-linecap="round" fill="none"/>
    ${eye(166, 96, 10)}${cheek(150, 114, 7)}${smile(164, 116, 18, 6)}`,

  tuna: () => `
    <path d="M16 50C14 28 24 8 46 0c4 18 4 34 2 50z" fill="var(--b)"/>
    <path d="M30 42C18 92 44 130 80 114 108 101 100 64 134 60c14-1 24 4 34 14" stroke="var(--b)" stroke-width="32" stroke-linecap="round" fill="none"/>
    <path d="M34 50C26 96 50 126 80 112 106 100 102 68 134 66c14 0 24 4 34 12" stroke="var(--a)" stroke-width="29" stroke-linecap="round" fill="none"/>
    <path d="M41 58C36 98 56 116 80 104 102 92 104 78 132 80" stroke="var(--c)" stroke-width="7" stroke-linecap="round" fill="none" opacity=".55"/>
    <path d="M30 20q4 10 3 22" stroke="var(--a)" stroke-width="5" stroke-linecap="round" fill="none"/>
    <path d="M136 84c0-20 14-30 32-30 20 0 32 12 32 26 0 16-14 24-34 24-18 0-30-6-30-20z" fill="var(--a)"/><path d="M140 94c14 8 40 8 59-6-3 11-15 16-33 16-13 0-22-3-26-10z" fill="var(--c)"/>
    ${spots([[30, 74, 4], [42, 100, 4], [62, 118, 4], [86, 114, 4], [98, 92, 3.5], [112, 70, 3.5], [148, 66, 3]])}
    <path d="M134 92c4 10 0 22-10 28-6-10-4-22 10-28z" fill="var(--b)"/>
    ${eye(172, 74, 9)}${cheek(156, 90, 7)}<path d="M168 94q13 5 28-5" fill="none" stroke="#22303a" stroke-width="3" stroke-linecap="round"/><circle cx="195" cy="76" r="1.9" fill="var(--b)"/>
    <path d="M0 150q12-10 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0v26H0z" fill="#5ec8ea" opacity=".9"/><path d="M0 150q12-10 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0" fill="none" stroke="#fff" stroke-width="3" opacity=".75"/>
    <g fill="none" stroke="#5ec8ea" stroke-width="3"><circle cx="126" cy="136" r="5"/><circle cx="142" cy="126" r="3.5"/><circle cx="8" cy="116" r="4"/></g>`,

  moa: () => `
    <path d="M100 130v32q0 5 5 5h20M104 166l-12 3" stroke="var(--b)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M20 88l-16 1 10 9-13 6 15 7-8 10 18 1z" fill="var(--a)"/>
    <path d="M16 108C10 78 38 58 70 60c22 1 38 0 46-12 8-12 4-40 34-43 24-2 36 10 36 21 0 13-14 18-27 18-11 0-14 4-15 16-2 14 2 22 0 34-4 34-28 52-66 52-34 0-56-14-62-38z" fill="var(--a)"/>
    <path d="M16 108c14 12 34 20 58 17 34-4 59-19 70-46 1 6 1 10 0 15-4 34-28 52-66 52-34 0-56-14-62-38z" fill="var(--b)" opacity=".45"/>
    ${feather([[44, 76, -9, 11], [68, 74, -9, 12], [92, 74, -9, 12], [34, 96, -7, 12], [58, 96, -9, 13], [82, 94, -9, 13], [106, 92, -8, 13], [50, 118, -8, 9], [74, 118, -9, 10], [98, 114, -8, 11], [122, 86, -7, 12], [130, 60, -5, 10], [133, 38, -4, 10]])}
    <path d="M66 134v26q0 5 5 5h22M70 166l-14 3" stroke="var(--d)" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M181 14c13 0 19 6 19 12-8 6-17 7-27 5z" fill="var(--d)"/><path d="M173 32c10 2 18 0 26-5-4 8-15 13-27 9z" fill="#d6b67c"/>
    ${eye(164, 21, 8.5)}${cheek(152, 35, 6)}`,

  pouakai: () => `
    <path d="M86 70C64 34 34 18 2 20c4 12 10 18 18 22-8 2-12 2-16 2 6 12 16 18 28 20-6 4-10 4-16 5 14 14 40 28 70 23z" fill="var(--b)"/><path d="M86 70C64 34 34 18 2 20c30 8 56 26 74 56z" fill="var(--a)"/>
    <path d="M114 70c22-36 52-52 84-50-4 12-10 18-18 22 8 2 12 2 16 2-6 12-16 18-28 20 6 4 10 4 16 5-14 14-40 28-70 23z" fill="var(--b)"/><path d="M114 70c22-36 52-52 84-50-30 8-56 26-74 56z" fill="var(--a)"/>
    <path d="M82 124l-16 34 18-7 7 14 12-12 12 12 6-14 18 7-18-34z" fill="var(--b)"/>
    <path d="M70 92c0-24 12-38 32-38s32 14 32 38c0 28-12 48-32 48S70 120 70 92z" fill="var(--a)"/><path d="M84 106c0-14 8-22 18-22s18 8 18 22c0 18-8 30-18 30s-18-12-18-30z" fill="var(--c)"/>
    <path d="M94 102l5 6 5-6zM102 114l5 6 5-6zM88 114l5 6 5-6zM95 124l5 6 5-6z" fill="var(--a)" opacity=".6"/>
    <path d="M88 136v14M88 152l-7 8M88 152v10M88 152l7 8M116 136v14M116 152l-7 8M116 152v10M116 152l7 8" stroke="var(--d)" stroke-width="6" stroke-linecap="round" fill="none"/>
    <path d="M74 44C70 20 86 4 108 4s36 14 34 36c-2 18-16 28-34 28-20 0-32-8-34-24z" fill="var(--c)"/><path d="M74 44C70 20 86 4 108 4c10 0 18 3 24 8-24-2-44 8-50 46-5-4-7-8-8-14z" fill="var(--a)"/>
    <path d="M136 40c8 0 11 4 10 10-8 2-14-1-16-6z" fill="#cf9417"/><path d="M134 22c18-1 28 11 24 32-5-7-12-9-22-9-7-7-7-17-2-23z" fill="var(--d)"/>
    ${eye(120, 32, 9)}<path d="M108 19l22 6" stroke="var(--b)" stroke-width="4" stroke-linecap="round"/>${cheek(108, 50, 7)}`,
});

// ---------- the animals ----------
// Five kinds, each strong against one and careful of another, in a ring:
// water > fire > leaf > stone > sky > water.
const KINDS = {
  leaf: { n: "Leaf", c: ["#5cb84f", "#e0f6d0", "#2c7434"], beats: "stone", why: "Roots can crack a rock",
    i: "M20.5 3C10 3 4 8 4 15c0 1.3.2 2.5.6 3.5L2.8 20.7l1.5 1.3 1.9-2.2c1.2.8 2.7 1.2 4.3 1.2C17 21 21.5 14 20.5 3zM7.4 17.3C9 13.3 12 10.3 16 8.3c-3 3-5.4 6-6.9 9.9-.6-.2-1.2-.5-1.7-.9z" },
  fire: { n: "Fire", c: ["#ff8746", "#ffe8d3", "#b3441a"], beats: "leaf", why: "Fire burns up leaves",
    i: "M12.6 1.8c.8 4.2 6.2 6.4 6.2 12.4a6.8 6.8 0 0 1-13.6 0c0-3.4 2.2-4.7 2.8-7.8 1.6.9 2.3 2.2 2.4 3.8 1.7-2 2.5-5 2.2-8.4zM12 20c2 0 3.2-1.4 3.2-3.2 0-2-1.6-2.8-2.2-4.6-1.2 1.2-4.2 2.4-4.2 5 0 1.7 1.4 2.8 3.2 2.8z" },
  water: { n: "Water", c: ["#3fa9e0", "#d9f1fd", "#1b6a98"], beats: "fire", why: "Water puts out fire",
    i: "M12 2C8.2 7.3 5.2 11 5.2 15a6.8 6.8 0 0 0 13.6 0C18.8 11 15.8 7.3 12 2zM8 14.6c.3 2.5 1.6 3.9 4 4.3v1.3c-3.2-.2-5.3-2.4-5.3-5.6z" },
  stone: { n: "Stone", c: ["#a78c72", "#f2e8da", "#6c5440"], beats: "sky", why: "Mountains stop the wind",
    i: "M8.4 4.5h6.2l6.9 7.3-2.3 7.7H5.2L2.5 12zM9.3 6.3l-1.5 5.4 4.4 1.6 3-5.6z" },
  sky: { n: "Sky", c: ["#8a86e8", "#e9e8ff", "#4a45ab"], beats: "water", why: "Wind pushes the waves about",
    i: "M2.5 8.2h10.7a1.7 1.7 0 1 0-1.6-2.3H9.4a3.9 3.9 0 1 1 3.8 4.5H2.5zM2.5 12.3h15.3a3.7 3.7 0 1 1-3.5 4.9h2.3a1.5 1.5 0 1 0 1.2-2.7H2.5zM2.5 16.4h8.3a2.7 2.7 0 1 1-2.6 3.6h2.2a.6.6 0 1 0 .4-1.4H2.5z" },
};
const beatenBy = (k) => Object.keys(KINDS).find((x) => KINDS[x].beats === k);
// How rare: its name, colour, and how likely it is to be in one of the next eggs.
const RARITY = [null, { n: "Common", c: "#6f8a80", odds: 8 }, { n: "Uncommon", c: "#249a5d", odds: 4.5 }, { n: "Rare", c: "#4a74ee", odds: 2.2 }, { n: "Legendary", c: "#d98a00", odds: 1 }];
const SKILLS = [["Strong", "#ff7a59"], ["Fast", "#2fa8e0"], ["Tough", "#a5835f"], ["Clever", "#9a78e6"]];

// One line each. t kind, r rarity (1 to 4), s strong/fast/tough/clever out of 10, c colours a b c d,
// hat where a party hat sits (x, y, tilt, size), v how deep its voice is.
const ANIMALS = [
  { id: "rex", set: "dino", n: "T. rex", t: "fire", r: 4, s: [10, 6, 7, 7], c: ["#6cc24a", "#4a9a34", "#dcf4a8", "#f08a3c"], hat: [118, 12, -4, 1], v: .9, names: ["Chompy", "Rexy", "Stomper"],
    good: "Biting. Nothing on land ever bit harder.", bad: "Tiny arms. Hopeless at clapping.", f: "My teeth were as big as bananas!" },
  { id: "tri", set: "dino", n: "Triceratops", t: "stone", r: 2, s: [8, 5, 8, 4], c: ["#4fb3d9", "#2f8bb2", "#d8f2fb", "#ff8e72"], hat: [112, 40, -34, .9], v: .85, names: ["Spike", "Pointy", "Bluebell"],
    good: "Charging with three big horns.", bad: "Too big a head to sneak up on anyone.", f: "My name means three-horned face." },
  { id: "steg", set: "dino", n: "Stegosaurus", t: "fire", r: 1, s: [7, 3, 8, 1], c: ["#f4a63f", "#d07f22", "#ffe6b3", "#2fa7a0"], hat: [164, 82, 6, .8], v: .8, names: ["Biscuit", "Marmalade", "Zigzag"],
    good: "Swinging a spiky tail.", bad: "Thinking. Its brain was as small as a plum.", f: "I was as long as a bus!" },
  { id: "ptera", set: "dino", n: "Pteranodon", t: "sky", r: 2, s: [4, 10, 2, 6], c: ["#ec7864", "#c4513f", "#ffe0d2", "#ffc64d"], hat: [108, 32, 14, .7], v: 1.7, fly: 1, names: ["Swoop", "Flappy", "Breezy"],
    good: "Gliding a long way over the sea.", bad: "Thin, hollow bones that break easily.", f: "I'm not a dinosaur, I'm a flying reptile. My wings were wider than a car is long!" },
  { id: "brach", set: "dino", n: "Brachiosaurus", t: "leaf", r: 2, s: [9, 2, 8, 4], c: ["#8f7fe3", "#6a58c2", "#e2dcff", "#f7c948"], hat: [146, 8, -4, .8], v: .6, names: ["Stretch", "Lofty", "Plum"],
    good: "Reaching leaves nobody else can.", bad: "Far too big to play hide and seek.", f: "I could reach as high as a four-storey building." },
  { id: "raptor", set: "dino", n: "Velociraptor", t: "sky", r: 2, s: [5, 9, 3, 8], c: ["#35b0a6", "#1f817c", "#cdf4e8", "#ff7043"], hat: [130, 17, 0, .85], v: 1.4, names: ["Zippy", "Dash", "Feathers"],
    good: "Being quick, with very sharp claws.", bad: "Little. It was only as big as a turkey.", f: "I had feathers, just like a bird!" },
  { id: "anky", set: "dino", n: "Ankylosaurus", t: "stone", r: 1, s: [7, 2, 10, 2], c: ["#c39263", "#94673d", "#f6e2c4", "#7a9b57"], hat: [166, 80, 4, .8], v: .7, names: ["Tank", "Bumpy", "Crumble"],
    good: "Armour all over, even on its eyelids.", bad: "Slow. It would lose nearly every race.", f: "I had a big bony club on the end of my tail." },
  { id: "plesio", set: "dino", n: "Plesiosaur", t: "water", r: 1, s: [6, 7, 5, 5], c: ["#45a8d4", "#277aa3", "#d2f1fb", "#8de0e0"], hat: [150, 8, -4, .8], v: .9, names: ["Splash", "Bubbles", "Wavy"],
    good: "Swimming with four big flippers.", bad: "Going for a walk. It has no feet!", f: "I'm not a dinosaur, I'm a swimmer. My cousins' fossils were found in New Zealand!" },
  { id: "para", set: "dino", n: "Parasaurolophus", t: "leaf", r: 1, s: [5, 7, 4, 6], c: ["#f492b5", "#cf6690", "#ffe2ec", "#7a5fd0"], hat: [150, 28, 20, .7], v: 1.1, names: ["Tooty", "Trumpet", "Rosie"],
    good: "Tooting loudly to warn its friends.", bad: "No horns, no armour, no sharp claws.", f: "Scientists think I tooted through my crest like a trombone." },
  { id: "spino", set: "dino", n: "Spinosaurus", t: "water", r: 3, s: [9, 5, 7, 6], c: ["#6394ec", "#3f6cc4", "#d8e6ff", "#ff7a9a"], hat: [132, 53, -4, .8], v: .75, names: ["Finn", "Sailor", "Snap"],
    good: "Catching fish with its long jaws.", bad: "Short back legs, so not much of a runner.", f: "The sail on my back was as tall as a grown-up." },
  { id: "pachy", set: "dino", n: "Pachycephalosaurus", t: "stone", r: 1, s: [7, 6, 7, 3], c: ["#a9cb58", "#7c9e36", "#f0f8cc", "#c87850"], hat: [128, 4, 0, .9], v: 1.15, names: ["Bonk", "Domey", "Pickle"],
    good: "Bonking things with its head.", bad: "Tiny teeth. Not much of a bite.", f: "My skull was like a crash helmet, as thick as a grown-up's foot is long." },
  { id: "theri", set: "dino", n: "Therizinosaurus", t: "leaf", r: 3, s: [8, 4, 6, 5], c: ["#c592de", "#9a66b8", "#f3e2fb", "#fff1c9"], hat: [118, 14, -4, .75], v: .95, names: ["Tickles", "Scruffy", "Waffles"],
    good: "Hooking down branches with giant claws.", bad: "A big round tummy to carry about.", f: "I had the longest claws ever. They were longer than your arm!" },

  { id: "kiwi", set: "nz", n: "Kiwi", t: "leaf", r: 2, s: [4, 6, 5, 6], c: ["#a8744a", "#7a4f30", "#d9b28a", "#f2dcb0"], hat: [148, 41, 6, .8], v: 1.6, names: ["Pip", "Beaky", "Fuzzy"],
    good: "Sniffing out worms with the end of its beak.", bad: "Flying. Its wings are tiny and hidden.", f: "My egg is one of the biggest in the world for a bird my size!" },
  { id: "kea", set: "nz", n: "Kea", t: "fire", r: 2, s: [5, 7, 4, 10], c: ["#8db548", "#5f8431", "#d3e59c", "#ff8a3c"], hat: [128, 24, -6, .85], v: 1.5, names: ["Cheeky", "Scamp", "Rascal"],
    good: "Solving puzzles. It's one of the cleverest birds.", bad: "Leaving other people's things alone.", f: "I'm the only parrot in the world that lives up in the snowy mountains." },
  { id: "tuatara", set: "nz", n: "Tuatara", t: "stone", r: 3, s: [5, 3, 9, 6], c: ["#a3ad6c", "#767f48", "#e4e8bf", "#f7f1d0"], hat: [166, 73, 4, .75], v: .9, names: ["Rocky", "Pebble", "Wrinkles"],
    good: "Living a long time. Some are over 100.", bad: "Hot days. It likes to keep cool.", f: "My family has been here since the time of the dinosaurs." },
  { id: "pukeko", set: "nz", n: "Pūkeko", t: "water", r: 1, s: [4, 6, 5, 5], c: ["#4468cf", "#2c4197", "#93b4f5", "#f0503c"], hat: [139, 22, -14, .75], v: 1.4, names: ["Boots", "Inky", "Stomp"],
    good: "Walking on squishy swamps with big feet.", bad: "Flying. It's a bit clumsy in the air.", f: "I flick my white tail when something worries me." },
  { id: "hoiho", set: "nz", n: "Hoiho", t: "water", r: 2, s: [5, 8, 6, 5], c: ["#5a7899", "#3c5472", "#fffdf5", "#ffd84d"], hat: [114, 15, 0, 1], v: 1.2, names: ["Waddles", "Flip", "Sunny"],
    good: "Diving right down to the bottom of the sea.", bad: "Crowds. It likes a quiet nest.", f: "I'm a yellow-eyed penguin. My Māori name means noise shouter!" },
  { id: "ruru", set: "nz", n: "Ruru", t: "sky", r: 1, s: [4, 7, 3, 7], c: ["#a57e58", "#73543a", "#f3e1c4", "#eebb4d"], hat: [108, 23, 0, 1], v: 1.3, names: ["Hoot", "Dusk", "Blinky"],
    good: "Flying in the dark without a sound.", bad: "Mornings. It sleeps all day long.", f: "I'm also called a morepork, because that's what I call at night: more pork, more pork!" },
  { id: "tui", set: "nz", n: "Tūī", t: "sky", r: 1, s: [3, 8, 3, 8], c: ["#2f8890", "#1c5068", "#74d6c5", "#ffffff"], hat: [136, 31, -4, .85], v: 1.9, names: ["Bowtie", "Whistle", "Chirpy"],
    good: "Copying sounds, even people talking.", bad: "Sharing. It chases others off its flowers.", f: "I have two voice boxes, so I can make all sorts of noises." },
  { id: "kakapo", set: "nz", n: "Kākāpō", t: "leaf", r: 3, s: [7, 3, 7, 6], c: ["#83b64c", "#578531", "#e0eba4", "#f3e680"], hat: [126, 30, -8, .95], v: .7, names: ["Moss", "Bumble", "Fluff"],
    good: "Booming so loudly you can hear it far away.", bad: "Flying. It's the only parrot that can't.", f: "I'm the heaviest parrot in the world." },
  { id: "weta", set: "nz", n: "Giant wētā", t: "leaf", r: 1, s: [4, 3, 8, 3], c: ["#cf8a43", "#96592a", "#f6d6a0", "#6b3d1c"], hat: [162, 77, 4, .75], v: 1.8, names: ["Prickles", "Twiggy", "Crackle"],
    good: "Waving its spiky legs to scare you off.", bad: "Jumping. It's much too heavy.", f: "I'm one of the heaviest insects in the world." },
  { id: "tuna", set: "nz", n: "Longfin eel", t: "water", r: 2, s: [6, 6, 6, 5], c: ["#66798c", "#44546a", "#d2dee4", "#8fb5c4"], hat: [166, 55, 2, .8], v: .8, names: ["Noodle", "Slippy", "Ribbon"],
    good: "Climbing up waterfalls when it's little.", bad: "Sunshine. It hides until it's dark.", f: "When I'm very old I'll swim all the way to the Pacific islands to lay my eggs." },
  { id: "moa", set: "nz", n: "Giant moa", t: "stone", r: 3, s: [9, 6, 8, 3], c: ["#b9753f", "#874d26", "#ecbd90", "#f3dfb2"], hat: [158, 7, 4, .65], v: .65, names: ["Lanky", "Thunder", "Bigfoot"],
    good: "Reaching up high, far above your ceiling.", bad: "Flying. It had no wings at all.", f: "I lived in New Zealand long ago. I was the tallest bird ever!" },
  { id: "pouakai", set: "nz", n: "Haast's eagle", t: "fire", r: 4, s: [9, 9, 5, 7], c: ["#a86b3c", "#704325", "#f8ddae", "#ffc63d"], hat: [106, 7, -4, .75], v: 1.1, fly: 1, names: ["Storm", "Talon", "Captain"],
    good: "Swooping down as fast as a car.", bad: "Finding its dinner once the moa were gone.", f: "My Māori name is pouākai. I was the biggest eagle that ever lived!" },
];
const SETS = [["dino", "Long, long ago"], ["nz", "Aotearoa New Zealand"]];
const BY = Object.fromEntries(ANIMALS.map((a) => [a.id, a]));
// Once every animal has hatched the eggs start again, with golden ones, then moonlight ones.
const LOOKS = [
  { n: "" },
  { n: "Golden ", c: ["#f7cb45", "#d99c1c", "#fff5cc", "#ff8a5c"] },
  { n: "Moonlight ", c: ["#5b62c9", "#3b4096", "#cdd4ff", "#7df0e0"] },
];
const coat = (a, look) => (LOOKS[look] && LOOKS[look].c) || a.c;
const animalName = (a, look) => (LOOKS[look] ? LOOKS[look].n : "") + a.n;

// Which animal is in which egg. It looks like luck, but it is worked out from the child's
// name, so every screen agrees and the egg can give a hint. The rarer, the later on the
// whole, and nothing comes twice until everything has come once.
function chance(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function hatchOrder(seed) {
  return LOOKS.flatMap((_, look) => ANIMALS
    .map((a) => ({ a, look, k: Math.pow(chance(seed + "/" + look + "/" + a.id), 1 / RARITY[a.r].odds) }))
    .sort((x, y) => y.k - x.k));
}

const HATS = {
  Christmas: `<g><path d="M-22-6C-20-34 4-50 30-40 40-36 44-26 42-18 34-26 24-26 20-6z" fill="#d8343c"/><circle cx="42" cy="-15" r="8" fill="#fff"/><rect x="-27" y="-10" width="52" height="13" rx="6.5" fill="#fff"/></g>`,
  Birthday: `<g><path d="M-18 0L2-50 20 0q-19 7-38 0z" fill="#ff5fa2"/><path d="M-13-12l27-8 3 9-33 8zM-6-32l13-4 3 9-20 6z" fill="#ffe05c"/><circle cx="2" cy="-51" r="7" fill="#5fd0ff"/></g>`,
  Halloween: `<g><path d="M-16-6C-8-26 0-44 22-52 14-36 16-20 18-6z" fill="#3a2a55"/><ellipse cx="1" cy="-2" rx="34" ry="8" fill="#3a2a55"/><path d="M-16-10q17 7 34 0l0 7q-17 6-34 0z" fill="#ff8a2a"/></g>`,
  Easter: `<g><path d="M-10 0C-26-20-24-46-12-52 0-46 0-20 0 0zM8 0C6-22 10-46 24-50 32-40 26-18 16 0z" fill="#fff"/><path d="M-9-8C-18-22-17-38-12-43-5-36-4-20-4-8zM11-8C10-22 14-36 21-41 25-32 20-18 15-8z" fill="#ffb3cb"/></g>`,
  "Crate Day": `<g><path d="M-19-4C-18-24-8-30 1-30S20-24 21-4z" fill="#f2d28b"/><ellipse cx="1" cy="-3" rx="36" ry="8" fill="#e8c06a"/><path d="M-19-11q20 7 40 0l0 7q-20 6-40 0z" fill="#d8343c"/></g>`,
};
function pic(id, look = 0, o = {}) {
  const a = BY[id] || ANIMALS[0], c = coat(a, look), h = a.hat;
  const hat = o.hat && HATS[o.hat] ? `<g transform="translate(${h[0]} ${h[1]}) rotate(${h[2]}) scale(${h[3]})">${HATS[o.hat]}</g>` : "";
  return `<svg class="an${o.cls ? " " + o.cls : ""}" viewBox="0 0 200 180" style="--a:${c[0]};--b:${c[1]};--c:${c[2]};--d:${c[3]}" aria-hidden="true">${ART[a.id]()}${hat}</svg>`;
}
// The shell's spots are the kind's colour, and a rarer animal has a finer shell.
const SHELLS = [null, null, "--sh:#f3fbe4;--sh2:#c9dfa6", "--sh:#e2edff;--sh2:#a9bfea", "--sh:#ffe58a;--sh2:#e3a92c"];
function eggPic(next, cracks) {
  const k = KINDS[next.a.t].c, s = next.look ? SHELLS[4] : SHELLS[next.a.r];
  return EGG([k[0], k[2], k[1], "#ff8e72"], cracks).replace('style="', `style="${s ? s + ";" : ""}`);
}

// ---------- little drawings and icons ----------
const STAR = `<svg class="st" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.7l2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L2.9 9.3l6.3-.9z" fill="#ffc928" stroke="#e39a00" stroke-width="1.7" stroke-linejoin="round"/><path d="M9.6 9.6l1.5-3" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".8"/></svg>`;
const PRINT = `<svg class="pr" viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M50 96c-15 0-22-10-20-22 1-8 5-13 5-20C24 48 12 38 9 24c-1-6 6-8 10-4 7 7 13 15 22 20-2-10-2-22 3-34 2-6 10-6 12 0 5 12 5 24 3 34 9-5 15-13 22-20 4-4 11-2 10 4-3 14-15 24-26 30 0 7 4 12 5 20 2 12-5 22-20 22z"/></svg>`;
const GIFT = `<svg class="gf" viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="112" rx="50" ry="7" opacity=".16"/><path d="M14 50h92v54q0 8-8 8H22q-8 0-8-8z" fill="#7a5fd0"/><path d="M74 50h32v54q0 8-8 8H74z" fill="#000" opacity=".1"/><path d="M50 50h20v62H50z" fill="#ffd34d"/><g class="lid"><rect x="8" y="34" width="104" height="22" rx="6" fill="#8f76e6"/><path d="M50 34h20v22H50z" fill="#ffe07a"/><path d="M60 34C46 34 28 30 30 16 32 4 54 8 60 34zM60 34c14 0 32-4 30-18C88 4 66 8 60 34z" fill="#ffd34d"/><path d="M58 30C50 28 38 26 39 18c2-6 14-2 19 12zM62 30c8-2 20-4 19-12-2-6-14-2-19 12z" fill="#e0a51e"/></g></svg>`;
const GEM = `<path d="M6 .8L11.2 6 6 11.2.8 6z"/>`;
const gems = (r) => `<span class="gems">${`<svg viewBox="0 0 12 12" aria-hidden="true">${GEM}</svg>`.repeat(r)}</span>`;
const kindIcon = (k) => `<svg class="ki" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${KINDS[k].i}"/></svg>`;
const kindDot = (k) => `<span class="kd" style="background:${KINDS[k].c[0]}" title="${KINDS[k].n}">${kindIcon(k)}</span>`;
const I = {
  lock: "M12 17a2 2 0 0 0 1-3.7V11h-2v2.3A2 2 0 0 0 12 17zm6-9h-1V6A5 5 0 0 0 7 6v2H6a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zM9 6a3 3 0 0 1 6 0v2H9z",
  home: "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z",
  sound: "M14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6zM16.5 12A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM3 9v6h4l5 5V4L7 9z",
  mute: "M12 4L9.9 6.1 12 8.2zM4.3 3L3 4.3 7.7 9H3v6h4l5 5v-6.7l4.3 4.2c-.7.5-1.5 1-2.3 1.2v2.1a9 9 0 0 0 3.7-1.8l2 2L21 19.7l-9-9zM19 12c0 .9-.2 1.8-.5 2.6l1.5 1.5A9 9 0 0 0 14 3.2v2.1A7 7 0 0 1 19 12zm-2.5 0A4.5 4.5 0 0 0 14 8v2.2l2.5 2.5z",
  x: "M19 6.4L17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z",
  undo: "M12.5 8a10 10 0 0 0-6.6 2.6L2 7v9h9l-3.6-3.6A8 8 0 0 1 20 16l2.4-.8A10.5 10.5 0 0 0 12.5 8z",
  plus: "M10.6 4h2.8v6.6H20v2.8h-6.6V20h-2.8v-6.6H4v-2.8h6.6z",
  minus: "M4 10.6h16v2.8H4z",
  up: "M7.4 15.4L12 10.8l4.6 4.6L18 14l-6-6-6 6z",
  down: "M7.4 8.6L12 13.2l4.6-4.6L18 10l-6 6-6-6z",
  pen: "M3 17.2V21h3.8L17.8 9.9l-3.7-3.7zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7z",
  back: "M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z",
  del: "M22 3H7L0 12l7 9h15a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-3 12.6L17.6 17 14 13.4 10.4 17 9 15.6 12.6 12 9 8.4 10.4 7 14 10.6 17.6 7 19 8.4 15.4 12z",
  ok: "M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z",
  sun: "M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v3.5h-2zM11 19.5h2V23h-2zM1 11h3.5v2H1zM19.5 11H23v2h-3.5zM4.2 2.8l2.5 2.5-1.4 1.4-2.5-2.5zM18.7 17.3l2.5 2.5-1.4 1.4-2.5-2.5zM19.8 2.8l1.4 1.4-2.5 2.5-1.4-1.4zM5.3 17.3l1.4 1.4-2.5 2.5-1.4-1.4z",
  cloud: "M19.3 10A7.5 7.5 0 0 0 5.3 8 6 6 0 0 0 6 20h13a5 5 0 0 0 .3-10z",
  moon: "M12 3a9 9 0 1 0 9 9c0-.5 0-.9-.1-1.4A5.4 5.4 0 0 1 13.4 3.1C12.9 3 12.5 3 12 3z",
  book: "M12 6.5C10.3 5.1 7.9 4.5 5.5 4.5c-1.2 0-2.4.2-3.5.6v13.8c1.1-.4 2.3-.6 3.5-.6 2.4 0 4.8.6 6.5 2 1.7-1.4 4.1-2 6.5-2 1.2 0 2.4.2 3.5.6V5.1c-1.1-.4-2.3-.6-3.5-.6-2.4 0-4.8.6-6.5 2zm8 10.2c-.5-.1-1-.1-1.5-.1-1.9 0-3.9.4-5.5 1.2V7.9c1.5-.9 3.5-1.4 5.5-1.4.5 0 1 0 1.5.1z",
  print: "M19 8H5a3 3 0 0 0-3 3v6h4v4h12v-4h4v-6a3 3 0 0 0-3-3zm-3 11H8v-5h8zm3-7a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM18 3H6v4h12z",
};
const ic = (k, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${I[k]}"/></svg>`;

// ---------- words ----------
const WHEN = [["morning", "Morning", "sun"], ["any", "Any time", "cloud"], ["evening", "Bedtime", "moon"]];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// icon, name, stars, when (jobs only), 1 = a grown-up says yes first, 1 = one-off
const JOB_IDEAS = [["🛏️", "Make my bed", 1, "morning"], ["👕", "Get dressed", 1, "morning"], ["🪥", "Brush my teeth", 1, "morning"], ["🎒", "Pack my bag", 1, "morning"], ["🧸", "Tidy my toys", 2, "any", 1], ["🍽️", "Clear my plate", 1, "any"], ["🥦", "Try a new food", 2, "any"], ["🐾", "Help feed the pets", 2, "any", 1], ["📚", "Read a book", 2, "any"], ["🌱", "Water the plants", 2, "any", 1], ["🧺", "Clothes in the basket", 1, "evening"], ["🛁", "Have a bath", 1, "evening"], ["🌙", "Into bed on time", 2, "evening"], ["🚗", "Help wash the car", 5, "any", 1, 1]];
const REW_IDEAS = [["📖", "One more bedtime story", 8], ["🎨", "Painting time", 10, 1], ["🌜", "Stay up 15 minutes later", 12, 1], ["🍦", "Ice cream", 15, 1], ["🍕", "Choose what's for dinner", 15, 1], ["🎬", "Pick the family movie", 20, 1], ["🧁", "Bake something together", 25, 1], ["🛝", "Trip to the playground", 30, 1], ["🏊", "Go swimming", 50, 1], ["🦖", "3D print one of my animals", 40, 1], ["🎁", "A new toy", 100, 1, 1]];
const GIFT_IDEAS = ["Being kind", "Great listening", "Trying something new", "Being brave", "Helping out", "Lovely manners"];
const EMOJI = "🛏️ 👕 🪥 🎒 👟 🧥 🧸 🧩 🧱 🍽️ 🥦 🥕 🍎 🐾 🐶 🐱 🐔 🐴 📚 ✏️ 🎹 ⚽ 🚲 🌱 🌻 🧺 🧹 🧽 🗑️ 🚗 🛁 🧼 🌙 😴 💪 💛 🤝 😊 📖 🍦 🍕 🌜 🎬 🧁 🍪 🍫 🎨 🛝 🏊 🏖️ 🎡 🎮 📺 🎁 🦖 🦕 🚀 🧲 🪁 ⛺ 👵 👫 ⭐ 🎉".split(" ");

// ---------- reading and writing items ----------
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = (s) => String(s).toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
const P2 = (n) => String(n).padStart(2, "0");
const isoDay = (d = new Date()) => d.getFullYear() + "-" + P2(d.getMonth() + 1) + "-" + P2(d.getDate());
const plural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
const clock = (at) => { const m = /T(\d\d):(\d\d)/.exec(at || ""); if (!m) return ""; const h = +m[1]; return ((h + 11) % 12 + 1) + ":" + m[2] + (h < 12 ? " am" : " pm"); };
const int = (v, d = 0) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };

function fields(desc) {
  const o = {};
  for (const l of String(desc || "").split(/\r?\n/)) { const m = /^\s*([a-z]+):\s*(.*?)\s*$/.exec(l); if (m && !(m[1] in o)) o[m[1]] = m[2]; }
  return o;
}
function readJob(i) {
  const f = fields(i.description);
  const days = (f.days || "").split(",").map((x) => x.trim()).filter((x) => /^[0-6]$/.test(x)).map(Number);
  return { uid: i.uid, name: i.summary, icon: f.icon || "⭐", stars: Math.max(1, int(f.stars, 1)), when: ["morning", "evening"].includes(f.when) ? f.when : "any",
    days: days.length ? days : null, check: f.check === "yes", once: f.once === "yes", away: i.status === "completed" };
}
function readReward(i) {
  const f = fields(i.description);
  return { uid: i.uid, name: i.summary, icon: f.icon || "🎁", stars: Math.max(1, int(f.stars, 1)), check: f.check === "yes", once: f.once === "yes", away: i.status === "completed" };
}
function readLog(i) { const f = fields(i.description); return { ...f, uid: i.uid, name: i.summary, icon: f.icon || "⭐", stars: int(f.stars), at: f.at || "" }; }
function readAnimal(i) { const f = fields(i.description); return { uid: i.uid, name: i.summary, id: BY[f.species] ? f.species : ANIMALS[0].id, look: Math.min(LOOKS.length - 1, int(f.look)), n: int(f.n), hatched: f.hatched || "" }; }
const writeJob = (j) => ["icon: " + j.icon, "stars: " + j.stars, "when: " + j.when, j.days && j.days.length && j.days.length < 7 ? "days: " + j.days.join(",") : "", j.check ? "check: yes" : "", j.once ? "once: yes" : ""].filter(Boolean).join("\n");
const writeReward = (r) => ["icon: " + r.icon, "stars: " + r.stars, r.check ? "check: yes" : "", r.once ? "once: yes" : ""].filter(Boolean).join("\n");

// ---------- what Home Assistant knows ----------
class Store {
  constructor(cfg, changed) {
    const p = cfg.prefix;
    this.cfg = cfg;
    this.changed = changed;
    this.id = {
      jobs: cfg.jobs || `todo.${p}_jobs`,
      rewards: cfg.rewards || `todo.${p}_rewards`,
      log: cfg.log || `todo.${p}_star_log`,
      animals: cfg.animals || `todo.${p}_animals`,
      stars: cfg.stars || `input_number.${p}_stars`,
      earned: cfg.earned || `input_number.${p}_stars_earned`,
      goal: cfg.goal || `input_text.${p}_goal`,
      buddy: cfg.buddy || `input_text.${p}_buddy`,
      theme: cfg.theme || "input_select.seasonal_theme",
      sun: "sun.sun",
    };
    this.script = (cfg.script || `${p}_stars`).replace(/^script\./, "");
    this.order = hatchOrder(cfg.seed || p);
    this.jobs = []; this.rewards = []; this.log = []; this.animals = [];
    this.got = {};
    this.subs = {};
    this.kept = {};
  }
  set hass(h) {
    const old = this.h;
    this.h = h;
    if (this.live) this.listen();
    for (const k of ["stars", "earned", "goal", "buddy", "theme", "sun"]) {
      if (!old || old.states[this.id[k]] !== h.states[this.id[k]]) return this.changed();
    }
  }
  start() { this.live = true; if (this.h) this.listen(); }
  stop() {
    this.live = false;
    for (const k in this.subs) this.leave(k);
  }
  leave(k) { Promise.resolve(this.subs[k]).then((un) => un && un()).catch(() => {}); delete this.subs[k]; }
  // To-do lists push their items; this is quicker than asking again after each change.
  // While Home Assistant restarts they are unavailable and stop pushing, so start again after that.
  listen() {
    const read = { jobs: readJob, rewards: readReward, log: readLog, animals: readAnimal };
    for (const k in read) {
      const s = this.h.states[this.id[k]];
      if (!s || s.state === "unavailable") { if (this.subs[k]) this.leave(k); continue; }
      if (this.subs[k]) continue;
      this.subs[k] = this.h.connection.subscribeMessage((m) => {
        const before = this.got[k] ? this[k] : null;
        this[k] = (m.items || []).map(read[k]);
        this.got[k] = true;
        if (k === "log") this.log.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
        if (k === "animals") this.animals.sort((a, b) => a.n - b.n);
        this.changed(k, before);
      }, { type: "todo/item/subscribe", entity_id: this.id[k] }).catch((e) => { delete this.subs[k]; console.warn("animal-stars", this.id[k], e); });
    }
  }
  get missing() { return ["jobs", "rewards", "log", "animals", "stars", "earned"].map((k) => this.id[k]).filter((e) => !this.h || !this.h.states[e]); }
  get ready() { return !!(this.got.jobs && this.got.rewards && this.got.log && this.got.animals); }
  // The last thing heard stands while Home Assistant restarts.
  val(k) { const s = this.h && this.h.states[this.id[k]]; if (s && s.state !== "unavailable") this.kept[k] = s.state === "unknown" ? "" : s.state; return this.kept[k] || ""; }
  get stars() { return int(this.val("stars")); }
  get earned() { return int(this.val("earned")); }
  get night() { return this.val("sun") === "below_horizon"; }
  get hat() { return this.val("theme"); }
  get goal() { return this.rewards.find((r) => r.uid === this.val("goal") && !r.away) || null; }
  get buddy() { return this.animals.find((a) => a.uid === this.val("buddy")) || this.animals[this.animals.length - 1] || null; }

  // Today's entry for a job, if there is one.
  todays() {
    const t = isoDay(), m = {};
    for (const l of this.log) if (l.kind === "job" && l.at.startsWith(t)) m[l.ref] = l;
    return m;
  }
  jobsToday() {
    const did = this.todays(), dow = new Date().getDay();
    return this.jobs.filter((j) => did[j.uid] || (!j.away && (!j.days || j.days.includes(dow)))).map((j) => ({ ...j, log: did[j.uid] || null }));
  }
  get waiting() { return this.log.filter((l) => l.state === "wait" || l.state === "ask"); }
  get presents() { return this.log.filter((l) => l.state === "wrapped"); }
  get tickets() { return this.log.filter((l) => l.state === "ticket"); }
  get promised() { return this.log.reduce((n, l) => n + (l.state === "ask" ? l.stars : 0), 0); }
  week() {
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const day = isoDay(d);
      out.push({ day: DAYS[d.getDay()], today: !i, n: this.log.reduce((n, l) => n + ((l.kind === "job" || l.kind === "gift") && l.state === "done" && (l.kind === "gift" ? l.ok || l.at : l.at).startsWith(day) ? l.stars : 0), 0) });
    }
    return out;
  }
  // The next egg is always the one after the last that hatched, so taking a star back
  // can cool an egg down but never takes an animal away.
  egg() {
    const { egg_first: first, egg_every: every } = this.cfg, n = this.animals.length + 1;
    const from = n === 1 ? 0 : first + (n - 2) * every, to = first + (n - 1) * every;
    const next = this.order.find((o) => !this.animals.some((a) => a.id === o.a.id && a.look === o.look)) || this.order[this.order.length - 1];
    return { n, next, left: Math.max(0, to - this.earned), part: Math.max(0, Math.min(1, (this.earned - from) / (to - from))), ready: this.earned >= to };
  }

  async ask(op, data = {}) {
    try {
      const r = await this.h.callWS({ type: "call_service", domain: "script", service: this.script, service_data: { op, ...data }, return_response: true });
      return (r && r.response) || { ok: false, message: "No answer" };
    } catch (e) {
      console.warn("animal-stars", op, e);
      return { ok: false, message: "I can't reach the house right now" };
    }
  }
  save(k, data) { return this.h.callService("todo", data.item && !data.add ? "update_item" : "add_item", data.add ? { item: data.item, description: data.description } : data, { entity_id: this.id[k] }); }
  remove(k, uid) { return this.h.callService("todo", "remove_item", { item: uid }, { entity_id: this.id[k] }); }
  move(k, uid, after) { return this.h.callWS({ type: "todo/item/move", entity_id: this.id[k], uid, ...(after ? { previous_uid: after } : {}) }); }
  text(k, value) { return this.h.callService("input_text", "set_value", { value }, { entity_id: this.id[k] }); }
}

// Small things each screen remembers for itself.
const memo = {
  get(k, d = "") { try { const v = localStorage.getItem("animal-stars/" + k); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("animal-stars/" + k, v); } catch (e) { /* private window */ } },
};

// ---------- noises and sparkle ----------
// Every noise is made on the spot, so there is nothing to download.
const sound = {
  off: memo.get("mute") === "1", until: 0, touched: 0,
  // A yes from a phone can arrive at any hour. It is only cheered out loud within ten minutes of
  // somebody touching this screen, so a wall panel never wakes the house.
  get quiet() { return this.off || Date.now() - this.touched > 6e5; },
  ctx() {
    if (this.quiet) return null;
    try {
      if (!this.c) this.open(new (window.AudioContext || window.webkitAudioContext)());
      const c = this.c;
      if (c.state !== "running") c.resume().catch(() => {});
      clearTimeout(this.tired); this.tired = setTimeout(() => this.rest(), 6e4);
      return c;
    } catch (e) { return null; }
  },
  // Every noise ends in the same place, which rounds off the peaks so that several at once never crackle.
  open(c) {
    const half = c.createGain(), soft = c.createWaveShaper(); half.gain.value = .5; this.c = c; this.out = half;
    soft.curve = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 256 - 2, a = Math.abs(x); return Math.sign(x) * (a < .7 ? a : .7 + .28 * Math.tanh((a - .7) / .28)); });
    half.connect(soft).connect(c.destination);
  },
  // A wall panel's speaker may take one page at a time, so this lets go of it: after a quiet minute,
  // when the page is left and when the sound is turned off.
  rest() { clearTimeout(this.tired); talk.stop(); this.until = 0; if (this.c) this.c.close().catch(() => {}); this.c = null; },
  // When a noise asked for now can start. A speaker that has only just woken up swallows the first moment.
  soon(c) { return Math.max(c.currentTime + .02, .3); },
  // Anything said waits until this many seconds have gone by, so the words aren't lost under a noise.
  busy(s) { this.until = performance.now() + s * 1000; },
  note(f, at = 0, len = .18, o = {}) {
    const c = this.ctx(); if (!c) return;
    const t = this.soon(c) + at, g = c.createGain(), w = c.createOscillator();
    w.type = o.type || "triangle"; w.frequency.setValueAtTime(f, t);
    if (o.to) w.frequency.exponentialRampToValueAtTime(o.to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || .25, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    w.connect(g).connect(this.out); w.start(t); w.stop(t + len + .03);
  },
  hiss(at = 0, len = .15, freq = 1800, vol = .25) {
    const c = this.ctx(); if (!c) return;
    const n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = "bandpass"; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(this.out); s.start(this.soon(c) + at);
  },
  tap() { this.note(660, 0, .1, { vol: .28 }); },
  stamp() { this.note(420, 0, .13, { to: 150, vol: .42 }); this.note(150, 0, .16, { to: 60, type: "sine", vol: .15 }); this.hiss(0, .07, 1100, .5); },
  star(i = 0) { const n = [784, 880, 1047, 1175, 1319, 1568]; this.note(n[Math.min(i, 5)], 0, .24, { vol: .22 }); this.note(n[Math.min(i, 5)] * 2, .02, .18, { type: "sine", vol: .1 }); },
  tada() { [523, 659, 784, 1047].forEach((f, i) => this.note(f, i * .09, i === 3 ? .5 : .16, { vol: .28 })); this.note(1319, .36, .5, { vol: .15 }); this.busy(.75); },
  rare() { [523, 622, 784, 932, 1047, 1245, 1568].forEach((f, i) => this.note(f, i * .08, .3, { vol: .22 })); this.note(2093, .6, .9, { type: "sine", vol: .15 }); this.busy(1.1); },
  crack() { this.hiss(0, .07, 2400, .75); this.hiss(.07, .06, 1600, .6); this.note(420, 0, .06, { type: "square", vol: .1 }); },
  rip() { for (let i = 0; i < 7; i++) this.hiss(i * .035, .06, 1900 + i * 240, .42); },
  no() { this.note(494, 0, .16, { to: 415, vol: .4 }); this.note(415, .14, .26, { to: 311, vol: .4 }); },
  rumble() { this.note(82, 0, .9, { to: 44, type: "sawtooth", vol: .3 }); this.hiss(0, .9, 420, .8); this.hiss(.05, .5, 900, .35); },
};
const calm = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function move(el, frames, o) { if (!el || calm()) return null; return el.animate(frames, typeof o === "number" ? { duration: o, easing: "ease-out" } : o); }
const hop = (el, h = 20) => move(el, [{ transform: "none" }, { transform: "scale(1.08,.9)", offset: .15 }, { transform: `translateY(-${h}px) scale(.96,1.05)`, offset: .48 }, { transform: "scale(1.06,.93)", offset: .82 }, { transform: "none" }], 460);
const wobble = (el, d = 7) => move(el, [0, -d, d, -d * .7, d * .7, 0].map((r) => ({ transform: `rotate(${r}deg)` })), 480);
const pop = (el) => move(el, [{ transform: "scale(.6)", opacity: 0 }, { transform: "scale(1.08)", opacity: 1, offset: .6 }, { transform: "none", opacity: 1 }], 360);
const shake = (el) => move(el, [0, -9, 9, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), 340);

// Sparkles are drawn in a layer that sits over the page, or over the dialog that is open.
const PARTY = ["#ffc928", "#ff7a59", "#4fb3d9", "#6cc24a", "#b48cf2", "#ff8fb8"];
function burst(layer, x, y, n = 26, reach = 1) {
  if (calm()) return;
  for (let i = 0; i < n; i++) {
    const d = document.createElement("i"); d.className = "cf"; d.style.cssText = `left:${x}px;top:${y}px;background:${PARTY[i % 6]};${i % 3 ? "" : "border-radius:50%;"}`;
    layer.append(d);
    const a = (i / n) * Math.PI * 2 + Math.random() * .5, v = (90 + Math.random() * 190) * reach, dx = Math.cos(a) * v, dy = Math.sin(a) * v - 110 * reach, r = Math.random() * 720 - 360;
    d.animate([{ transform: "translate(-50%,-50%) scale(.4)" }, { transform: `translate(${dx}px,${dy}px) rotate(${r / 2}deg)`, offset: .4, easing: "cubic-bezier(.4,0,.9,.6)" }, { transform: `translate(${dx * 1.25}px,${dy + 380 * reach}px) rotate(${r}deg)`, opacity: 0 }],
      { duration: 1200 + Math.random() * 500, easing: "cubic-bezier(.1,.7,.3,1)" }).onfinish = () => d.remove();
  }
}
// Stars fly from one thing to another. Resolves when the first lands; each landing calls land(i).
function flyStars(layer, from, to, n, land) {
  const k = Math.min(Math.max(1, n), 6);
  if (calm() || !from || !to) { if (land) land(0, k); return Promise.resolve(); }
  const L = layer.getBoundingClientRect(), A = from.getBoundingClientRect(), B = to.getBoundingClientRect();
  const x0 = A.left + A.width / 2 - L.left, y0 = A.top + A.height / 2 - L.top, x1 = B.left + B.width / 2 - L.left, y1 = B.top + B.height / 2 - L.top;
  return new Promise((done) => {
    for (let i = 0; i < k; i++) {
      const s = document.createElement("i"); s.className = "fly"; s.innerHTML = STAR; s.style.cssText = `left:${x0}px;top:${y0}px`;
      layer.append(s);
      const mx = (x1 - x0) * .35 + (Math.random() * 160 - 80), my = Math.min(0, y1 - y0) * .35 - 70 - Math.random() * 60;
      s.animate([{ transform: "translate(-50%,-50%) scale(.3)" }, { transform: `translate(calc(-50% + ${mx}px),calc(-50% + ${my}px)) scale(1.25) rotate(120deg)`, offset: .42, easing: "ease-in" }, { transform: `translate(calc(-50% + ${x1 - x0}px),calc(-50% + ${y1 - y0}px)) scale(.7) rotate(360deg)` }],
        { duration: 780, delay: i * 95, easing: "ease-out", fill: "backwards" }).onfinish = () => { s.remove(); sound.star(i); if (land) land(i, k); if (!i) done(); };
    }
  });
}

// ---------- what the animals sound like ----------
// Every animal has a call of its own, made on the spot like the other noises. The New Zealand birds
// follow their real calls. Nobody knows what the dinosaurs sounded like, so those are made up.
// s is a list of sounds, each [when it starts, how long, the pitches it slides through, and how]:
//   w  saw (rough), sq (hollow), tri (soft), sin (pure) or air (breath, where the pitch is its colour)
//   f  what the mouth lets through, [pitch, sharpness, pitch, sharpness ...]
//   g  growl, [times a second, how deep]     b  wobble in the pitch, [times a second, how wide]
//   d  roughness     q  how narrow a breath is     v  how loud     a, r  how slowly it starts and stops
// v beside s makes all the animals equally loud on a small speaker.
const CALLS = {
  rex: { v: .89, s: [[0, 1.25, [90, 158, 184, 126, 66], { w: "saw", f: [520, 1.2, 1100, 2, 2300, 3], g: [27, .5], d: 4, a: .09 }], [.03, 1.15, [700, 1300, 500], { w: "air", q: .8, g: [27, .5], v: .45, a: .12 }]] },
  tri: { v: 1.3, s: [[0, .13, [900, 500], { w: "air", q: .8, a: .01 }], [.17, .12, [800, 450], { w: "air", q: .8, a: .01 }], [.36, .85, [110, 165, 175, 130], { w: "saw", f: [420, 1.5, 1000, 2, 2300, 3], g: [13, .25], d: 2, a: .08 }]] },
  steg: { v: 1.5, s: [[0, .2, [120, 150, 110], { w: "saw", f: [500, 1.4, 1200, 2], d: 2 }], [.27, .2, [125, 155, 112], { w: "saw", f: [500, 1.4, 1200, 2], d: 2 }], [.54, .5, [120, 175, 90], { w: "saw", f: [520, 1.4, 1250, 2], g: [22, .35], d: 2 }]] },
  ptera: { v: .3, s: [[0, .74, [1000, 2100, 1800, 950], { w: "saw", f: [1800, 1, 3200, 2], g: [52, .5], b: [9, .03] }], [.08, .55, [2600, 3200, 1800], { w: "air", q: 1.2, v: .35 }]] },
  brach: { v: .72, s: [[0, .55, [165, 210, 220], { w: "saw", f: [480, 1.6, 1050, 2.4], b: [5, .02], a: .15, r: .1 }], [.5, 1, [220, 330, 262, 196], { w: "saw", f: [560, 1.6, 1150, 2.4], b: [5, .03], a: .06, r: .4 }]] },
  raptor: { v: .3, s: [[0, .09, [620, 760, 560], { w: "saw", f: [1300, 1.2, 2600, 2], g: [60, .4], a: .008 }], [.15, .09, [640, 780, 580], { w: "saw", f: [1300, 1.2, 2600, 2], g: [60, .4], a: .008 }], [.32, .36, [800, 1500, 1900, 1300], { w: "saw", f: [1700, 1, 3000, 2], g: [45, .45] }]] },
  anky: { v: 1, s: [[0, .55, [100, 145, 125, 84], { w: "saw", f: [480, 1.3, 1050, 1.8, 2100, 3], g: [24, .5], d: 3, a: .05 }], [.7, .2, [420, 150], { w: "tri", v: .8, a: .004 }], [.7, .05, [1100, 500], { w: "air", q: .7, v: .8, a: .002 }], [.95, .2, [390, 140], { w: "tri", v: .65, a: .004 }], [.95, .05, [1000, 500], { w: "air", q: .7, v: .6, a: .002 }]] },
  plesio: { v: .23, s: [[0, .5, [420, 760, 690], { w: "tri", b: [6, .02], a: .08, r: .08 }], [.45, .7, [690, 1250, 900, 520], { w: "tri", b: [6, .03], a: .04, r: .3 }], [1.12, .07, [350, 900], { w: "sin" }], [1.22, .06, [450, 1100], { w: "sin" }], [1.33, .06, [400, 1000], { w: "sin" }]] },
  para: { v: .63, s: [[0, .15, [233, 240], { w: "saw", f: [600, 1, 1400, 1.6] }], [.2, .15, [233, 240], { w: "saw", f: [600, 1, 1400, 1.6] }], [.42, .85, [233, 311, 311, 349, 311], { w: "saw", f: [700, 1, 1500, 1.6], b: [5.5, .012], r: .3 }]] },
  spino: { v: .98, s: [[0, .5, [2600, 1800], { w: "air", q: .7, v: .45, a: .12 }], [.1, 1, [92, 120, 100, 70], { w: "saw", f: [520, 1.2, 1100, 1.8, 2200, 3], g: [17, .7], d: 3, a: .1 }], [1.14, .035, [2400, 1200], { w: "air", q: .6, v: .9, a: .001 }]] },
  pachy: { v: .43, s: [[0, .5, [520, 560, 470], { w: "saw", f: [900, 1.5, 1900, 2.2], b: [9, .06], g: [9, .3] }], [.62, .13, [520, 300], { w: "tri", v: 1.6, a: .002, r: .1 }], [.62, .03, [1500, 900], { w: "air", a: .001 }]] },
  theri: { v: .54, s: [[0, .2, [300, 360, 310], { w: "saw", f: [800, 1.6, 1500, 2] }], [.26, .2, [320, 385, 330], { w: "saw", f: [800, 1.6, 1500, 2] }], [.52, .42, [330, 420, 300], { w: "saw", f: [850, 1.6, 1600, 2], b: [7, .03] }]] },
  kiwi: { v: .21, s: [[0, .42, [1250, 1900, 2350, 2250], { w: "tri", a: .06, r: .1 }], [.52, .42, [1350, 2050, 2550, 2450], { w: "tri", a: .06, r: .1 }], [1.04, .48, [1450, 2200, 2750, 2600], { w: "tri", a: .06, r: .12 }]] },
  kea: { v: .31, s: [[0, .22, [1900, 2700, 2800], { w: "saw", f: [2500, 1.2], r: .03 }], [.2, .55, [2800, 2400, 1500, 1150], { w: "saw", f: [2200, .9], g: [38, .4] }]] },
  tuatara: { v: 1.2, s: [[0, .28, [140, 175, 130], { w: "saw", f: [700, 1.6, 1550, 2.2], g: [34, .6], d: 2.5 }], [.4, .36, [145, 188, 124], { w: "saw", f: [700, 1.6, 1550, 2.2], g: [34, .6], d: 2.5 }]] },
  pukeko: { v: .29, s: [[0, .32, [850, 1500, 1650, 1200], { w: "saw", f: [1500, 1.2, 3000, 2], g: [70, .25], a: .01 }], [.44, .1, [520, 430], { w: "saw", f: [900, 1.5, 1900, 2] }], [.6, .1, [540, 440], { w: "saw", f: [900, 1.5, 1900, 2] }]] },
  hoiho: { v: .38, s: [[0, 1, [1100, 1500, 1350, 1600, 1250], { w: "saw", f: [1700, 1.2, 3200, 2], g: [15, .75], b: [15, .05], a: .04 }]] },
  ruru: { v: .27, s: [[0, .2, [880, 930, 900], { w: "tri", a: .03, r: .08 }], [.3, .26, [820, 800, 690], { w: "tri", r: .15 }], [.95, .2, [880, 930, 900], { w: "tri", a: .03, r: .08 }], [1.25, .26, [820, 800, 690], { w: "tri", r: .15 }]] },
  tui: { v: .18, s: [[0, .35, [1568], { w: "sin", a: .004, r: .3 }], [.2, .35, [2093], { w: "sin", a: .004, r: .3 }], [.4, .3, [1760], { w: "sin", a: .004, r: .26 }], [.72, .02, [3000], { w: "air", a: .001 }], [.79, .02, [2600], { w: "air", a: .001 }], [.88, .12, [420, 360], { w: "saw", f: [1500, 1, 2800, 2], g: [55, .8] }], [1.06, .3, [2350, 2637], { w: "sin", a: .004, r: .26 }]] },
  kakapo: { v: 1.1, s: [[0, .32, [196, 165], { w: "tri", f: [400, .7, 800, 1.2], d: 3, a: .03 }], [.44, .32, [196, 165], { w: "tri", f: [400, .7, 800, 1.2], d: 3, a: .03 }], [.94, .45, [2900, 3300, 2700], { w: "saw", f: [3000, 2], g: [30, .3], v: .35 }]] },
  weta: { v: 1.1, s: [[0, .13, [3800, 4300], { w: "air", q: 2, g: [75, .9] }], [.19, .13, [3800, 4300], { w: "air", q: 2, g: [75, .9] }], [.38, .24, [3800, 4500], { w: "air", q: 2, g: [75, .9] }]] },
  tuna: { v: .44, s: [[0, .09, [280, 760], { w: "sin" }], [.13, .07, [380, 980], { w: "sin" }], [.24, .1, [240, 640], { w: "sin" }], [.38, .06, [500, 1250], { w: "sin" }], [.5, .12, [260, 900], { w: "sin" }], [.1, .5, [500, 1400, 600], { w: "air", q: .8, v: .35, a: .15 }]] },
  moa: { v: 1.1, s: [[0, .35, [98, 118, 110], { w: "saw", f: [420, 1.6, 900, 2.2, 1800, 3], d: 2, a: .06 }], [.42, .95, [110, 147, 139, 98], { w: "saw", f: [450, 1.6, 950, 2.2, 1900, 3], g: [11, .2], b: [5, .015], d: 2, a: .08, r: .4 }]] },
  pouakai: { v: .34, s: [[0, .14, [1500, 2500], { w: "saw", f: [2200, 1], r: .02 }], [.13, .85, [2600, 2400, 1900, 1350], { w: "saw", f: [2300, .9], g: [33, .35], r: .4 }]] },
};
const WAVES = { saw: "sawtooth", sq: "square", tri: "triangle", sin: "sine" };
Object.assign(sound, {
  // An animal's call. k under 1 makes it deeper. No two are quite the same, and a new one cuts in on the last.
  voice(a, k = 1) {
    const c = this.ctx(), call = CALLS[a.id]; if (!c || !call) return;
    const low = c.createBiquadFilter(), out = c.createGain(), t = this.soon(c), key = k * (.97 + Math.random() * .06);
    if (this.calling && this.calling.context === c) this.calling.gain.setTargetAtTime(0, c.currentTime, .03);
    // Small speakers can't play the deepest part of a sound, so it is left out, and the rest can be louder.
    low.type = "highpass"; low.frequency.value = 140; out.gain.value = call.v; this.calling = out;
    low.connect(out).connect(this.bend(c, 1.7, .6)).connect(this.out);
    for (const [at, len, pitch, o] of call.s) this.part(c, low, t + at, len, o.w === "air" ? pitch : pitch.map((p) => p * key), o);
    this.busy(t - c.currentTime + Math.max(...call.s.map(([at, len]) => at + len)));
  },
  // Rounds off the peaks of a wave: a little keeps a loud call from crackling, a lot makes it rough.
  bend(c, much, top = 1) { const s = c.createWaveShaper(); s.curve = Float32Array.from({ length: 257 }, (_, i) => top * Math.tanh((i / 128 - 1) * much)); return s; },
  part(c, out, t, len, pitch, o) {
    const slide = (p) => { p.setValueAtTime(pitch[0], t); for (let i = 1; i < pitch.length; i++) p.exponentialRampToValueAtTime(pitch[i], t + len * i / (pitch.length - 1)); };
    const sway = (hz, by, p) => { const w = c.createOscillator(), g = c.createGain(); w.frequency.value = hz; g.gain.value = by; w.connect(g).connect(p); w.start(t); w.stop(t + len); };
    let from, last;
    if (o.w === "air") {
      const n = Math.ceil(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), f = c.createBiquadFilter();
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      from = c.createBufferSource(); from.buffer = b; f.type = "bandpass"; f.Q.value = o.q || 1; slide(f.frequency); last = from.connect(f);
    } else {
      from = c.createOscillator(); from.type = WAVES[o.w]; slide(from.frequency); last = from;
      if (o.b) sway(o.b[0], pitch[0] * o.b[1], from.frequency);
    }
    if (o.f) {
      const sum = c.createGain();
      for (let i = 0; i < o.f.length; i += 2) { const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = o.f[i]; f.Q.value = o.f[i + 1]; last.connect(f).connect(sum); }
      last = sum;
    }
    if (o.d) last = last.connect(this.bend(c, o.d));
    if (o.g) { const g = c.createGain(); g.gain.value = 1 - o.g[1] / 2; sway(o.g[0], o.g[1] / 2, g.gain); last = last.connect(g); }
    const g = c.createGain(), v = o.v || 1, a = Math.min(o.a || .02, len * .4), r = Math.min(o.r || len * .35, len - a);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + len - r); g.gain.linearRampToValueAtTime(0, t + len);
    last.connect(g).connect(out); from.start(t); from.stop(t + len + .02);
  },
});

// ---------- reading aloud ----------
// With a voice (voice: tts.piper, or another of Home Assistant's speech engines) the house does the talking.
// Every screen then sounds the same, a wall panel with no voice of its own can speak, and an engine that
// runs at home keeps every word at home. Without one, the screen's own voice is used if it has one.

// Names these voices get wrong, spelt the way they sound.
const SOUNDS_LIKE = { "pūkeko": "pookeckaw", "tūī": "tooey", "kākāpō": "kahkahpaw", "pouākai": "poe-ahkai", ruru: "roo-roo", hoiho: "hoyhaw", kea: "keyah", tuatara: "too-a-tara" };
const aloud = (text) => text.replace(/\p{Extended_Pictographic}|\ufe0f/gu, "").replace(/\p{L}+/gu, (w) => SOUNDS_LIKE[w.toLowerCase()] || w).trim();

const talk = {
  engine: "", hass: null, turn: 0, now: null, kept: new Map(),
  stop() {
    this.turn++; clearTimeout(this.later);
    if (this.now) { this.now.stop(); this.now = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
  },
  // The sound of a line. The last few are kept, and Home Assistant keeps those that are likely to come up again.
  line(text, c) {
    let p = this.kept.get(text);
    if (!p) {
      p = this.hass.callApi("POST", "tts_get_url", { engine_id: this.engine, message: text, cache: !/\d/.test(text) })
        .then((r) => fetch(this.hass.hassUrl(r.path))).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => c.decodeAudioData(b));
      p.catch(() => this.kept.delete(text));
      this.kept.set(text, p); if (this.kept.size > 16) this.kept.delete(this.kept.keys().next().value);
    }
    return p;
  },
  own(text, v) {
    const s = window.speechSynthesis; if (!s) return;
    const all = s.getVoices(), voice = ["en-NZ", "en-AU", "en-GB", "en"].map((l) => all.find((x) => x.lang.replace("_", "-").startsWith(l))).find(Boolean); if (!voice) return;
    const u = new SpeechSynthesisUtterance(text), ms = sound.until - performance.now();
    u.voice = voice; u.lang = voice.lang; u.rate = .95; u.pitch = Math.min(2, 1.25 * Math.sqrt(v));
    if (ms < 50) s.speak(u); else this.later = setTimeout(() => s.speak(u), Math.min(ms, 1000)); // an iPhone allows it for a second after a tap
  },
};
// Says a line, once any noise is over. A new line takes over from the last. who is the animal that is
// speaking, so that small ones sound small and big ones sound big.
async function say(text, who) {
  talk.stop(); if (sound.quiet) return;
  const turn = talk.turn, line = aloud(text), v = who ? who.v : 1;
  try {
    if (!talk.engine || !talk.hass) return talk.own(line, v);
    const c = sound.ctx(); if (!c) return;
    const b = await talk.line(line, c); if (turn !== talk.turn || sound.c !== c) return;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.value = v ** .35; g.gain.value = .6; s.connect(g).connect(sound.out);
    s.start(Math.max(sound.soon(c), c.currentTime + (sound.until - performance.now()) / 1000 + .1)); talk.now = s;
  } catch (e) { if (turn === talk.turn) talk.own(line, v); }
}

// ---------- how it looks ----------
const FONT = "d09GMgABAAAAAEhUABIAAAAAjjgAAEftAAIAQgAAAAAAAAAAAAAAAAAAAAAAAAAAGoIDG7NKHIF4BmA/U1RBVFwAgjIvQhEICvN0138w3FABNgIkA4QAC4ICAAQgBYYaByAMBxsGfgXj2CRuBwBFqlv1SISwcSAgoMejolJzTfZ/RnEiMiEDkrq+Tj0kkgyVsXsWZjAUBDFe99LM/sNBo2mTe73d0OqnVEoh5p1UhirhdmGkUtfP66p1+aiMLkTVw/rwosXP9xcPBYL1Q8JN5q4aU34unv2VcJB/KArEFt1D7200iYQTRLyKWxjxis/AcT5q7urw/Nx6GwO2se3H1v//9d9GjRrRY3RvSJZIGMUsxIQLPRs9BbECDisP7dO+kgtRrAQVnU9nnyOgkTQCQFsWGBc++O4CTH3yX78K1ERdAdSlOmBa8vfy8DX937l3d5NskvcrTaIQHtea8LW4ar9mPA6hsRJh8Ev1/AGb208WeRglEgTmGQTvmM4K4cIh1kDE6r8s4++/DOKix+yuGVRjaJvP802tesm/1B+aWIo/dJ8JGwwYoscJHByH6LYnUNTtan4eOJXwKZNbvQONOWiKf96/3f7a+qD4JPOUW8Cd+fbn/Xr3VpfICEaFYqVlxgqlzyl9Oe3/t/tkJZRT7elnwVost9oS1pytNvALPYHeD/kC3UB3obt4P5MbKAAG5/o3Kd19BBqpCTfhNj/fCTOnCBQAvMcHpaRNmgbwfqqvS9VPIhdV86rdESp3oAHmTJLNsKctYyZ1pnS/yS1bxpZN78ylZX8gGNsxXpuVlDhApijET1sRJ+fyAZMxGLMpF/r2gQYs7GITt0uTJ0zpdn6s3f53zt78GX1OzKrW3tnST5thwoUBQ+ForqiqasDATLJEx/AWhXmj3zhgLdkdEAwEGv/PptnOeqy17oIToOpoA6yiO8AuLuq8FP3u/7uanf1io+QjkHXHuvdyx5r1WoZVCMtUBKUryQHiirCoUncuU9Qpy0Dw7dPZ9A2nHOHwyHqT/Z9rd1xdHq4OUAnH5U0jayRG8/M2a+1/KyeaRSfoBH0fnaOo1FqqcnZmZ2Vykp2z2WA/yR3M5OxnsoG5ICqVSbWH6SS7wE+wOQ8mWkEn3lFCSUlHXdJKS0XR1Q4FK9WdReou6yS4kRNBZ6xXnt13op88+dbI8fF1iGCMK4wqRFDd4FtjiV3tEOCp5zE2+d+hvohy5RQpERBORGV7P14MUBBUAOgsR9+CI2AyvnrJG8VGMCodXUgvQZ5aMy21DrXxXgGgIBGRyQ4A7AuAiqZ23NlwGLHJLDDYE/JUg6N15qE1zzIZZ3gpT29xXp4JnsZZzgueMAHgSkZGAAF+49ePZktnsiHeZTEhUzoFBP7Rl2PqhKDee5CQAThfXjbXAxEaAMC3/67SD5FX+fy2sR7Q62ZRV6NKX/09Wf+v8DAVxS0RAPDWa2jS8IvJMT8NmZR5BRBHNngJKlnVjralXm8b2sC0dA6a9y6APaLrls6lf7m43OvKHtPr99n9er/ev6wBa+NqXT9tvE25BW1Lt0+7Zs/fZ+/f7wP7+YPykGT8GIYBAJOAgaT8u1Kqt4/n87UNjXWFQtjf/mXalEib61mTYm5QBpA+0AlsmD4h0e4nXaP+KYEz5kmVgpJT0AAZGAm/LtrjyWUeRopw0zy/OTEZgEJGCxjE4PAGas4mvNnORB6nTdk9TYj+TO1rMcAVbibhBXVDz1ovfK3s1FKV0qJq1KieWkBdOgEJmEnZoj7nkIeDCkY/ThrUXluUoU4AMwKx57MYbmN+ItdIU7oDPeakWBOzN8USAIXBFZ4nkxcz3ZBCVR/aGtlSdlBgiy5nRFpn6HOq+bwNwR5VTMG2UqtwMms5XpU/oBAwZi7Wzl/JzE1igQx6btPmUOFrYvYmBk2BmY3mdlnaLcFQGByBRKFpbKk67UA1hIbOcj3h8P3t6F++fWqOf9GamD1HE2AGyS0RBAqDI5AodA3VUh2CBGZRzzngL9cl1LttPSo5AGoQ4dq5qYq3ee6mWBcVxOw9IgkrChhcwVYa7IleQFGhqWlsiToImkQ9Gc6iHjntfG5IjeDNh3C5KAL3YUAD0IDWZYsv78kJsDbSXsztISGgMLiCSsKLmW7o2dELKVQxmtqGrO2uKwICMVnUA4d30NSYe1MfFPA3jZD1kQIGV4AkvMBu8EnxSjWs3ExzNWpAW5cBMCPNUr0oZ5PPDizG3uBTKNYx+Bdl7omYvQRBYXAFlSRUGja4tiG4IrqudTNXy+Pa9yKlKZmegvSGfNpnxVazqjmA6EwGfpw0qNifhV5mxVTeHs3OV2VhxoW51wI990OtTJ4Cc9ICWepRYFoBgpn2tHzM7zlHeWooGkG4XJWoiLcWg8HAs18CBpuvDqd3YNfM8kXs2LG+xf8iVu+AyXGSX1fmeUDX1OrJgc1IeGhZ6WBk3vql3ZLMm8y//yzRpDWebY6IucrmtluyBAjOXf9q3P9EBlAYHIFEoWnpBM9D1gJcHmvtQd88GBzZzAegDuFXNE69ZjAYDAaIredQs3OGsoUBtO0kiiiijqjxBqKIKqrn6GuzSmf4o1v/67Wkqe2cFxlUCZt5bW6yApbudapJYBQwOPJe0Zz9jT43Zsy94wangaiMhLXwfsa61goCEOHtWZkpFuRvJCtzHobN3RPw5fdK12m6GUBhcCQKbYM3YGIezB3rMHkv7eMEzCkL9yydkSAoDI5EoW2wUFTPDuxGEFprHep2wOBIFPqhTZGDlppo0e7tJnVOYuH678znhT2ttFMg+TLpnFdPbjf/6cLc0cEAXPPX7C/xQwBt2KbIJMAswNw+NRKokOds4m4NnnHm03KKm9+29ry+Gh63DkqLTYE9Ryw1JWpqVMubJnuOZItcxq/167g7ZHoaNlLRd+4A70VWzVoKMDAwMGyFzWvOtv2zyX57W1Febgk8f0KJSfaLZK2lYMT4TlRdkyBF0uWrItpyju6zSGAgJQck+UOz19bL+SCTMaMhnrYbvYUxcNQtZTyR/Gyk7V/D3igSiVZ4FK1aXtmgpHjoQz3sn4vLvaW9/VuVJT869vgAyAZO6okUf4wxUkmRYxxzz4aOSlosB6Lv2xiUoX8OMul1D3KL2X3UYsXMAmEMzAIJANnYl7UPxuEYEVNTEO2xhFOTtbiraZZ61NHnvCVrPG7MeuK/5tZybzz1vLKKD0ZBI1rEx+5I2rg3YiYfT2RaSiM3SRcRHavCrYJm7Jm6xAhbSdH7o8G8N57njYqzQ/03j/i1cUo4h5fRHwMNsfQZJhufE5frE8kikm6Ex8PwxzDi9PPIOoXHBkmASGRcfGISGIKMlo4jJ8703Lgz8BYg/tPa3VQWmztOGoKgIEGTBEMWdJpgMASTIxy4gsUTbIHgiAi2KVNMEQhngdILLjfB4y74DELAWwjFZyAfDsJGERRC0LimmasYQZG5HrptkDjKuZzH+TYH+wtA8fGSpTpRn4aofmCEgnFBUWqJ6qQeehsl5J/F/9fE2XAVOHyaG2yLsLyW4N5cEOz4fMiARopc73RGBBeQh4i8aNRwzWL2ZLNZOtzi4T/rQQGnsI3R04bvg2dT87yae3PA+sFkj0qZNXBl/5SK4/AIYipNgbKnpzKYRJh8wRbC+F5bBTLjisuDFz5/6kVCxBAP6JXVEpQglWsUPA7CrJxfhDPYLE0j2z3A7bg90YefZYzdCY6X2apvIJNdZnTvW5zFhwrZVHk/ZcWN4Hc5PfLJcUrpo554/bquAfDSsZLfqooioAQ8olv84fFu2k/RThVb1Ff9QZFjEZLYEugk5DR82QQDn92PxvxRbQSIih/1X1apa3e8MK7zKn+joeKd0rY81UZBSJ04wmMgqjqcHKlFSzrlHVtfSv2VOZn4H89OecZzLpYFVsBezrj+SE1fS8vASfEHanN18ACbf3bbrAeU/3kUiIwwe4VDvFNfzYv/fF/ZTAEATHnTXElp7dXJufT5dS81qPlxmSY9HP7W4IAfJtQkG127EnYqaCElve2vj/T8GZkVqjLdbBv94u4oFG44R2LUXC/kYjkhV8o1SvRbAOTcBQhjUaTaDGkqwM7CKRKi+qYiOd6JA3y7CnyTjpRbHbTGipbXHPoMsoPUICqIeV2BojOLq4AMIHOC0xnkyVeoGI3GSFY69/eu0qhCGTOLdNXiZYuTKUGiierUS1EuX5YCk+RqkafSBA1mmGymKWaZarZpWk1HAQCMCqOzAYfA3sEBgsXjTF1fQukUW9wH61eKXatE2Y53DMf/D+l/zIKtAPpX5P83diMJOt1bb0IIuyMip8FxWUoJx/NEQ3ZLZIkkNdLKaqS/irVTTwsWL5WGrFuGX6FgUky55k8SUWGMvbzroYs0nAjhO+iUYShKQx1JkYeax5M4SI+vzWRFERqRGwzjShXMgxFvvbqGhaMqLuyMwijOIolo91bkIVe+U9Q5HEfdBa4IymEoLRYUzpHAGEzg2SIuh+Mfq44hYbUOhkmYI+d8aYtyPDgsWJdAgyE0V9ZowsOlUjnj3SidH4TAaCbq6zhIInGVoCz+MBx0Yi6MLvjKYiA5rNPTrLLlB6MZSR3M6OrCQqVglvuUWZWZCRxUlXB9B3eqGHAGdtqAvFJxXQRmCpAfOkPJPQr5AoGGyC0wq2hfb4ZjT4qex3bI1BGM0+odfJtyLnBmzx9xJHnDGUmvMniUYNXoz99kGI7tObRKFnYht3ZeCxwlabJOlNFK4vxm3iBIVMYjcSr5HtGV0kfucjbuSCw0PYASyi3DgZ688VOyc32PmU0mgcKzl4uTsYEgWwFNNfz012rbJpKriA/thO+bAy/EmNMKJqh6TWJP9vRZKcG03NBDsL8Iua2g2fn1HBwaRr0RBsaCuFJTljDaOYeCWSyIQetiuAQuw8blKkA3bE0zZUn7SHHOSXUyjK/Sqbw28M12N9cpjUnT+K2Q9CpnmfVOqtlzQxPU+ZXKi7DX5xGdTxC9hNg4bXY18o2H07w/Umslr7zuZjAwCcVdIDuwQ9qgjpbYXmK4HrJ1nwdieL7vfH1BvvhkZd3JuN7+GpRfAg9wCEbQM3uqj0TPJ8DRRzbcO4vU81urkcOWz9oDakMzWV9m2irqThrRn2YDUpWHQsnVHeWpH1goK4EVUpy/rPrCpxljwAw+b59VmHeZDXMOW0r+qcGr95EZ8rWj4l1oHK2Fh/7mqzBs3Hbw2usQG8yxkcOtSSeqNgJm9lCZFgtr232zElYRurwq57Ihtu0sfuPBY+C5NfswEnvPtHhkyeXwR8zI5w+zNpI77PYGXouKTy25QmgxTcM6QywoOAeHJKs2B7+a1enm21Fk6PnFjEQPiKJGH5wu1s+ENUlyjLTveQSbz6KawDd4bbhmO1ZeVKA4rgLP/vROx3PI4zESp7dzLUjz7tX/PhqgxjZBokTyjQuYDlOJoAEs6PU0w01h5mbok0oDOmWCTmmJLD4mcBw6vwPsZrTl4DBZEX0qR4AFCOLI2Hjo5ZroZho4ClZqnuNFuEhTo800+IR2fFGqGMfYDpSsbYbYCKZiPuHg0qFfr224I4aBgbA4EPUihQQdgZjzHdmarF6Cw9VnA+t5cLz8rIyp+kbN2jqaDee/L4k7wdELbd19CrELAuV4XXRyIzg+TzEDXnnRlsZrb9TtQAuruuAKOIOWqKMdP0xPcuIuEsQnUh5y4AhJ+3OAHZdorzoCcuS6fc3eVuuQb+2L36874CUWFOH0pP/aZgIMsldWl2f2DpxOkzP/+tLGIk64Kpv2NaUJtyncHoXiyUlXwWhwRBweW2LYXV8/AOf0qrrfF0vuePrqAwtMjbFzV/JpNYhpwLKXQn+aqoiFF4wVCbKH7IZAjLZL+ZG6Jt/EwzU0UlcIzF/D5nUPqtO2Ij+U1WdLLNyKg0XEqo/7kyUs4mDFQZfm46kwwvenL9x34LLksYlklQB5w+Od++rRhOfP5jzYpQdaKhba905Khz/marf8pushY/vvbfR7Th6jkxgTNpgYLKOhmZ/nAWTabWlai/DibnhudsocmZte/k2juGG40INNfh0NVuDFXDsjS1rnTSooJXl6Ev+63Evmd82DD05wVFt8MpT2dETcQqkkP5fnGr1SCZjtMtnQ5w//JgvBwIyqIRr3J8PAmCttH/zRcJF646jaDD4a0jzLWxGE2MsICm9KHouXTWJ3vtzIQwTun9KZZtaeL3R6pq3IRl89xeh0aOtcWY5rGX5pGvhphdE/cXl3zJ8tpcDgogzQ485EZRnJqEH7r1dhq6TMKqsdZpplH+Uan6rpr4+ktvd6BDZyuKRuT02F903YsaefEZVaNDFG1k7A0QgD3Bs2/rBrqRCt2kSQvpMjvNlqNig6pFWyhauJY/wokjSoFRoCXePZ/Wlv+2O/UzY9I3fojivk31Pej46WKJIWMpu+z51nwSSRtg134pC7jNHyXOC06TIY/5/TYgep0G8YO9euh8fjCMsxwHPYbGj8xUvL0FqS67MzCTMfO9gsyppN7aI/aWgbXjzBcKjsg1vhN0pKP9wgRiSTs+K4VhWHq0gHzXIpdj0F4b5zMJAI6hDTIpmSYFtfqzgK+Oo4D8QpJsPv1FfgzgKCUkGwfgSgy4PP0BqJWszpxO8DtKMugUSbB731BdUv3c8bO++GwaxtSOuTNXPVxOa6Po3Tb9PrsqmfhAPL3HaNmK7JqQ/OXbswbUgiq8NBSYkN69ejJxtS3r36jN9gOeEg7StJZyazHg/Eeom4NpypmqO6VdksHAPF+3POdAusF2zHYTbTfm0iH7QIMGX8w+2Hzg/CaYMMVP7UMAsGy5xV+oHbMTu1lRDmOO6W+LolXiouPy5keGmjjHtYR2WLxbBu1/Jp2L/6Bi22Ycc+13rquSiY8KESXTTsyYfc7KE7jyL9AB/Zlc1eZTRxerXB003aWnILklNbjsahSrJEhAEyaGFxulKqU/T7vlo/lHztrcZpV16SSuwgLcedNyKBxIGL+Cej1SGvF3VWUoKQ0OAsxktqRxq+EH8AZIganQ+tMM1Ncx0inYT3bS+E1DNDhgc4HKO4OdlGtl86zYIOEZ2x+u6d4wEYiricZu7oX3WPP4adM93aRIYxM35wAD3D08IeELYzi6DPSCObp0TDfDW0MCXaxcN2Wx1OnXIlRVyphyjfamply/3ManhhpYM9Neuab7VU3+2Cz9bBJkJHe2OLsh8EDiO5TTdNZrhOHDeomEbks+rP5SIkG332eVxWE3WYEQwyI8fwae1E7MG4kZLYnltluQvCmBaKOIzd6naTFkjMTsh6eSo+RjDCi5YgdMiqYEFZ82Pdsf9njqL38tvPTvm/zj3rb3mueBE07k/qu9Gg1n8Rli9kGRlyK7d1KwdVdMl3dagfOnMORg/I8fbI8RbtroCKuCwFS5awKF7mcqvlEnFuPUn8O+/RdbZeMpXAVmKu7H+OEoTrY/99YCHbowS3BERlOTZGRTrWR6WbfUtx2CuWf695bJDi0Fi1t5Xl4HwvfchV7ZxKGAPILD8/MssYkEo4K1nK+T2BDqyJm6qbmJTB0ebBWB5ooEs6Z8AmuLoTPwJip3vkWtxnJyR5zMmdMN0zfuZUq7HAz1AWEWkoL/QztoIZDLzTgoQpt6nbkJ5RAmd0I/G9/yOTb0vEd35E/j2YgPSM4TijB2nUsDIgrvc/pO28RHRnfvBGeI1Ud4KF7PhZBkuRx/zUBK9ZE/KsXonycOaHOudeiN48fWMHyz6AMdglxsLLfP3KI6P9a0qDTMKHl3QblnPKzoklt8s4lyWTpiMjvCpFzUYTAzjT8a48OAyu6SDwjhpkHtB1Y1AtnMWJDgtyvLtrbR2oARMFa7tOE+TBfsVRbrxPn7LDluVwfvuVAAeo9GtLpzMfn7v5JDEbbf2OwKw1yBJveW6QKUsNprReBjYh1bN97evHV2sHvq0qKuw/+H4c5f/k1rt0iDL2PN0zmMYgOmvgMKSnSqgH1HxHLL4zGQKNdEnXX2oDX4kfMZD1NkP4LrPibjqKdSIpqKYLnyvBu/rsVEf9Edh/R+RB2z3ggIl0zBoFRUDT9mDS2rWJNw4sdheGn+8PxAgv3ogLFq5L+20HXN0JGpCYmT4Fhd6zY+MNc/OKp/lGxR5rnFDkbY2P9bJOKJ7qEzdNn6y6psjw8FBmBBmTVHpXpwwyKjLd3ZWZJ8aCFm3qov0Ab7mkE6ZATXZggCYrPDCNcP2pB67pkFlWyXRvtKrTzqqfwEjV6fSgm7N6nC3BW+v1IWzJ9Objh5FfaJgT7ybIztIFvhnsqtchcSIZyDR91GZzuhW/o0/DwwI0OYFaYYLeGO1qd7YX3nxLOWdiJVvH25D5F25aPlqDt6EuR5lS9X4n9SrAQV1j+EXpy0/NuCiVDZ35rfWwVPsjQ4FRc0w8fMqHZY/5an/frBJPo6ORMzxcUZ4UG1c66dW7KpwX9+NzruQk77cx5rhBmNx9HVOjvbJFIHgfVGasdDM0wB/tmbFOM8I7zGl5eP0z1wIOyONE1XrGmslmUyhSbSUIazUa4qvOi/cN9I730FlCw+GKLpywWhCjiWyOz6n1BDV04YtJH2Oujl8NuG5qPvfyzJN5Pq8s8vRL7031rwFmx5u9WXAmuOu6pGKfuqzjgHWP45ZZfFHrz0Lrwc6+cvJGdoUnUXY6hL95Np8/qY+38JeF/YLuBlBHkW5bNnQ3MlqzUta77re7UZWkid9N5tyN+mdpr6xHk303cmjZNhC77Uy6/d8pd5HqTpyw1qC3HySL5u0PPte66QDej++rvwXSmWIYZ7hHpj7GkHMiCTF2Hl6O2YhY6ZmJ/7vCPR8xfLQfAVfsiT5u4cy0313c0jQhEeocLw91Vmh4mkbvuKDhVJ6gX4o35KH1iKXjZpMylanWiguV5PdMUi3eBAx0jwSNIVyS40XFcgymeNJdn0KGmFQ5ngaVOdiUSgY3qxoYpIbZoFJOYmhIRsPKFqzTjGQg5i4Mb7XAld5zgcLB3SyPCXXKCwx0skSH5ircVf/9sf4S381xb/v08vNduw8hmo0MjYbZSaL0DVN6MCar8LerziPMI49PAXu6PpUMNqnMBk9VTogplXR1jycNJiyH6iXJMYQnaOTNqkIGqWEUqVQNTA3JsP7ejH9vqETirBjRWo1kIJYOoIDCCh2NMXKzR0zYxObQBJ9URTkeJvN209Apc54oxGUDscKGjZb6XCOd9yZLcFJ6BZGgwoPv5ORRBdjKwDry4GEy5FikxBPpsScwRh+CzB0pQ57A1V2z/y0Hi2yQnlFcMrYSWUCpB1YnGVENmL+pw+D4lxzOvEVHnrIdkg+0yiT7/pVJwXrBfgKbbYZX+JKZYQEZ0oBbbimqoDBllpenMjMoLEWtdzUpTwiyvWO1NYn+7g1K44iafFygVBrvkuRjI6hi4FYLnIlUd+C4tRr512fYNbggwLciahA2d+B4lxn9VdX0TOX2Ie4PuKYDNDFMYTXD17odFqQJEdxsArGxDuXW7CWk383kIrO66GkwwNw1sLVGVYYEjtehHntcYr8VQX1u0ZU/Q5UbMIwQwl2+6rTbSWL7Er56B6ne1sL2auBI0Qoyh7p2jfT4xilwDV+6eMQ69w3VaMyiBV8P9w4tRqe0zQQPGOSihasuOf17IVRHNfI3N+ZqJMSO/BXDL2SCOjpW3UV4MpzbhRNbJUvipjmeECnKto0z1kxVBST566rjTssdrtOMnCb5rrh0Z4v2DLLu6iZrURx08QlcCNmeTNVZQMtBPR2z3qnJcO4GTDRjEoUWWnBs6guxW6wiEcvw/hWpbiUovGR+Vc97qlYFHVANIuYOIIbczeqYcCeLr7fWEhlp1hiiJpnCJ8X4O+ZFm3JU7i2Kk3VOWud9WnK/i8Yp7yRwp3okqA0mSbZ3NIaRcOJ1Z7ODjamq99ewrlwkFMm1YpIHpmxQ3bU2VNXAJDUMfyF0jtkAxql6kSrkVNkGL1XOQ8PC68PUq8eUoJZPVF5v0kkHA27Gej8U7zIj2UEv2hDM2jXrAPWM9S8nFqQJNS/HsWWlzEnRgjsbCNaW3gn7WfLPAuj2QlsUGvnhK+8tYu4Cf0OSNRm1Yf7oj2sWKx+dfQk5IuSAkH2z9omObONObFW77k5VBPAinaCRZbz/d5kPfjTV8Xmf30Oc11v8vPq+g245xVYnAw3DI5J7iGfS96JVyzG8oxrewq96Nh/ldt+R4PTuV55R5huaCfL1skzDr0FCm/GLzqvnfVGpXQ6OgbnBAV+X8BSoqgPnVe52o0/Pmap7AFAH/rHWvpnPb1752//BXE+ry3V3GPa7cHDq7OPgEZ1X3+33fVMaQ6n5Er8k/3PmK92Beh5/9hlR5hvzu+NeT494Hvmh0X9LPZdX2xeY9SHrw4QVZnDulnzbdmpQPWXdIjYYuPR6oRfbtAg4C5cqKEdWyTntS5En+/WRw2DP1fHv/6SEPfjCfr7psk3EtU+B1OFiScnef7VYPw5yGNgrCWdBO411Du6n4zi9Hw6XQBJ2WzkF+i/NimCMbquHsSyZHa9N4kC5zCKeE0qGXI0Ue8J9o+LS3Yiov09kMp4SISeNaL/jQ0b75iCZinTTcWx0KzJ03d0Xru7CR7rIi3F9yIEzKeWPnzVtbxRuNcNNCD4MaDB/KcPmDixOuqkO4c7YKCU21XKRmZ397xqWp3C/4zTZSrY5mYr0iHBXu+EUynHi8ICI2z0swel9cHCqRpsYcJpxci/D3QgrZ32+iUfFvN5aBJ552bUroGnTu5auWE1hjJtNOJ/YVIegtScIYmMtF6ndKG7ia0ekY5LRflj84g9SpYUvspGkEokpCIKAImJTLYrOLL5EV9WtO3RP9a+Mc4x1VcPDnPQrkRzh2kMC/sUdqCLIsmiAPKOLzQ1zt0pY3PMtCvhrLABnhCaR6sTA0/tEkrfJV77puptcALMb0dzlOCZv/5S61P6DgtAUUpMYeJp20p2Nglf3A9es0ifR4wtIODBbExihMkMVvgaoTGkOjMrSBfpnaAMiVRao3NsHqlCZAyLSNUHTHNFfT+hQu3iiqsdF349XJi4lK3sAwVSsUUYoVivj9vD498KR/lL37Cjtyu0rS0xRWb49IJ8mjBDDwX/8eTs/NNs/MkBr1MjmTHCV/fMPkCG5y6XSOUmIpzwn1GTWBMTWB4bUxGuF4WuKnn34LR1H+kcIfKwPBXLIO1ce6aeJFbqE8Xz70kpsczSOhyGZjDVVzT1njxN2t7nKU608bNWwnNjw9Myzqn+Wf9+vYVFfpfH1fpnKAWmURrkiXReTfPGbaDSWNfmDw3S8owZZpcY7a2C6xLa4eMG43YrtETkhvwfDFXtmgd++4XDNBvAB1lx5+O6nQ1Q2c8uVXfFMRuyXyfVmqVK8Rynf6yCDfokvnzyyd1OpndmDo3PCls63foJXjhHYowXwef6KlTmlDvYuycq/VMmuEYHVZcEAhuKrjH6zchOV80yV+bEt2ki4bQzHGd2IZ6L4yNQQzu2U4GJ5aKG3b16A0a+k1C+yQUVfJpfOfCxX+e0g5B2j4CwDX9LCCVDUeVcE5hmS3fgS+JdRHH/cBjUQjbWok9rsVxBW4l+uLjewS9cCIRxd7xtSEoa/XrgzmSZP3ywnAvxzS72MIUVefpYAfr/C94UNLXn9lNeYlybV5J9JuE8kY6/LFQ9yNeqqawr59Sp1qPTgFImk7aCUODhZIplyFtTRobYRNLrriEeSaOfUEM7/BYlpipAib588f6NvSamfKb7a6DfTnKiSsexkTXybWrcTVywfUcvygBLL7oNqBvknKbn8l5j8SyO+cgkETQSTZnK4R6jgR9F3w5ntQRwo8YxC820Oac+29ZWH2YH6MM1fasmVP8WaKxrRMfF3hxHfOurfABoHH4ZHiFgdwBGuv0rEGg6TTXvg7NF9mqsqya5nEu0xDTp7H5h8Ed+QA02Dcjfg+PIqaCpcuRy7pdtFjm2Zbr1f7PX7wNsLklkxUJjIoizUZMr0coMovz0lzWZeVkyoNs0F+f/FDZ2xwNNgDlL7O3f9wDOHc7JmYjcdu9RQ/kGlU4caTjoDiv7QHVcrv3PSHieVnWDeCeX5WqWy9ryy+pWtqDsPRtZLpxBxWVhk57S1zwcShb6J+5dOLKQNe4QbYm68aiiY8NAjKk3UcnnJuo0VGZJEfDIYYIoMvtzpZsE7P+27yVCqaIWZ/9ZP876Fk8ab4712NyHxDRB27OHO9l7WRWCRfoIf4kS3Y6NsMlgRghWxwkcRMe8z2RFwFXLkGi7I8EWn74YrlUdOxDP2ClbsAslXO79Fp9t00jH2XVB3zMIhJtit1+EZc0M7n+8/dsX1RdDSf74HIb+yFzzCJMNtrLGAycOY5FELB4ScY0/+iGEf2thtnMmPMMmjyTBI7mVnnhOKz2Wy5rAz+8Sis5lsIOlxS/Dwy9W2oO3R0Wi7ZoqfOdHLHco6KxAejGTbygPT1T9PT0PblEXvcSjzrFB4qxRk9nBK987ZMjbxcDTn3La06eTPAekKW1bkQaHgbDnbI8HL36yZQo1wf9lb/HPjPQC8WeEpEJFgEF3hsgJmckcxcfcHezq8JagHBZfVQp5KAbcMi4TDkyHWvUzeLqL29YBWe/hdHbaLnXKeBbc8FIuGm0H0Zk7zsEj8cAGHdSeFvQure7fd17f3dS2xi1c2yILa7ghFdxZASq5aqAaX0ZVBW2A6/cNeMTbKY8IrXFYiF0iRRgkKN2MdFtgJMXdgXWxDv1jcF8kuv1rOjuwXi/oNbBCzmZXRLxKfj2TdkTL+nFjcH8Hqmq9SjTjBNa040OwDk2ZArj1unqN3bBuecECZFkwFc85G5aDJf8gql46XrxoQ2YkDS9rfIQD+xpL80RYlRJLnS4myZFjo0/aH006W06WVPv26mruAZc2+vm0RgmiBla/bGe016y2ZWyel+y4sLVninT7he6/yIsOirAh1lTE2hXQOio4Q0bmMaZ2OIlwzLQfYO1BJuRHaJsdaB/Im8Tok/CJU54+gQv75AmG8TwhZEhtVT8ZkzwuPmZaWG9jaGJ7K9Z3H493KpHtDhzOewfboYnQRBL+/w/9U2gugf8AXdmypi1dWiEIS5m2s/9O3W+yrT8jRhXonko5R7tgBm7c5hZj73N+t0fJ/ZaIJJQyuLsbwM60YIVZLyWlyvL3x2r7HRjZRJ7448hzxk3x4Hn02wwFb8B8v68DpPz8yMTdCkhIi4BScBVW3hUYzooTNBULRkzcx2HRDlT19MRkBxQQLeCExnIgtgtabw/KSL/sa1tv1Y/K9BULsaDhP337PK1UlU2rED0Og6GA+PzgaCqY5Kz0c7TbMbLm/umOED/e6dbOFDimPB1r+/wXQRJLZOVAhlLNMIqnPgSfAOfWXd3EW3JVgj1ZABdCCR9MPQyD9HKdltG6YtHViH/uKvp+Ki59vW/XixaJFz0tKi0te1GavWvV8x0pL/2ofOc8Xrf67eKNS117rTy9Aiiur+ZFY8rCc7cgpvy2R3GnmaM+zy4Yl4uGyS+ObgAMaaYM/LX54m0W9637iqZZBLnZueE374OQX87kCZHQF6KZNebFiFBFw57vo3tQ1w7cduINXPW/uUlm3b69ZCAYLxXX//jCLxcLfKs62WAfHHrK4h/4vx7C6m/NmslkuqOKsCeIvKJp9Nm59LQo+2zgwpmzpXrU5B4BfBba3Wv38aA9cAIOcA+3d3RVicJnsPm47q3zLrOe8/vN7VLMqeuqeylm1yfml6RkTypJT8koysyzFKRbdKVeX446O11xcT57YmlRQtqLIL01OzivOzCbJsK9eFwxGxKs823dMX7qsbZXHy3djydKZYFbV30TantPaU9NP9rd/K/c0DAA05ACwl22m35qqWadqxXkEA2OQ2JkT8PFjJS/2DLEoNRairOT/DKDegDWybj392SCru9WgrvvT4FT3pMG97gFQiH3K9wb3jbb1NQ2MwWPHKIjUdzXySedI726+EBVIYT+6cjyPPP8VOqDT/s73juI7E0F5gHDf2dAcrvHCNQdIT8SgthHpNo7Gx2NfKdh18WLOJzYazBhfh0oS4+DCNGD8GjAKRXC407GAI80bTfkL9yzlCqsyfk24PwxI5Xa6NRpFH1OjN07H25SnMadld/6WX4uh1JYjZahyaPpaVpfVPfVuQ1tyW9oGJ4qd79Q2HZr+m8Zn19k8t87XFnu651K/7FwedOde1Ff3X/qzVbj6rIXrWSQOcQ47HA44HGGJWWbWYdZzNsxOZW9mX+PIOXmcds59iA/hkArygDKhWuhnaCd0C8ZgNzgYroPPw3/D7xEIcUTCkUlIF/IU9UUnoPPQ0+hl9CU6ytVxI7h9PIznzfued4x3h2/H9+Rn8Cfzd/CvCIQCF0GkIEGQIcgTlApqBc2CmYL5gqWCHwXrjMD6NREDdGAEAISUtTjNjru7DodIpqMOX6YXJgY/spZ350I6+pcSjWPRb/8j8iYW26B8S0WUCieLT6qP/UwFprrHUu7aiIq07ZFZSFG2o8iLlEb05MpbC/P/FBfMZIiHEMPd7W05lcYVnfZ5gPCLyJ35L2ZnJnEeCHfw3wIpi5oT/Uar9XRl/OeSLFWUTUlWsN3CxGAOc/ntWyasXUFtxeoN7YWSNiIwrsg08Mzj0U9LqtJSwamF/1zaR9P0ASnXQwcgl0JKBi4Itlb0RASlvWKUgnFvBsygp64lbbermUKGXdV9dxxdL9ebG2piR5E5hlitGBCVTZipjAE36o3JIJRVDvzs+xNpkZDQW2lQIIvIXcTPJgPBV+sirgXtvwQtbfw7eWbQgix3Qh+LCNTIu4aMkg74neICKM3mq35vO1FS6PMKor+Mn23JCI8TZT4jT8c0mDAi3xXenMcSIdKGuA2R9dOXTJFbgOUJ1cFc3PF1V6AHi7ntZciC5v4T1ikNOOu2qiIaOnY1JVmzqC2bfuhLKfI6sKxXXAWK3voR0dtWOKQVpwpw3FoLgMLi41wogGFVBBFwFBXd7TdLpGZ32sOxtBlmz61A8msX/Tx82SdVo83LvnSYfOG4uiFnpUUDz0OJBT5MQgoWWEQxi7T5/GpCKIoUkb8aSIeLs5TodU+g2uTPntafBXByNXauaKik001ReUoHbBsVnbW12ZeOIMc/PWsJydpDm4pV8BvcEHoWXyTydUWUBirm1SAIo+A9r62NpX1UuDGjarZE7ofl0Q3FqlDoz+KedjMX8D6GOyKkuKUQcQbiZz9MppUfBvxaRlP4HdNUyaXyjP5mJgFIxhyiv4qfoT2XCwnfPwVIZbIkC7dKlak2te++7okNPq6jEzMPkklZLVfSmR25K5aBAxwtiJrqhF9wisrhXQ4qMwtiN4XAktkT03on2Q1gUuMBotR+VS3xtC7TkUxB+KamGIDnw6QZ8AzVSo95LWrUBPrZCr7u8ubhL+Nfn4quTLqY+Lt1gxkkZQrmWBDUiBjE/1+NaCbXRlIVAeP4Th8OmKOC6C6iHpILe/ub/oq95vCYJJP/JAZNYijr2CAjkZAh0gftHSHt8/fyfCetBwSrniyI0+nWKdORzaYN2HX/PgbBWPX+8TLFplV5sZDbdrm4DsyW5pY6IbgzP4POvEwHbs/h0q12laFwNr96Elh0yzRCiQ8Lx5FvW9EstP2c8wkLDnZ4Qkw7xhHgMooohc61/tRk3+aP3T3XzBNjM8Jxk6QPSHSbhR9w0zrBa6+tmq0jDLyo2HUMnNOJLcVUObhTfOUZlLtzcj/HUZCKv3cMaFkzoGQhUnOPPWXyMG4a9eiLvibttDst6h8Ffd5LM+QZus7EMIEoMM0gm0Mj+lUTaTY9KPSMfVEt8mNIcLIlU5K3P2ZtgvYmSzl4t7BFuV4vVzs9iNKQxWJilPAl4/Bxonv5JWZlNlH4ppvPm1CF0lqWNPjItxBNLzKzwjeLzWI2P0K8yCwxEZTzvNhRMrhYwUTS87W2VEtab2TvzWj0UYNxXa9q1IklMqD8IuKyF9KuWhJN/CwyuHlumdL9VCCOziS8oj0mujae2uJqXf4iainNY6ehQQXScqp3cYRgtkcFha4c9TabyguopYp7xsSsKnAOaW3qNvCzZGDCS4UeTNbHk3oXfloj5RkUJJJf10CsFSm/zW9PV0zwd4P0TN7TAheCjWaKyA13B0266YbR97VLSBpK40mBAEp/CgY6YkpPB7OlqYYV/74LsrOOtvPSaCrapC7ebNY6YqDupfNjRaIDlnchbEz6w+kFga/oB/Z8IEpTRX/gYxww0Yn1tAFrCFtq43fmPqFG26dMg6mNqOfQCqyhRcnLjpfERd4Yk0g3Ee7Bbx5tk2CH/qunA3JcHna+dN0d/0zVuvjo2CAQyHn7rZ65CwoVgF/wUJ5/rElf193+NxM3f2J0tyj1dw7/R3nTRfT+r34VIxbI/bdMQv7UHqJZZnATWOjP9W04UcDpu3GP3M9/ge5SIGMJ+HEkdsdF0/1P1FxBLWXo51Xftr7Nuz5EiP5CC2oFq+f1xUpSHFodWE+4hZ4x2oT6frUyyCDmMqZqZQ5S2cmtBkHOw/t8EZG1X/EzKcKVibi2R6pXcG4jYgI/6gj023CDx82LexV4g+3WH9ACNKQ2VyGZ8quihG/7QMyY4KssDzN0oIMamxVCxkccy6+aceorHYAxRDTiWqeN7ykjaGmckfQbUy+JJYnybm+61V1UvLlKztyCbhZ8Eps5MXX2KRRu7Uso8NXhRqJrXe07Kr3fPtkQciLvVeNohg+iOiawoo4YjJeiEHwQshtBZMWTaWxqEL/wjYN8EPIH2y3vkIPXXTff8yTSiWM71ApQz3Vv5Jwl2CwvXgNj4LguTPLuS2kCkuKO9xPKpz7WltMyEqjrn4hAwbWyuoJxDWsy2rVewWKjl1V+thvL6VkcdwWAKm65Z5iXwYOFomt9kASvTYlYNVIo5jLpvKxevV/Z5zhV9ZvVAxuci4dM+NEyUqDUfG7auF4Ihn42nYS6wttq3FbJPVdRMDb9hRkUj+rTAr6cAfAXuWkHij6qGsU0wLp2TGc40cQRiK68Av3YQnSX0W3p+ec05jjRj6QNn1+nNAGjYVkGO80tgx5NK+5FROT09iqoOXk283aFuXGaar+mSZKsAH4LY4Usput7ghXlgREytxUEityaW4+ZX3v+wIktwLtSQgjlIvCXcX5pd/NlPF2m0szas3jpM5qUSJhyjTe23eLIyFl14fuNydvnlhWFwnueGGy/vkswyMvMhNi6r3Pxw6QxVThoa3uUK6bac7O44/V0ULIh2DVOF3Rjo1OnJdA+6UjBqthjroDYXcQ7bO0viE53Lp9kG7E8hw2mrWqvUHlcaOWzabJ8cuaAnST5tkhjvTVTreZ9DJIuBB+5QDWiAglnXBS6xfM6ZmHTEBwo+9N+X0kw26sGhGaneixCnwqym67zkUpn3yIpv2lqW4Qv+ISQSVkuVigWs8Q5tRum5dkw7JGpJNZCdrGL7VOlJkw3/VoUa1zq5h97QhNy13AJej80bTr02dcA7OJHvYt4zexHWmod0PYyH4zP4tI5zGG0Mrd3Rc4clcu8J1B92KRdj6eprel+xnwN7KY7xBoSH0wwH4zD6ao/uG7r2rDmMQpYOXqbqNu9qTeVQ1eBxhslFSYlpA2hXLe8G/1PLY4hv0ejTGGd6RrtpB3ieZ1XuqAk1CPYWyILZKj1gBTwXDMqbZkMUnjvEpS/jLH9Qim3gbmPCL7BpoPF09/7cIluAuWNc0gr1NN6UoSu51me7zmhLH4tbGsqqKofnWgSyMbe4LYcBSvZxPgOWer6XXhebP9Nu9Y+pcWv3AESuPwK/snemCsXCD1WMB6+10VklbXdLKvVCghjGoIHjHO9tgUXCIZXH365bXUurGkUwLNJ3ZYiTJxX8dIALjatoWS08e8U3uqNX2g1wmyRT/Zc7b073Y2CdrhhbSV0CXiCIZPGeyO161TNKWWd1XIW0I7vKg2XR35EOL8I83KY40IonNqpZnln5IVG82CGbG9jl4fhNRAREIZx3sRGW4I0djGLDiXwc3UxX+1a8XGLtPcJPOTrTGrrrFJMR2oe9F7qpnpXf9sktH2SXlm1LxzZp9FQWVWRa3OOYThRll4cQQvdnZpeOmJJF+wsdIBMwVTYyHzT84oqc+ynvxLRlMPpNZvkpoLls7e9rVsEoqSatRRcOw/Z7j+8tu26AU4QfU7yhpwxoUZddEZryZm/TLhrjsPAswyNHDQRvo1b7wGDbTv4aVLPNwfL3sJAMjA29IwJF+fNaKqs5QZxAKvpEcbbqko5xWajm7ZjG/hAl5+pLZ64LI9DF4qGPmk7PE01rg9LhSeKQbXLAReWYpORJR1Yg080Z96p21hAsys70WyuWce9tx4wovuHi1fNWaghKor5gmo8hD8gClcsJRlKdGIqEc/qGHCCUBAz1Z6YuuYWui87/IDz/HLrHTWqjeynyV5Ub1qnQQDygOcjbyG5csvEqJku0Le1nEZ1XCQGODQaIYzMx/xufpTyGzRLFcRh+jBd20Hhj11HLE2Emx3V8bRuiPccwHpyo/7aaG5GLf5sRL4goEn74SH0ZNDi4tw4mS9XVesR0e8/mdR1nQjyrc/jKIp9+ZzOZueyYPzN2MazF7+CinaY5qkn0UpQvZqsOQPGS/Pp0OYeYlH1qIRxTOO1Bs79RM3cRbXYwEElmkGGv1hUjiRqjO8FyekAhh+CLSbh205UVVdvhgiLdEhS0dng5GjqKCZX26Iop+KBc7qCK27ONOr5qGfJVFJjq/fQfzv9CbMxbYN1+SufgHWyCD4BGfWmsVSg0Lgb9j06IcQXPv7m2YM/clZwPLXljK8UmzqmHRmjvsBvxqj2LIxEEpY9X+OKSLVcgXGxkNA4u4fGolB3Z/+4VMnLPzqN4dF+noPm792UcE8FbyaHjyuVUvJTeS4yEDMndFL2dv/evUcf7YVCwfho5pHj2X+YvHc36Pcn4wKB8HAFR5t3HOPjjOSPexcT798Pu+q7ee+dVhgqbOMU6oYNSVlig4NMBcdZaqdOi02ttcQbY2HxluqW87i5GuQruSGD9MKRvfpAg5yifdCyzvfgwcj70XEGlwLG+M/3Iw/MudEHOJ1SodaoQRqviMyiYikyPrekKyc2ovGWuCBxeKqZbLIxMEB/xVSdVkXqRnPjyWhDobgAdwZO3S9Q6P0DA4UBSY3EEmH3tRe6egaAfc8nVC0wzFnw++Jq4AL7k1upWB85dhCfQ/kYLXNmGmAFd43A/stS9gLSXSafPLx3hbr78Mlf1y/5Lt978tmeThfsPV/dI0/+uA7RP56M0QQ2Yx6qOaHv3r2ncAknD2EXheD1Rzs433bUjbK+OtrWk7YWaJ6KUrkq9xX0SuGb0SC70a88lG3zyRka2o8aMwz5daihHH+OmuA62NmEoiEqL2MYDvZ2Jt2Dw3sI0lO+fHu9DO1wBqkQKgPlpxE68C+60RiQSDqaMPOfmSA9A41G/i4KIYN6eht7tuDMRK1vaTCHfmfLZn5ZSYT2xTnmF9sIwzmTWo1YABKqfaLS0iXf4PjMrrhAn8YlBOm9wxPAYZ6uTiKZAKNitVbnrEdOOIevch4nR319SQch1uYAcaFFHDFh1Qam4FYN9uvkvtICzvZ2jhGKWQJiiLITN62V2p1tPFtrY5eZTiv0pNfQVSMO3uSBtVkwEbyaZyb2hJaWYJPuMg+P+0iiP0CsrvancWHn7JgBBKeC57VFoirpxXdtPqTs+4J2/9LiKhssyHwUb7l7tiFKx8lrCF58uIg7gvOITJW2+tnQNsw1imLfOsvxbIXNYo1jOkGVCyNOcVZOSgFeXAWz+xc/+P9JdspZKyTUFhuzpQ2SLI8MCB/p0mZuvDXTbjdzMConOtgkaMEcGapF7zKOVHjYuFwyBurW3PyZoE3C2GNmVE5SMcp68eakw7H0nKDd0jTS2NnMTmVznydsLKPiO4Iwb3OqGuMBXiLBZZoieHqQ4ASu+5RYEjjtMdVasNZ+NLk0NYILmcrz8quDs1/uzRK/uPQPpD4WJwSXy/jbZaazotp8Mntn7ah6qXvfLSLlQYtOLCjNvZQW1jyoTCHBFi2bmUje8m2ajV4zzFeu2J8mzcezZ3bkJr7hZQJglX/7Hgr9qPwhchXerhG256EJCy/VUW2n3YMauxONw8xoCaHvw6JURbXSwpvmhSqR93zY8OFjEAIDeJQ7MBIaeTu6xbRbRm4n/cFxtjOZZZXPSlbgW7YboqQ6zOKegei4fpjPpHciS7WY7Q7OKQV8Seuzm0veNYRko+q7RoKKYjEMyzZgg44UiEWDjC3S07MZJ+qIwYecOogCo/gHEH5eB7oqTcZWTrbg/uqgUuheGTJWzd1NrZDHPFEPDQvV5hfaZrvadx2gLf/at7fPDu7m2r4CvtuZUc1gb9gteJrBD7AXiS8W5GwmoWZyWAP9YCuK07yJaUociNpmF5I0KMuJTVVS/VShYtE2UQGKiU2I4BshhCkIjfQN0rOzHqYoZAMyRWxkD1yM+zrjs/AOhLo3XEdj61AgWhxcQi2Z4jSKWFd1dFxdhpTto2u9h+Dpo08rFbZ6/bUwVPfdujS7738zCRZlZwiMwX2JuGGCH9fk+Xy6NvlVYo1QHQzgvGOt0Yl2EXVoXQyGdMZ88Y5y2N4N1zOKvlV09u/S4EOQ9dYCJsTsfKi5dK1P+dQaa3Uz+JVb9gRsz/IEsPw3wkpTJNAG/abYl3fHNMenjjWQl5ioa3dDphBDzqqHkYbXYoQoqw+khOiJMAwC7zwM92ohLX6WPvAuOYgsRcp/0CAixkNkm6RAYvJJ2p8nSXdjg8kWnG3cvVs234AM9c0HeyNPSIrSjLdTj9hjBy87scINI0CBFOPnuZwOPMUs0kFa8n9XNDukee8+yvTglMsDi4dZ7BmylNcVz2NnESxNg4GXHgEmR9y4ZQeMy2OObZlo41FqTtyqOi+TyS368EiwSzUZ5S2weYxOJM3BtZf5BdHLIvrleppg2N2lAyIdwn+wRBbkgO156TqRbdM4amHjvnZDEuhsJjNMI+CBtF8jqRiLOk2yzk5TS3bjXhXVFBLA+/nN4/FkfbTP/H1gmyyvEEoedSVR1gPWf0+LGGuOUk/KEKVtMHcWdYxhc5vPeYkEJqeXIGUiqsQStNfTIBccHPkJyoXdgXqQrxr0M3CJj8YFJ+I/X/yI08EJcentP4XcEzupd8au+TxLTqRjr7qJjyqCd7gqIOt+LF59C6Ls1g9l50JLrcdjFVyKUpudpz5/gjrWAar/zUKQtiq+DlAtbNKgwYcYoLd9u/68keVd+7nlgaTc/7kuP9Ftj/D8sNksRIecgvvyvxPHzipulhX/NmEILElMmv+7FCNHkbNqt+Ptylen0/GpJIDDnX/fg+0xNNMAMUWj4KfkSZldhHbSJyE/J6XeNAzadyJdR/sCXG/+UMphMk9sryE10uET36MX7WZDWNA8Kgozt/UbJuADt51/urAABorM4JOuFzWLtLlvh7ugrngi8cJ3i+87EdNKNdBHPxYHJg3gpfxCqMpRnckPMt9FIri7CnDeu45CM3iNMyNRRUt9j5PJ2G7OfjQHaUrvR5d+f4/BZ/DOyhNESmQSvJ6VfQE744gE836tWJcdjlJhnfwftuIxzAdgbaiJS4NAGn+iSpzE1IqYZj1kwoAF9gdl65m9vSHJWgie4G1eKAVVz8M73FTNCqqyIqD5DSg7jG1bxPV9PxyzaRmaptUBY9+dGDU1149049nOyUxXJQrNeZwX2jx8xa+cuKkK2WtluAEl81iYy0VObYNod2pQ2gHs+hFMAvC+jinO+wKYdE5JHO1gjeAESZ4EjjVO405XJzoOb/OtlD6zHXymTauxLSgdYOtIwGuqIxGkC5naVnWflvAptLPaxwCQnd4FnkUgES0yJ2RBxUmOHUmcWbwU04jy6kdWQCkjl55M+sFPiScyoFA9ZIQdoz8z5LUmiKRGjtxNWVVPbQlsiaKt00KBx9LfY8rgsoznQg8lANAobtpC8F78vbIqAIdIFpHAlIlkbHqHoMeY2yoFTs+3OPfbqjxDeJcHUkbBfKWs5pCsdCKxpp7tI9zsmw7baVKle7nqn/eX9YdrmovkbC9TU6QltNeCa5yOR1WHM0j9rIIXJGlcWcSmdjo2EWP6g+84HjFq2juJHv/xxCepuqKguLqhzuS93mw+bNHO57M6jbNm3hGzkFKP+p+QeGQowoZ+GP3Z9cuJc4ua6ItD+KTd2O4zduzJ+hyotCjfrYUhui3SVGtbb+i8kySfLXqyp7MYD7laGvgK9AvBFXBx/Kcv3KyKXVMPMuP26AORAeHGgMWVpk1MhOKqumRxhipwcCbg879f0DGjRcm4mrmlDOurf+sGAT1vkFUQzIz4wL0XXKOepXBAH7U2I+9lMROMWMGEdVCNzlwodAlLk9CIxKxNWrD+oK4FArrjAy/iIo0CWGXq0OaV4sKbhLskOEgmS2Y3CogsM5zSZFanfbwOl74NHpjjdqyN73pVTQ45jiRQtKdiZgoCr5tearvNNmHYID/0yOZc1qUxnClTQ2jVkzvWol64k7znutKTlP4xm2S2vLXSoEKhyUx3Uc6Uqzvd4ofZNsYRe7SVDLGcLBWdoJgVBllqEIAqboxR5PPaoacohKUmoT2cUJk2/bd79R6Q33CfNL1waWkwICw3IN08ZOyAId86B3Kh67yzvJhYelU0GGnDh+qXi3UTWvHH1MobdpiWTWspVImZk5xx4xaixPZ1Zl43YRkzc1oc+cKCxbSeZxG1JXH3+J66QBhBYX5WXmEyA2NMGwZg9TsuBUnsQvAeYF/ulne+14xEEVupmClregky8czzebbMXdG6LB/DrK6nUZXYkzB8Bgj5KeANoR38sylIFC70HEtFDl7lh9tFpyXfIloljuyG4ByBaYRpmcdprblJLZlZez5wKRhXxoUfawcUUvyjeKNhqSsCAH3bpE8HZk2IVdtrmproQGKmeHNVh1hYguSRBTq1EmzG5g0rKu9s4ZrCKnMUG0+952hXa+AVftHg4OFPSnDuQZ8l1WULRXBM85yM7cuO5Be0+yPJ60jo5tV14SZ4Nd2H387e3Eur1NPZNGxaOIgi6wY3q6WYiexlwh/tOK6yzAd73ZvZAQutUYDZkVStqw2XMzZwtTFV/h4ezsAXRDawcfofn9yGSfFbfiJKoWX3krWB2UDWhNC7vUisRnfuyLaEu2L1lCYN8y6T8UO1NAgEhPVcE+YB15Wf3w3etm3akNx+ftPf2nIA10ZnLEifZvPD4wDE8LxYHG2Wm3UXarRoz4wrS5gnD5JbLo/vCOqbjzoP1+8MWBYOuHIIu/VN1Y4WhQ0ZEMeH88xkCdoy79X4prE8SS2ZCERoH6cmkQXBubQxStc1gsFX13VKMA4nNrhjbdvNhMB0bQ1JXoYeR8CL5Fq65pW2W1m1/FTtDH8+RkHDXAAOv+PtsYG6tD8/ngcKc51P+TeshmfU9/nWYrcqwEec1Yfvmj3iPWhVP9UeYHFN/Hs9ThLGeHVUPl9776TQoQbFOYkk+FyW4k6OEv0VK6Q6jkIpjs2xZMZDX9sZOMZxc9P10kaWkbdKGSG001oKwaVWH9cvdAY1LRHQidSNRvDeSsVnwVYpZnxkMr9utsQB+TclGgpF0g5R3AyzOvqF2FMe+zBPi8RgVhq7OKAcHQxT4+Hg6NtFlfX+quKCeYgQEnwy7gLTuCqXRmOwZX70CF635mdLxWdgaCC9vwDu4X4UDlxaNvT+VtjR+0sh7f0x6MV3wjaN9bLq3PfAnIHvFwAcmP6t+v+PAr/+3piwrxppAIBbXw4AAB59syvWUr2ekgQAu//JOQv+53FnJfl3OdbeQaP9f1DGs9O4bOFWB029vKtizEmMOWjeZgGGrMIpShWUp6Bn4NcvvLvHLFvAUxBULSQNaZ2kHRPQHZN3Ar8+Ls2GFE2cP2nBPPaZqlCaMNK1E+RGnoKbEWu39F7c2uM1n6l4Pj1D7rxzg+VFnzt8Xbx3SbHFhGk5p8XvLf7GiZPhJSJtC96bhdcmvKoJ2k2wK2PPUnJrDbQIqs0nLZ6Kk6mKG18aXCV7YY5A24wCh/Z31P4xM6xxj9doC73nVhsWO30bs3d4N36fkfuCE1+h+xkzdSWlEORr4rxYvQZckUK7EFsu4rvGDRDYT7hSOoeongnRGZ4bDneJGwOEuZDuOn+XKIvx+eC8nGj3EfEcSQHgCgBzNHONWWF95dZ9jQ0ighHDWLcZgo2NHcPdMDOrWWx9Fm1vkM26grjxq1gZ7cJewMK4ei0c8m+LcNN1izQdx6K487No9dKWIKtNvw4FAFbstigAxmFFGyXOWrZA3nXLDrAxZDGAv8cWE8TRLAdgp/7sHCBkkHATNZimUZUKlZrJeXLnwccqozPKylEa7w4uNVGNolJO0dhUdU8l4nKYlhdV6XKjpiXpVMrNGu7KAdyeRipUNQ9uUUyvpKTWcVOpSLmqH6uqNp2bybCrZDvL6R3N8wleVdpoYYUWtfWNPOm5e79qoCZNSpcT2Ng3jetpVIPp5KcqawHbpCrnk+SWTbGR4bgn5SYlvajSYDfSq47U0oc5WsFN8t1wgmxLLZUNlcZJiVZ+lR2r9GbUKdP9xlqlP0KvNXloXfZH6ZM1SnKm6vpttWwsN/dN5OnQgX27n7EMAAAA";
// A font has to be registered with the page itself, a card's own styles can't do it.
function loadFont() {
  if (window.__animalStarsFont || !document.fonts || !FONT.startsWith("d09G")) return;
  window.__animalStarsFont = true;
  try { const f = new FontFace("Animal Stars", `url(data:font/woff2;base64,${FONT}) format("woff2")`, { weight: "500 700" }); f.load().then((x) => document.fonts.add(x)); } catch (e) { /* falls back to the house font */ }
}

const STYLE = `
:host{display:block;position:relative;min-height:100%;
  --page:#eaf6df;--card:#fff;--ink:#21382f;--soft:#587065;--edge:#cfe0c2;--line:#e6efdd;--well:#eef4e7;
  --am:#ffecb9;--am2:#e9ab26;--any:#d2effc;--any2:#3f9fce;--pm:#e4dcff;--pm2:#8d78e2;--done:#d9f3cd;--done2:#4da257;
  --go:#ffcf3f;--go2:#d79a00;--goi:#3b2a00;
  --sky1:#8fdcf0;--sky2:#ffe9b8;--cloud:#fff;--far:#a9dca0;--mid:#7ccb76;--gr1:#5dbb63;--gr2:#3e9a50;--vol:#b06a4f;--vol2:#92503b;--leaf:#4db35c;--leaf2:#2f8d4b;--trunk:#a8743f;--trunk2:#7c5128;--rock:#9aa8ad;--tuft:#37914a;
  font-family:"Animal Stars","Baloo 2","Nunito",ui-rounded,"SF Pro Rounded",system-ui,sans-serif;font-weight:500;color:var(--ink);-webkit-tap-highlight-color:transparent}
:host(.night){--page:#16204a;--card:#2a3668;--ink:#f4f6ff;--soft:#b9c4ea;--edge:#121a3c;--line:#3a4780;--well:#1f2a58;
  --am:#4b4364;--am2:#ffc95c;--any:#274a6d;--any2:#7fcbf0;--pm:#40397a;--pm2:#bcaeff;--done:#25574d;--done2:#8fe0a0;
  --sky1:#1b2454;--sky2:#5a4b8c;--cloud:#7d78b8;--far:#3d4a80;--mid:#2f5f6b;--gr1:#2a6b5a;--gr2:#1e4f4a;--vol:#5b3b57;--vol2:#472c48;--leaf:#2f7d5c;--leaf2:#205f4a;--trunk:#6b4a55;--trunk2:#4c3340;--rock:#5e6a86;--tuft:#3a8a6c}
*{box-sizing:border-box}
button{font:inherit;color:inherit;border:0;background:none;padding:0;margin:0;cursor:pointer;text-align:left;touch-action:manipulation;user-select:none;-webkit-user-select:none}
button:focus-visible,input:focus-visible,summary:focus-visible{outline:4px solid #2f7fe0;outline-offset:2px}
h2,h3,p{margin:0}
svg{display:block}
.an{width:100%;overflow:visible}
.ec{display:none}:host(.night) .crew .ec{display:block}:host(.night) .crew .eo{display:none}
.st{width:1em;height:1em;flex:none;overflow:visible}
.ic{width:1.1em;height:1.1em;flex:none}
.em{font-family:"Apple Color Emoji","Noto Color Emoji","Segoe UI Emoji",sans-serif;line-height:1;font-weight:400}

/* the page */
.w{container-type:inline-size;background:var(--page);min-height:var(--full,100%);padding-bottom:26px;overflow:hidden}
.hero{position:relative;height:300px;overflow:hidden;isolation:isolate}
.scene{position:absolute;inset:0;width:100%;height:100%}
.night-only{display:none}:host(.night) .scene .day{display:none}:host(:not(.night)) .scene .night{display:none}
.volcano{cursor:pointer;pointer-events:all}
.edge{position:absolute;left:0;right:0;bottom:-1px;height:22px;width:100%;color:var(--page)}
.bank{position:absolute;left:14px;top:12px;display:flex;flex-direction:column;gap:8px;align-items:flex-start;z-index:3}
.count{display:flex;align-items:center;gap:8px;background:var(--card);border-radius:99px;padding:5px 18px 5px 9px;font-size:30px;font-weight:700;line-height:1;box-shadow:0 4px 0 var(--edge)}
.count .st{font-size:36px}
.goal{display:flex;align-items:center;gap:10px;background:var(--card);border-radius:20px;padding:8px 16px 8px 11px;box-shadow:0 4px 0 var(--edge);width:290px;max-width:100%}
.goal .em{font-size:32px}.goal .gt{flex:1;min-width:0;font-size:17px;line-height:1.15}
.goal b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.goal small{font-size:14.5px;color:var(--soft)}
.goal.under{width:100%}
.bank .goal{display:none}
.bar{display:block;height:9px;border-radius:9px;background:var(--well);margin:4px 0 3px;overflow:hidden}
.bar i{display:block;height:100%;border-radius:9px;background:#ffc928;transform-origin:0 50%;transition:transform .5s}
.tools{position:absolute;right:12px;top:12px;display:flex;gap:8px;z-index:3}
.tool{position:relative;display:grid;place-items:center;height:48px;min-width:48px;border-radius:99px;background:var(--card);box-shadow:0 4px 0 var(--edge);font-size:22px;color:var(--ink)}
.tool.wide{grid-auto-flow:column;gap:7px;padding:0 12px;font-size:19px;font-weight:600}
.tool.wide span{display:none}
.badge{position:absolute;top:-5px;right:-5px;min-width:24px;height:24px;border-radius:12px;background:#e5484d;color:#fff;font-size:15px;font-weight:700;display:grid;place-items:center;padding:0 6px}
.badge[hidden]{display:none}
.crew button{position:absolute;transform-origin:50% 100%}
.crew .p0{left:5%;bottom:4px;width:158px;z-index:2}.crew .p1{left:37%;bottom:66px;width:76px}.crew .p2{left:-3%;bottom:74px;width:74px}.crew .p3{left:24%;bottom:78px;width:62px}.crew .p4{left:52%;bottom:72px;width:58px}
.crew .fly1{margin-bottom:46px}
.bubble{position:absolute;left:12px;bottom:158px;max-width:min(250px,64%);background:#fff;color:#21382f;border-radius:18px;padding:9px 14px;font-size:17px;line-height:1.22;z-index:3;box-shadow:0 3px 0 rgba(20,50,30,.16);text-wrap:balance}
.bubble:after{content:"";position:absolute;left:64px;bottom:-11px;border:12px solid transparent;border-bottom:0;border-top-color:#fff;border-left-width:3px}
.nest{position:absolute;right:4%;bottom:8px;width:134px;z-index:2}
.nest .egg{display:block;width:84px;margin:0 auto -46px;transform-origin:50% 92%}
.nest .nestart{width:100%;overflow:visible;position:relative}
.nest .left{position:absolute;left:50%;bottom:-2px;transform:translateX(-50%);display:flex;align-items:center;gap:5px;background:#fff;color:#21382f;border-radius:99px;padding:4px 11px;font-size:16px;font-weight:600;white-space:nowrap;box-shadow:0 2px 0 rgba(20,50,30,.18)}
.nest .left.hot{background:var(--go);color:var(--goi)}
.nest .hint{position:absolute;left:50%;top:-30px;transform:translateX(-50%);border-radius:99px;padding:3px 11px;font-size:14.5px;font-weight:600;color:#fff;white-space:nowrap;display:flex;gap:5px;align-items:center}
.gift{position:absolute;left:47%;bottom:0;width:70px;z-index:3}
.gift .gf{width:100%;overflow:visible}.gift .more{position:absolute;right:-6px;top:0;background:#e5484d;color:#fff;border-radius:99px;min-width:26px;height:26px;display:grid;place-items:center;font-weight:700}
.main{padding:8px 12px 0;display:grid;gap:14px}
.tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;background:var(--well);border-radius:99px;padding:5px}
.tabs button{height:46px;border-radius:99px;font-size:19px;font-weight:600;text-align:center;color:var(--soft);display:flex;align-items:center;justify-content:center;gap:8px}
.tabs button[aria-selected=true]{background:var(--card);color:var(--ink);box-shadow:0 2px 0 var(--edge)}
.dot{width:12px;height:12px;border-radius:50%;background:#e5484d}
.main[data-tab=jobs] .side,.main[data-tab=rewards] .left{display:none}
.left{display:grid;gap:14px;align-content:start}
.jobs{display:grid;gap:12px;align-items:start}
.shelf{background:var(--card);border-radius:24px;padding:12px 14px 14px;box-shadow:0 5px 0 var(--edge)}
.shelf header{display:flex;justify-content:space-between;cursor:pointer;font-size:20px;font-weight:600;padding:0 4px 9px}.shelf header span{font-weight:500;font-size:17px;color:var(--soft)}
.shelf div{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
.shelf button{border-radius:16px;padding:12% 9% 8%;background:var(--k,var(--well));aspect-ratio:1;display:grid;align-items:end;transition:transform .08s}
.shelf button:active{transform:scale(.95)}
.shelf .no .an{filter:brightness(0);opacity:.17}:host(.night) .shelf .no .an{opacity:.42}
.side{display:grid;gap:12px;align-content:start}
.panel{border-radius:24px;padding:11px;background:var(--t)}
.panel header{display:flex;align-items:center;gap:8px;padding:0 6px 9px;font-size:20px;font-weight:600}
.panel header .ic{color:var(--t2);font-size:25px}
.panel header span{margin-left:auto;font-size:17px;color:var(--soft);font-weight:500}
.panel header .now{margin:0;background:var(--t2);color:#fff;border-radius:99px;padding:1px 10px;font-size:14px;font-weight:600}
:host(.night) .panel header .now{color:#16204a}
.list{display:grid;gap:9px}
.job{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:70px;background:var(--card);border-radius:18px;padding:9px 14px 9px 10px;box-shadow:0 5px 0 var(--edge);font-size:20px;font-weight:600;line-height:1.15;transition:transform .08s,box-shadow .08s}
.job:active,.rew:active,.btn:active,.tool:active,.count:active,.goal:active,.chip:active{transform:translateY(3px);box-shadow:0 2px 0 var(--edge)}
.job .em{font-size:38px;width:50px;text-align:center;flex:none}
.job .jn{flex:1;min-width:0;overflow-wrap:anywhere}
.job small{display:block;font-size:15.5px;font-weight:500;color:var(--soft);margin-top:2px}
.pay{display:flex;align-items:center;gap:3px;font-size:22px;font-weight:700;flex:none}
.pay .st{font-size:27px}
.job.yes{background:var(--done);box-shadow:0 5px 0 color-mix(in srgb,var(--done2) 45%,var(--done))}
.job.yes .em{opacity:.75}.job.yes .pay{visibility:hidden}
.job.ask{box-shadow:0 5px 0 var(--edge),inset 0 0 0 3px var(--go)}
.stamp{position:absolute;right:16px;top:50%;width:50px;margin-top:-25px;color:var(--stamp,#4da257);transform:rotate(14deg)}
.oops{display:inline-flex;align-items:center;gap:6px;margin-top:5px;background:var(--card);border-radius:99px;padding:5px 13px;font-size:16px;font-weight:600;box-shadow:0 2px 0 var(--edge)}
.week{background:var(--card);border-radius:22px;padding:12px 16px;box-shadow:0 5px 0 var(--edge)}
.week h3{font-size:18px;font-weight:600;display:flex;justify-content:space-between}
.week h3 span{display:flex;gap:4px;align-items:center;font-weight:500;color:var(--soft)}
.days{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:8px;height:92px;align-items:end;text-align:center;font-size:15px;color:var(--soft)}
.days div{display:grid;gap:3px;justify-items:center}
.days i{width:min(34px,100%);border-radius:9px 9px 4px 4px;background:var(--any2);min-height:4px;opacity:.55}
.days .t{color:var(--ink);font-weight:700}.days .t i{background:#ffc928;opacity:1}
.days b{font-size:16px;font-weight:600;line-height:1}
.shop{border-radius:24px;background:var(--card);box-shadow:0 5px 0 var(--edge);overflow:hidden}
.awn{height:30px;background:repeating-linear-gradient(90deg,#ff7a59 0 34px,#ffe1d6 34px 68px);--m:linear-gradient(#000 0 0) 0 0/100% 14px no-repeat,radial-gradient(17px at 17px 13px,#000 97%,#0000) 0 0/34px 30px;-webkit-mask:var(--m);mask:var(--m)}
.shop header{padding:6px 16px 8px;font-size:21px;font-weight:600}
.rews{display:grid;gap:10px;padding:0 12px 16px;grid-template-columns:1fr}
.rew{position:relative;display:flex;align-items:center;gap:12px;background:var(--well);border-radius:18px;padding:10px 14px 10px 10px;min-height:76px;font-size:19px;font-weight:600;line-height:1.15;width:100%;box-shadow:0 4px 0 var(--edge);transition:transform .08s,box-shadow .08s}
.rew .em{font-size:38px;width:48px;text-align:center;flex:none}
.rew .rt{flex:1;min-width:0;overflow-wrap:anywhere}
.rew .bar{background:color-mix(in srgb,var(--ink) 12%,transparent)}
.rew small{display:flex;gap:4px;align-items:center;font-size:15.5px;font-weight:500;color:var(--soft)}
.rew.can{background:#ffe9a6;color:#3b2a00;box-shadow:0 4px 0 #e5bd4e}.rew.can small{color:#6b5310}
.rew.aim{outline:3px solid var(--any2);outline-offset:-3px}
.tag{flex:none;background:#fff;color:#3b2a00;border-radius:99px;padding:7px 13px;font-size:17px;font-weight:600;box-shadow:0 2px 0 #e5bd4e}
.tix{display:grid;gap:10px}
.tick{display:flex;align-items:center;gap:12px;width:100%;color:#4a3500;font-size:20px;font-weight:600;padding:12px 24px;background:radial-gradient(circle at 0 50%,#0000 11px,#ffd95a 12px) 0 0/51% 100% no-repeat,radial-gradient(circle at 100% 50%,#0000 11px,#ffd95a 12px) 100% 0/51% 100% no-repeat;filter:drop-shadow(0 4px 0 #dba61b);border-radius:12px}
.tick .em{font-size:34px}.tick small{display:block;font-size:15px;font-weight:500}
.none{padding:18px;text-align:center;font-size:18px;color:var(--soft);line-height:1.35}
.cheer{display:flex;align-items:center;justify-content:center;gap:10px;font-size:20px;font-weight:600;padding:12px;background:var(--done);border-radius:20px;text-align:center}

/* flying things */
.fx{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:9}
.cf{position:absolute;width:11px;height:15px;border-radius:3px}
.fly{position:absolute;font-size:44px}
.toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#21382f;color:#fff;border-radius:99px;padding:13px 24px;font-size:19px;font-weight:600;z-index:10;max-width:calc(100vw - 32px);width:max-content;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.25);pointer-events:none;display:flex;align-items:center;gap:16px;justify-content:center}
.toast button{pointer-events:auto;display:inline-flex;align-items:center;gap:7px;background:#fff;color:#21382f;border-radius:99px;padding:8px 16px;margin:-3px -13px -3px 0;font-size:18px;font-weight:600}
.toast.high{bottom:auto;top:18px}

/* dialogs */
dialog{border:0;padding:0;margin:auto;background:var(--card);color:var(--ink);border-radius:30px;width:min(480px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;font-family:inherit;font-weight:500}
dialog::backdrop{background:rgba(16,34,42,.6)}
dialog.big{width:min(1080px,calc(100vw - 24px))}
dialog.clear{background:none;color:#fff;scrollbar-width:none;width:min(780px,calc(100vw - 16px));border-radius:0}
dialog.clear .body{padding:14px 0 20px}
.dlg{padding:24px 22px 22px;display:grid;gap:14px;justify-items:center;text-align:center;position:relative}
.dlg h2{font-size:27px;font-weight:700;line-height:1.12;text-wrap:balance}
.dlg p{font-size:19px;line-height:1.35;color:var(--soft);text-wrap:balance}
.disc{width:124px;height:124px;border-radius:50%;background:var(--well);display:grid;place-items:center;font-size:74px}
.cost{display:flex;align-items:center;gap:6px;font-size:26px;font-weight:700}
.btns{display:grid;gap:12px;width:100%;margin-top:4px}
.btns.two{grid-template-columns:1fr 1fr}
.btn{display:flex;align-items:center;justify-content:center;gap:9px;min-height:60px;border-radius:20px;background:var(--well);box-shadow:0 5px 0 var(--edge);font-size:21px;font-weight:600;text-align:center;padding:8px 18px;line-height:1.1;transition:transform .08s,box-shadow .08s}
.btn.go{background:var(--go);color:var(--goi);box-shadow:0 5px 0 var(--go2)}
.btn.go .st path:first-child{fill:#fffbe9}
.btn.go:active{box-shadow:0 2px 0 var(--go2)}
.btn.warn{background:#ffdcd5;color:#7a1d0c;box-shadow:0 5px 0 #eeb1a4}
.btn.slim{min-height:48px;font-size:18px;border-radius:16px}
.btn:disabled{opacity:.5;cursor:default}
.x{position:absolute;right:12px;top:12px;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;font-size:24px;background:var(--well);color:var(--ink);z-index:4}
.bigtick{width:min(400px,100%);padding:26px 34px;display:grid;gap:6px;justify-items:center;color:#4a3500;background:radial-gradient(circle at 0 50%,#0000 17px,#ffd95a 18px) 0 0/51% 100% no-repeat,radial-gradient(circle at 100% 50%,#0000 17px,#ffd95a 18px) 100% 0/51% 100% no-repeat;border-radius:16px;filter:drop-shadow(0 5px 0 #dba61b);font-size:26px;font-weight:700;line-height:1.1}
.bigtick .em{font-size:70px}.bigtick small{font-size:16px;font-weight:600;letter-spacing:.02em}
.tear{position:relative;width:min(400px,100%)}
.tear .bigtick{width:100%}
.half{position:absolute;inset:0}
.present{display:block;width:190px;margin:26px auto 10px}.present .gf{width:100%;overflow:visible}
.eggbox{display:block;margin:18px auto 12px;width:min(270px,62vw);transform-origin:50% 90%;cursor:pointer}
.eggbox .eggart{width:100%;overflow:visible}
.say{color:#fff;font-size:27px;font-weight:700;text-align:center;text-shadow:0 2px 0 rgba(0,0,0,.25)}
.names{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.chip{border-radius:99px;background:var(--well);color:var(--ink);box-shadow:0 4px 0 var(--edge);padding:10px 18px;font-size:19px;font-weight:600;min-height:46px;display:inline-flex;align-items:center;gap:7px}
.chip[aria-pressed=true]{background:var(--go);color:var(--goi);box-shadow:0 4px 0 var(--go2)}
input[type=text]{font:inherit;font-size:20px;width:100%;min-height:54px;border-radius:16px;border:2px solid var(--line);background:var(--well);color:var(--ink);padding:8px 16px}
.row{display:flex;gap:10px;align-items:center;width:100%}

/* an animal's card */
.acard{--k:#5cb84f;--k2:#e0f6d0;--k3:#2c7434;position:relative;width:min(380px,calc(100vw - 32px));border-radius:28px;padding:11px;background:var(--k);color:#21382f;text-align:left;margin:0 auto}
.acard.r4{background:linear-gradient(135deg,#ffe384,#f2b01e 30%,#fff2b8 48%,#eda510 66%,#ffd964)}
.acard.r3{background:linear-gradient(135deg,var(--k),#dfe9ff 46%,var(--k) 60%)}
.acard .in{background:#fffdf5;border-radius:19px;overflow:hidden}
.ah{display:flex;align-items:center;gap:9px;padding:10px 12px 9px 15px;font-size:25px;font-weight:700;line-height:1.05}
.ah b{flex:1;min-width:0;font-weight:700;overflow-wrap:anywhere}
.ah em{font-style:normal;font-size:16px;font-weight:600;color:var(--k3)}
.kd{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;color:#fff;flex:none}.kd .ki{width:20px;height:20px}
.win{position:relative;height:202px;background:var(--k2);overflow:hidden;margin:0 11px;border-radius:14px}
.win:before{content:"";position:absolute;inset:-60%;background:repeating-conic-gradient(from 0deg at 50% 58%,#ffffff80 0 11deg,#fff0 11deg 22deg)}
.win:after{content:"";position:absolute;left:-10%;right:-10%;bottom:-52px;height:96px;border-radius:50%;background:var(--k);opacity:.5}
.win .an{position:absolute;left:50%;bottom:18px;width:196px;margin-left:-98px;z-index:1}
.win.flys .an{bottom:32px}
.meta{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 15px 3px;font-size:16.5px;font-weight:600}
.rar{display:inline-flex;align-items:center;gap:6px;color:#fff;border-radius:99px;padding:3px 11px;font-size:14.5px;font-weight:600}
.gems{display:inline-flex;gap:2px}.gems svg{width:11px;height:11px;fill:currentColor}
.stats{display:grid;gap:5px;padding:5px 15px 4px;font-size:16px;font-weight:600}
.stats div{display:grid;grid-template-columns:58px 1fr 22px;gap:9px;align-items:center}
.stats .tr{height:11px;border-radius:9px;background:#e9efe2;overflow:hidden}.stats .tr i{display:block;height:100%;border-radius:9px}
.stats span:last-child{text-align:right}
.vs{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:7px 13px 4px;font-size:14.5px;font-weight:500;line-height:1.15}
.vs div{display:flex;gap:8px;align-items:center;background:#f3f7ec;border-radius:13px;padding:6px 9px}
.vs b{display:block;font-weight:600;font-size:16px}
.lines{padding:5px 16px 14px;font-size:16px;line-height:1.25;display:grid;gap:5px}
.lines b{font-weight:600}
.flip{perspective:1400px;width:min(380px,calc(100vw - 32px));margin:0 auto}
.back{border-radius:28px;background:var(--k);padding:11px;aspect-ratio:380/600}
.back div{height:100%;border-radius:19px;background:var(--k2);display:grid;place-items:center;color:var(--k)}
.back .ki{width:46%}
.tray{width:min(430px,100%);margin:14px auto 0;display:grid;gap:10px}
.tray .btns{margin:0}
dialog.clear .btn,dialog.clear .chip{color:var(--ink);background:var(--card)}
dialog.clear .btn.go,dialog.clear .chip[aria-pressed=true]{color:var(--goi);background:var(--go)}
.vault{padding:22px 18px 24px}
.vault>h2{font-size:27px;font-weight:700;padding-right:56px}
.vault>p{font-size:18px;color:var(--soft);margin:3px 0 0}
.vault h3{font-size:20px;font-weight:600;margin:20px 2px 10px;display:flex;justify-content:space-between}
.vault h3 span{color:var(--soft);font-weight:500}
.kinds{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:12px;font-size:15.5px;color:var(--soft)}
.kinds span{display:inline-flex;align-items:center;gap:6px}.kinds .kd{width:24px;height:24px}.kinds .kd .ki{width:16px;height:16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:12px}
.mini{--k:#5cb84f;--k2:#e0f6d0;position:relative;border-radius:20px;background:var(--k);padding:6px;color:#21382f;width:100%;transition:transform .08s}
.mini:active{transform:scale(.97)}
.mini.r4:not(.no){background:linear-gradient(135deg,#ffe384,#f2b01e 30%,#fff2b8 48%,#eda510 66%,#ffd964)}
.mini .mi{display:block;background:#fffdf5;border-radius:15px;overflow:hidden;padding:0 0 8px;text-align:center}
.mini .mw{display:block;background:var(--k2);padding:12px 14px 6px;margin-bottom:6px}
.mini b{display:block;font-size:17px;font-weight:600;line-height:1.1;padding:0 6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mini small{display:block;font-size:13.5px;color:#5b7265;padding:0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mini .gems{color:var(--rc);margin-top:4px}
.mini .kd{position:absolute;right:11px;top:11px;width:27px;height:27px}.mini .kd .ki{width:18px;height:18px}
.mini.no{background:var(--edge);cursor:default}.mini.no .mi{background:var(--card);color:var(--ink)}.mini.no .mw{background:var(--well)}
.mini.no .an{filter:brightness(0);opacity:.2}:host(.night) .mini.no .an{opacity:.4}.mini.no small{color:var(--soft)}
.front{position:absolute;left:11px;top:11px;background:var(--go);color:var(--goi);border-radius:99px;font-size:13px;font-weight:600;padding:2px 9px;z-index:1}

/* PIN */
.dots{display:flex;gap:14px;justify-content:center;height:26px;align-items:center}
.dots i{width:20px;height:20px;border-radius:50%;border:3px solid var(--soft)}.dots i.f{background:var(--ink);border-color:var(--ink)}
.keys{display:grid;grid-template-columns:repeat(3,84px);gap:12px;justify-content:center}
.keys button{height:68px;border-radius:20px;background:var(--well);box-shadow:0 4px 0 var(--edge);font-size:30px;font-weight:600;display:grid;place-items:center;text-align:center}
.keys button:active{transform:translateY(3px);box-shadow:0 1px 0 var(--edge)}
.err{color:#c62f1d;font-weight:600;font-size:18px;min-height:24px}:host(.night) .err{color:#ff9d8d}

/* grown-ups */
.gu{padding:18px 18px 22px;font-size:17px}
.gu h2{font-size:23px;font-weight:700;padding-right:56px}
.gtabs{display:flex;gap:6px;overflow-x:auto;margin:12px -4px 14px;padding:4px;scrollbar-width:none}
.gtabs button{flex:none;height:44px;padding:0 16px;border-radius:99px;font-size:17px;font-weight:600;color:var(--soft);background:var(--well);display:flex;gap:7px;align-items:center}
.gtabs button[aria-selected=true]{background:var(--ink);color:var(--card)}
.gu .sec{font-size:18px;font-weight:600;margin:18px 2px 8px}
.li{display:flex;align-items:center;gap:11px;background:var(--well);border-radius:16px;padding:9px 11px;margin-bottom:8px;min-height:58px;width:100%}
.li .em{font-size:28px;width:36px;text-align:center;flex:none}
.li .lt{flex:1;min-width:0;font-weight:600;line-height:1.2;overflow-wrap:anywhere}
.li .yn{display:flex;gap:8px;margin-left:auto}.li.q{flex-wrap:wrap}.li.q .lt{flex:1 1 190px}
.li small{display:block;font-weight:500;color:var(--soft);font-size:15px}
.li.away{opacity:.62}
.li.pr{color:inherit;text-decoration:none}.li.pr .mw{width:64px;height:54px;flex:none}.li.pr>svg{width:26px;height:26px;flex:none;color:var(--soft)}
.li .pay{font-size:18px}.li .pay .st{font-size:21px}
.sb{width:44px;height:44px;border-radius:13px;display:grid;place-items:center;font-size:21px;background:var(--card);flex:none;color:var(--ink)}
.sb:disabled{opacity:.25}
.sb.y{width:auto;padding:0 16px;font-size:17px;font-weight:600;background:var(--go);color:var(--goi)}
.sb.t{width:auto;padding:0 14px;font-size:16px;font-weight:600}
.day{font-size:16px;font-weight:600;color:var(--soft);margin:14px 2px 7px}
.wrap{display:flex;flex-wrap:wrap;gap:8px}
.wrap .chip{font-size:16.5px;padding:7px 14px;min-height:42px;box-shadow:none}
.step{display:flex;align-items:center;gap:12px;font-size:24px;font-weight:700}
.step .st{font-size:28px}
.step span{display:flex;align-items:center;gap:4px;min-width:64px;justify-content:center}
.f{display:grid;gap:7px;margin-bottom:15px}
.f>label,.f>span{font-size:16px;font-weight:600;color:var(--soft)}
.emos{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:4px;max-height:156px;overflow:auto;background:var(--well);border-radius:16px;padding:7px}
.emos button{height:44px;border-radius:12px;font-size:26px;text-align:center}.emos button[aria-pressed=true]{background:var(--go)}
.sw{display:flex;align-items:center;gap:12px;font-weight:600;min-height:48px;width:100%;line-height:1.2}
.sw i{flex:none;width:54px;height:32px;border-radius:99px;background:var(--line);position:relative}
:host(.night) .sw i{background:#141c42}
.sw i:after{content:"";position:absolute;left:4px;top:4px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .15s}
.sw[aria-checked=true] i{background:#3fa653}.sw[aria-checked=true] i:after{transform:translateX(22px)}
.sw small{display:block;font-weight:500;color:var(--soft)}
.two{display:grid;gap:0 26px}
.setup{padding:34px 22px;max-width:620px;margin:0 auto;font-size:18px;line-height:1.5}
.setup code{background:var(--well);border-radius:8px;padding:1px 7px;font-size:16px}

@container (min-width:760px){
  .hero{height:336px}
  .bank{left:22px;top:18px;gap:11px}.count{font-size:40px;padding:7px 24px 7px 11px;gap:10px}.count .st{font-size:48px}
  .tools{right:20px;top:18px;gap:11px}.tool{height:56px;min-width:56px;font-size:26px}.tool.wide{padding:0 20px;font-size:21px}.tool.wide span{display:inline}
  .crew .p0{left:33%;width:206px;bottom:6px}.crew .p1{left:16%;width:116px;bottom:44px}.crew .p2{left:52%;width:98px;bottom:74px}.crew .p3{left:3%;width:92px;bottom:20px}.crew .p4{left:85%;width:92px;bottom:58px}
  .bubble{left:33%;bottom:206px;max-width:330px;font-size:20px;padding:12px 18px}.bubble:after{left:88px}
  .nest{right:15%;width:176px;bottom:10px}.nest .egg{width:108px;margin-bottom:-60px}.nest .left{font-size:18px}.nest .hint{font-size:16px;top:-34px}
  .gift{left:calc(85% - 240px);width:92px;bottom:6px}
  .main{padding:10px 20px 0;gap:18px}
  .tabs{max-width:460px;width:100%;margin:0 auto}
  .jobs{grid-template-columns:repeat(2,minmax(0,1fr))}.jobs .cheer{grid-column:1/-1}
  .rews{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@container (min-width:940px){
  .bank .goal{display:flex}.under{display:none}
  .jobs{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@container (min-width:1240px){
  .hero{height:380px}
  .crew .p0{width:246px;left:34%}.crew .p1{width:138px;left:21%}.crew .p2{width:118px;left:51%}.crew .p3{width:112px;left:10%;bottom:28px}.crew .p4{width:104px;left:87%}
  .bubble{left:34.5%;bottom:244px;font-size:22px;max-width:380px}.bubble:after{left:106px}
  .nest{right:21%;width:214px}.nest .egg{width:132px;margin-bottom:-74px}.nest .left{font-size:20px;padding:5px 15px}.nest .hint{font-size:17px}
  .gift{left:calc(79% - 304px);width:112px}
  .goal{width:330px}
  .main{padding:14px 28px 0;gap:20px}
  .side,.left{gap:22px}
  .rews{grid-template-columns:repeat(3,minmax(0,1fr))}
  .jobs{gap:16px}.panel{padding:14px}.list{gap:12px}
  .shelf{padding:14px 18px 18px}.shelf header{font-size:23px}.shelf div{grid-template-columns:repeat(12,1fr);gap:10px}
  .job{min-height:88px;font-size:23px;border-radius:21px;gap:14px}.job .em{font-size:48px;width:62px}.job small{font-size:17px}
  .pay{font-size:26px}.pay .st{font-size:33px}.stamp{width:62px;margin-top:-31px}
  .panel header{font-size:23px;padding-bottom:12px}
  .rew{min-height:88px;font-size:20px}.rew .em{font-size:44px;width:54px}
}
/* the wall panel: everything at once, with no tabs */
@container (min-width:1560px){
  .main{grid-template-columns:minmax(0,1.72fr) minmax(0,1fr);gap:22px;align-items:start}
  .main[data-tab] .side,.main[data-tab] .left{display:grid}
  .tabs{display:none}
  .rews{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@container (min-width:1560px) and (max-width:1799px){.tag{display:none}.job .em{font-size:42px;width:52px}.job{gap:11px;font-size:22px}.rew{gap:10px;font-size:19px}}
@media (min-width:760px){
  .gu{padding:24px 28px 28px}.two{grid-template-columns:1fr 1fr}
  .dlg{padding:32px 30px 28px}.dlg h2{font-size:32px}.dlg p{font-size:21px}
  .vault{padding:28px 30px 32px}.grid{grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}
}
@media (min-width:900px) and (min-height:620px){
  .side-by{display:grid;grid-template-columns:auto 340px;gap:30px;align-items:center}
  .side-by .tray{margin:0}
}
@media (max-width:899px),(max-height:619px){
  .hatch .vs,.hatch .lines{display:none}.hatch .stats{padding-bottom:16px}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

// ---------- the page ----------
const spot = (el) => { const r = el ? el.getBoundingClientRect() : null; return r && r.width ? { getBoundingClientRect: () => r } : null; };
function go(path) {
  history.pushState(null, "", path);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
}
const EDGE = `<svg class="edge" viewBox="0 0 1200 22" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M0 22V11${"q25-14 50 0t50 0".repeat(12)}V22z"/></svg>`;

class Page extends HTMLElement {
  static getStubConfig() { return { child: "Sam" }; }
  getCardSize() { return 20; }
  setConfig(c) {
    if (!c || !c.child) throw new Error("animal-stars-card needs child: (a name)");
    const cfg = { ...c, prefix: c.prefix || slug(c.child) };
    cfg.egg_first = Math.max(1, int(c.egg_first, 5));
    cfg.egg_every = Math.max(1, int(c.egg_every, 20));
    if (this.st) this.st.stop();
    this.cfg = cfg; talk.engine = c.voice || "";
    this.st = new Store(cfg, (k, before) => this.changed(k, before));
    this.busy = {};
    this.mine = new Set();
    this.hold = null;
    this.build();
    if (this.h) this.st.hass = this.h;
    if (this.isConnected) this.st.start();
  }
  set hass(h) { this.h = talk.hass = h; if (this.st) this.st.hass = h; }
  get hass() { return this.h; }

  connectedCallback() {
    loadFont();
    if (this.st) this.st.start();
    this.touched = Date.now(); if (!navigator.userActivation || navigator.userActivation.hasBeenActive) sound.touched = this.touched;
    this.ticker = setInterval(() => this.idle(), 6500);
    this.fit = () => { const y = this.getBoundingClientRect().top + window.scrollY; this.style.setProperty("--full", `calc(100vh - ${Math.max(0, Math.round(y))}px)`); };
    requestAnimationFrame(this.fit);
    this.away = () => { if (document.hidden) sound.rest(); }; document.addEventListener("visibilitychange", this.away);
    this.changed();
  }
  disconnectedCallback() {
    clearInterval(this.ticker); document.removeEventListener("visibilitychange", this.away); sound.rest();
    if (this.st) this.st.stop();
    [...(this.stack || [])].forEach((d) => d.close());
  }

  build() {
    this.root = this.shadowRoot || this.attachShadow({ mode: "open" });
    this.stack = [];
    const n = esc(this.cfg.child);
    this.root.innerHTML = `<style>${STYLE}</style>
    <div class="w">
      <section class="hero" aria-label="${n}'s stars">${SCENE()}${EDGE}
        <div class="crew"></div><div class="nest"></div><div class="gifts"></div>
        <div class="bubble" role="status"></div>
        <div class="bank"><button class="count" data-a="count"></button><button class="goal" data-a="goal"></button></div>
        <div class="tools">
          <button class="tool wide" data-a="book" aria-label="My animals">${ic("book")}<span>My animals</span></button>
          <button class="tool mute" data-a="mute" aria-label="Sound on or off"></button>
          ${this.cfg.home ? `<button class="tool" data-a="home" aria-label="Back to the house">${ic("home")}</button>` : ""}
          <button class="tool" data-a="grownups" aria-label="Grown-ups">${ic("lock")}<i class="badge" hidden></i></button>
        </div>
      </section>
      <div class="main" data-tab="jobs">
        <button class="goal under" data-a="goal"></button>
        <div class="tabs" role="tablist"></div>
        <div class="left"><div class="jobs"></div><section class="shelf"></section></div>
        <div class="side"><div class="tix"></div><section class="shop"></section><section class="week"></section></div>
      </div>
    </div><div class="fx"></div>`;
    this.sky = this.root.lastElementChild;
    if (!this.wired) {
      this.wired = true;
      this.root.addEventListener("click", (e) => {
        const b = e.target.closest && e.target.closest("[data-a]"); if (!b || b.disabled) return;
        const [a, ...rest] = b.dataset.a.split(":"), f = this["do_" + a];
        if (f) f.call(this, rest.join(":"), b, e);
      });
      this.root.addEventListener("pointerdown", () => { this.touched = sound.touched = Date.now(); sound.ctx(); }, { passive: true });
      // Enter, or Done on a screen keyboard, means "finished typing": on to the button the box belongs to.
      // The short wait is for the wall panel's own keyboard, which holds on to a box it has just typed in.
      this.root.addEventListener("keydown", (e) => {
        sound.touched = Date.now();
        if (e.key !== "Enter" || e.isComposing || e.target.tagName !== "INPUT") return;
        e.preventDefault(); const go = e.target.closest(".tray,.gu").querySelector(".btn.go"); setTimeout(() => go.focus(), 420);
      });
    }
  }
  $(q) { return this.root.querySelector(q); }
  put(q, html) { const el = typeof q === "string" ? this.$(q) : q; if (el && el.was !== html) { el.was = html; el.innerHTML = html; } return el; }

  // Something changed in the house. k is the list that changed and before is how it was.
  changed(k, before) {
    if (k === "log") { if (before) this.news(before); else this.missed(); }
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); });
  }

  draw() {
    const st = this.st; if (!this.root || !st || !st.h) return;
    if (!st.ready && st.missing.length) return this.setup();
    if (this.unbuilt) { this.unbuilt = false; this.build(); }
    this.classList.toggle("night", st.night);
    const hr = new Date().getHours();
    this.$(".crew").classList.toggle("asleep", st.night && (hr >= 20 || hr < 6));
    if (!st.ready) return;
    this.drawCount(); this.drawGoal(); this.drawCrew(); this.drawNest(); this.drawBubble(); this.drawJobs(); this.drawShelf(); this.drawSide();
    const n = st.waiting.length, b = this.$(".badge"); b.hidden = !n; b.textContent = n || "";
    this.put(".mute", ic(sound.off ? "mute" : "sound"));
    if (this.vault) this.drawVault();
  }
  setup() {
    const w = this.$(".w");
    this.put(w, `<div class="setup"><h2>Nearly there</h2><p>This page keeps ${esc(this.cfg.child)}'s stars in Home Assistant, and these are missing:</p><p>${this.st.missing.map((e) => `<code>${esc(e)}</code>`).join("<br>")}</p></div>`);
    this.unbuilt = true;
  }

  drawCount() {
    const v = this.hold != null ? this.hold : this.st.stars;
    this.shown = v;
    const c = this.$(".count"); c.setAttribute("aria-label", plural(v, "star"));
    if (!c.firstChild) c.innerHTML = STAR + "<b></b>";
    c.lastChild.textContent = v;
  }
  drawGoal() {
    const g = this.st.goal, s = this.st.stars - this.st.promised;
    const html = g ? `<span class="em">${esc(g.icon)}</span><span class="gt"><b>${esc(g.name)}</b><span class="bar"><i style="transform:scaleX(${Math.min(1, Math.max(0, s / g.stars))})"></i></span><small>${s >= g.stars ? "You have enough. Tap to swap!" : plural(g.stars - s, "more star") + " to go"}</small></span>`
      : `<span class="em">🎯</span><span class="gt"><b>What are you saving for?</b><small>Pick a reward</small></span>`;
    this.root.querySelectorAll(".goal").forEach((e) => this.put(e, html));
  }
  // The favourite stands in front. The others take turns behind it, a new line-up each day.
  crew() {
    const st = this.st, lead = st.buddy, rest = st.animals.filter((a) => a !== lead), day = Math.floor(Date.now() / 864e5);
    const out = lead ? [lead] : [];
    for (let i = 0; i < Math.min(4, rest.length); i++) out.push(rest[(day + i) % rest.length]);
    return out;
  }
  drawCrew() {
    const hat = this.st.hat;
    this.put(".crew", this.crew().map((a, i) => `<button class="p${i}${BY[a.id].fly ? " fly1" : ""}" data-a="hello:${esc(a.uid)}" aria-label="${esc(a.name)}">${pic(a.id, a.look, { hat })}</button>`).join(""));
    const lead = this.st.buddy; this.style.setProperty("--stamp", lead ? coat(BY[lead.id], lead.look)[1] : "#4da257");
  }
  drawNest() {
    const e = this.st.egg(), r = RARITY[e.next.a.r], fancy = e.next.look || e.next.a.r > 1;
    this.put(".nest", `${fancy ? `<span class="hint" style="background:${e.next.look ? "#d98a00" : r.c}">${gems(e.next.a.r)} ${e.next.look ? LOOKS[e.next.look].n.trim() : r.n} egg</span>` : ""}
      <button data-a="egg" aria-label="${e.ready ? "The egg is ready to hatch" : plural(e.left, "more star") + " until the egg hatches"}"><span class="egg">${eggPic(e.next, e.ready ? 2 : e.part > .66 ? 1 : 0)}</span>${NEST}
      <span class="left${e.ready ? " hot" : ""}">${e.ready ? "Tap me!" : `${e.left} ${STAR} to go`}</span></button>`);
    const p = this.st.presents;
    this.put(".gifts", p.length ? `<button class="gift" data-a="present" aria-label="A present for you">${GIFT}${p.length > 1 ? `<span class="more">${p.length}</span>` : ""}</button>` : "");
  }
  // What the animal at the front says, unless who is another one.
  drawBubble() {
    const st = this.st, name = this.cfg.child, jobs = st.jobsToday(), left = jobs.filter((j) => !j.log).length, e = st.egg(), hr = new Date().getHours();
    let t = this.line;
    if (!t) {
      if (st.presents.length) t = "Look, a present for you!";
      else if (e.ready) t = st.animals.length ? "The egg is wobbling. Tap it!" : "Your first egg is ready. Tap it!";
      else if (!st.animals.length) t = `Hello ${name}! Do some jobs to warm up this egg.`;
      else if (jobs.length && !left) t = st.waiting.some((l) => l.state === "wait") ? "All done! Now find a grown-up." : `Every job done today. Well done, ${name}!`;
      else t = `${hr < 12 ? "Good morning" : hr < 17 ? "Hello" : "Good evening"}, ${name}! ${left ? plural(left, "job") + " to go." : ""}`;
    }
    const b = this.$(".bubble"); if (b.textContent !== t) { b.textContent = t; pop(b); }
  }
  speak(text, ms = 7000, who = this.st.buddy && BY[this.st.buddy.id]) {
    this.line = text; this.drawBubble(); say(text, who);
    clearTimeout(this.hush); this.hush = setTimeout(() => { this.line = null; this.changed(); }, ms);
  }

  drawJobs() {
    const all = this.st.jobsToday(), hr = new Date().getHours(), now = hr < 12 ? "morning" : hr >= 17 ? "evening" : "";
    const groups = WHEN.map(([k, n, i]) => ({ k, n, i, jobs: all.filter((j) => j.when === k) })).filter((g) => g.jobs.length);
    const tint = { morning: "am", any: "any", evening: "pm" };
    const done = all.length && all.every((j) => j.log && j.log.state === "done");
    this.$(".jobs").style.setProperty("--n", groups.length || 1);
    this.put(".jobs", (done ? `<div class="cheer">${STAR} You did every job today! ${STAR}</div>` : "") + (groups.map((g) => {
      const n = g.jobs.filter((j) => j.log && j.log.state === "done").length;
      return `<section class="panel" style="--t:var(--${tint[g.k]});--t2:var(--${tint[g.k]}2)"><header>${ic(g.i)}${g.n}${now === g.k && n < g.jobs.length ? `<span class="now">Now</span>` : ""}<span>${n === g.jobs.length ? "All done!" : `${n} of ${g.jobs.length}`}</span></header><div class="list">${g.jobs.map((j) => this.jobTile(j)).join("")}</div></section>`;
    }).join("") || `<div class="none">No jobs today. Grown-ups can add some behind the padlock.</div>`));
    const w = this.st.waiting.length || this.st.tickets.length;
    const tab = this.$(".main").dataset.tab;
    this.put(".tabs", `<button role="tab" data-a="tab:jobs" aria-selected="${tab === "jobs"}">Jobs</button><button role="tab" data-a="tab:rewards" aria-selected="${tab === "rewards"}">Rewards${this.st.tickets.length ? `<i class="dot"></i>` : ""}</button>`);
  }
  jobTile(j) {
    const s = !j.log ? "" : j.log.state === "wait" ? "ask" : "yes";
    return `<button class="job ${s}" data-a="job:${esc(j.uid)}" aria-label="${esc(j.name)}, ${plural(j.stars, "star")}${s === "yes" ? ", done" : s ? ", waiting for a grown-up" : ""}"><span class="em">${esc(j.icon)}</span><span class="jn">${esc(j.name)}${s === "ask" ? "<small>Now ask a grown-up</small>" : ""}</span><span class="pay">${j.stars}${STAR}</span>${s === "yes" ? `<span class="stamp">${PRINT}</span>` : ""}</button>`;
  }
  // The newest arrivals first, then shadows of ones still to come, always filling twelve places.
  drawShelf() {
    const got = [...this.st.animals].reverse().slice(0, 12), have = new Set(this.st.animals.map((a) => a.id)), more = ANIMALS.filter((a) => !have.has(a.id)).slice(0, 12 - got.length);
    this.put(".shelf", `<header data-a="book">My animals<span>${have.size} of ${ANIMALS.length}</span></header><div>${got.map((a) => `<button data-a="card:${esc(a.uid)}" style="--k:${KINDS[BY[a.id].t].c[1]}" aria-label="${esc(a.name)}">${pic(a.id, a.look)}</button>`).join("")}${more.map((s) => `<button class="no" data-a="book" aria-label="Not hatched yet">${pic(s.id)}</button>`).join("")}</div>`);
  }
  drawSide() {
    const st = this.st, have = st.stars - st.promised, goal = st.val("goal");
    this.put(".tix", st.tickets.map((t) => `<button class="tick" data-a="ticket:${esc(t.uid)}"><span class="em">${esc(t.icon)}</span><span>${esc(t.name)}<small>Your ticket. Tap to use it</small></span></button>`).join(""));
    const list = st.rewards.filter((r) => !r.away).sort((a, b) => a.stars - b.stars);
    this.put(".shop", `<div class="awn"></div><header>Reward shop</header>${list.length ? `<div class="rews">${list.map((r) => {
      const asked = st.log.some((l) => l.state === "ask" && l.ref === r.uid), can = !asked && have >= r.stars;
      return `<button class="rew${can ? " can" : ""}${goal === r.uid ? " aim" : ""}" data-a="reward:${esc(r.uid)}"><span class="em">${esc(r.icon)}</span><span class="rt">${esc(r.name)}${can || asked ? "" : `<span class="bar"><i style="transform:scaleX(${Math.max(0, have / r.stars)})"></i></span>`}<small>${asked ? "Now ask a grown-up" : can ? `${r.stars} ${STAR}` : `${Math.max(0, have)} of ${r.stars} ${STAR}`}</small></span>${can ? `<span class="tag">Swap</span>` : ""}</button>`;
    }).join("")}</div>` : `<div class="none">The shop is empty. Grown-ups can fill it behind the padlock.</div>`}`);
    const w = st.week(), top = Math.max(6, ...w.map((d) => d.n)), sum = w.reduce((n, d) => n + d.n, 0);
    this.put(".week", `<h3>My week<span>${sum} ${STAR}</span></h3><div class="days">${w.map((d) => `<div class="${d.today ? "t" : ""}"><b>${d.n || ""}</b><i style="height:${Math.round(d.n / top * 46) + 4}px"></i>${d.today ? "Today" : d.day}</div>`).join("")}</div>`);
  }

  // ---------- little helpers ----------
  layer() { const d = this.top(); return d ? d.querySelector(".fx") : this.sky; }
  toast(text, undo) {
    clearTimeout(this.toasting); if (this.toastEl) this.toastEl.remove();
    const t = this.toastEl = document.createElement("div"); t.className = "toast" + (this.vault ? " high" : ""); t.setAttribute("role", "status");
    t.textContent = text;
    if (undo) { const b = document.createElement("button"); b.dataset.a = "undo:" + undo; b.innerHTML = `${ic("undo")}Oops, undo`; t.append(b); }
    this.layer().after(t);
    move(t, [{ transform: "translate(-50%,30px)", opacity: 0 }, { transform: "translateX(-50%)", opacity: 1 }], 200);
    this.toasting = setTimeout(() => t.remove(), undo ? 6500 : 3600);
  }
  dialog(html, cls = "", closed) {
    if (this.toastEl) this.toastEl.remove();
    const d = document.createElement("dialog"); d.className = cls;
    d.innerHTML = `<div class="body" tabindex="-1" autofocus style="outline:0">${html}</div><div class="fx"></div>`;
    this.root.append(d); this.stack.push(d);
    d.addEventListener("close", () => { this.stack = this.stack.filter((x) => x !== d); d.remove(); if (closed) closed(); });
    d.addEventListener("click", (e) => { if (e.target === d) this.do_close(); });
    d.showModal(); pop(d.firstChild);
    return d;
  }
  top() { return this.stack.filter((d) => d.open).pop(); } // a dialog leaves the stack a moment after it closes
  do_close() { const d = this.top(); if (d) { talk.stop(); d.close(); } }

  // Stars fly to the counter, which counts up as they land.
  async payout(from, n) {
    const start = this.hold != null ? this.hold : this.shown || 0;
    this.hold = start;
    const el = this.$(".count .st");
    await flyStars(this.layer(), from || spot(this.$(".main")), spot(el), n, (i, k) => {
      this.hold = start + Math.round(n * (i + 1) / k); this.drawCount(); hop(el, 7);
      if (i + 1 >= k) { this.hold = null; this.changed(); wobble(this.$(".nest .egg"), 5); }
    });
  }
  party(big) {
    const L = this.layer(), r = L.getBoundingClientRect();
    burst(L, r.width * .5, r.height * .42, big ? 44 : 26, big ? 1.5 : 1);
    if (!this.top()) this.root.querySelectorAll(".crew .an").forEach((a, i) => setTimeout(() => hop(a, 26), i * 90));
  }
  jobSpot(uid) { return spot(this.$(`.job[data-a="job:${CSS.escape(uid)}"] .em`)); }

  // ---------- news from other screens ----------
  news(before) {
    const was = new Map(before.map((l) => [l.uid, l])), now = new Set(this.st.log.map((l) => l.uid));
    for (const l of this.st.log) {
      const o = was.get(l.uid);
      if (o && o.state === "wait" && l.state === "done") this.approved([l]);
      else if (o && o.state === "ask" && l.state === "ticket") this.won(l);
      else if (!o && l.state === "wrapped" && !this.vault) { sound.star(3); this.toast("A present has arrived!"); setTimeout(() => wobble(this.$(".gift .gf")), 60); }
    }
    for (const o of before) if (!now.has(o.uid) && ["wait", "ask"].includes(o.state) && !this.mine.has(o.uid) && !this.vault) this.toast(o.state === "wait" ? "Not quite yet. Have another go!" : "Not right now. Maybe later!");
    this.sawNews();
  }
  // Anything a grown-up said yes to while this screen was off or on another page.
  missed() {
    const seen = memo.get("seen/" + this.cfg.prefix), l = this.st.log.filter((x) => seen && x.ok > seen && (x.kind === "job" && x.state === "done"));
    this.sawNews();
    if (l.length) setTimeout(() => this.isConnected && this.approved(l), 700);
  }
  sawNews() { const m = this.st.log.reduce((t, l) => (l.ok > t ? l.ok : t), memo.get("seen/" + this.cfg.prefix) || "0"); memo.set("seen/" + this.cfg.prefix, m); }
  approved(list) {
    if (this.vault) return;
    const n = list.reduce((s, l) => s + l.stars, 0);
    sound.tada(); this.party();
    this.toast(list.length > 1 ? `${list.length} jobs got a yes! ${n} stars` : `Yes! ${list[0].name}: ${plural(n, "star")}`);
    say("Well done!");
    this.payout(this.jobSpot(list[0].ref), n).then(() => this.wholeDay());
  }
  won(l) {
    if (this.vault) return;
    sound.tada(); this.openTicket(l, true);
  }
  wholeDay() {
    const j = this.st.jobsToday(), t = isoDay();
    if (!j.length || !j.every((x) => x.log && x.log.state === "done") || memo.get("day/" + this.cfg.prefix) === t) return;
    memo.set("day/" + this.cfg.prefix, t);
    setTimeout(() => { sound.rare(); this.party(true); this.speak(`You did every single job today. Well done, ${this.cfg.child}!`, 9000); }, 700);
  }
  idle() {
    this.changed(); // moves on to the new day after midnight, and to the evening group
    if (document.hidden || this.top() || Date.now() - this.touched > 12e4 || this.$(".crew.asleep")) return;
    const all = [...this.root.querySelectorAll(".crew .an")], e = this.st.egg();
    if (e.ready && Math.random() < .6) return wobble(this.$(".nest .egg"));
    if (all.length) hop(all[Math.floor(Math.random() * all.length)], 10);
  }

  // ---------- taps ----------
  do_count(_, el) { sound.star(2); hop(el.querySelector(".st"), 12); this.speak(`You have ${plural(this.st.stars, "star")} to spend.`); }
  do_mute() { sound.off = !sound.off; memo.set("mute", sound.off ? "1" : "0"); if (sound.off) sound.rest(); else sound.star(3); this.draw(); }
  do_home() { go(this.cfg.home); }
  do_tab(t) { this.$(".main").dataset.tab = t; sound.tap(); this.drawJobs(); }
  do_goal() {
    const g = this.st.goal; sound.tap();
    if (g) return this.openReward(g);
    this.$(".main").dataset.tab = "rewards"; this.drawJobs();
    this.$(".shop").scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "nearest" }); this.speak("Tap a reward to start saving for it.");
  }
  do_hello(uid, el) {
    const a = this.st.animals.find((x) => x.uid === uid); if (!a) return;
    const s = BY[a.id], i = this.chat = (this.chat || 0) + 1;
    el.classList.add("awake"); setTimeout(() => el.classList.remove("awake"), 5000);
    sound.voice(s); hop(el.querySelector(".an"), 30);
    this.speak([`I'm ${a.name}! ${s.f}`, `What's ${a.name} best at? ${s.good}`, `${a.name} says hello, ${this.cfg.child}!`][(i - 1) % 3], 7000, s);
  }
  do_erupt() {
    const v = this.$(".volcano"), L = this.layer(), r = v.getBoundingClientRect(), o = L.getBoundingClientRect(); sound.rumble();
    move(v, [0, -3, 3, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 700);
    if (calm()) return;
    for (let i = 0; i < 14; i++) {
      const d = document.createElement("i"); d.className = "cf"; const s = 8 + Math.random() * 14;
      d.style.cssText = `left:${r.left + r.width * .47 - o.left}px;top:${r.top + 8 - o.top}px;width:${s}px;height:${s}px;border-radius:50%;background:${["#ff7a3c", "#ffd04a", "#ff5a2c"][i % 3]}`;
      L.append(d); const dx = (Math.random() - .5) * 260, up = 50 + Math.random() * 90;
      d.animate([{ transform: "scale(.3)" }, { transform: `translate(${dx * .6}px,${-up}px)`, offset: .4, easing: "ease-in" }, { transform: `translate(${dx}px,${150 + Math.random() * 60}px)`, opacity: 0 }], { duration: 900 + Math.random() * 500, delay: i * 35, easing: "ease-out", fill: "backwards" }).onfinish = () => d.remove();
    }
  }
  do_egg(_, el) {
    const e = this.st.egg(); if (e.ready) return this.openHatch();
    sound.tap(); wobble(el.querySelector(".egg"), 9); this.speak(`${plural(e.left, "more star")} and I'll hatch!`, 7000, { v: 2 });
  }
  async do_job(uid, el) {
    const j = this.st.jobsToday().find((x) => x.uid === uid); if (!j || this.busy[uid]) return;
    if (j.log && j.log.state === "wait") { sound.tap(); return this.openWaiting(j.log); }
    if (j.log) { sound.tap(); hop(el.querySelector(".stamp svg"), 8); return this.toast("That one is done for today!"); }
    this.busy[uid] = true;
    sound.stamp();
    const from = spot(el.querySelector(".pay")), start = this.hold;
    this.hold = this.hold != null ? this.hold : this.st.stars;
    const r = await this.st.ask("claim", { id: uid });
    delete this.busy[uid];
    if (!r.ok) { this.hold = start; this.draw(); sound.no(); shake(this.$(`.job[data-a="job:${CSS.escape(uid)}"]`)); return this.toast(r.message); }
    if (r.state === "wait") { this.hold = start; this.draw(); this.toast("Great! Now ask a grown-up.", r.key); return say("Great! Now ask a grown-up."); }
    this.toast(["Well done!", "Star work!", "You did it!", "Brilliant!"][Math.floor(Math.random() * 4)], r.key); say("Well done!");
    const lead = this.$(".crew .p0 .an"); if (lead) hop(lead, 30);
    await this.payout(from, j.stars); this.wholeDay();
  }
  async do_undo(key) {
    if (this.toastEl) this.toastEl.remove();
    const l = this.st.log.find((x) => x.key === key); if (l) this.mine.add(l.uid);
    const r = await this.st.ask("fix", { id: key }); sound.tap(); this.toast(r.ok ? "Taken back" : r.message);
  }
  do_reward(uid) { const r = this.st.rewards.find((x) => x.uid === uid); if (!r) return; sound.tap(); const l = this.st.log.find((x) => x.state === "ask" && x.ref === uid); if (l) this.openWaiting(l); else this.openReward(r); }
  do_ticket(uid) { const l = this.st.log.find((x) => x.uid === uid); if (l) { sound.tap(); this.openTicket(l); } }
  do_present() { const l = this.st.presents[0]; if (l) this.openPresent(l); }
  do_book() { sound.tap(); this.openBook(); }
}

// ---------- the things that pop up ----------
const closeX = `<button class="x" data-a="close" aria-label="Close">${ic("x")}</button>`;

function animalCard(a) {
  const s = BY[a.id], k = KINDS[s.t], foe = beatenBy(s.t), rare = a.look ? 4 : s.r;
  return `<article class="acard r${rare}" style="--k:${k.c[0]};--k2:${k.c[1]};--k3:${k.c[2]}"><div class="in">
    <div class="ah"><b>${esc(a.name)}</b><em>${k.n}</em>${kindDot(s.t)}</div>
    <div class="win${s.fly ? " flys" : ""}">${pic(a.id, a.look)}</div>
    <div class="meta"><span>${esc(animalName(s, a.look))}</span><span class="rar" style="background:${RARITY[s.r].c}">${gems(s.r)}${RARITY[s.r].n}</span></div>
    <div class="stats">${SKILLS.map(([n, c], i) => `<div><span>${n}</span><span class="tr"><i style="width:${s.s[i] * 10}%;background:${c}"></i></span><span>${s.s[i]}</span></div>`).join("")}</div>
    <div class="vs"><div>${kindDot(k.beats)}<span><b>Beats ${KINDS[k.beats].n}</b>${k.why}</span></div><div>${kindDot(foe)}<span><b>Careful of ${KINDS[foe].n}</b>${KINDS[foe].why}</span></div></div>
    <div class="lines"><p><b>Best at:</b> ${s.good}</p><p><b>Not so good at:</b> ${s.bad}</p></div>
  </div></article>`;
}

Object.assign(Page.prototype, {
  // Ask the engine to do something only a grown-up may. If this login isn't a grown-up's,
  // the keypad comes up and the answer waits for a PIN.
  async grown(op, data = {}) {
    const r = await this.st.ask(op, this.pin ? { ...data, pin: this.pin } : data);
    return r.need_pin ? this.keypad((pin) => this.st.ask(op, { ...data, pin })) : r;
  },
  keypad(attempt) {
    return new Promise((done) => {
      let pin = "", busy = false, out = { ok: false, cancelled: true };
      const d = this.dialog(`<div class="dlg">${closeX}<h2>Grown-ups only</h2><p>Your 4-digit PIN</p><div class="dots">${"<i></i>".repeat(4)}</div><div class="err" role="alert"></div>
        <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}</button>`).join("")}<span></span><button data-k="0">0</button><button data-k="x" aria-label="Rub out">${ic("del")}</button></div></div>`, "", () => done(out));
      const dots = () => d.querySelectorAll(".dots i").forEach((i, n) => i.classList.toggle("f", n < pin.length));
      const press = async (k) => {
        if (busy) return;
        sound.tap();
        pin = k === "x" ? pin.slice(0, -1) : (pin + k).slice(0, 4);
        d.querySelector(".err").textContent = ""; dots();
        if (pin.length < 4) return;
        busy = true;
        const r = await attempt(pin);
        if (r.need_pin) { pin = ""; dots(); shake(d.querySelector(".dots")); d.querySelector(".err").textContent = r.message; busy = false; return; }
        out = { ...r, pin }; d.close();
      };
      d.addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) press(b.dataset.k); });
      d.addEventListener("keydown", (e) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("x"); });
    });
  },

  // ---------- a job or a reward that needs a grown-up's yes ----------
  openWaiting(l) {
    const job = l.state === "wait";
    this.dialog(`<div class="dlg">${closeX}<div class="disc em">${esc(l.icon)}</div><h2>${esc(l.name)}</h2><p>${job ? "Grown-ups: did it happen?" : "Grown-ups: is that OK?"}</p><div class="cost">${job ? "+" : ""}${l.stars} ${STAR}</div>
      <div class="btns two"><button class="btn" data-a="answer:no:${esc(l.uid)}">${job ? "Not yet" : "Not now"}</button><button class="btn go" data-a="answer:yes:${esc(l.uid)}">${ic("ok")}Yes</button></div>
      <button class="btn slim" data-a="takeback:${esc(l.uid)}">${ic("undo")}${job ? "I haven't done it yet" : "I changed my mind"}</button></div>`);
  },
  async do_answer(arg, el) {
    const yes = arg.startsWith("yes:"), uid = arg.replace(/^(yes|no):/, ""), d = this.top();
    if (this.busy[uid]) return; this.busy[uid] = true;
    if (!yes) this.mine.add(uid);
    // The keypad may be needed first, so the question is closed only once it is answered.
    const own = this.vault ? null : d;
    const wasVault = this.vault; if (own && yes) this.answering = own;
    const r = await this.grown("answer", { id: uid, approve: yes });
    delete this.busy[uid];
    if (r.cancelled) return;
    if (own && own.open) own.close();
    if (!r.ok) return this.toast(r.message);
    if (!yes && !wasVault) this.toast("OK, not this time");
  },
  async do_takeback(uid) {
    this.mine.add(uid); const d = this.top(); const r = await this.st.ask("fix", { id: uid }); if (d && d.open) d.close(); this.toast(r.ok ? "OK, taken back" : r.message);
  },

  // ---------- rewards ----------
  openReward(r) {
    const have = this.st.stars - this.st.promised, can = have >= r.stars, aim = this.st.val("goal") === r.uid;
    this.dialog(`<div class="dlg">${closeX}<div class="disc em">${esc(r.icon)}</div><h2>${esc(r.name)}</h2><div class="cost">${r.stars} ${STAR}</div>
      <p>${can ? `You have ${have}. Would you like to swap ${r.stars === 1 ? "one" : "them"}?` : `You have ${have}. ${plural(r.stars - have, "more star")} to go!`}</p>
      <div class="btns">${can ? `<button class="btn go" data-a="redeem:${esc(r.uid)}">Swap ${r.stars} ${STAR}</button>` : ""}<button class="btn${can || aim ? "" : " go"}" data-a="aim:${esc(aim ? "" : r.uid)}">${aim ? "Stop saving for this" : "Save up for this"}</button></div></div>`);
  },
  async do_aim(uid) { this.do_close(); sound.star(uid ? 3 : 0); await this.st.text("goal", uid); this.toast(uid ? "You're saving up for that now" : "OK"); },
  async do_redeem(uid, el) {
    const r = this.st.rewards.find((x) => x.uid === uid); if (!r || this.busy[uid]) return;
    this.busy[uid] = true; el.disabled = true;
    const a = await this.st.ask("redeem", { id: uid });
    delete this.busy[uid]; this.do_close();
    if (!a.ok) { sound.no(); return this.toast(a.message); }
    if (a.state === "ask") { sound.star(3); this.toast("Now ask a grown-up to say yes"); return say("Now ask a grown-up to say yes."); }
    sound.tada(); this.openTicket({ key: a.key, name: r.name, icon: r.icon, stars: r.stars }, true);
  },
  ticketHtml: (l) => `<div class="bigtick"><small>One ticket for</small><span class="em">${esc(l.icon)}</span>${esc(l.name)}</div>`,
  openTicket(l, fresh) {
    const d = this.dialog(`<div class="dlg">${closeX}<h2>${fresh ? "You got it!" : "Your ticket"}</h2><div class="tear">${this.ticketHtml(l)}</div><p>When it's time, show this to a grown-up and tear it.</p>
      <div class="btns two"><button class="btn" data-a="close">Keep it</button><button class="btn go" data-a="tear:${esc(l.uid || l.key)}">Tear it</button></div></div>`);
    if (fresh) { move(d.querySelector(".tear"), [{ transform: "translateY(-60px) rotate(-8deg) scale(.5)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 520, easing: "cubic-bezier(.2,1.6,.4,1)" }); this.party(); }
  },
  async do_tear(id, el) {
    if (this.busy.tear) return; this.busy.tear = true; el.disabled = true;
    const d = this.top(), t = d.querySelector(".tear"), one = t.innerHTML, r = await this.st.ask("use", { id });
    if (!r.ok) { this.busy.tear = false; d.close(); return this.toast(r.message); }
    sound.rip();
    if (!calm()) {
      const zig = Array.from({ length: 11 }, (_, i) => [50 + (i % 2 ? 2.5 : -2.5), i * 10]);
      const pts = zig.map(([x, y]) => `${x}% ${y}%`).join(",");
      t.style.height = t.offsetHeight + "px";
      t.innerHTML = `<div class="half" style="clip-path:polygon(0 0,${pts},0 100%)">${one}</div><div class="half" style="clip-path:polygon(100% 0,${pts},100% 100%)">${one}</div>`;
      const [a, b] = t.children, o = { duration: 800, easing: "cubic-bezier(.3,0,.6,1)", fill: "forwards" };
      a.animate([{ transform: "none" }, { transform: "translate(-26px,0) rotate(-6deg)", offset: .35 }, { transform: "translate(-120px,240px) rotate(-26deg)", opacity: 0 }], o);
      await b.animate([{ transform: "none" }, { transform: "translate(26px,0) rotate(6deg)", offset: .35 }, { transform: "translate(120px,240px) rotate(26deg)", opacity: 0 }], o).finished;
    }
    this.busy.tear = false; sound.tada(); if (d.open) d.close(); this.party(); this.toast("Enjoy it!"); say("Enjoy it!");
  },

  // ---------- a present ----------
  openPresent(l) {
    sound.tap();
    this.dialog(`<div class="say">A present for you!</div><button class="present" data-a="unwrap:${esc(l.uid)}" aria-label="Open the present">${GIFT}</button><div class="say">Tap to open</div>`, "clear");
    wobble(this.top().querySelector(".gf"));
  },
  async do_unwrap(uid, el) {
    if (this.busy[uid]) return; this.busy[uid] = true;
    const l = this.st.log.find((x) => x.uid === uid), d = this.top();
    this.hold = this.hold != null ? this.hold : this.st.stars;
    const r = await this.st.ask("open", { id: uid }); delete this.busy[uid];
    if (!r.ok || !l) { this.hold = null; d.close(); return this.toast(r.message || "Already opened"); }
    sound.rare();
    const lid = el.querySelector(".lid"); if (lid && !calm()) lid.animate([{ transform: "none" }, { transform: "translate(40px,-150px) rotate(50deg)", opacity: 0 }], { duration: 600, easing: "ease-out", fill: "forwards" });
    this.party(true);
    await wait(420); if (!d.open) { this.hold = null; return this.draw(); }
    d.querySelector(".body").innerHTML = `<div class="dlg" style="background:var(--card);color:var(--ink);border-radius:30px"><div class="cost" style="font-size:48px">+${l.stars} ${STAR}</div><h2>${esc(l.name)}</h2>${l.by ? `<p>From ${esc(l.by)}</p>` : ""}<div class="btns"><button class="btn go" data-a="thanks:${l.stars}">Thank you!</button></div></div>`;
    pop(d.querySelector(".dlg")); say(`${plural(l.stars, "star")}! ${l.name}`);
    d.addEventListener("close", () => { if (this.hold != null) this.payout(null, l.stars); }, { once: true });
  },
  do_thanks() { this.do_close(); },

  // ---------- an egg hatches ----------
  openHatch() {
    const e = this.st.egg(); if (!e.ready || this.egging) return;
    this.egging = { ...e, taps: 0 };
    sound.star(1);
    this.dialog(`<div class="hatch"><div class="say">Tap the egg!</div><button class="eggbox" data-a="crack" aria-label="Tap the egg">${eggPic(e.next, 0)}</button></div>`, "clear", () => { this.egging = null; });
    wobble(this.top().querySelector(".eggbox"));
  },
  async do_crack(_, el) {
    const g = this.egging; if (!g || g.taps >= 3) return;
    g.taps++; sound.crack(); el.innerHTML = eggPic(g.next, g.taps); wobble(el, 6 + g.taps * 4);
    const L = this.layer(), r = el.getBoundingClientRect(), o = L.getBoundingClientRect(); burst(L, r.left + r.width / 2 - o.left, r.top + r.height * .45 - o.top, 5 + g.taps * 3, .45);
    if (g.taps < 3) return;
    const d = this.top(), s = g.next.a, kid = { id: s.id, look: g.next.look, n: g.n, name: s.names[0] };
    const [res] = await Promise.all([this.st.ask("hatch", { note: kid.name, animal: { species: s.id, look: g.next.look, n: g.n } }), wait(560)]);
    if (!res.ok) { d.close(); return this.toast(res.gone ? "Somebody hatched it already!" : res.message); }
    g.kid = kid; const k = KINDS[s.t], top = g.next.look || s.r > 2;
    (top ? sound.rare : sound.tada).call(sound); setTimeout(() => sound.voice(s), top ? 900 : 550);
    d.querySelector(".hatch").innerHTML = `<div class="say">${g.next.look ? `A ${LOOKS[g.next.look].n.trim().toLowerCase()} one!` : s.r > 2 ? `Wow, ${s.r === 4 ? "a legendary" : "a rare"} animal!` : "It's hatching!"}</div>
      <div class="side-by"><div class="flip"><div class="back" style="--k:${k.c[0]};--k2:${k.c[1]}"><div>${kindIcon(s.t)}</div></div></div><div class="tray" style="visibility:hidden"></div></div>`;
    const f = d.querySelector(".flip"), back = f.firstChild;
    this.party(true);
    if (!calm()) { await back.animate([{ transform: "scale(.2) rotate(-14deg)", opacity: 0 }, { transform: "scale(1.04)", opacity: 1, offset: .7 }, { transform: "none" }], { duration: 480, easing: "ease-out" }).finished; await wait(260); await back.animate([{ transform: "rotateY(0)" }, { transform: "rotateY(90deg)" }], { duration: 210, easing: "ease-in" }).finished; }
    f.innerHTML = animalCard(kid);
    if (!calm()) f.firstElementChild.animate([{ transform: "rotateY(-90deg)" }, { transform: "rotateY(0)" }], { duration: 260, easing: "ease-out" });
    say(`It's a ${animalName(s, g.next.look)}! What shall we call it?`);
    this.nameTray(kid, d.querySelector(".tray"));
  },
  nameTray(kid, tray) {
    const s = BY[kid.id]; tray.style.visibility = ""; tray.className = "tray";
    tray.innerHTML = `<div class="say">What's its name?</div><div class="names">${s.names.map((n) => `<button class="chip" data-a="name:${esc(n)}" aria-pressed="${n === kid.name}">${esc(n)}</button>`).join("")}<button class="chip" data-a="own">${ic("pen")}My own</button></div><div class="own" hidden><input type="text" maxlength="24" aria-label="Its name" placeholder="Type a name"></div><button class="btn go" data-a="named"><span>Hello, <b>${esc(kid.name)}</b>!</span></button>`;
    pop(tray);
    tray.querySelector("input").addEventListener("input", (e) => this.do_name(e.target.value.trim() || s.names[0], null));
  },
  do_name(n, el) {
    const g = this.egging; if (!g || !g.kid) return; g.kid.name = n;
    const d = this.top(); d.querySelector(".ah b").textContent = n; d.querySelector(".btn.go b").textContent = n;
    d.querySelectorAll(".names [data-a^='name:']").forEach((b) => b.setAttribute("aria-pressed", b === el));
    if (el) { sound.tap(); d.querySelector(".own").hidden = true; }
  },
  do_own() { const o = this.top().querySelector(".own"); o.hidden = false; o.firstChild.value = ""; o.firstChild.focus(); },
  async do_named() {
    const k = this.egging && this.egging.kid; this.do_close(); if (!k) return;
    for (let i = 0; i < 20 && !this.st.animals.some((a) => a.n === k.n); i++) await wait(150);
    const a = this.st.animals.find((x) => x.n === k.n); if (!a) return;
    if (a.name !== k.name) await this.st.save("animals", { item: a.uid, rename: k.name });
    sound.voice(BY[k.id]); this.speak(`Hello, I'm ${k.name}! ${BY[k.id].f}`, 9000, BY[k.id]);
    const el = this.$(`.crew [data-a="hello:${CSS.escape(a.uid)}"] .an`); if (el) hop(el, 34);
  },

  // ---------- the collection ----------
  bookHtml() {
    const st = this.st, have = new Map(st.animals.map((a) => [a.id + a.look, a])), lead = st.buddy;
    const page = (list, look) => list.map((s) => {
      const a = have.get(s.id + look), k = KINDS[s.t], r = RARITY[s.r];
      if (!a) return `<div class="mini no" style="--rc:${r.c}"><span class="mi"><span class="mw">${pic(s.id, look)}</span><b>?</b><small>${r.n}</small>${gems(s.r)}</span></div>`;
      return `<button class="mini r${look ? 4 : s.r}" data-a="card:${esc(a.uid)}" style="--k:${k.c[0]};--k2:${k.c[1]};--rc:${r.c}">${a === lead ? `<span class="front">In front</span>` : ""}${kindDot(s.t)}<span class="mi"><span class="mw">${pic(s.id, look)}</span><b>${esc(a.name)}</b><small>${esc(animalName(s, look))}</small>${gems(s.r)}</span></button>`;
    }).join("");
    const block = (title, list, look) => `<h3>${title}<span>${list.filter((s) => have.has(s.id + look)).length} of ${list.length}</span></h3><div class="grid">${page(list, look)}</div>`;
    // The golden and moonlight sets stay a surprise until the first one hatches.
    const extra = [1, 2].filter((l) => st.animals.some((a) => a.look === l));
    return `<div class="vault">${closeX}<h2>My animals</h2><p>${st.animals.length ? "Tap one to see its card." : "Hatch your first egg to start your collection."}</p>
      <div class="kinds">${Object.keys(KINDS).map((k) => `<span>${kindDot(k)}${KINDS[k].n} beats ${KINDS[KINDS[k].beats].n}</span>`).join("")}</div>
      ${extra.reverse().map((l) => block(LOOKS[l].n.trim(), ANIMALS, l)).join("")}${SETS.map(([id, n]) => block(n, ANIMALS.filter((a) => a.set === id), 0)).join("")}</div>`;
  },
  openBook() { this.bookDlg = this.dialog(this.bookHtml(), "big", () => { this.bookDlg = null; }); },
  redrawBook() { if (this.bookDlg) { const y = this.bookDlg.scrollTop; this.bookDlg.querySelector(".body").innerHTML = this.bookHtml(); this.bookDlg.scrollTop = y; } },
  do_card(uid) {
    const a = this.st.animals.find((x) => x.uid === uid); if (!a) return;
    const lead = this.st.buddy === a;
    sound.voice(BY[a.id]);
    const d = this.dialog(`<div class="side-by"><div class="flip">${animalCard(a)}</div><div class="tray"><button class="btn go" data-a="chat:${esc(uid)}">${ic("sound")}Tell me about you</button>${lead ? "" : `<button class="btn" data-a="front:${esc(uid)}">Stand in front</button>`}<button class="btn" data-a="rename:${esc(uid)}">${ic("pen")}Change its name</button><button class="btn" data-a="close">Back</button></div></div>`, "clear");
    if (!calm()) d.querySelector(".acard").animate([{ transform: "rotateY(-80deg)" }, { transform: "none" }], { duration: 260, easing: "ease-out" });
  },
  do_chat(uid) {
    const a = this.st.animals.find((x) => x.uid === uid), s = a && BY[a.id]; if (!a) return;
    sound.voice(s); hop(this.top().querySelector(".win .an"), 22); this.toast(s.f); say(`I'm ${a.name}. ${s.f}`, s);
  },
  async do_front(uid) { sound.star(3); this.do_close(); await this.st.text("buddy", uid); this.toast("Off to the front!"); setTimeout(() => this.redrawBook(), 200); },
  do_rename(uid) {
    const a = this.st.animals.find((x) => x.uid === uid); if (!a) return;
    const tray = this.top().querySelector(".tray");
    tray.innerHTML = `<div class="say">A new name</div><div class="names">${BY[a.id].names.map((n) => `<button class="chip" data-a="setname:${esc(uid)}:${esc(n)}" aria-pressed="${n === a.name}">${esc(n)}</button>`).join("")}</div><input type="text" maxlength="24" aria-label="Its name" placeholder="Or type one"><button class="btn go" data-a="setname:${esc(uid)}:">Save</button>`;
  },
  async do_setname(arg) {
    const [uid, n] = [arg.slice(0, arg.indexOf(":")), arg.slice(arg.indexOf(":") + 1)], typed = this.top().querySelector("input").value.trim(), name = n || typed;
    this.do_close(); if (!name) return;
    await this.st.save("animals", { item: uid, rename: name }); sound.star(3); this.toast(`Hello, ${name}!`); setTimeout(() => this.redrawBook(), 250);
  },
});

// ---------- behind the padlock ----------
const sw = (act, on, title, sub) => `<button class="sw" role="switch" aria-checked="${!!on}" data-a="${act}"><i></i><span>${title}${sub ? `<small>${sub}</small>` : ""}</span></button>`;
const stepper = (act, n) => `<div class="step"><button class="sb" data-a="${act}:-1" aria-label="Fewer">${ic("minus")}</button><span>${n}${STAR}</span><button class="sb" data-a="${act}:1" aria-label="More">${ic("plus")}</button></div>`;

Object.assign(Page.prototype, {
  async do_grownups() {
    sound.tap(); if (this.vault) return;
    const r = await this.grown("who"); if (!r.ok || this.vault) return r.cancelled || r.ok ? null : this.toast(r.message);
    this.pin = r.pin || "";
    this.vault = { tab: "answer", who: r.who, give: { n: 1, why: GIFT_IDEAS[0] }, edit: null };
    this.vaultDlg = this.dialog("", "big", () => { this.vault = null; this.vaultDlg = null; this.pin = ""; clearInterval(this.locker); this.changed(); });
    // Locks itself again if it is left open.
    this.locker = setInterval(() => { if (Date.now() - this.touched > 12e4 && this.vaultDlg) [...this.stack].forEach((d) => d.close()); }, 5000);
    this.drawVault(true);
  },
  drawVault(force) {
    const v = this.vault, d = this.vaultDlg; if (!v || !d) return;
    if (v.edit && !force) return; // don't redraw under somebody's typing
    const typing = this.root.activeElement; if (!force && typing && typing.tagName === "INPUT") return;
    const y = d.scrollTop, x = (d.querySelector(".gtabs") || {}).scrollLeft || 0;
    d.querySelector(".body").innerHTML = `<div class="gu">${closeX}${v.edit ? this.editHtml() : this.vaultHtml()}</div>`;
    if (!v.edit && d.querySelector(".gtabs")) d.querySelector(".gtabs").scrollLeft = x;
    d.scrollTop = v.edit || v.top ? 0 : y; v.top = false;
  },
  vaultHtml() {
    const v = this.vault, st = this.st, n = st.waiting.length;
    const tabs = [["answer", "To answer", n], ["jobs", "Jobs"], ["rewards", "Rewards"], ["diary", "Diary"], ["more", "More"]];
    return `<h2>${v.who ? `Hello, ${esc(v.who)}` : "Grown-ups"}</h2><div class="gtabs" role="tablist">${tabs.map(([k, t, b]) => `<button role="tab" data-a="vtab:${k}" aria-selected="${v.tab === k}">${t}${b ? ` <b>${b}</b>` : ""}</button>`).join("")}</div>${this["tab_" + v.tab]()}`;
  },
  do_vtab(k) { sound.tap(); this.vault.tab = k; this.vault.sure = 0; this.vault.top = true; this.drawVault(true); },

  tab_answer() {
    const st = this.st, g = this.vault.give, name = esc(this.cfg.child);
    return `${st.waiting.length ? st.waiting.map((l) => `<div class="li q"><span class="em">${esc(l.icon)}</span><span class="lt">${esc(l.name)}<small>${l.state === "wait" ? `Says it's done, ${clock(l.at)}. +${l.stars}` : `Would like this for ${plural(l.stars, "star")}`}</small></span><span class="yn"><button class="sb t" data-a="answer:no:${esc(l.uid)}">${l.state === "wait" ? "Not yet" : "Not now"}</button><button class="sb y" data-a="answer:yes:${esc(l.uid)}">Yes</button></span></div>`).join("") : `<div class="none">Nothing to answer. Jobs and rewards that need a yes show up here, and on your phones.</div>`}
      <div class="sec">Give ${name} some stars</div><p style="color:var(--soft);margin-bottom:10px">They arrive as a present to unwrap.</p>
      <div class="wrap" style="margin-bottom:12px">${GIFT_IDEAS.map((w) => `<button class="chip" data-a="why:${esc(w)}" aria-pressed="${g.why === w}">${esc(w)}</button>`).join("")}</div>
      <input type="text" maxlength="60" data-f="why" aria-label="What it is for" placeholder="Or something else" value="${GIFT_IDEAS.includes(g.why) ? "" : esc(g.why)}">
      <div class="row" style="margin-top:12px;flex-wrap:wrap">${stepper("given", g.n)}<button class="btn go slim" data-a="give" style="flex:1;min-width:170px">Wrap it up</button></div>`;
  },
  do_why(w) { this.vault.give.why = w; this.drawVault(true); },
  do_given(d) { const g = this.vault.give; this.readWhy(); g.n = Math.max(1, Math.min(50, g.n + int(d))); sound.tap(); this.drawVault(true); },
  readWhy() { const i = this.vaultDlg.querySelector("[data-f=why]"); if (i && i.value.trim()) this.vault.give.why = i.value.trim(); },
  async do_give(_, el) {
    this.readWhy(); const g = this.vault.give; el.disabled = true;
    const r = await this.grown("give", { stars: g.n, note: g.why }); if (r.cancelled) return void (el.disabled = false);
    if (r.ok) { g.n = 1; g.why = GIFT_IDEAS[0]; sound.star(3); } this.toast(r.ok ? "Wrapped and waiting" : r.message); this.drawVault(true);
  },

  // Jobs and rewards share a list and an editor.
  listTab(k, ideas, group) {
    const all = this.st[k], on = all.filter((x) => !x.away), off = all.filter((x) => x.away), have = new Set(all.map((x) => x.name.toLowerCase()));
    const line = (x, list) => { const i = list.indexOf(x); return `<div class="li${x.away ? " away" : ""}"><span class="em">${esc(x.icon)}</span><button class="lt" data-a="edit:${k}:${esc(x.uid)}">${esc(x.name)}<small>${[plural(x.stars, "star"), x.days ? x.days.map((d) => DAYS[d]).join(" ") : "", x.check ? "needs a yes" : "", x.once ? "one-off" : ""].filter(Boolean).join(" · ")}</small></button>${x.away ? `<button class="sb t" data-a="back:${k}:${esc(x.uid)}">Bring back</button>` : `${k === "jobs" ? `<button class="sb" data-a="shift:${k}:up:${esc(x.uid)}" ${i ? "" : "disabled"} aria-label="Move up">${ic("up")}</button><button class="sb" data-a="shift:${k}:down:${esc(x.uid)}" ${i < list.length - 1 ? "" : "disabled"} aria-label="Move down">${ic("down")}</button>` : ""}<button class="sb" data-a="edit:${k}:${esc(x.uid)}" aria-label="Change">${ic("pen")}</button>`}</div>`; };
    const left = ideas.filter((x) => !have.has(x[1].toLowerCase()));
    return `<button class="btn go slim" data-a="edit:${k}:">${ic("plus")}${k === "jobs" ? "Add a job" : "Add a reward"}</button>
      ${group(on, line)}
      ${off.length ? `<div class="sec">Put away</div>${off.map((x) => line(x, off)).join("")}` : ""}
      ${left.length ? `<div class="sec">Ideas, tap to add</div><div class="wrap">${left.map((x) => `<button class="chip" data-a="idea:${k}:${ideas.indexOf(x)}">${x[0]} ${esc(x[1])} · ${x[2]}</button>`).join("")}</div>` : ""}`;
  },
  tab_jobs() { return this.listTab("jobs", JOB_IDEAS, (on, line) => WHEN.map(([k, n]) => { const l = on.filter((j) => j.when === k); return l.length ? `<div class="sec">${n}</div>${l.map((x) => line(x, l)).join("")}` : ""; }).join("") || `<div class="none">No jobs yet.</div>`); },
  tab_rewards() { return this.listTab("rewards", REW_IDEAS, (on, line) => { const l = [...on].sort((a, b) => a.stars - b.stars); return l.length ? `<div class="sec">In the shop</div>${l.map((x) => line(x, l)).join("")}` : `<div class="none">The shop is empty.</div>`; }); },
  async do_idea(arg) {
    const [k, i] = arg.split(":"), x = (k === "jobs" ? JOB_IDEAS : REW_IDEAS)[i];
    const o = k === "jobs" ? { icon: x[0], stars: x[2], when: x[3], check: x[4], once: x[5] } : { icon: x[0], stars: x[2], check: x[3], once: x[4] };
    await this.write(k, { add: true, item: x[1], description: k === "jobs" ? writeJob(o) : writeReward(o) }); sound.tap(); this.toast("Added");
  },
  async do_back(arg) { const i = arg.indexOf(":"); await this.write(arg.slice(0, i), { item: arg.slice(i + 1), status: "needs_action" }); },
  async do_shift(arg) {
    const [k, way, ...r] = arg.split(":"), uid = r.join(":"), all = this.st[k], me = all.find((x) => x.uid === uid), near = all.filter((x) => !x.away && x.when === me.when), i = near.indexOf(me);
    const rest = all.filter((x) => x !== me), to = near[way === "up" ? i - 1 : i + 1]; if (!to) return;
    const at = rest.indexOf(to), after = way === "up" ? rest[at - 1] : to;
    try { await this.st.move(k, uid, after && after.uid); sound.tap(); } catch (e) { this.toast("That didn't move, please try again"); }
  },
  async write(k, data) { try { await this.st.save(k, data); return true; } catch (e) { console.warn("animal-stars", e); this.toast("That didn't save, please try again"); return false; } },

  do_edit(arg) {
    const i = arg.indexOf(":"), k = arg.slice(0, i), uid = arg.slice(i + 1), x = this.st[k].find((y) => y.uid === uid);
    this.vault.edit = x ? { k, ...x, days: x.days || [0, 1, 2, 3, 4, 5, 6] } : { k, uid: "", name: "", icon: k === "jobs" ? "⭐" : "🎁", stars: k === "jobs" ? 1 : 10, when: "any", days: [0, 1, 2, 3, 4, 5, 6], check: false, once: false };
    sound.tap(); this.drawVault(true);
  },
  editHtml() {
    const e = this.vault.edit, job = e.k === "jobs";
    return `<div class="row"><button class="sb" data-a="editback" aria-label="Back" style="background:var(--well)">${ic("back")}</button><h2>${e.uid ? "Change" : "Add"} ${job ? "a job" : "a reward"}</h2></div><div class="two" style="margin-top:16px"><div>
      <div class="f"><label for="nm">What is it?</label><input type="text" id="nm" data-f="name" maxlength="60" value="${esc(e.name)}" placeholder="${job ? "Brush my teeth" : "Ice cream"}"></div>
      <div class="f"><span>Picture</span><div class="emos">${[...new Set([e.icon, ...EMOJI])].map((m) => `<button class="em" data-a="face:${esc(m)}" aria-pressed="${m === e.icon}">${esc(m)}</button>`).join("")}</div></div></div><div>
      <div class="f"><span>${job ? "How many stars it earns" : "How many stars it costs"}</span>${stepper("worth", e.stars)}</div>
      ${job ? `<div class="f"><span>When</span><div class="wrap">${WHEN.map(([k, n]) => `<button class="chip" data-a="when:${k}" aria-pressed="${e.when === k}">${n}</button>`).join("")}</div></div>
      <div class="f"><span>Days</span><div class="wrap">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button class="chip" data-a="weekday:${d}" aria-pressed="${e.days.includes(d)}">${DAYS[d]}</button>`).join("")}</div></div>` : ""}
      ${sw("flag:check", e.check, "A grown-up says yes first", job ? "You get a push with Yes and Not yet" : "Stars are only spent once you say yes")}
      ${sw("flag:once", e.once, "One-off", job ? "Put away once it's done" : "Leaves the shop once it's won")}</div></div>
      <div class="btns${e.uid ? " two" : ""}" style="margin-top:18px">${e.uid ? `<button class="btn warn" data-a="drop">${e.sure ? "Tap again to delete" : "Delete"}</button>` : ""}<button class="btn go" data-a="savedit">Save</button></div>`;
  },
  readEdit() { const i = this.vaultDlg.querySelector("[data-f=name]"); if (i) this.vault.edit.name = i.value.trim(); },
  redit(f) { this.readEdit(); const box = this.vaultDlg.querySelector(".emos"), y = box ? box.scrollTop : 0, s = this.vaultDlg.scrollTop; f(this.vault.edit); this.drawVault(true); const b = this.vaultDlg.querySelector(".emos"); if (b) b.scrollTop = y; this.vaultDlg.scrollTop = s; sound.tap(); },
  do_editback() { this.vault.edit = null; this.drawVault(true); },
  do_face(m) { this.redit((e) => { e.icon = m; }); },
  do_worth(d) { this.redit((e) => { const big = e.k === "rewards" && e.stars + int(d) >= 20 ? 5 : 1; e.stars = Math.max(1, Math.min(500, e.stars + int(d) * big)); }); },
  do_when(w) { this.redit((e) => { e.when = w; }); },
  do_weekday(d) { this.redit((e) => { d = int(d); e.days = e.days.includes(d) ? e.days.filter((x) => x !== d) : [...e.days, d].sort(); if (!e.days.length) e.days = [d]; }); },
  do_flag(f) { this.redit((e) => { e[f] = !e[f]; }); },
  async do_drop() {
    const e = this.vault.edit; if (!e.sure) return this.redit((x) => { x.sure = true; });
    try { await this.st.remove(e.k, e.uid); this.vault.edit = null; this.toast("Deleted"); this.drawVault(true); } catch (x) { this.toast("That didn't delete, please try again"); }
  },
  async do_savedit() {
    this.readEdit(); const e = this.vault.edit;
    if (!e.name) { const i = this.vaultDlg.querySelector("[data-f=name]"); shake(i); i.focus(); return; }
    const description = e.k === "jobs" ? writeJob(e) : writeReward(e);
    if (await this.write(e.k, e.uid ? { item: e.uid, rename: e.name, description } : { add: true, item: e.name, description })) { this.vault.edit = null; sound.star(3); this.toast("Saved"); this.drawVault(true); }
  },

  tab_diary() {
    const days = {}, today = isoDay(), y = new Date(); y.setDate(y.getDate() - 1);
    for (const l of [...this.st.log].reverse()) (days[l.at.slice(0, 10)] = days[l.at.slice(0, 10)] || []).push(l);
    const said = (l) => ({ wait: "waiting for a yes", ask: "asked for", wrapped: "not opened yet", ticket: "ticket not used yet", used: "ticket used" }[l.state] || (l.kind === "gift" ? "present" : ""));
    return Object.keys(days).slice(0, 21).map((d) => `<div class="day">${d === today ? "Today" : d === isoDay(y) ? "Yesterday" : new Date(d + "T12:00").toLocaleDateString("en-NZ", { weekday: "long", day: "numeric", month: "long" })}</div>${days[d].map((l) => `<div class="li"><span class="em">${esc(l.icon)}</span><span class="lt">${esc(l.name)}<small>${[clock(l.at), said(l), l.by ? (l.kind === "gift" ? "from " : "yes from ") + esc(l.by) : ""].filter(Boolean).join(", ")}</small></span><span class="pay">${l.kind === "reward" ? "−" : "+"}${l.stars}${STAR}</span><button class="sb" data-a="fix:${esc(l.uid)}" aria-label="Undo">${ic("undo")}</button></div>`).join("")}`).join("") || `<div class="none">Nothing yet. Every star, present and reward is written down here.</div>`;
  },
  async do_fix(uid, el) {
    if (this.vault.sure !== uid) { this.vault.sure = uid; el.classList.add("y"); el.textContent = "Undo?"; return; }
    this.mine.add(uid); const r = await this.grown("fix", { id: uid }); if (!r.cancelled) this.toast(r.ok ? "Undone" : r.message); this.vault && (this.vault.sure = 0);
  },

  tab_more() {
    const st = this.st, c = this.cfg, v = this.vault, name = esc(c.child), files = Object.entries(c.prints || {}).filter(([id]) => BY[id]);
    return `<div class="li"><span class="em">⭐</span><span class="lt">${plural(st.stars, "star")} to spend<small>${st.earned} earned altogether, ${plural(st.animals.length, "animal")} hatched</small></span></div>
      <div class="sec">How it works</div><p style="line-height:1.45;color:var(--soft)">Jobs earn stars, and stars are swapped for rewards. The first egg hatches after ${plural(c.egg_first, "star")} and then one every ${c.egg_every}, counted on stars earned, so spending never costs an animal. Stars are never taken away as a punishment. The only way to remove one is to undo a mistake in the diary.</p>
      ${files.length ? `<div class="sec">Animals to 3D print</div>${files.map(([id, url]) => `<a class="li pr" href="${esc(url)}" target="_blank" rel="noopener"><span class="mw">${pic(id, 0)}</span><span class="lt">${esc(BY[id].n)}<small>Opens the file to print. Check it over before it's played with.</small></span>${ic("print")}</a>`).join("")}` : ""}
      <div class="sec">Start fresh</div><p style="line-height:1.45;color:var(--soft);margin-bottom:12px">Clears the stars, the diary and the animals, for when you have finished trying it out. Your jobs and rewards stay.</p>
      <button class="btn warn slim" data-a="reset">${v.sure === "reset" ? `Tap again to clear ${name}'s stars` : "Start fresh"}</button>`;
  },
  async do_reset() {
    if (this.vault.sure !== "reset") { this.vault.sure = "reset"; return this.drawVault(true); }
    const r = await this.grown("reset"); if (r.cancelled) return;
    this.vault.sure = 0; if (r.ok) { memo.set("day/" + this.cfg.prefix, ""); } this.toast(r.ok ? "All clear, ready to start" : r.message); this.drawVault(true);
  },
});

// ---------- the small tile for another page ----------
class Tile extends HTMLElement {
  static getStubConfig() { return { child: "Sam", page: "" }; }
  getCardSize() { return 2; }
  getGridOptions() { return { columns: 12, rows: "auto", min_columns: 6 }; }
  setConfig(c) {
    if (!c || !c.child) throw new Error("animal-stars-tile needs child: (a name)");
    if (this.st) this.st.stop();
    this.cfg = { ...c, prefix: c.prefix || slug(c.child), egg_first: Math.max(1, int(c.egg_first, 5)), egg_every: Math.max(1, int(c.egg_every, 20)) };
    this.st = new Store(this.cfg, () => this.draw());
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.addEventListener("click", () => this.cfg.page && go(this.cfg.page));
      this.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.click(); } });
    }
    if (this.h) this.st.hass = this.h;
    if (this.isConnected) this.st.start();
  }
  set hass(h) { this.h = h; if (this.st) this.st.hass = h; }
  connectedCallback() { loadFont(); if (this.st) this.st.start(); }
  disconnectedCallback() { if (this.st) this.st.stop(); }
  draw() {
    const st = this.st; if (!st.h) return;
    const lead = st.buddy, e = st.egg(), jobs = st.jobsToday(), left = jobs.filter((j) => !j.log).length, n = st.waiting.length, name = esc(this.cfg.child);
    const line = !st.ready ? (st.missing.length ? "Not set up yet" : "") : n ? `${plural(n, "thing")} to say yes to` : st.presents.length ? "A present to open" : e.ready ? "An egg is ready to hatch" : !jobs.length ? "No jobs today" : left ? `${plural(left, "job")} to go today` : "Every job done today";
    const html = `<style>
      :host{display:block;container-type:inline-size}
      ha-card{display:flex;align-items:center;gap:14px;padding:12px 16px;cursor:pointer;position:relative;overflow:hidden;font-family:"Animal Stars",var(--ha-font-family-body,system-ui),sans-serif;height:100%;box-sizing:border-box;color:#21382f;background:linear-gradient(#bfeaf5,#dff3cf 62%,#7ccb76 63%,#5dbb63)}
      .a{width:84px;flex:none;align-self:flex-end;margin-bottom:-4px}.a svg{width:100%;display:block;overflow:visible}.ec{display:none}.e{width:58px;margin:0 13px}
      .t{flex:1;min-width:0;background:#fffdf5;border-radius:16px;padding:8px 14px}.t b{display:block;font-size:18px;font-weight:600;line-height:1.2}.t span{font-size:15px;color:#4f685c}
      .s{display:flex;align-items:center;gap:4px;font-size:26px;font-weight:700;background:#fffdf5;border-radius:99px;padding:5px 13px 5px 8px}.s svg{width:30px;height:30px}
      .b{position:absolute;right:8px;top:6px;min-width:22px;height:22px;border-radius:11px;background:#e5484d;color:#fff;font-size:14px;font-weight:700;display:grid;place-items:center;padding:0 5px;box-sizing:border-box}
      @container (min-width:640px){.t{flex:0 1 auto;padding:8px 24px 8px 18px}.s{margin-left:auto}}
      @container (max-width:370px){ha-card{gap:8px;padding:10px}.a{width:60px}.e{width:42px;margin:0 9px}.t{padding:7px 10px;border-radius:14px}.t b{font-size:16px}.t span{display:block;font-size:14px;line-height:1.2}.s{font-size:20px;gap:2px;padding:4px 9px 4px 5px}.s svg{width:22px;height:22px}}</style>
      <ha-card role="button" tabindex="0" aria-label="${name}'s stars: ${st.stars}. ${line}"><div class="a">${lead ? pic(lead.id, lead.look, { hat: st.hat }) : `<div class="e">${eggPic(e.next, 0)}</div>`}</div><div class="t"><b>${name}'s stars</b><span>${line}</span></div><div class="s">${STAR}${st.stars}</div>${n ? `<div class="b">${n}</div>` : ""}</ha-card>`;
    if (html !== this.was) { this.was = html; this.shadowRoot.innerHTML = html; }
  }
}

// ---------- hello, Home Assistant ----------
const add = (tag, cls, name, description) => {
  if (customElements.get(tag)) return;
  customElements.define(tag, cls);
  (window.customCards = window.customCards || []).push({ type: tag, name, description, preview: false });
};
add("animal-stars-card", Page, "Animal stars", "A child's jobs, stars, rewards and collectable animals");
add("animal-stars-tile", Tile, "Animal stars tile", "Stars and jobs to go, with a tap through to the page");
console.info(`%c animal-stars %c v${VERSION} `, "background:#ffcf3f;color:#3b2a00;font-weight:700", "background:#21382f;color:#fff");
})();
