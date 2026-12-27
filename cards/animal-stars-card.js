/* animal-stars-card  (v1.8.0, December 2026)
 *
 * A points and rewards page for a child, made for a wall touchscreen and phones.
 * Jobs earn stars, and the child chooses where the stars go. The star shop has everything
 * they can be swapped for side by side: an egg, which hatches an animal to collect, with its
 * own rarity, strengths and weaknesses, and the rewards that grown-ups have thought of. Each
 * star is used once. One thing at a time can be saved for, and only that one fills up.
 * The animals live in a sanctuary, where the child feeds, washes and brushes the teeth
 * of up to three a day. That earns hearts, and hearts turn into trees, ponds and nests.
 * They can also have friendly battles, against a visitor or with someone else on the
 * same screen: a few a day, and one more for every job done. A tap just as a move lands
 * makes it stronger, or blocks it. There is one helper for each battle, and every fifth win
 * is against a boss with a pattern to work out. Whoever runs out of hearts goes to bed.
 * Hearts and battles never touch the stars, and no animal is ever sad, ill or lost.
 * There can also be an album, filled from packs, a few cards in each. A pack is one more
 * thing in the star shop. What the cards are is not in this file: it comes from a list on
 * the house's own server. If the list says how, the cards have a sanctuary of their own and
 * can battle as well. Then the page opens on a choice between the two.
 *
 *   type: custom:animal-stars-card      the whole page (best as a panel view)
 *   child: Sam                          the only setting that is needed
 *
 *   type: custom:animal-stars-tile      a small tile for another page
 *   child: Sam
 *   page: /home-hub/sam                 where a tap goes
 *
 * Optional: prefix (the child's name in lower case, used to find the entities
 * below), home (adds a home button that goes there), sounds (the folder with the recorded
 * sounds, such as /local/animal-stars-sounds/?v=1; without it there are only simple ones),
 * egg_first (stars for the first egg, 5), egg_every (stars for each egg after that, 20,
 * unless the house has a number for it), theme (the entity whose state names a season, for
 * party hats), prints (a map of animal id to the address of its 3D print file, listed for
 * grown-ups), battles (false leaves them out), battles_free (how many a day, 1),
 * battles_per_job (how many more for each job done, 1), battle_level (1 to 3 keeps it there;
 * left out, it grows with the wins), sanctuary (false leaves it out), gift_every (hearts for
 * each new thing in it, 6; the script has the same number), album ({list: where its cards
 * are listed, such as /local/sam-album.json, size: cards in a pack, 3, first: stars for the
 * first pack, 15, every: stars for each one after that, 20 for each card in it, unless the
 * house has a number for it}; the list is described in the part about the album), and any
 * of the entities by name.
 *
 * What it reads, for prefix "sam":
 *   todo.sam_jobs        one item per job
 *   todo.sam_rewards     one item per reward
 *   todo.sam_star_log    what happened, newest last; still-open items are not ticked
 *   todo.sam_animals     one item per hatched animal, named by the child
 *   todo.sam_album       one item per card found, only needed with an album
 *   input_number.sam_stars          stars to spend
 *   input_number.sam_stars_earned   stars ever earned, only a number to be proud of
 *   input_number.sam_egg_stars      what an egg costs
 *   input_number.sam_pack_stars     what a pack for the album costs. The script reads these two
 *                                    as well. The very first egg and pack cost less.
 *   input_text.sam_goal              what is being saved for: egg, pack or the uid of a reward
 *   input_text.sam_buddy             uid of the animal that stands at the front
 *   input_text.sam_sanctuary         what grows in the sanctuary and in which of the 20
 *                                    places, "apple:3,pond:7" (the setting is called garden)
 *   input_text.sam_second_sanctuary  the same for the album's sanctuary (garden2)
 *   script.sam_stars     the only thing that moves stars. It takes them and writes down what
 *                        they went to in one go. It also decides who is a grown-up, by login
 *                        or by PIN, so this card holds no list.
 *
 * Extra fields are "key: value" lines in an item's description:
 *   job      icon, stars, when (morning | any | evening), days (0-6, Sunday 0),
 *            check: yes (a grown-up says yes first), once: yes (put away when done)
 *   reward   icon, stars, check, once
 *   log      kind (job | gift | reward | egg | pack), ref, icon, stars, at, by, ok, key, state:
 *            job wait > done, gift wrapped > done, reward ask > ticket > used, egg and pack spent
 *   animal   species, look (0 to 2), n (which egg), hatched, beat (how many of each kind
 *            it has beaten, and how many bosses, "leaf 2, sky 1, boss 1"), played (its last day of battles and how many),
 *            care (its last day of being looked after and how, "2026-12-26 feed wash"), hearts
 *   album    no (which card), n (how many came before it, and one), found, and beat, played,
 *            care and hearts, as for an animal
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
const VERSION = "1.8.0";

// ---------- the drawings ----------
// Every animal stands on y=172 of a 200 x 180 box and faces right. Colours come from
// four variables on the <svg>: --a body, --b shade, --c belly, --d trim.

// Eyes are open or closed. Somebody in a battle has a few more: heavy lids, squeezed shut, and beaming. They are only drawn
// when they are asked for (pic, live), and a class says which one is showing.
let lively = false;
const looks = (x, y, r) => (lively ? `<g class="el"><path d="M${x - r - 1.5} ${y}a${r + 1.5} ${r + 1.5} 0 0 1 ${2 * r + 3} 0z" fill="var(--b)"/><path d="M${x - r - 1.5} ${y}h${2 * r + 3}" stroke="#22303a" stroke-width="2.4" stroke-linecap="round"/></g><path class="ex" d="M${x - r * .8} ${y - r * .75}l${r * 1.6} ${r * .75}l${r * -1.6} ${r * .75}" fill="none" stroke="#22303a" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path class="eh" d="M${x - r} ${y + r * .45}q${r} ${r * -1.7} ${r * 2} 0" fill="none" stroke="#22303a" stroke-width="3.8" stroke-linecap="round"/>` : "");
const eye = (x, y, r = 8) => `<g class="eo"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + r * .2}" cy="${y + r * .08}" r="${r * .68}" fill="#22303a"/><circle cx="${x + r * .46}" cy="${y - r * .26}" r="${r * .25}" fill="#fff"/></g><path class="ec" d="M${x - r} ${y - r * .1}q${r} ${r * 1.1} ${r * 2} 0" fill="none" stroke="#22303a" stroke-width="3.2" stroke-linecap="round"/>${looks(x, y, r)}`;
// A part that can move by itself: a tail, a head, a wing, an arm or a leg, and the point it turns on.
const limb = (k, x, y, html) => `<g class="lb ${k}" style="transform-origin:${x}px ${y}px">${html}</g>`;
const cheek = (x, y, r = 7) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .66}" fill="#ff7d7d" opacity=".5"/>`;
const smile = (x, y, w = 18, h = 7) => `<path d="M${x} ${y}q${w / 2} ${h * 1.5} ${w} 0" fill="none" stroke="#22303a" stroke-width="3" stroke-linecap="round"/>`;
const leg = (x, y, w, far) => `<path d="M${x} ${y}h${w}v${166 - y}q0 6-6 6h-${w - 12}q-6 0-6-6z" fill="var(--${far ? "b" : "a"})"/>` + (far ? "" : `<g fill="var(--c)"><circle cx="${x + w * .28}" cy="169" r="3"/><circle cx="${x + w * .56}" cy="169" r="3"/><circle cx="${x + w * .84}" cy="169" r="3"/></g>`);
const spots = (list) => `<g fill="var(--b)" opacity=".55">${list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`;

const ART = {
  rex: () => `
    ${limb("tail", 68, 130, `<path d="M74 112C56 128 34 132 8 116c3 28 28 46 70 40z" fill="var(--a)"/><path d="M8 116c8 20 34 34 70 28l0 12C36 162 11 144 8 116z" fill="var(--b)" opacity=".5"/>`)}
    <path d="M118 134h24v32q0 6-6 6h-20q-6 0-6-6z" fill="var(--b)"/>
    <path d="M82 58C62 80 54 110 60 136c4 20 22 30 44 30 26 0 42-14 42-38 0-26-8-46-22-62z" fill="var(--a)"/>
    <path d="M116 84c16 12 24 28 22 46-2 18-14 28-32 28-12-10-12-54 10-74z" fill="var(--c)"/>
    <g fill="var(--d)"><path d="M74 66l-21 2 14 20z"/><path d="M66 90l-19 7 17 15z"/></g>
    ${limb("head", 100, 74, `<g fill="var(--d)"><path d="M86 22l-19-7 6 25z"/><path d="M80 42l-21-1 13 22z"/></g><path d="M74 50c0-26 22-40 52-40 30 0 56 12 58 34 1 18-10 28-28 30l-42 4c-24 0-40-10-40-28z" fill="var(--a)"/><path d="M110 72c14 12 44 12 60-4 6-2 10-6 12-10-6 24-26 32-46 30-14-1-24-7-26-16z" fill="#8c2f39"/><path d="M122 80c10 8 26 8 38 0-6 10-32 12-38 0z" fill="#ff8f8f"/><path d="M150 70l4 8 5-9zM166 65l3 7 6-9z" fill="#fff"/><circle cx="172" cy="36" r="2.4" fill="var(--b)"/>${eye(130, 38, 10)}${cheek(112, 58, 8)}${spots([[96, 26, 4], [106, 20, 3]])}`)}
    <path d="M134 104q14 0 16 12" fill="none" stroke="var(--b)" stroke-width="9" stroke-linecap="round"/>
    <path d="M120 106q14 2 17 14" fill="none" stroke="var(--a)" stroke-width="10" stroke-linecap="round"/>
    <path d="M120 106q14 2 17 14" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".12"/>
    <path d="M62 138c0-16 34-20 40 0 3 10 0 20-4 24h6q6 0 6 5 0 5-6 5H74q-8 0-9-8z" fill="var(--a)"/>
    <path d="M62 138c0-16 34-20 40 0" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".55"/>
    <g fill="var(--c)"><circle cx="88" cy="169" r="3"/><circle cx="96" cy="169" r="3"/><circle cx="104" cy="169" r="3"/></g>
    ${spots([[82, 92, 5], [74, 108, 4], [88, 112, 3]])}`,

  tri: () => `
    ${limb("tail", 50, 104, `<path d="M58 78C32 84 12 102 0 128c18-4 36 0 56 12z" fill="var(--a)"/>`)}
    ${leg(58, 126, 22, 1)}
    ${leg(108, 126, 22, 1)}
    <path d="M26 114c0-30 28-46 66-46 34 0 54 18 54 46 0 28-22 38-56 38-40 0-64-10-64-38z" fill="var(--a)"/>
    <path d="M32 130c12 14 32 18 58 18 26 0 44-4 52-18-4 16-22 24-52 24-34 0-54-8-58-24z" fill="var(--b)" opacity=".6"/>
    ${leg(36, 128, 24)}
    ${leg(86, 128, 24)}
    ${spots([[54, 88, 6], [70, 80, 4], [64, 102, 4], [42, 106, 4]])}
    ${limb("head", 112, 100, `<g fill="var(--d)"><circle cx="100" cy="62" r="9"/><circle cx="97" cy="80" r="9"/><circle cx="102" cy="98" r="9"/><circle cx="112" cy="46" r="9"/><circle cx="128" cy="36" r="9"/><circle cx="146" cy="33" r="9"/></g><circle cx="134" cy="74" r="38" fill="var(--d)"/><circle cx="137" cy="76" r="28" fill="var(--c)"/><path d="M150 50q2-22 22-32 2 22-6 38z" fill="#ffecbf"/><path d="M130 54q-4-20 10-34 10 18 8 34z" fill="#ffecbf"/><path d="M118 80c0-20 16-32 36-30 24 2 42 24 42 46 0 6-5 10-9 12l-9 3c-6 5-14 7-24 7-22 0-36-16-36-38z" fill="var(--a)"/><path d="M178 111c8-1 14-4 18-12 1 12-6 20-14 20-4 0-5-4-4-8z" fill="var(--b)"/><path d="M176 68q12-4 18-16 6 16-4 28z" fill="#ffecbf"/>${eye(152, 78, 9)}${cheek(142, 98, 8)}${smile(154, 102, 20, 6)}`)}`,

  steg: () => `
    ${limb("tail", 42, 118, `<path d="M46 92C28 104 12 102 0 90c-2 26 14 48 46 52z" fill="var(--a)"/><g fill="#ffecbf"><path d="M6 100l-6-20 14 14z"/><path d="M16 109l-2-22 14 18z"/></g>`)}
    <g fill="var(--d)"><path d="M34 94l-8-22 24 8z"/><path d="M50 82l-6-32 28 16z"/><path d="M70 74l0-40 27 24z"/><path d="M94 70l8-40 22 30z"/><path d="M118 74l16-32 13 32z"/><path d="M138 86l18-20 4 24z"/></g>
    <g fill="#fff" opacity=".22"><path d="M50 82l-6-32 12 28z"/><path d="M70 74l0-40 12 36z"/><path d="M94 70l8-40 4 38z"/><path d="M118 74l16-32-6 32z"/></g>
    ${leg(56, 128, 21, 1)}
    ${leg(112, 128, 21, 1)}
    <path d="M22 126c4-36 38-60 78-58 36 2 56 24 56 50-2 24-28 34-68 34-38 0-62-8-66-26z" fill="var(--a)"/>
    <path d="M30 136c14 10 34 12 58 12 30 0 52-6 64-20-6 20-30 26-64 26-32 0-50-6-58-18z" fill="var(--c)"/>
    ${leg(34, 130, 23)}
    ${leg(90, 130, 23)}
    ${spots([[60, 98, 6], [78, 90, 4], [74, 110, 5], [104, 94, 5], [118, 108, 4]])}
    ${limb("head", 140, 112, `<path d="M136 106c4-20 20-28 36-26 16 2 26 14 26 28 0 16-14 24-32 24-20 0-32-10-30-26z" fill="var(--a)"/>${eye(168, 100, 8.5)}${cheek(154, 114, 7)}${smile(168, 116, 18, 6)}<circle cx="192" cy="102" r="1.9" fill="var(--b)"/>`)}`,

  brach: () => `
    ${limb("tail", 46, 122, `<path d="M44 104C24 108 8 124 0 150c18-12 36-16 54-14z" fill="var(--a)"/>`)}
    ${leg(54, 124, 20, 1)}
    ${leg(98, 124, 20, 1)}
    <path d="M124 108C140 92 142 66 142 44" fill="none" stroke="var(--b)" stroke-width="30" stroke-linecap="round"/>
    <path d="M30 118c0-24 26-36 56-36 14 0 24 2 34-10 6-8 8-18 8-34l28 4c2 34-4 60-18 80-10 18-30 28-54 28-32 0-54-10-54-32z" fill="var(--a)"/>
    <path d="M40 134c14 10 26 12 44 12 22 0 40-8 52-26 10-14 16-34 18-56 4 36-4 58-16 74-12 14-30 20-54 20-22 0-36-8-44-24z" fill="var(--c)"/>
    ${leg(34, 128, 22)}
    ${leg(78, 128, 22)}
    <g fill="var(--d)"><circle cx="58" cy="98" r="6"/><circle cx="76" cy="92" r="4.5"/><circle cx="72" cy="108" r="5"/><circle cx="96" cy="96" r="5.5"/><circle cx="48" cy="114" r="4"/><circle cx="118" cy="88" r="4"/><circle cx="133" cy="66" r="4"/></g>
    ${limb("head", 142, 46, `<path d="M122 32c0-16 14-26 32-26 22 0 38 10 38 24 0 14-14 20-32 20-22 0-38-4-38-18z" fill="var(--a)"/>${eye(150, 24, 8.5)}${cheek(140, 38, 6)}${smile(158, 36, 20, 5)}<circle cx="182" cy="22" r="2" fill="var(--b)"/>`)}`,

  ptera: () => `
    ${limb("wl", 92, 84, `<path d="M92 86C74 48 44 26 2 36c16 14 22 28 20 50 14-10 26-8 34 8 12-10 26-6 34 12z" fill="var(--a)"/><path d="M92 86C74 54 44 34 2 36c40-4 68 18 88 54z" fill="var(--b)"/>`)}
    ${limb("wr", 108, 84, `<path d="M108 86c18-38 48-60 90-50-16 14-22 28-20 50-14-10-26-8-34 8-12-10-26-6-34 12z" fill="var(--a)"/><path d="M108 86c18-32 48-52 90-50-40-4-68 18-88 54z" fill="var(--b)"/>`)}
    <path d="M88 132q-4 14-12 18M112 132q4 14 12 18" stroke="var(--b)" stroke-width="7" stroke-linecap="round" fill="none"/>
    <ellipse cx="100" cy="108" rx="23" ry="32" fill="var(--a)"/>
    <ellipse cx="102" cy="112" rx="14" ry="23" fill="var(--c)"/>
    ${limb("head", 103, 82, `<path d="M94 42C74 34 60 20 52 2c24 4 44 14 58 34z" fill="var(--d)"/><path d="M118 48c18-2 38 4 54 16-16 12-36 16-54 12z" fill="var(--d)"/><path d="M120 63c18 2 34 2 52 1-16 12-36 16-54 12z" fill="#000" opacity=".12"/><path d="M74 58c0-18 14-28 30-28 18 0 30 12 30 28s-12 26-30 26-30-10-30-26z" fill="var(--a)"/>${eye(110, 52, 9)}${cheek(94, 68, 7)}`)}`,

  anky: () => `
    ${limb("tail", 36, 130, `<path d="M36 118C26 120 20 124 12 130l8 12c8-4 18-6 28-6z" fill="var(--a)"/><path d="M-2 132c0-12 10-18 18-16 10 2 14 12 10 22-4 10-14 12-20 8-6-2-8-8-8-14z" fill="var(--d)"/><circle cx="8" cy="126" r="4" fill="#fff" opacity=".25"/>`)}
    ${leg(56, 134, 22, 1)}
    ${leg(108, 134, 22, 1)}
    <path d="M24 128c0-10 4-20 10-26h112c10 8 14 18 14 28 0 18-24 24-68 24s-68-6-68-26z" fill="var(--a)"/>
    <path d="M30 138c12 8 32 10 62 10 34 0 54-4 64-12-6 14-28 20-64 20-34 0-54-4-62-18z" fill="var(--c)"/>
    <path d="M22 118c2-32 34-54 72-54s68 22 70 54c-20 8-44 10-70 10s-52-2-72-10z" fill="var(--d)"/>
    <g fill="#ffecbf"><path d="M24 112l-14-8 18-6zM36 90l-12-14 20 4zM58 74l-4-18 16 12zM86 65l6-17 10 16zM116 69l14-14 4 18zM140 82l18-8-6 18z"/></g>
    <g fill="#000" opacity=".14"><ellipse cx="62" cy="92" rx="10" ry="7"/><ellipse cx="92" cy="84" rx="11" ry="7"/><ellipse cx="122" cy="92" rx="10" ry="7"/><ellipse cx="46" cy="110" rx="9" ry="6"/><ellipse cx="78" cy="108" rx="10" ry="6"/><ellipse cx="110" cy="108" rx="10" ry="6"/><ellipse cx="140" cy="110" rx="9" ry="6"/></g>
    <g fill="#fff" opacity=".22"><ellipse cx="60" cy="89" rx="7" ry="4"/><ellipse cx="90" cy="81" rx="8" ry="4"/><ellipse cx="120" cy="89" rx="7" ry="4"/></g>
    ${leg(38, 138, 23)}
    ${leg(90, 138, 23)}
    ${limb("head", 138, 112, `<path d="M140 92l-12-14 22 4zM176 82l12-14 0 20z" fill="#ffecbf"/><path d="M132 112c0-20 14-32 34-32 20 0 32 14 32 32 0 16-14 24-32 24-20 0-34-8-34-24z" fill="var(--a)"/>${eye(166, 104, 9)}${cheek(150, 118, 7)}${smile(166, 120, 18, 6)}<circle cx="192" cy="108" r="1.9" fill="var(--b)"/>`)}`,

  raptor: () => `
    ${limb("tail", 72, 122, `<path d="M78 112C54 108 30 96 6 74c2 30 26 56 66 62z" fill="var(--a)"/><g fill="var(--d)"><path d="M6 74L-2 50q14 8 18 26z"/><path d="M12 82L-8 72q14-4 24 10z"/><path d="M18 90L0 92q10-10 24-4z"/></g>`)}
    <path d="M112 134l10 0 4 26h10q6 0 6 6t-6 6h-22q-5 0-5-6z" fill="var(--b)"/>
    <path d="M66 122c0-26 22-46 48-52 16-4 28 6 30 24 2 26-16 56-46 58-20 0-32-12-32-30z" fill="var(--a)"/>
    <path d="M122 82c10 6 14 18 8 34-6 18-20 30-36 30-6-14 4-52 28-64z" fill="var(--c)"/>
    ${limb("head", 110, 76, `<g fill="var(--d)"><path d="M96 26L78 6q22-2 32 14z"/><path d="M90 38L68 24q20-6 32 6z"/><path d="M90 50L68 44q16-10 30-4z"/></g><path d="M88 50c0-22 18-34 42-34 32 0 62 16 64 34 1 14-14 20-34 22l-34 4c-22 2-38-8-38-26z" fill="var(--a)"/><path d="M126 72c20 4 50 0 66-18-2 16-22 26-44 28-10 1-20-3-22-10z" fill="var(--b)"/><path d="M150 74l3 7 5-8zM168 69l3 6 5-9z" fill="#fff"/>${eye(132, 42, 10)}${cheek(114, 62, 7)}<circle cx="184" cy="42" r="2" fill="var(--b)"/>`)}
    ${limb("arm", 108, 98, `<g fill="var(--d)"><path d="M108 94c-6 14-4 28 4 38 6-12 6-24 4-36z"/><path d="M116 95c-2 14 2 26 11 33 4-12 2-22-3-32z"/><path d="M124 97c2 12 8 20 17 24 1-10-3-18-9-22z"/></g><path d="M106 96q22 0 32 14" stroke="var(--a)" stroke-width="10" fill="none" stroke-linecap="round"/>`)}
    <path d="M74 126c4-18 34-16 34 4 0 12-6 18-8 30h8q6 0 6 6t-6 6H84q-6 0-6-6l2-16c-6-6-8-14-6-24z" fill="var(--a)"/>
    <path d="M75 124c5-16 33-14 33 6" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".6"/>
    <g fill="#ffecbf"><path d="M106 160q9-8 12 4-6-3-12 0z"/><path d="M134 160q9-8 12 4-6-3-12 0z"/></g>`,

  spino: () => `
    ${limb("tail", 56, 128, `<path d="M56 116C38 124 18 124-2 108c2 28 26 44 66 40z" fill="var(--a)"/>`)}
    <path d="M38 118C34 76 52 34 92 22c26 12 38 34 40 66z" fill="var(--d)"/>
    <g stroke="#fff" stroke-width="3" opacity=".35" stroke-linecap="round" fill="none"><path d="M52 110C50 80 58 54 72 36"/><path d="M70 100C70 74 78 48 92 28"/><path d="M92 94c0-24 6-44 14-56"/><path d="M112 90c0-14 4-24 10-34"/></g>
    ${leg(108, 128, 20, 1)}
    <path d="M42 124c4-26 30-40 62-42 30 0 46 16 46 36 0 24-22 38-56 38-32 0-54-10-52-32z" fill="var(--a)"/>
    <path d="M52 140c14 8 28 10 44 10 24 0 44-8 52-26 0 22-22 36-54 36-20 0-36-6-42-20z" fill="var(--c)"/>
    <path d="M58 134c4-14 34-14 36 4 0 10-4 18-6 24h8q6 0 6 5t-6 5H70q-7 0-8-7z" fill="var(--a)"/>
    <path d="M58 134c4-14 34-14 36 4" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".55"/>
    ${limb("head", 112, 92, `<path d="M104 92c-2-24 10-40 32-40 14 0 20 8 34 12l22 6c10 3 10 16 0 18l-40 10c-24 8-46 8-48-6z" fill="var(--a)"/><path d="M144 99l48-11c4-1 6-4 6-8 4 14-4 18-12 20l-38 10c-8 1-10-8-4-11z" fill="var(--b)"/><path d="M158 96l3 7 5-9zM172 93l3 6 5-8zM185 90l2 5 4-7z" fill="#fff"/>${eye(134, 72, 9.5)}${cheek(120, 90, 7)}<circle cx="190" cy="74" r="2" fill="var(--b)"/>`)}
    ${limb("arm", 124, 118, `<path d="M136 116q14 0 16 14" stroke="var(--b)" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M122 120q14 0 16 14" stroke="var(--a)" stroke-width="10" fill="none" stroke-linecap="round"/>`)}`,

  para: () => `
    ${limb("tail", 48, 118, `<path d="M56 100C36 114 14 112-4 96c4 30 30 48 66 44z" fill="var(--a)"/>`)}
    ${leg(110, 118, 20, 1)}
    ${leg(66, 126, 20, 1)}
    <path d="M36 120c4-28 34-40 66-44 28-2 46 10 46 32 0 26-24 44-60 44-32 0-54-10-52-32z" fill="var(--a)"/>
    <path d="M50 138c14 8 26 10 40 10 26 0 46-10 56-30 0 24-24 40-58 40-18 0-32-6-38-20z" fill="var(--c)"/>
    ${limb("head", 118, 92, `<path d="M100 82c10-14 14-26 16-38l32 8c0 22-4 38-14 54z" fill="var(--a)"/><path d="M164 34C140 12 104 4 66 10c-12 3-14 16-3 20 22 5 42 14 56 30z" fill="var(--d)"/><path d="M118 58C104 42 84 33 62 28c-3-2-5-4-5-7 22 2 46 10 66 28z" fill="#000" opacity=".12"/><path d="M108 54c0-20 18-30 38-27 14 2 22 12 34 14 12 2 18 8 16 18-2 12-14 14-28 16-10 2-18 8-32 6-18-2-28-12-28-27z" fill="var(--a)"/><path d="M170 74c12-1 22-4 25-13 3 12-4 20-13 20-7 0-11-3-12-7z" fill="var(--b)"/>${eye(142, 49, 9)}${cheek(128, 65, 7)}${smile(148, 65, 18, 6)}<circle cx="187" cy="52" r="1.9" fill="var(--b)"/>`)}
    ${spots([[66, 98, 6], [84, 92, 4], [82, 108, 5], [102, 100, 4], [56, 112, 4]])}
    <path d="M44 134c2-14 34-16 38 0 2 10-2 20-4 28h8q6 0 6 5t-6 5H54q-7 0-8-7z" fill="var(--a)"/>
    <path d="M45 132c4-13 33-14 37 2" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".55"/>
    ${leg(94, 122, 20)}`,

  plesio: () => `
    ${limb("tail", 40, 134, `<path d="M44 128C28 116 14 116 0 124c10 8 16 18 34 24z" fill="var(--b)"/>`)}
    <path d="M34 136c2-26 32-40 66-40 26 0 40 8 48 20 10 16-6 40-52 44-36 2-64-4-62-24z" fill="var(--a)"/>
    <path d="M44 148c14 6 30 8 50 6 26-2 46-12 52-28 4 22-18 38-50 40-26 2-44-4-52-18z" fill="var(--c)"/>
    ${spots([[62, 118, 6], [82, 110, 5], [80, 126, 4], [104, 114, 5]])}
    ${limb("head", 134, 118, `<path d="M118 118c24-4 32-26 22-50-6-14-6-26 0-36l26 10c-2 8 0 16 4 26 12 34-2 66-40 74z" fill="var(--a)"/><path d="M164 48c0 8 2 14 6 22 10 30 0 60-34 70 24-14 32-36 24-64-4-12-4-20 4-28z" fill="var(--c)"/>${spots([[146, 84, 4], [142, 68, 3]])}<path d="M126 32c0-16 12-26 30-26 22 0 38 10 38 24s-14 22-34 22-34-6-34-20z" fill="var(--a)"/>${eye(154, 24, 9)}${cheek(142, 38, 6)}${smile(160, 36, 20, 6)}`)}
    ${limb("arm", 98, 144, `<path d="M96 142c12 2 26 12 30 26-16 2-32-4-42-16z" fill="var(--b)"/>`)}
    <path d="M52 142c-4 8-14 18-26 22 2-12 8-22 16-28z" fill="var(--b)"/>
    <path d="M-4 164q12-8 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 16 0v12H-4z" fill="#5cc8ea" opacity=".9"/>
    <path d="M-4 164q12-8 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0" fill="none" stroke="#fff" stroke-width="2.5" opacity=".7"/>`,

  pachy: () => `
    ${limb("tail", 66, 136, `<path d="M76 116C58 130 36 132 14 118c4 26 28 42 64 36z" fill="var(--a)"/>`)}
    <path d="M114 134h22v32q0 6-6 6h-18q-6 0-6-6z" fill="var(--b)"/>
    <path d="M80 74C64 92 58 114 62 136c4 20 20 28 42 28 24 0 38-14 38-36 0-24-6-42-20-56z" fill="var(--a)"/>
    <path d="M112 90c16 10 24 24 22 40-2 16-14 26-30 26-10-10-10-48 8-66z" fill="var(--c)"/>
    ${limb("head", 112, 82, `<path d="M78 54c0-20 20-28 48-28 32 0 60 14 60 36 0 16-16 22-34 24l-32 2c-24 2-42-12-42-34z" fill="var(--a)"/><path d="M84 38C86 14 104 2 126 2c24 0 40 14 44 36-24-8-60-8-86 0z" fill="var(--d)"/><path d="M98 24c7-9 16-13 26-13" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".4"/><g fill="#ffecbf"><circle cx="84" cy="41" r="6"/><circle cx="78" cy="54" r="5.5"/><circle cx="80" cy="67" r="4.5"/><circle cx="98" cy="36" r="4.5"/><circle cx="112" cy="33" r="4"/><circle cx="126" cy="32" r="4"/><circle cx="140" cy="33" r="4"/><circle cx="154" cy="36" r="4"/><circle cx="168" cy="40" r="4.5"/></g>${eye(136, 54, 10)}${cheek(116, 70, 8)}${smile(142, 72, 22, 6)}<circle cx="178" cy="58" r="2" fill="var(--b)"/>`)}
    ${limb("arm", 118, 112, `<path d="M130 108q14 0 16 12" fill="none" stroke="var(--b)" stroke-width="9" stroke-linecap="round"/><path d="M116 110q14 2 17 14" fill="none" stroke="var(--a)" stroke-width="10" stroke-linecap="round"/>`)}
    <path d="M62 140c0-16 34-20 40 0 3 10 0 18-4 22h6q6 0 6 5t-6 5H74q-8 0-9-8z" fill="var(--a)"/>
    <path d="M62 140c0-16 34-20 40 0" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".55"/>
    ${spots([[80, 104, 5], [74, 118, 4], [88, 120, 3.5]])}`,

  theri: () => `
    ${limb("tail", 64, 138, `<path d="M70 124C52 134 36 132 20 122c4 22 22 36 54 34z" fill="var(--a)"/>`)}
    <path d="M114 138h22v28q0 6-6 6h-18q-6 0-6-6z" fill="var(--b)"/>
    <path d="M94 48C92 78 50 98 54 138c3 20 24 28 50 28 28 0 44-12 44-34 0-32-20-46-20-82z" fill="var(--a)"/>
    <path d="M106 94c20 8 32 24 30 40-2 16-14 24-32 24-14-12-14-46 2-64z" fill="var(--c)"/>
    <g fill="var(--b)"><path d="M84 76l-14-3 5 15zM72 92l-15-1 7 14zM62 110l-14 2 8 13z"/></g>
    ${limb("head", 102, 58, `<g fill="var(--b)"><path d="M100 18L92-2q14 2 18 16z"/><path d="M110 14l0-18q12 6 10 20z"/><path d="M92 26L78 12q16-2 24 8z"/></g><path d="M84 38c0-18 16-28 36-26 16 2 24 10 36 12 14 2 20 10 18 18-3 12-16 12-30 14-10 2-18 8-32 6-18-2-28-10-28-24z" fill="var(--a)"/>${eye(118, 34, 9)}${cheek(104, 48, 7)}${smile(126, 48, 18, 6)}<circle cx="166" cy="36" r="1.9" fill="var(--b)"/>`)}
    ${limb("arm", 134, 102, `<path d="M132 100q22-6 34 8" fill="none" stroke="var(--b)" stroke-width="13" stroke-linecap="round"/><g fill="#ffecbf"><path d="M160 100q26-2 36 18-20-10-36-8z"/><path d="M162 106q22 6 26 28-14-16-30-20z"/><path d="M158 112q14 12 12 32-8-18-22-26z"/></g>`)}
    ${limb("arm", 112, 108, `<path d="M110 108q20-2 28 12" fill="none" stroke="var(--a)" stroke-width="14" stroke-linecap="round"/><path d="M110 108q20-2 28 12" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".14"/><g fill="#ffecbf"><path d="M134 112q24 2 32 24-18-14-34-14z"/><path d="M134 118q18 10 20 32-12-18-28-24z"/><path d="M130 122q10 14 6 34-6-20-16-28z"/></g>`)}
    <path d="M58 142c0-14 34-18 40 0 3 10 0 16-4 20h6q6 0 6 5t-6 5H70q-8 0-9-8z" fill="var(--a)"/>
    <path d="M58 142c0-14 34-18 40 0" fill="none" stroke="var(--b)" stroke-width="3" stroke-linecap="round" opacity=".55"/>`,
};

const cloud = (x, y, s, o = .9) => `<g transform="translate(${x} ${y}) scale(${s})" fill="var(--cloud)" opacity="${o}"><ellipse cx="0" cy="0" rx="46" ry="20"/><ellipse cx="-20" cy="-13" rx="24" ry="19"/><ellipse cx="14" cy="-18" rx="29" ry="23"/></g>`;
const palm = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path d="M-9 0C-6-50-2-96 16-140l14 5C16-94 12-50 13 0z" fill="var(--trunk)"/><g stroke="var(--trunk2)" stroke-width="4" stroke-linecap="round" fill="none"><path d="M-5-26q9 5 18 0M-3-54q9 5 17 1M2-82q8 6 16 2M9-110q7 6 14 3"/></g>
  <g fill="var(--leaf2)"><path d="M22-138C-10-168-52-162-74-128c30-14 62-12 96-4z"/><path d="M22-138c22-40 66-46 98-20-36-4-64 4-94 28z"/></g>
  <g fill="var(--leaf)"><path d="M22-138C2-178-34-190-66-176c34 4 58 18 82 44z"/><path d="M22-138C28-182 62-198 92-190 62-178 44-160 32-130z"/><path d="M22-138c34-18 76-4 90 34-26-24-56-32-92-28z"/><path d="M22-138C-6-140-36-122-42-86c18-24 38-38 68-44z"/></g></g>`;
const fern = (x, y, s, c = "leaf") => `<g transform="translate(${x} ${y}) scale(${s})" fill="var(--${c})"><path d="M0 0C-8-34-30-56-62-60c18 14 34 34 44 60z"/><path d="M0 0C-4-44-2-74-16-104-26-70-22-32-12 0z"/><path d="M0 0c2-42 14-70 42-92 0 34-10 66-30 92z"/><path d="M0 0c14-28 36-44 66-44C48-34 32-18 22 0z"/></g>`;
const rock = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-40 0c-4-22 10-40 32-42 26-2 44 14 46 42z" fill="var(--rock)"/><path d="M-30-14c4-14 14-20 26-21" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".3"/></g>`;

const VOLCANO = `<path d="M800 330C880 290 918 210 948 134q8-12 22-6 14-8 26 4 12-8 26 0 12 0 16 8c26 72 66 146 162 190z" fill="var(--vol)"/>
  <path d="M1038 140c26 72 66 146 162 190h-110c-34-52-46-120-68-196z" fill="var(--vol2)"/>
  <path d="M940 152q4-22 12-26 8-6 18 0 12-8 26 4 12-8 26 0 10 0 14 6 6 14 8 24c-8 12-16 0-22 10-6 26-16 20-18 2-8-14-14 4-20 18-6 22-18 16-18-4 0-14-10-16-14-6-6 8-14-10-12-28z" fill="#ff7a3c"/><path d="M952 128q8-6 18 0 12-8 26 4 12-8 26 0 8 0 12 4-20 10-44 8-26 0-38-16z" fill="#ffd04a"/>`;

const SCENE = () => `<svg class="scene" viewBox="0 0 1600 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><linearGradient id="ds-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky1)"/><stop offset="1" stop-color="var(--sky2)"/></linearGradient>
  <linearGradient id="ds-gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--gr1)"/><stop offset="1" stop-color="var(--gr2)"/></linearGradient></defs>
  <rect width="1600" height="420" fill="url(#ds-sky)"/>
  <g class="day"><circle cx="640" cy="92" r="66" fill="#fff" opacity=".28"/><circle cx="640" cy="92" r="44" fill="#ffd65a"/></g>
  <g class="night"><path d="M664 48a48 48 0 1 0 28 72 40 40 0 0 1-28-72z" fill="#fff3c4"/><g fill="#fff"><circle cx="90" cy="60" r="3"/><circle cx="240" cy="120" r="2"/><circle cx="330" cy="46" r="3"/><circle cx="480" cy="90" r="2.4"/><circle cx="560" cy="170" r="2"/><circle cx="760" cy="60" r="3"/><circle cx="860" cy="130" r="2"/><circle cx="1120" cy="56" r="2.6"/><circle cx="1220" cy="140" r="2"/><circle cx="1340" cy="70" r="3"/><circle cx="1480" cy="120" r="2.4"/></g></g>
  ${cloud(300, 96, 1.1)}${cloud(820, 70, .8, .8)}${cloud(1330, 100, 1.2)}${cloud(480, 160, .6, .6)}
  <path d="M0 300C120 230 260 250 380 280 520 210 640 250 760 290 900 240 1040 270 1160 280 1300 220 1460 250 1600 290V420H0z" fill="var(--far)"/>
  <g class="volcano" data-a="erupt">${VOLCANO}</g>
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
const NEST = `<svg class="nestart" viewBox="0 0 240 90" aria-hidden="true"><ellipse cx="120" cy="76" rx="112" ry="13" fill="#000" opacity=".14"/><path d="M10 30c4 36 44 50 110 50s106-14 110-50C200 46 160 50 120 50S40 46 10 30z" fill="#a9743f"/><g fill="none" stroke-linecap="round" stroke-width="6"><path stroke="#c99355" d="M14 34c30 22 90 26 150 18M40 62c40 14 100 12 150-4M70 40c50 12 110 8 156-8"/><path stroke="#7c5128" d="M24 52c40 20 110 22 170 6M8 30L-2 20M232 32l10-12M52 72l-14 8M190 70l14 8"/><path stroke="#e2b777" d="M96 56c30 6 70 4 100-6M30 44c14 8 30 12 46 14"/></g></svg>`;

// The New Zealand set, drawn to the same rules.
const feather = (list, w = 4) => `<path d="${list.map(([x, y, dx, dy]) => `M${x} ${y}l${dx} ${dy}`).join("")}" stroke="var(--b)" stroke-width="${w}" stroke-linecap="round" fill="none" opacity=".55"/>`;
const claw = (x, c, w = 1) => `<path d="M${x} 150v14M${x} 168h${20 * w}M${x} 168l-${9 * w} 2" stroke="${c}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
const goldEye = (x, y, r) => eye(x, y, r).replace('fill="#fff"', 'fill="#ffd84d"');

Object.assign(ART, {
  kiwi: () => `
    <path d="M104 140v22q0 4 4 4h16" stroke="var(--b)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    ${limb("tail", 36, 114, `<path d="M32 100l-15-1 10 11-13 5 14 7-8 9 17 1z" fill="var(--a)"/>`)}
    ${limb("head", 158, 76, `<path d="M160 70c17 4 31 22 37 49-13-18-26-29-43-33z" fill="var(--d)"/><circle cx="191" cy="108" r="1.8" fill="var(--b)"/>`)}
    <path d="M30 132C16 100 28 68 62 57c20-6 38-3 51 1 5-17 19-26 36-23 18 4 27 20 24 37-4 17-18 25-33 26-1 30-22 54-58 54-26 0-44-7-52-20z" fill="var(--a)"/>
    <path d="M30 132c14 10 32 14 52 12 28-2 48-16 58-46-1 30-22 54-58 54-26 0-44-7-52-20z" fill="var(--b)" opacity=".45"/>
    ${feather([[58, 78, -8, 11], [80, 70, -8, 12], [102, 74, -8, 12], [46, 100, -7, 12], [68, 96, -8, 13], [92, 94, -8, 13], [114, 96, -7, 12], [60, 122, -7, 9], [84, 120, -8, 11], [108, 118, -7, 11]])}
    <path d="M78 142v20q0 4 4 4h18M82 166l-12 3" stroke="var(--d)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M150 47q6-10 14-10M148 45q2-11 8-14" stroke="var(--b)" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/>
    ${eye(151, 63, 9)}
    ${cheek(138, 80, 8)}`,

  kea: () => `
    ${limb("tail", 72, 134, `<path d="M66 122L18 160q-4 6 4 8l24 1 40-24z" fill="var(--b)"/><path d="M62 134l-32 30M76 142l-24 24" stroke="var(--a)" stroke-width="3.5" stroke-linecap="round"/>`)}
    ${claw(112, "#5c5a4c")}
    <path d="M54 130C46 98 62 74 88 64 86 38 104 20 130 22c26 2 40 22 36 46-2 12-8 20-16 26 6 32-14 60-50 60-26 0-42-8-46-24z" fill="var(--a)"/>
    <path d="M124 92c16 6 22 22 18 38-4 14-18 22-34 23 8-16 14-38 16-61z" fill="var(--c)"/>
    <path d="M70 146c18 6 36-2 46-22 5 18-8 34-25 36-12 0-19-5-21-14z" fill="var(--d)"/>
    ${limb("wl", 94, 92, `<path d="M60 128c-4-26 14-46 36-44 18 2 24 18 16 38-8 18-28 28-44 24-5-4-7-10-8-18z" fill="var(--b)"/><path d="M74 104q8 8 18 0M94 100q7 7 15 1M70 120q8 8 18 1M90 118q8 7 16 0M76 134q8 7 17 0" stroke="var(--a)" stroke-width="3.5" stroke-linecap="round" fill="none"/>`)}
    ${claw(90, "#777461")}
    <path d="M160 72c10-1 15 4 14 12-10 2-17-2-19-9z" fill="#2d393b"/>
    <path d="M160 38c21-2 34 13 31 40-7-9-16-11-30-10-7-9-7-22-1-30z" fill="#45545a"/>
    <path d="M168 45q10 3 14 12" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".35"/>
    ${feather([[112, 40, -5, 7], [104, 54, -5, 7], [120, 28, -6, 5], [116, 62, -4, 7]], 3.5)}
    ${eye(142, 48, 10)}
    ${cheek(131, 68, 8)}`,

  tuatara: () => `
    ${limb("tail", 46, 128, `<path d="M52 124C40 112 20 108 6 122c-10 12-4 28 10 28-6-10 2-18 12-14 12 6 20 16 36 18z" fill="var(--a)"/>`)}
    ${leg(58, 134, 20, 1)}
    ${leg(120, 134, 20, 1)}
    <g fill="var(--d)"><path d="M34 118l-3-15 14 10z"/><path d="M46 108l-2-17 15 11z"/><path d="M61 99l0-18 14 13z"/><path d="M78 93l3-18 12 15z"/><path d="M96 91l5-18 10 17z"/><path d="M113 92l8-16 7 18z"/><path d="M130 84l3-17 11 12z"/><path d="M143 74l6-15 8 13z"/></g>
    <path d="M28 132c2-28 30-44 66-44 32 0 54 14 56 38 0 22-26 32-60 32-36 0-62-8-62-26z" fill="var(--a)"/>
    <path d="M34 142c14 9 32 10 56 10 28 0 48-5 60-18-6 18-28 24-60 24-30 0-50-5-56-16z" fill="var(--c)"/>
    ${leg(36, 136, 23)}
    ${leg(96, 136, 23)}
    ${spots([[54, 112, 5], [72, 104, 4], [68, 122, 4], [90, 108, 5], [108, 116, 4]])}
    ${limb("head", 134, 110, `<path d="M126 112c0-26 16-42 38-40 20 2 34 18 34 34 0 18-14 26-36 26-22 0-36-6-36-20z" fill="var(--a)"/><path d="M136 120c14 9 40 10 58-2-4 10-16 14-32 14-14 0-22-4-26-12z" fill="var(--c)"/>${spots([[150, 84, 3], [138, 98, 3]])}${eye(166, 94, 9)}${cheek(150, 110, 7)}<path d="M160 113q15 7 30-3" fill="none" stroke="#22303a" stroke-width="3" stroke-linecap="round"/><circle cx="191" cy="96" r="1.9" fill="var(--b)"/>`)}`,

  pukeko: () => `
    <path d="M110 118v44M110 168h26M110 168l-14 2" stroke="#b93a2b" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    ${limb("tail", 40, 88, `<path d="M40 82C32 68 18 58 2 56c4 24 14 44 34 54z" fill="#fff"/><path d="M52 72C44 54 30 44 12 42c4 18 14 34 28 44z" fill="var(--b)"/>`)}
    <path d="M30 96c-2-24 26-40 60-40 14 0 22-6 26-18 6-18 20-26 36-23 19 3 28 20 25 36-3 14-13 22-23 25 2 34-22 58-62 58-34 0-60-12-62-38z" fill="var(--a)"/>
    <path d="M154 76c2 34-22 58-62 58-12 0-24-2-34-5 46 2 76-14 80-53z" fill="var(--c)" opacity=".7"/>
    ${limb("wl", 104, 92, `<path d="M46 88c18-14 52-14 64 6-2 22-28 36-50 28-12-6-16-20-14-34z" fill="var(--b)"/><path d="M58 98q10 8 22 0M82 96q9 7 19 0M64 112q10 8 22 1" stroke="var(--a)" stroke-width="4" stroke-linecap="round" fill="none"/>`)}
    <path d="M150 14c14-3 26 8 28 25l-3 9c-12-4-24-18-25-34z" fill="var(--d)"/>
    <path d="M174 38c13 0 23 8 25 20-10 3-21 4-30 2z" fill="var(--d)"/>
    <path d="M170 59c10 2 19 2 28-1-6 7-18 10-28 7z" fill="#b93a2b"/>
    <path d="M84 124v38M84 168h28M84 168l-14 2" stroke="#e2543a" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    ${eye(154, 46, 9)}
    ${cheek(141, 62, 7)}`,

  hoiho: () => `
    ${limb("wl", 70, 88, `<path d="M74 82C54 96 42 120 46 146c17-6 30-24 34-46z" fill="var(--b)"/>`)}
    <path d="M60 98C58 44 82 12 114 12s54 32 52 86c-1 46-20 70-52 70s-52-24-54-70z" fill="var(--a)"/>
    <path d="M82 112c0-28 14-42 36-42s38 14 38 44c0 34-16 52-40 52s-34-20-34-54z" fill="var(--c)"/>
    <path d="M65 56c2-10 5-17 9-23 24-10 62-10 80 0 4 6 7 14 9 23-28-15-70-15-98 0z" fill="var(--d)"/>
    <path d="M158 50c18-3 32 3 37 14-13 6-26 6-39 2z" fill="#f0906e"/>
    <path d="M158 64c13 4 24 4 35 1-8 8-24 11-35 5z" fill="#d06c4d"/>
    ${limb("wr", 152, 92, `<path d="M150 88c18 8 29 30 25 56-17-6-28-24-32-44z" fill="var(--b)"/>`)}
    <g fill="#f3a38c"><path d="M84 162h28q8 0 8 5t-8 5H80q-7 0-7-5 0-4 11-5z"/><path d="M126 162h26q8 0 8 5t-8 5h-28q-7 0-7-5 0-4 9-5z"/></g>
    ${goldEye(136, 56, 10)}
    ${cheek(120, 76, 8)}`,

  ruru: () => `
    <path d="M54 104C48 56 72 22 108 22s60 34 54 82c-3 42-22 64-54 64s-51-22-54-64z" fill="var(--a)"/>
    <path d="M78 122c4-16 16-24 30-24s26 8 30 24c2 26-10 44-30 44s-32-18-30-44z" fill="var(--c)"/>
    <g fill="var(--a)" opacity=".75"><path d="M94 116l6 9 6-9zM112 116l6 9 6-9zM86 132l6 9 6-9zM103 132l6 9 6-9zM120 132l6 9 6-9zM95 148l6 9 6-9zM112 148l6 9 6-9z"/></g>
    ${limb("wl", 58, 90, `<path d="M56 88c-16 24-16 54 4 76 14-16 18-48 10-74z" fill="var(--b)"/>`)}
    ${limb("wr", 158, 90, `<path d="M160 88c16 24 16 54-4 76-14-16-18-48-10-74z" fill="var(--b)"/>`)}
    <path d="M108 44c-10-14-40-14-46 12-4 22 12 40 32 38 8-1 12-4 14-8 2 4 6 7 14 8 20 2 36-16 32-38-6-26-36-26-46-12z" fill="var(--c)"/>
    <g fill="#fff" opacity=".7"><circle cx="78" cy="36" r="2.6"/><circle cx="92" cy="30" r="2.6"/><circle cx="108" cy="28" r="2.6"/><circle cx="124" cy="30" r="2.6"/><circle cx="138" cy="36" r="2.6"/></g>
    <g class="eo"><circle cx="86" cy="68" r="18" fill="#ffd23f"/><circle cx="130" cy="68" r="18" fill="#ffd23f"/><circle cx="88" cy="69" r="11" fill="#22303a"/><circle cx="132" cy="69" r="11" fill="#22303a"/><circle cx="92" cy="64" r="4" fill="#fff"/><circle cx="136" cy="64" r="4" fill="#fff"/></g>
    <g class="ec" fill="none" stroke="#22303a" stroke-width="4" stroke-linecap="round"><path d="M72 68q14 14 28 0M116 68q14 14 28 0"/></g>${looks(86, 68, 18)}${looks(130, 68, 18)}
    <path d="M108 78c8 0 11 6 9 12l-9 13-9-13c-2-6 1-12 9-12z" fill="var(--d)"/>
    ${cheek(70, 90, 7)}
    ${cheek(146, 90, 7)}
    <g stroke="var(--d)" stroke-width="7" stroke-linecap="round"><path d="M88 165v4M97 165v4M79 165v4M121 165v4M130 165v4M139 165v4"/></g>`,

  tui: () => `
    ${limb("tail", 66, 134, `<path d="M62 116L10 152q-6 6 2 9l26 5 46-28z" fill="var(--b)"/><path d="M56 128l-34 24M68 138l-24 20" stroke="var(--c)" stroke-width="3.5" stroke-linecap="round" opacity=".7"/>`)}
    ${claw(110, "#3c3a40")}
    <path d="M46 124c-4-32 20-52 50-60 0-24 18-40 40-38 22 2 36 20 33 40-2 14-10 23-19 29 4 32-16 59-54 59-32 0-48-12-50-30z" fill="var(--a)"/>
    <path d="M150 95c4 32-16 59-54 59-10 0-18-1-25-4 34-2 58-22 62-52z" fill="var(--b)" opacity=".45"/>
    ${limb("wl", 96, 92, `<path d="M52 124c-2-26 18-44 40-42 18 2 24 18 16 36-8 18-30 28-48 24-5-5-7-11-8-18z" fill="var(--b)"/><path d="M66 104q9 8 20 0M88 100q7 7 15 1M62 120q9 8 21 1M86 118q8 7 16 0" stroke="var(--c)" stroke-width="3.5" stroke-linecap="round" fill="none"/>`)}
    <path d="M100 66q6 10 4 20M110 72q5 8 3 17M92 72q5 7 4 14" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".55"/>
    ${claw(88, "#55525a")}
    <path d="M164 50c17-4 30 2 35 18-13-7-24-8-37-5z" fill="#3f464e"/>
    <path d="M162 63c12-2 22-1 32 4-11 3-22 5-31 3z" fill="#2c3238"/>
    <g fill="#fff"><circle cx="142" cy="100" r="9"/><circle cx="153" cy="101" r="9"/><circle cx="147" cy="109" r="9"/></g>
    <path d="M141 104q2 7 8 6M154 104q0 6-5 7" stroke="#cfdde2" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    ${eye(146, 54, 10)}
    ${cheek(133, 72, 8)}`,

  kakapo: () => `
    ${limb("tail", 50, 140, `<path d="M44 128L8 150q-4 5 3 8l30 6 26-16z" fill="var(--b)"/><path d="M42 140l-24 12M54 148l-18 10" stroke="var(--a)" stroke-width="3.5" stroke-linecap="round"/>`)}
    ${claw(116, "#8a8478", 1.1)}
    <path d="M28 114c0-34 26-54 54-58 6-24 26-40 50-38 30 2 48 28 44 56-2 12-8 20-16 26 0 34-24 58-66 58-42 0-66-16-66-44z" fill="var(--a)"/>
    <path d="M134 100c10 20-2 48-34 57 34 0 60-22 60-57z" fill="var(--c)" opacity=".8"/>
    ${limb("wl", 92, 84, `<path d="M42 116c-2-28 20-46 46-44 20 2 28 20 18 40-10 20-34 30-54 24-6-5-9-12-10-20z" fill="var(--b)"/><path d="M58 96q9 8 20 0M82 92q8 7 17 0M52 112q9 8 21 1M78 110q9 8 19 0M60 128q9 6 19 0" stroke="var(--a)" stroke-width="4" stroke-linecap="round" fill="none"/>`)}
    <path d="M102 38l8 5M116 26l5 7M96 54l8 3M134 24l1 7M62 78l5 6M44 98l7 4M112 122l8 3M106 138l8 2" stroke="var(--d)" stroke-width="4" stroke-linecap="round"/>
    <circle cx="146" cy="70" r="28" fill="var(--c)"/>
    <path d="M120 62l-7-2M119 72l-8 1M122 84l-7 4" stroke="var(--c)" stroke-width="3" stroke-linecap="round"/>
    <path d="M158 82c7 0 11 4 10 11-9 2-15-3-16-9z" fill="#b9ab8d"/>
    <path d="M156 60c20-3 31 9 27 32-6-7-14-9-26-8-7-7-7-18-1-24z" fill="#e6dabd"/>
    ${claw(88, "#a39d90", 1.1)}
    ${eye(142, 62, 9.5)}
    ${cheek(134, 82, 8)}`,

  weta: () => `
    ${limb("head", 168, 82, `<path d="M166 82C178 52 184 34 170 14M174 84c14-18 24-40 22-62" stroke="var(--d)" stroke-width="3.5" stroke-linecap="round" fill="none"/>`)}
    <path d="M96 118L66 46 50 164M50 168h-14" stroke="var(--b)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M118 128l-4 36M116 168h12M142 126l10 38M154 168h12" stroke="var(--b)" stroke-width="7" stroke-linecap="round" fill="none"/>
    <path d="M20 118c0-28 32-46 72-46 30 0 50 14 54 34 0 24-24 40-60 40-38 0-66-8-66-28z" fill="var(--a)"/>
    <path d="M24 130c12 9 32 11 62 11 26 0 46-9 58-28-4 20-26 33-58 33-34 0-56-5-62-16z" fill="var(--c)"/>
    <path d="M44 86q-10 24-2 50M66 77q-10 30-3 65M90 73q-9 32-2 70M112 76q-7 30-1 64" stroke="var(--b)" stroke-width="5" stroke-linecap="round" fill="none" opacity=".6"/>
    <path d="M124 74c18-2 32 10 34 28-2 16-14 26-30 28-8-18-10-38-4-56z" fill="var(--b)"/>
    <path d="M132 104c0-20 14-32 32-30 20 2 32 16 32 32 0 18-14 28-32 28-20 0-32-12-32-30z" fill="var(--a)"/>
    ${limb("kick", 84, 116, `<path d="M84 116L32 36" stroke="var(--a)" stroke-width="15" stroke-linecap="round"/><path d="M84 116L32 36" stroke="#fff" stroke-width="15" stroke-linecap="round" opacity=".1"/><path d="M32 36L18 164M20 168H6" stroke="var(--d)" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M30 60l-13-5M28 82l-13-5M25 104l-13-5M23 126l-13-5" stroke="var(--d)" stroke-width="4.5" stroke-linecap="round"/>`)}
    <path d="M98 128l-8 36M90 168h12" stroke="var(--d)" stroke-width="7" stroke-linecap="round" fill="none"/>
    ${eye(166, 96, 10)}
    ${cheek(150, 114, 7)}
    ${smile(164, 116, 18, 6)}`,

  tuna: () => `
    ${limb("tail", 34, 50, `<path d="M16 50C14 28 24 8 46 0c4 18 4 34 2 50z" fill="var(--b)"/>`)}
    <path d="M30 42C18 92 44 130 80 114 108 101 100 64 134 60c14-1 24 4 34 14" stroke="var(--b)" stroke-width="32" stroke-linecap="round" fill="none"/>
    <path d="M34 50C26 96 50 126 80 112 106 100 102 68 134 66c14 0 24 4 34 12" stroke="var(--a)" stroke-width="29" stroke-linecap="round" fill="none"/>
    <path d="M41 58C36 98 56 116 80 104 102 92 104 78 132 80" stroke="var(--c)" stroke-width="7" stroke-linecap="round" fill="none" opacity=".55"/>
    ${limb("tail", 34, 50, `<path d="M30 20q4 10 3 22" stroke="var(--a)" stroke-width="5" stroke-linecap="round" fill="none"/>`)}
    <path d="M136 84c0-20 14-30 32-30 20 0 32 12 32 26 0 16-14 24-34 24-18 0-30-6-30-20z" fill="var(--a)"/>
    <path d="M140 94c14 8 40 8 59-6-3 11-15 16-33 16-13 0-22-3-26-10z" fill="var(--c)"/>
    ${spots([[30, 74, 4], [42, 100, 4], [62, 118, 4], [86, 114, 4], [98, 92, 3.5], [112, 70, 3.5], [148, 66, 3]])}
    <path d="M134 92c4 10 0 22-10 28-6-10-4-22 10-28z" fill="var(--b)"/>
    ${eye(172, 74, 9)}
    ${cheek(156, 90, 7)}
    <path d="M168 94q13 5 28-5" fill="none" stroke="#22303a" stroke-width="3" stroke-linecap="round"/>
    <circle cx="195" cy="76" r="1.9" fill="var(--b)"/>
    <path d="M0 150q12-10 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0c2 18-14 26-44 26H44C14 176-2 168 0 150z" fill="#5ec8ea" opacity=".9"/>
    <path d="M0 150q12-10 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0" fill="none" stroke="#fff" stroke-width="3" opacity=".75"/>
    <g fill="none" stroke="#5ec8ea" stroke-width="3"><circle cx="126" cy="136" r="5"/><circle cx="142" cy="126" r="3.5"/><circle cx="8" cy="116" r="4"/></g>`,

  moa: () => `
    <path d="M100 130v32q0 5 5 5h20M104 166l-12 3" stroke="var(--b)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    ${limb("tail", 24, 110, `<path d="M20 88l-16 1 10 9-13 6 15 7-8 10 18 1z" fill="var(--a)"/>`)}
    <path d="M16 108C10 78 38 58 70 60c22 1 38 0 46-12 8-12 4-40 34-43 24-2 36 10 36 21 0 13-14 18-27 18-11 0-14 4-15 16-2 14 2 22 0 34-4 34-28 52-66 52-34 0-56-14-62-38z" fill="var(--a)"/>
    <path d="M16 108c14 12 34 20 58 17 34-4 59-19 70-46 1 6 1 10 0 15-4 34-28 52-66 52-34 0-56-14-62-38z" fill="var(--b)" opacity=".45"/>
    ${feather([[44, 76, -9, 11], [68, 74, -9, 12], [92, 74, -9, 12], [34, 96, -7, 12], [58, 96, -9, 13], [82, 94, -9, 13], [106, 92, -8, 13], [50, 118, -8, 9], [74, 118, -9, 10], [98, 114, -8, 11], [122, 86, -7, 12], [130, 60, -5, 10], [133, 38, -4, 10]])}
    <path d="M66 134v26q0 5 5 5h22M70 166l-14 3" stroke="var(--d)" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M181 14c13 0 19 6 19 12-8 6-17 7-27 5z" fill="var(--d)"/>
    <path d="M173 32c10 2 18 0 26-5-4 8-15 13-27 9z" fill="#d6b67c"/>
    ${eye(164, 21, 8.5)}
    ${cheek(152, 35, 6)}`,

  pouakai: () => `
    ${limb("wl", 84, 74, `<path d="M86 70C64 34 34 18 2 20c4 12 10 18 18 22-8 2-12 2-16 2 6 12 16 18 28 20-6 4-10 4-16 5 14 14 40 28 70 23z" fill="var(--b)"/><path d="M86 70C64 34 34 18 2 20c30 8 56 26 74 56z" fill="var(--a)"/>`)}
    ${limb("wr", 116, 74, `<path d="M114 70c22-36 52-52 84-50-4 12-10 18-18 22 8 2 12 2 16 2-6 12-16 18-28 20 6 4 10 4 16 5-14 14-40 28-70 23z" fill="var(--b)"/><path d="M114 70c22-36 52-52 84-50-30 8-56 26-74 56z" fill="var(--a)"/>`)}
    ${limb("tail", 102, 126, `<path d="M82 124l-16 34 18-7 7 14 12-12 12 12 6-14 18 7-18-34z" fill="var(--b)"/>`)}
    <path d="M70 92c0-24 12-38 32-38s32 14 32 38c0 28-12 48-32 48S70 120 70 92z" fill="var(--a)"/>
    <path d="M84 106c0-14 8-22 18-22s18 8 18 22c0 18-8 30-18 30s-18-12-18-30z" fill="var(--c)"/>
    <path d="M94 102l5 6 5-6zM102 114l5 6 5-6zM88 114l5 6 5-6zM95 124l5 6 5-6z" fill="var(--a)" opacity=".6"/>
    <path d="M88 136v14M88 152l-7 8M88 152v10M88 152l7 8M116 136v14M116 152l-7 8M116 152v10M116 152l7 8" stroke="var(--d)" stroke-width="6" stroke-linecap="round" fill="none"/>
    ${limb("head", 108, 64, `<path d="M74 44C70 20 86 4 108 4s36 14 34 36c-2 18-16 28-34 28-20 0-32-8-34-24z" fill="var(--c)"/><path d="M74 44C70 20 86 4 108 4c10 0 18 3 24 8-24-2-44 8-50 46-5-4-7-8-8-14z" fill="var(--a)"/><path d="M136 40c8 0 11 4 10 10-8 2-14-1-16-6z" fill="#cf9417"/><path d="M134 22c18-1 28 11 24 32-5-7-12-9-22-9-7-7-7-17-2-23z" fill="var(--d)"/>${eye(120, 32, 9)}<path d="M108 19l22 6" stroke="var(--b)" stroke-width="4" stroke-linecap="round"/>${cheek(108, 50, 7)}`)}`,
});

// Where battles happen: one place for each kind. The far view is a 1600 x 360 strip that
// stands on the horizon; the sky above it and the ground below it are plain colour, so a
// tall phone and a wide wall panel both get a proper place to stand.
const tree = (x, y, s, c = "leaf") => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-8 0l4-60h10l4 60z" fill="var(--trunk)"/><g fill="var(--${c})"><circle cx="0" cy="-92" r="42"/><circle cx="-30" cy="-68" r="30"/><circle cx="32" cy="-66" r="32"/></g><path d="M-22-108q14-20 36-14" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".22"/></g>`;
const peak = (x, w, h, a, b) => `<path d="M${x - w} 362L${x} ${360 - h}l${w} ${h + 2}z" fill="${a}"/><path d="M${x} ${360 - h}l${w} ${h + 2}h-${w * .8}l${w * .16}-${h * .5}z" fill="${b}"/><path d="M${x} ${360 - h}l${w * .26} ${h * .26}-${w * .13} ${h * .05}-${w * .12}-${h * .07}-${w * .14} ${h * .08}-${w * .13}-${h * .06}z" fill="#fff"/>`;
const wave = (x, y) => `M${x} ${y}q16-11 32 0t32 0t32 0`;
const SUN = `<g class="sun"><circle cx="640" cy="86" r="62" fill="#fff" opacity=".35"/><circle cx="640" cy="86" r="41" fill="#ffd65a"/></g>`;
const MOON = `<g class="moon"><path d="M664 42a48 48 0 1 0 28 72 40 40 0 0 1-28-72z" fill="#fff3c4"/><g fill="#fff"><circle cx="500" cy="60" r="3"/><circle cx="560" cy="130" r="2.4"/><circle cx="790" cy="50" r="3"/><circle cx="880" cy="120" r="2.4"/><circle cx="1010" cy="40" r="3"/><circle cx="1180" cy="96" r="2.4"/><circle cx="1390" cy="50" r="3"/><circle cx="1510" cy="130" r="2.4"/><circle cx="330" cy="40" r="2.4"/><circle cx="210" cy="120" r="3"/><circle cx="80" cy="50" r="2.4"/></g></g>`;
const PLACES = {
  water: { sky: ["#7fd3f2", "#e2f7ff"], land: ["#f8e4b2", "#e3bd74"], bit: "#d9b168",
    far: () => `${SUN}${cloud(330, 90, 1.2)}${cloud(930, 70, 1)}${cloud(1330, 110, 1.3)}
      <path d="M0 216h1600v150H0z" fill="#3fa9e0"/><path d="M0 216h1600v16H0z" fill="#8bd3f3"/><path d="M880 222q34-34 104-34t112 34z" fill="#f4dca0"/>${palm(980, 196, .62)}${palm(1016, 200, .44, -1)}
      <path d="${wave(120, 262)}${wave(420, 298)}${wave(610, 258)}${wave(760, 318)}${wave(1010, 280)}${wave(1290, 258)}${wave(1430, 312)}" stroke="#c7ecfb" stroke-width="6" stroke-linecap="round" fill="none"/>
      ${palm(556, 372, 1.15)}${palm(150, 376, 1.7)}${palm(1440, 376, 1.75, -1)}${palm(1270, 368, 1.05, -1)}` },
  fire: { sky: ["#ff9c6b", "#ffe2ae"], land: ["#a5694f", "#6d4133"], bit: "#ffb05c",
    far: () => `<g style="--cloud:#ffd9bd">${cloud(360, 96, 1.3)}${cloud(1210, 80, 1.2)}${cloud(1500, 150, .9)}</g><path d="M0 306C160 236 320 262 470 290 620 226 1010 230 1150 292 1290 240 1460 250 1600 300v66H0z" fill="#cf7f5b"/>
      <g transform="translate(-560 -34) scale(1.32 1.2)">${VOLCANO}</g><g transform="translate(-330 176) scale(.56)">${VOLCANO}</g><g transform="translate(820 160) scale(.6)">${VOLCANO}</g>
      <path d="M0 344C260 306 520 332 800 334s560-26 800 8v24H0z" fill="#b87353"/><g style="--rock:#7d5548">${rock(520, 366, 1.1)}${rock(1090, 366, .8)}${rock(210, 366, 1.5)}${rock(1420, 368, 1.7)}</g>` },
  leaf: { sky: ["#a5e2ee", "#eefad9"], land: ["#69c668", "#3a934c"], bit: "#2f8445",
    far: () => `${SUN}${cloud(420, 84, 1.1)}${cloud(1080, 66, 1.2)}<path d="M0 270C200 170 380 200 560 236 740 150 960 180 1120 232 1300 170 1480 190 1600 246v120H0z" fill="#a9dca0"/><path d="M0 312C220 250 420 276 640 296 860 246 1080 276 1260 292 1400 262 1520 276 1600 300v66H0z" fill="#7ccb76"/>
      ${tree(610, 344, 1.05, "leaf2")}${tree(960, 346, 1.2)}${tree(1040, 352, .8, "leaf2")}${tree(480, 356, 1.5)}${tree(340, 352, 1.1, "leaf2")}${tree(180, 364, 1.9)}${tree(1190, 358, 1.6)}${tree(1330, 356, 1.2, "leaf2")}${tree(1480, 366, 2)}
      ${fern(700, 366, .7)}${fern(880, 366, .6, "leaf2")}${fern(560, 368, .8, "leaf2")}${fern(1090, 368, .9)}${fern(60, 370, 1.2)}${fern(1590, 370, 1.2, "leaf2")}` },
  stone: { sky: ["#a9cdea", "#f7eedd"], land: ["#c9b596", "#92795c"], bit: "#7d6750",
    far: () => `${cloud(300, 80, 1.1)}${cloud(1010, 60, .9)}${cloud(1400, 100, 1.3)}${peak(620, 300, 236, "#a4b0c2", "#8693a8")}${peak(1010, 330, 270, "#9aa7bb", "#7d8aa0")}${peak(250, 300, 210, "#b3bdcc", "#95a1b4")}${peak(1390, 320, 230, "#adb8c9", "#8e9bb0")}${peak(810, 230, 168, "#b8a48c", "#9b876e").replace(/<path[^>]*fill="#fff"\/>$/, "")}
      <path d="M0 344C240 300 460 326 700 322s560 0 900 20v24H0z" fill="#b39d7f"/><g style="--rock:#8f7c67">${rock(540, 366, 1.2)}${rock(1080, 366, 1)}${rock(150, 368, 1.9)}${rock(1450, 370, 2)}${rock(1290, 366, 1)}</g>` },
  sky: { sky: ["#6fb0f3", "#e6f1ff"], land: ["#ffffff", "#c3cff5"], bit: "#b3c1ef",
    far: () => `<g fill="none" stroke-width="17" opacity=".8"><path d="M430 372a376 330 0 0 1 752 0" stroke="#ff8f8f"/><path d="M447 372a359 313 0 0 1 718 0" stroke="#ffc56b"/><path d="M464 372a342 296 0 0 1 684 0" stroke="#fff08a"/><path d="M481 372a325 279 0 0 1 650 0" stroke="#9be29a"/><path d="M498 372a308 262 0 0 1 616 0" stroke="#8fc4ff"/></g>
      ${cloud(240, 120, 1.7)}${cloud(760, 200, .9, .8)}${cloud(1340, 100, 1.5)}${cloud(980, 90, .7, .8)}<g fill="#fff"><ellipse cx="470" cy="350" rx="170" ry="46"/><ellipse cx="400" cy="318" rx="80" ry="54"/><ellipse cx="520" cy="312" rx="66" ry="44"/><ellipse cx="1130" cy="350" rx="190" ry="46"/><ellipse cx="1190" cy="306" rx="86" ry="62"/><ellipse cx="1080" cy="322" rx="70" ry="44"/><ellipse cx="60" cy="350" rx="190" ry="60"/><ellipse cx="1560" cy="350" rx="190" ry="62"/><ellipse cx="800" cy="364" rx="240" ry="26"/></g>` },
};
const TURF = `<svg class="turf" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><g fill="var(--bit)" opacity=".5"><ellipse cx="620" cy="90" rx="34" ry="8"/><ellipse cx="930" cy="150" rx="46" ry="10"/><ellipse cx="760" cy="260" rx="58" ry="12"/><ellipse cx="1010" cy="330" rx="40" ry="9"/><ellipse cx="560" cy="360" rx="50" ry="11"/><ellipse cx="330" cy="130" rx="54" ry="11"/><ellipse cx="160" cy="280" rx="70" ry="14"/><ellipse cx="1240" cy="110" rx="50" ry="10"/><ellipse cx="1430" cy="250" rx="72" ry="14"/><ellipse cx="850" cy="470" rx="80" ry="15"/><ellipse cx="1180" cy="440" rx="66" ry="13"/><ellipse cx="380" cy="470" rx="76" ry="15"/></g></svg>`;
const place = (k) => { const p = PLACES[k]; return `<div class="place" style="--s1:${p.sky[0]};--s2:${p.sky[1]};--g1:${p.land[0]};--g2:${p.land[1]};--bit:${p.bit}"><svg class="far" viewBox="0 0 1600 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${p.far()}</svg><div class="land"><svg class="rim" viewBox="0 0 1200 26" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M0 26V14C200 2 380 0 600 6s420 10 600-2v22z"/></svg>${TURF}</div><div class="dusk"></div><svg class="far up" viewBox="0 0 1600 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${MOON}</svg></div>`; };

// ---------- the sanctuary: drawings ----------
// The land is one picture, 1920 x 1080. Everything that stands on it is a separate piece, so that
// it can be tapped and can stand in front of or behind the animals.
const LAND = () => `<svg class="ground" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><linearGradient id="hv-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--gr1)"/><stop offset="1" style="stop-color:var(--gr2)"/></linearGradient>
  <linearGradient id="hv-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd6f2"/><stop offset="1" stop-color="#3fa9e0"/></linearGradient></defs>
  <g class="day"><circle cx="1130" cy="150" r="104" fill="#fff" opacity=".28"/><circle cx="1130" cy="150" r="66" fill="#ffd65a"/></g>
  <g class="night"><path d="M1168 78a76 76 0 1 0 44 114 64 64 0 0 1-44-114z" fill="#fff3c4"/><g fill="#fff">${[[420, 90, 4], [560, 190, 3], [700, 60, 4], [880, 130, 3], [980, 240, 3], [1330, 70, 4], [1450, 190, 3], [1590, 90, 4], [1800, 60, 3], [300, 210, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g></g>
  ${cloud(560, 130, 1.9)}${cloud(860, 226, 1.2, .8)}${cloud(1450, 120, 1.7)}${cloud(1720, 226, 1.3, .8)}
  <path d="M0 372C180 268 400 262 620 338 820 250 1080 250 1290 326 1500 250 1720 262 1920 326V560H0z" fill="var(--far)"/>
  <g transform="translate(-60 142) scale(.84)">${VOLCANO}</g>
  <path d="M0 424C240 344 500 356 790 408 1050 346 1420 344 1920 398V600H0z" fill="var(--mid)"/>
  <g opacity=".9">${[[338, 398, .72], [404, 404, .5], [1330, 384, .6], [1392, 388, .82], [1466, 390, .56]].map(([x, y, s], i) => tree(x, y, s, i % 2 ? "leaf" : "leaf2")).join("")}</g>
  <path d="M0 462C300 414 640 430 960 446s660-26 960 4V1080H0z" fill="url(#hv-g)"/>
  <g fill="#fff" opacity=".1"><ellipse cx="420" cy="560" rx="260" ry="36"/><ellipse cx="1500" cy="560" rx="300" ry="38"/><ellipse cx="330" cy="860" rx="300" ry="54"/><ellipse cx="1720" cy="1000" rx="240" ry="50"/></g>
  <g class="dim">
  <path d="M742 1080C800 970 600 906 676 806 742 720 968 706 944 616 926 550 858 532 872 440h40c-4 80 92 98 108 172 24 106-196 126-240 208-38 74 142 138 152 260z" fill="#f0dca4"/>
  <path d="M742 1080C800 970 600 906 676 806 742 720 968 706 944 616 926 550 858 532 872 440h10c-8 90 72 112 84 178 18 92-196 100-262 192-60 84 110 158 66 270z" fill="#d9bf80" opacity=".6"/>
  <g class="fence" fill="none" stroke="#c99a5e" stroke-linecap="round"><path stroke-width="9" d="M0 470c150-22 300-32 440-32M0 500c150-22 300-32 440-32M1010 456c280 0 600-22 910 4M1010 486c280 0 600-22 910 4"/><path stroke-width="13" d="${[20, 118, 216, 314, 412].map((x) => `M${x} ${462 - x * .045 - 12}v52`).join("")}${[1030, 1140, 1250, 1360, 1470, 1580, 1690, 1800, 1900].map((x) => `M${x} ${445 - Math.abs(1470 - x) * -.012 - 8}v52`).join("")}"/></g>
  <ellipse cx="1290" cy="866" rx="338" ry="116" fill="#cfb878"/><ellipse cx="1290" cy="858" rx="318" ry="102" fill="url(#hv-w)"/>
  <path d="M1090 824q26-14 52 0t52 0M1330 800q26-14 52 0t52 0M1180 900q30-15 60 0t60 0t60 0M1450 870q22-12 44 0t44 0" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".55"/>
  </g>
  <g fill="var(--rock)"><path d="M1590 954c-3-20 12-34 34-35 24-1 38 13 40 35z"/><path d="M1006 938c-2-14 8-24 24-25 16 0 26 9 28 25z"/><path d="M950 906c-1-10 6-17 17-17s18 6 19 17z"/></g>
  <g stroke="var(--leaf2)" stroke-width="8" stroke-linecap="round" fill="none"><path d="M1620 800c-4-40 2-66 14-92M1636 804c0-34 10-58 26-78M1604 806c-8-30-8-50-4-72"/></g><g fill="#8a5a2b"><rect x="1627" y="672" width="14" height="42" rx="7"/><rect x="1654" y="692" width="13" height="38" rx="6.5"/><rect x="1592" y="700" width="13" height="38" rx="6.5"/></g>
  <g><path d="M-30 1080C10 900 6 600-20 380h120C74 560 84 860 150 1080z" fill="var(--trunk)"/><path d="M40 1080C60 880 50 620 40 380h60C74 560 84 860 150 1080z" fill="var(--trunk2)" opacity=".5"/><path d="M60 452c90-34 190-46 330-38 10 2 10 16 0 18-120 2-220 20-320 66z" fill="var(--trunk)"/><path d="M66 480c90-34 190-46 324-48 10 0 8 0 0 2-120 2-220 20-320 66z" fill="var(--trunk2)" opacity=".6"/>
  <g fill="var(--leaf2)"><circle cx="10" cy="250" r="150"/><circle cx="150" cy="180" r="116"/><circle cx="250" cy="250" r="74"/></g><g fill="var(--leaf)"><circle cx="-10" cy="200" r="130"/><circle cx="120" cy="140" r="100"/><circle cx="222" cy="206" r="62"/><ellipse cx="398" cy="404" rx="34" ry="18" transform="rotate(-18 398 404)"/><ellipse cx="372" cy="440" rx="28" ry="14" transform="rotate(24 372 440)"/></g><path d="M40 90q60-34 120 0M180 160q30-14 56 8" stroke="#fff" stroke-width="12" stroke-linecap="round" fill="none" opacity=".2"/></g>
  <g><path d="M1730 1080C1700 900 1712 740 1742 660c-14-90-10-180 8-236q8-24 36-24H1920v680z" fill="var(--rock)"/><path d="M1730 1080C1700 900 1712 740 1742 660c-14-90-10-180 8-236q6-18 22-22c-18 80-20 160-8 250-22 110-26 240-6 428z" fill="#fff" opacity=".2"/><path d="M1818 470q-10 50 6 96M1880 520q26 14 40 6" stroke="#55646a" stroke-width="7" stroke-linecap="round" fill="none" opacity=".4"/><path d="M1738 418q6-26 40-26h142v28q-20 12-44 2-24 16-50 2-24 14-46 0-22 12-42-6z" fill="var(--gr1)"/>
  <path d="M1648 1080c-6-90 2-170 26-222 14-40 44-62 96-62h150v284z" fill="var(--rock)"/><path d="M1648 1080c-6-90 2-170 26-222 14-40 44-62 96-62-40 26-60 60-66 110-10 60-12 110-4 174z" fill="#fff" opacity=".2"/><path d="M1800 880q30 18 60 4M1750 960q-8 40 4 74" stroke="#55646a" stroke-width="7" stroke-linecap="round" fill="none" opacity=".4"/><path d="M1672 858c10-46 44-74 98-74h150v34q-24 14-50 2-26 16-54 2-26 16-52 4-20 26-92 32z" fill="var(--gr1)"/></g>
  <g>${fern(120, 1086, 1.5)}${fern(210, 1090, 1, "leaf2")}${fern(1700, 1090, 1.3, "leaf2")}${fern(1790, 1094, 1)}</g>
  <g fill="#fff"><circle cx="560" cy="640" r="5"/><circle cx="586" cy="652" r="4"/><circle cx="1120" cy="700" r="5"/><circle cx="1144" cy="690" r="4"/><circle cx="1560" cy="700" r="5"/><circle cx="470" cy="930" r="6"/><circle cx="498" cy="942" r="5"/></g><g fill="#ffd65a"><circle cx="1000" cy="1010" r="6"/><circle cx="1026" cy="1022" r="5"/><circle cx="1240" cy="660" r="5"/><circle cx="260" cy="700" r="5"/><circle cx="1680" cy="680" r="5"/></g>
</svg>`;

// Things for the sanctuary. Each stands on y=222 of a 240 x 240 box.
const lie = (rx = 80, x = 120) => `<ellipse cx="${x}" cy="223" rx="${rx}" ry="${(rx * .13).toFixed(0)}" fill="#0b3b22" opacity=".16"/>`;
const bloom = (x, y, r, c, m = "#ffd65a") => `<g fill="${c}">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(x + r * Math.sin(a * Math.PI / 180)).toFixed(1)}" cy="${(y - r * Math.cos(a * Math.PI / 180)).toFixed(1)}" r="${(r * .72).toFixed(1)}"/>`).join("")}</g><circle cx="${x}" cy="${y}" r="${(r * .55).toFixed(1)}" fill="${m}"/>`;
const frond = (c, turns) => `<g fill="var(--${c})">${turns.flatMap((a) => [1, -1].map((m) => `<path transform="translate(120 106) scale(${m} 1) rotate(${a})" d="M0 0C20-32 64-44 106-18 72-18 34-8 0 0z"/>`)).join("")}</g>`;
const THINGS = {
  apple: { n: "Apple tree", s: "leaves", art: () => `${lie(74)}<path d="M100 222c8-32 8-60 2-92h34c-4 32-2 60 8 92z" fill="var(--trunk)"/><path d="M124 222c-2-32-2-60 0-92h12c-4 32-2 60 8 92z" fill="var(--trunk2)" opacity=".5"/><g fill="var(--leaf2)"><circle cx="62" cy="112" r="44"/><circle cx="178" cy="110" r="46"/><circle cx="120" cy="124" r="46"/></g><g fill="var(--leaf)"><circle cx="118" cy="66" r="56"/><circle cx="66" cy="96" r="40"/><circle cx="172" cy="92" r="42"/></g><path d="M84 40q30-26 62-6" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity=".25"/><g fill="#e5483a">${[[64, 104], [104, 62], [148, 78], [98, 132], [178, 116], [140, 128], [126, 98]].map(([x, y], i) => `<g${i === 5 ? ` class="drop"` : ""}><circle cx="${x}" cy="${y}" r="11"/><path d="M${x} ${y - 10}q2-7 7-8" stroke="var(--trunk2)" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="${x - 4}" cy="${y - 4}" r="3" fill="#fff" opacity=".6"/></g>`).join("")}</g>` },
  pohutu: { n: "Pōhutukawa", s: "leaves", art: () => `${lie(84)}<path d="M112 222C100 180 78 160 56 142l12-10c24 14 38 26 48 40 0-20-4-36-10-52h16c4 16 6 32 6 48 12-20 30-32 54-44l10 12c-26 16-42 40-46 86z" fill="var(--trunk)"/><g fill="#2f7d52"><circle cx="60" cy="112" r="42"/><circle cx="120" cy="86" r="58"/><circle cx="182" cy="110" r="42"/></g><g fill="#3f9763"><circle cx="66" cy="90" r="36"/><circle cx="116" cy="60" r="44"/><circle cx="172" cy="86" r="38"/></g>${[[52, 88], [84, 58], [120, 34], [156, 60], [190, 92], [104, 92], [140, 100], [70, 124], [174, 124], [124, 64]].map(([x, y]) => `<g stroke="#e8343f" stroke-width="4" stroke-linecap="round"><path d="${[-70, -42, -14, 14, 42, 70].map((a) => `M${x} ${y + 6}l${(15 * Math.sin(a * Math.PI / 180)).toFixed(1)} ${(-15 * Math.cos(a * Math.PI / 180)).toFixed(1)}`).join("")}"/></g><circle cx="${x}" cy="${y + 7}" r="4" fill="#ffc14d"/>`).join("")}` },
  ponga: { n: "Ponga", s: "leaves", art: () => `${lie(56)}<path d="M108 222c6-40 6-80 2-116h20c-2 36 0 76 6 116z" fill="#6d4a30"/><g stroke="#4d3220" stroke-width="4" stroke-linecap="round"><path d="M110 200l18-6M111 176l17-6M112 152l16-6M112 128l15-6"/></g>${frond("leaf2", [-66, -32, 2, 30])}${frond("leaf", [-50, -16, 16])}<path d="M118 100c-8-20 0-36 14-34 10 2 8 16-2 14" stroke="#a8d96c" stroke-width="7" stroke-linecap="round" fill="none"/>` },
  flax: { n: "Flax bush", s: "leaves", art: () => `${lie(80)}<g stroke="#5b3a2c" stroke-width="6" stroke-linecap="round" fill="none"><path d="M112 200C108 140 100 90 84 34M130 200c6-60 18-104 36-150"/></g><g fill="#e8553a">${[[84, 34], [90, 52], [76, 50], [95, 72], [81, 70], [166, 50], [158, 68], [172, 68], [152, 86], [166, 88]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="10"/>`).join("")}</g><g fill="var(--leaf2)"><path d="M108 222C70 170 40 130 8 116c40-2 86 30 122 100z"/><path d="M132 222c38-52 68-92 100-106-40-2-86 30-122 100z"/><path d="M104 222C84 150 70 100 44 62c40 24 72 80 86 156z"/><path d="M136 222c20-72 34-122 60-160-40 24-72 80-86 156z"/></g><g fill="var(--leaf)"><path d="M108 222C96 150 100 100 116 56c18 44 24 96 20 166z"/><path d="M100 222C76 176 50 150 26 150c36-10 76 14 104 68z"/><path d="M140 222c24-46 50-72 74-72-36-10-76 14-104 68z"/></g><path d="M118 80c4 44 6 90 4 138" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".25"/>` },
  flowers: { n: "Flower patch", s: "chimes", art: () => `${lie(90)}<g stroke="var(--leaf2)" stroke-width="7" stroke-linecap="round" fill="none"><path d="M44 220c0-26-4-44-8-62M84 220c0-40 4-66 2-100M124 220c-2-30 0-54 6-76M164 220c0-44-2-72 2-108M204 220c0-28 2-44 6-58"/></g><g fill="var(--leaf)"><path d="M44 214c-16-2-26-12-30-26 16 0 28 8 30 26zM84 200c16-4 24-14 26-30-16 4-26 12-26 30zM164 204c-18-4-26-16-28-32 18 4 28 14 28 32zM204 214c14-4 22-12 24-26-14 2-24 10-24 26z"/></g>${bloom(36, 152, 17, "#ff8fb8")}${bloom(86, 112, 21, "#fff", "#ffc12e")}${bloom(130, 138, 18, "#b48cf2")}${bloom(166, 104, 21, "#ff7a59")}${bloom(210, 158, 17, "#4fb3d9", "#fff3b0")}` },
  berries: { n: "Berry bush", s: "leaves", art: () => `${lie(88)}<g fill="var(--leaf2)"><circle cx="58" cy="180" r="42"/><circle cx="182" cy="180" r="42"/><rect x="56" y="180" width="128" height="42" rx="20"/></g><g fill="var(--leaf)"><circle cx="120" cy="142" r="52"/><circle cx="70" cy="162" r="38"/><circle cx="170" cy="162" r="38"/><rect x="60" y="160" width="120" height="54" rx="26"/></g><path d="M92 112q24-18 50-6" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none" opacity=".25"/>${[[64, 158], [84, 188], [104, 132], [122, 172], [142, 138], [166, 184], [180, 156], [146, 202], [104, 206]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#7a3fc4"/><circle cx="${x - 3}" cy="${y - 3}" r="2.6" fill="#fff" opacity=".7"/>`).join("")}` },
  pond: { n: "Lily pond", s: "splash", art: () => `<ellipse cx="120" cy="186" rx="116" ry="42" fill="#cfb878"/><ellipse cx="120" cy="182" rx="106" ry="35" fill="#58bfe6"/><path d="M44 178q14-8 28 0t28 0M136 200q14-8 28 0t28 0" stroke="#fff" stroke-width="4.5" stroke-linecap="round" fill="none" opacity=".6"/><g fill="#3fa653"><path d="M92 196a26 10 0 1 0 6-14l-8 9z"/><path d="M160 176a24 9 0 1 0 5-12l-8 8z"/><path d="M62 192a16 6 0 1 0 4-8l-6 5z"/></g><g fill="#ff9cc4"><path d="M122 186c-14-4-20-14-18-24 8 2 14 8 18 24zM122 186c14-4 20-14 18-24-8 2-14 8-18 24z"/><path d="M122 186c-10-10-10-24 0-34 10 10 10 24 0 34z" fill="#ffc4dc"/></g><circle cx="122" cy="172" r="4" fill="#ffd65a"/><g stroke="var(--leaf2)" stroke-width="6" stroke-linecap="round"><path d="M22 184c-2-26 0-44 6-62M34 176c0-22 4-36 10-50"/></g><g fill="#8a5a2b"><rect x="22" y="96" width="11" height="30" rx="5.5"/><rect x="39" y="102" width="11" height="28" rx="5.5"/></g>` },
  fall: { n: "Waterfall", s: "splash", art: () => `<ellipse cx="120" cy="200" rx="112" ry="26" fill="#cfb878"/><ellipse cx="120" cy="198" rx="100" ry="20" fill="#58bfe6"/><path d="M40 200c-8-50 0-96 26-116 6-36 34-56 62-54 34 2 50 26 54 56 24 20 30 66 20 114z" fill="var(--rock)"/><path d="M40 200c-8-50 0-96 26-116 0 40-10 76-2 116zM66 84c6-36 34-56 62-54-24 10-36 26-40 50z" fill="#fff" opacity=".22"/><path d="M92 44c14-6 44-6 56 0 8 40 4 110 14 156H80c8-46 4-116 12-156z" fill="#8fdcf6"/><path d="M106 52c-2 50-4 100-8 144M122 48c0 50 0 100 2 148M138 54c2 46 2 96 8 142" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75"/><g fill="#fff"><circle cx="82" cy="200" r="12"/><circle cx="102" cy="206" r="14"/><circle cx="126" cy="207" r="15"/><circle cx="148" cy="205" r="13"/><circle cx="164" cy="199" r="11"/></g><g fill="var(--leaf)"><circle cx="58" cy="84" r="17"/><circle cx="76" cy="66" r="15"/><circle cx="178" cy="80" r="17"/><circle cx="164" cy="60" r="13"/></g>` },
  nest: { n: "Nest", s: "chick", art: () => `${lie(94)}<g fill="#fff6df"><ellipse cx="86" cy="160" rx="25" ry="33" transform="rotate(-10 86 160)"/><ellipse cx="156" cy="160" rx="25" ry="33" transform="rotate(10 156 160)"/></g><ellipse cx="121" cy="152" rx="28" ry="37" fill="#d9f1fd"/><g fill="#7cc6e8"><circle cx="112" cy="138" r="5"/><circle cx="130" cy="146" r="6"/><circle cx="118" cy="158" r="4"/></g><g fill="#e8c98c"><circle cx="78" cy="148" r="4"/><circle cx="92" cy="156" r="5"/><circle cx="160" cy="146" r="5"/><circle cx="150" cy="158" r="4"/></g><path d="M22 168c6 36 44 54 98 54s92-18 98-54c-40 18-156 18-196 0z" fill="#a8743f"/><g stroke="#7c5128" stroke-width="6" stroke-linecap="round" fill="none"><path d="M30 184c50 20 130 20 180 0M44 204c50 14 104 14 152 0M20 170l-12-10M220 170l14-12M60 176l-20 34M180 176l22 32M110 184l-14 34M140 184l16 32"/></g>` },
  log: { n: "Hollow log", s: "knock", art: () => `${lie(104)}<path d="M52 138h144c18 0 30 18 30 40s-12 42-30 42H52z" fill="var(--trunk)"/><path d="M60 196h160c-6 16-14 24-24 24H52z" fill="var(--trunk2)" opacity=".55"/><g stroke="var(--trunk2)" stroke-width="5" stroke-linecap="round"><path d="M110 158h54M130 180h64M104 200h40"/></g><ellipse cx="54" cy="179" rx="34" ry="42" fill="#d9b07a"/><ellipse cx="54" cy="180" rx="24" ry="31" fill="#4c3320"/><path d="M90 140c10-16 30-18 40-6 12-12 34-10 40 4 16-8 32-2 36 10z" fill="var(--leaf)"/><g><path d="M176 134c-2-10-2-16 0-22h12c2 8 2 14 0 22z" fill="#fff6df"/><path d="M158 114c2-18 14-26 25-26s22 8 24 26z" fill="#ff7a59"/><circle cx="174" cy="102" r="3.6" fill="#fff"/><circle cx="188" cy="98" r="4" fill="#fff"/></g>` },
  den: { n: "Rock den", s: "knock", art: () => `${lie(106)}<path d="M14 222c-8-44 14-78 50-82 8-44 46-66 84-52 26 10 36 30 36 52 30 6 48 38 42 82z" fill="var(--rock)"/><path d="M14 222c-8-44 14-78 50-82-14 24-20 50-16 82zM64 140c8-44 46-66 84-52-30 4-48 18-56 44z" fill="#fff" opacity=".24"/><path d="M82 222c-4-46 12-72 42-72s46 26 42 72z" fill="#3a3340"/><path d="M96 222c0-32 8-52 28-52" stroke="#55495e" stroke-width="7" stroke-linecap="round" fill="none"/><g stroke="#5d6c72" stroke-width="5" stroke-linecap="round" fill="none" opacity=".55"><path d="M186 160q14 6 16 22M58 168q-12 10-12 24"/></g><g fill="var(--leaf)"><circle cx="150" cy="92" r="14"/><circle cx="168" cy="102" r="12"/><path d="M196 222c0-16 6-26 16-32 2 14-2 24-8 32zM210 222c4-12 12-18 22-20-2 10-8 18-16 20z"/></g>` },
  mud: { n: "Mud bath", s: "gurgle", art: () => `<ellipse cx="120" cy="192" rx="112" ry="36" fill="#7a5233"/><ellipse cx="120" cy="187" rx="100" ry="29" fill="#9b6d45"/><path d="M52 182c30-14 96-16 128-2" stroke="#b98a5e" stroke-width="7" stroke-linecap="round" fill="none"/><g fill="#8a5d3a"><circle cx="86" cy="196" r="13"/><circle cx="154" cy="194" r="16"/><circle cx="118" cy="204" r="9"/></g><g fill="#fff" opacity=".45"><circle cx="82" cy="191" r="4"/><circle cx="149" cy="188" r="5"/></g><g fill="var(--rock)"><path d="M4 206c-2-16 8-26 24-26 14 0 24 10 24 26z"/><path d="M192 208c-1-14 8-22 21-22s22 9 23 22z"/></g><g stroke="var(--leaf2)" stroke-width="6" stroke-linecap="round"><path d="M204 180c-2-18 0-30 6-42M216 182c0-16 4-26 10-36"/></g>` },
  hive: { n: "Beehive", s: "bee", art: () => `${lie(70)}<path d="M58 200h124v10H58zM70 208h12v14H70zM158 208h12v14h-12z" fill="var(--trunk2)"/><path d="M64 200c-8-18 0-34 12-40-6-18 4-32 16-36-2-18 12-30 28-30s30 12 28 30c12 4 22 18 16 36 12 6 20 22 12 40z" fill="#f3b63f"/><g stroke="#cf8a1e" stroke-width="6" stroke-linecap="round" fill="none"><path d="M70 162c30 10 70 10 100 0M88 126c20 8 44 8 64 0M64 196h112"/></g><path d="M106 200c-2-20 4-30 14-30s16 10 14 30z" fill="#5b3a18"/><g class="bees">${[[36, 96, 1], [196, 70, -1], [178, 128, -1]].map(([x, y, f]) => `<g transform="translate(${x} ${y}) scale(${f} 1)"><ellipse cx="-4" cy="-11" rx="8" ry="6" fill="#e6f6ff" transform="rotate(-24 -4 -11)"/><ellipse cx="6" cy="-11" rx="8" ry="6" fill="#fff" transform="rotate(18 6 -11)"/><ellipse rx="14" ry="10" fill="#ffd04a"/><path d="M-3-9v18M5-8v16" stroke="#3a2a1a" stroke-width="4.5"/><circle cx="10" cy="-2" r="2" fill="#22303a"/></g>`).join("")}</g>` },
  shrooms: { n: "Toadstools", s: "boing", art: () => `${lie(78)}<path d="M96 220c6-30 6-50 2-74h42c-4 24-2 44 6 74z" fill="#fff3dc"/><path d="M34 152c4-54 46-80 86-80s80 26 84 80c-50 16-120 16-170 0z" fill="#ea4b3c"/><path d="M34 152c50 16 120 16 170 0-6 14-40 20-85 20s-79-6-85-20z" fill="#ffd9c2"/><g fill="#fff"><circle cx="78" cy="120" r="13"/><circle cx="120" cy="96" r="15"/><circle cx="162" cy="122" r="13"/><circle cx="118" cy="138" r="9"/></g><path d="M190 220c3-16 3-26 1-36h20c-2 10-1 20 3 36z" fill="#fff3dc"/><path d="M168 188c2-24 18-34 33-34s31 10 33 34c-18 6-48 6-66 0z" fill="#ff8a4a"/><circle cx="192" cy="174" r="5" fill="#fff"/><circle cx="210" cy="170" r="6" fill="#fff"/><path d="M36 220c2-10 2-18 1-26h14c-1 8 0 16 2 26z" fill="#fff3dc"/><path d="M20 198c2-18 13-26 24-26s22 8 24 26c-14 5-34 5-48 0z" fill="#f7a63c"/>` },
  swing: { n: "Tyre swing", s: "creak", art: () => `${lie(96)}<path d="M36 222L74 44M112 222L74 44M128 222l38-178M204 222L166 44" stroke="var(--trunk)" stroke-width="12" stroke-linecap="round"/><path d="M58 44h124" stroke="var(--trunk2)" stroke-width="15" stroke-linecap="round"/><g class="sway"><path d="M120 48v78" stroke="#e8d3a0" stroke-width="6"/><circle cx="120" cy="156" r="30" fill="none" stroke="#3f464d" stroke-width="18"/><circle cx="120" cy="156" r="33" fill="none" stroke="#6c757d" stroke-width="3" stroke-dasharray="7 9"/></g>` },
  house: { n: "Bird house", s: "chick", art: () => `${lie(40)}<path d="M112 222V130h16v92z" fill="var(--trunk)"/><path d="M68 76h104v64q0 6-6 6H74q-6 0-6-6z" fill="#4fb3d9"/><path d="M120 76h52v64q0 6-6 6h-46z" fill="#2f8bb2" opacity=".5"/><path d="M52 84L120 28l68 56-9 10-59-48-59 48z" fill="#ff7a59"/><circle cx="120" cy="106" r="18" fill="#22303a"/><path d="M108 132h24" stroke="var(--trunk2)" stroke-width="7" stroke-linecap="round"/><g class="peeper"><circle cx="120" cy="108" r="13" fill="#ffd65a"/><circle cx="125" cy="104" r="3" fill="#22303a"/><path d="M131 107l9 3-9 4z" fill="#ff8a3c"/></g>` },
  lights: { n: "Lantern lights", s: "chimes", art: () => `${lie(20, 30)}${lie(20, 210)}<path d="M24 222V60h11v162zM205 222V60h11v162z" fill="var(--trunk)"/><path d="M30 66c40 62 140 62 180 0" stroke="#5b4636" stroke-width="4.5" fill="none"/>${[[52, 92, "#ff7a59"], [86, 111, "#ffd65a"], [120, 117, "#6cc24a"], [154, 111, "#4fb3d9"], [188, 92, "#ff8fb8"]].map(([x, y, c]) => `<circle class="glowy" opacity=".0" cx="${x}" cy="${y + 20}" r="27" fill="${c}"/><path d="M${x - 5} ${y}h10v7h-10z" fill="#5b4636"/><ellipse cx="${x}" cy="${y + 21}" rx="14" ry="16" fill="${c}"/><ellipse cx="${x - 4}" cy="${y + 16}" rx="4" ry="6" fill="#fff" opacity=".65"/>`).join("")}<circle cx="29" cy="56" r="9" fill="#ffd65a"/><circle cx="211" cy="56" r="9" fill="#ffd65a"/>` },
  mill: { n: "Windmill", s: "whirl", art: () => `${lie(60)}<path d="M82 222l14-120h48l14 120z" fill="#fff6df"/><path d="M122 222V102h22l14 120z" fill="#e6d3a8"/><path d="M88 106c4-22 18-34 32-34s28 12 32 34z" fill="#ff7a59"/><path d="M108 222v-28q0-12 12-12t12 12v28z" fill="var(--trunk2)"/><circle cx="120" cy="146" r="9" fill="#4fb3d9"/><g class="sails"><g fill="#fff" stroke="#c99a5e" stroke-width="4" stroke-linejoin="round">${[45, 135, 225, 315].map((a) => `<path transform="rotate(${a} 120 92)" d="M118 90V22h24v50z"/>`).join("")}</g><circle cx="120" cy="92" r="9" fill="#a8743f"/></g>` },
};
const thingPic = (k, cls = "") => `<svg class="th ${cls}" viewBox="0 0 240 240" aria-hidden="true">${THINGS[k].art()}</svg>`;

// ---------- the second sanctuary: a drawing of the shore ----------
// For whoever comes out of the album's packs. Sea on the left, a meadow in the middle, tall grass and rocks on the
// right. Like the first one it is one still picture, 1920 x 1080. Its own colours are in the styles (.shore).
const tuftBig = (x, y, s, c = "leaf") => `<g transform="translate(${x} ${y}) scale(${s})" fill="var(--${c})"><path d="M-48-3q46 17 90 0l-8-14h-74z"/><path d="M-46 0C-50-34-62-62-84-86c30 14 48 42 56 86zM-26 0C-32-48-34-84-52-122c28 32 40 74 44 122zM-8 0c-4-60 2-104 10-146 14 44 14 92 8 146zM10 0c2-48 16-86 42-114-14 38-18 74-22 114zM28 0c6-38 24-66 56-84-22 26-34 50-38 84z"/></g>`;
const SHORE = () => `<svg class="ground" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><linearGradient id="sh-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--gr1)"/><stop offset="1" style="stop-color:var(--gr2)"/></linearGradient>
  <linearGradient id="sh-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sea1)"/><stop offset="1" style="stop-color:var(--sea2)"/></linearGradient>
  <linearGradient id="sh-b"><stop offset="0" stop-color="#ffe89a" stop-opacity=".5"/><stop offset="1" stop-color="#ffe89a" stop-opacity="0"/></linearGradient>
  <linearGradient id="sh-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sand1)"/><stop offset="1" style="stop-color:var(--sand2)"/></linearGradient></defs>
  <g class="day"><circle cx="640" cy="168" r="106" fill="#fff" opacity=".28"/><circle cx="640" cy="168" r="66" fill="#ffd65a"/></g>
  <g class="night"><path d="M678 96a76 76 0 1 0 44 114 64 64 0 0 1-44-114z" fill="#fff3c4"/><g fill="#fff">${[[120, 90, 4], [260, 210, 3], [410, 70, 4], [860, 90, 3], [980, 290, 3], [1270, 60, 4], [1390, 170, 3], [1560, 80, 4], [1760, 150, 3], [1860, 60, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g></g>
  ${cloud(250, 190, 1.9)}${cloud(846, 262, 1.1, .8)}${cloud(1300, 120, 1.7)}${cloud(1770, 190, 1.4, .85)}
  <g class="day" transform="translate(440 144) scale(.82)"><path d="M0-92c56 0 88 40 88 86 0 44-40 74-58 104h-60C-48 68-88 38-88-6c0-46 32-86 88-86z" fill="#ff7a6b"/><path d="M0-92c26 0 40 40 40 86 0 44-16 74-24 104h-32C-24 68-40 38-40-6c0-46 14-86 40-86z" fill="#fff3d6"/><path d="M0-92c10 0 14 40 14 86 0 44-6 74-9 104H-5C-8 68-14 38-14-6c0-46 4-86 14-86z" fill="#4fb6c9"/><path d="M-26 100l8 30M26 100l-8 30" stroke="#8a5a2b" stroke-width="4"/><path d="M-20 130h40v20q0 8-8 8h-24q-8 0-8-8z" fill="#b9793f"/><path d="M-20 130h40v7h-40z" fill="#8a5a2b"/></g>
  <g fill="var(--far)"><path d="M860 470L1090 262q18-14 36 0L1300 430 1420 238q18-20 38 0l150 170 122-120q16-12 32 0l158 150v60H860z"/></g>
  <g fill="var(--far2)"><path d="M1108 257q10-2 18 5L1300 430l-20 40h-90z"/><path d="M1438 228q10 0 20 10l150 170-20 62h-90z"/><path d="M1746 284q8-2 16 4l158 150v32h-90z"/></g>
  <g fill="#fff" opacity=".92"><path d="M1050 298l40-36q18-14 36 0l42 40-28 14-22-16-26 18-20-16z"/><path d="M1384 296l36-58q18-20 38 0l46 52-26 16-26-18-24 20-20-20z"/><path d="M1696 320l34-32q16-12 32 0l38 36-24 12-20-14-22 16-18-14z"/></g>
  <path d="M0 436h1200v300H0z" fill="url(#sh-w)"/><path d="M0 436h1200v9H0z" fill="#fff" opacity=".45"/>
  <path d="M560 500q24-12 48 0t48 0M120 540q28-14 56 0t56 0t56 0M360 588q28-14 56 0t56 0M700 548q22-12 44 0t44 0M860 488q18-10 36 0t36 0M60 620q28-14 56 0t56 0" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".5"/>
  <g transform="translate(330 452)"><path d="M-128 4C-104-22-50-36 6-36s108 14 128 40z" fill="var(--sand2)"/><path d="M-104-8C-80-34-34-46 14-44c44 2 78 14 98 36z" fill="var(--leaf)"/><path d="M-24-40l10-126h38l10 126z" fill="#fff7ea"/><path d="M-20-86l4-36h42l4 36zM-24-40l2-22h54l2 22z" fill="#ff7a6b"/><path d="M6-166h18l10 126H12z" fill="#0b2a4a" opacity=".12"/><path d="M-22-166h54v-8h-54z" fill="#7c5128"/><path d="M-10-174h30v-24h-30z" fill="#ffd65a"/><path d="M-18-198h46L5-222z" fill="#ff7a6b"/><g class="night"><path d="M20-188L420-262v128z" fill="url(#sh-b)"/><path transform="scale(-1 1)" d="M10-188L330-248v104z" fill="url(#sh-b)"/></g></g>
  <g transform="translate(758 500)"><path d="M-52 0h104c-6 22-20 32-36 32h-34C-34 32-46 22-52 0z" fill="#c8693a"/><path d="M-3-104h7V0h-7z" fill="#7c5128"/><path d="M8-98C40-66 52-38 54-10H8z" fill="#fff7ea"/><path d="M-8-86c-22 26-34 50-38 76h38z" fill="#ffc64d"/></g>
  <path d="M900 520C1040 436 1220 404 1420 428c190-34 350-26 500 0v300H880z" fill="var(--mid)"/>
  <g opacity=".95">${[[1236, 440, .62], [1300, 432, .86], [1366, 438, .54], [1716, 432, .7], [1782, 430, .92], [1852, 436, .6]].map(([x, y, s], i) => tree(x, y, s, i % 2 ? "leaf" : "leaf2")).join("")}</g>
  <path d="M0 640C170 612 360 606 560 566c120-24 240-20 330-6V1080H0z" fill="url(#sh-s)"/>
  <path d="M0 648C170 620 360 614 560 574c30-6 60-10 90-12-14-8-50-14-96-6C350 596 170 600 0 628z" fill="#fff" opacity=".8"/>
  <g><path d="M-10 566h206v16H-10z" fill="#c99a5e"/><path d="M-10 578h206v8H-10z" fill="#8a5a2b"/><path d="M20 582v74M84 582v66M150 582v58M190 582v50" stroke="#8a5a2b" stroke-width="13" stroke-linecap="round"/><path d="M30 566v16M70 566v16M112 566v16M152 566v16" stroke="#8a5a2b" stroke-width="3" opacity=".6"/></g>
  <path d="M620 1080C520 960 566 860 640 780 700 716 652 640 790 566 960 480 1180 486 1390 500s380-22 530 2V1080z" fill="url(#sh-g)"/>
  <path d="M620 1080C520 960 566 860 640 780 700 716 652 640 790 566c22-12 44-22 68-30-110 70-90 160-160 240-70 84-108 180-10 304z" fill="#fff" opacity=".16"/>
  <g class="day" fill="#fff" opacity=".1"><ellipse cx="1080" cy="600" rx="240" ry="32"/><ellipse cx="960" cy="880" rx="280" ry="50"/><ellipse cx="1500" cy="800" rx="300" ry="46"/></g>
  <g class="dim"><path d="M1100 1080c-40-80 60-150 30-230-26-70-150-70-160-150-6-60 90-90 80-190h44c22 100-60 130-56 186 6 70 160 60 182 150 20 84-62 150-10 234z" fill="var(--sand1)"/><path d="M1100 1080c-40-80 60-150 30-230-26-70-150-70-160-150-6-60 90-90 80-190h12c8 104-76 134-72 192 8 74 136 76 158 148 24 80-66 150-28 230z" fill="var(--sand2)" opacity=".7"/></g>
  <g>${tuftBig(1262, 640, .62, "leaf2")}${tuftBig(1392, 620, .56)}${tuftBig(1540, 640, .6, "leaf2")}${tuftBig(1206, 838, .8)}${tuftBig(1480, 812, .78, "leaf2")}${tuftBig(1580, 850, .86)}</g>
  <g><path d="M1920 1080V498c-40-26-92-20-112 14-60 0-92 44-84 96-40 14-58 60-44 108-34 30-44 84-16 126-30 60-20 170 0 238z" fill="var(--rock)"/><path d="M1664 1080c-20-68-30-178 0-238-28-42-18-96 16-126-14-48 4-94 44-108-8-52 24-96 84-96-34 30-46 66-38 108-40 30-50 72-34 116-32 40-36 86-10 126-28 66-28 150-14 218z" fill="#fff" opacity=".24"/>
    <path d="M1796 846c0-66 26-104 68-104 24 0 42 10 56 28v158h-124z" fill="#4a4152"/><path d="M1818 846c0-50 18-82 46-82" stroke="#6d6178" stroke-width="8" stroke-linecap="round" fill="none"/><path d="M1748 640q18 14 14 40M1716 780q-14 24 2 46M1850 560q26 8 34 28" stroke="#4a4152" stroke-width="7" stroke-linecap="round" fill="none" opacity=".35"/>
    <g fill="var(--gr1)"><path d="M1800 520q2-28 40-32h80v26q-22 14-44 2-20 18-42 4-18 12-34 0z"/><path d="M1716 618q2-22 34-26 26-2 36 12-10 18-30 12-18 14-40 2z"/></g></g>
  <g fill="var(--rock)"><path d="M520 716c-3-20 12-34 34-35 24-1 38 13 40 35z"/><path d="M470 726c-1-12 6-20 19-20s20 7 21 20z"/><path d="M80 1016c-4-26 14-44 44-46 32-1 50 16 52 46z"/></g><path d="M528 700q6-12 20-13M92 996q8-16 26-18" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".4"/>
  <g transform="translate(396 1010) rotate(-14)"><path d="M0-34l10 22 24 2-18 16 6 24L0 17l-22 13 6-24-18-16 24-2z" fill="#ff8f6b" stroke="#ff8f6b" stroke-width="12" stroke-linejoin="round"/><g fill="#ffd0b8"><circle cy="-16" r="3"/><circle cx="14" cy="-4" r="3"/><circle cx="-14" cy="-4" r="3"/><circle cx="9" cy="13" r="3"/><circle cx="-9" cy="13" r="3"/><circle r="4"/></g></g>
  <g transform="translate(262 760) rotate(10)"><path d="M0 20C-30 16-38-6-28-22-14-36 14-36 28-22 38-6 30 16 0 20z" fill="#ffc4d4"/><path d="M0 18L-22-20M0 18l-8-46M0 18l8-46M0 18l22-38" stroke="#ef8fab" stroke-width="4" stroke-linecap="round"/></g>
  <g fill="none" stroke="var(--sand2)" stroke-width="7" stroke-linecap="round" opacity=".8"><path d="M120 850q34-14 68 0M300 910q30-12 60 0M70 940q24-10 48 0M430 880q24-10 48 0"/></g>
  <g>${[[700, 660, "#fff"], [728, 676, "#ffd65a"], [886, 650, "#ff9cc4"], [820, 980, "#fff"], [850, 996, "#c9a6ff"], [1310, 1010, "#ff9cc4"], [1340, 1026, "#fff"], [1236, 560, "#fff"], [1560, 980, "#ffd65a"], [1590, 994, "#fff"], [1420, 700, "#c9a6ff"], [690, 880, "#ffd65a"], [980, 560, "#c9a6ff"]].map(([x, y, c]) => bloom(x, y, 8, c, c === "#ffd65a" ? "#ff9f43" : "#ffd65a")).join("")}</g>
  <g>${tuftBig(1690, 1092, 1.1, "leaf2")}${fern(660, 1092, 1.2, "leaf2")}${fern(1560, 1096, 1.1)}</g>
</svg>`;

// ---------- looking after them: drawings ----------
// Food and tools, each in a 120 x 120 box.
const leafy = (x, y, r, s = 1, c = "#4fae55") => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0C4-20 22-30 44-26 42-6 24 6 0 0z" fill="${c}"/><path d="M4-2C16-12 26-17 36-21" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".45"/></g>`;
const frondlet = (r, c) => `<g transform="translate(60 108) rotate(${r})"><path d="M0 0C-3-34-3-60 0-92" stroke="${c}" stroke-width="5" stroke-linecap="round" fill="none"/><g fill="${c}">${[-20, -34, -48, -62, -75, -86].map((y, i) => { const w = 24 - i * 3; return `<path d="M0 ${y}C${w * .4} ${y - 10} ${w} ${y - 12} ${w + 3} ${y - 8} ${w} ${y - 1} ${w * .5} ${y + 3} 0 ${y}zM0 ${y}C-${w * .4} ${y - 10}-${w} ${y - 12}-${w + 3} ${y - 8}-${w} ${y - 1}-${w * .5} ${y + 3} 0 ${y}z"/>`; }).join("")}</g></g>`;
const FOODS = {
  meat: { n: "meat", c: "#c4613a", art: `<path d="M74 76l22 22" stroke="#ecd3a2" stroke-width="14" stroke-linecap="round"/><circle cx="92" cy="106" r="10" fill="#ecd3a2"/><circle cx="105" cy="93" r="10" fill="#f3dfb6"/><path d="M18 26C40 2 84 12 90 48c4 26-16 44-40 42C22 88 0 48 18 26z" fill="#c4613a"/><path d="M90 48c4 26-16 44-40 42-10-1-19-6-26-14 34 8 58-10 56-52 5 6 9 14 10 24z" fill="#9c4526" opacity=".55"/><path d="M28 34c10-12 26-14 38-6" stroke="#f0a27c" stroke-width="9" stroke-linecap="round" fill="none"/>` },
  fish: { n: "fish", c: "#5fa8dc", art: `<path d="M84 62l28-24c4 16 4 32 0 48z" fill="#3f86bd"/><path d="M8 62C22 34 62 26 92 62 62 98 22 90 8 62z" fill="#5fa8dc"/><path d="M12 68C30 90 64 92 92 62 72 74 40 78 12 68z" fill="#d8effb"/><path d="M46 36c8-12 22-14 32-8-2 8-6 14-12 18z" fill="#3f86bd"/><path d="M52 50q8 12 0 24M66 50q7 11 0 22" stroke="#3f86bd" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="28" cy="56" r="6.5" fill="#fff"/><circle cx="27" cy="56" r="3.6" fill="#22303a"/>` },
  fern: { n: "ferns", c: "#4fae55", art: `${frondlet(-34, "#2f8d4b")}${frondlet(34, "#2f8d4b")}${frondlet(0, "#5cbf5c")}` },
  leaves: { n: "leaves", c: "#4fae55", art: `<path d="M22 110C40 84 62 54 100 18" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round" fill="none"/>${leafy(40, 86, -86, .95, "#2f8d4b")}${leafy(58, 62, -88, 1, "#4fae55")}${leafy(76, 42, -84, .9, "#2f8d4b")}${leafy(42, 84, 16, .95, "#5cbf5c")}${leafy(60, 60, 18, 1, "#2f8d4b")}${leafy(80, 38, 22, .8, "#5cbf5c")}` },
  berries: { n: "berries", c: "#e5483a", art: `<path d="M60 14C54 30 40 40 34 56M60 14c2 18 0 30-2 44M60 14c8 14 20 26 26 40" stroke="#6b8f3c" stroke-width="5" stroke-linecap="round" fill="none"/>${leafy(60, 18, 12, .95)}${leafy(58, 18, -120, .8, "#2f8d4b")}${[[34, 66], [60, 72], [86, 64], [46, 92], [74, 94]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="17" fill="${i % 2 ? "#d8342b" : "#ee5a45"}"/><circle cx="${x - 6}" cy="${y - 6}" r="4.5" fill="#fff" opacity=".7"/>`).join("")}` },
  worm: { n: "worms", c: "#f08aa0", art: `<path d="M14 86c12 14 26 8 30-10s18-26 30-12 24 6 28-14" stroke="#f08aa0" stroke-width="19" stroke-linecap="round" fill="none"/><path d="M26 86l6-10M46 66l12-2M74 64l-2 12M92 66l-8-8" stroke="#cf5f7a" stroke-width="4.5" stroke-linecap="round"/><path d="M98 34v22" stroke="#f08aa0" stroke-width="22" stroke-linecap="round"/><circle cx="94" cy="36" r="4.6" fill="#fff"/><circle cx="105" cy="36" r="4.6" fill="#fff"/><circle cx="95" cy="37" r="2.4" fill="#22303a"/><circle cx="106" cy="37" r="2.4" fill="#22303a"/><path d="M94 46q5 5 11 0" stroke="#22303a" stroke-width="3" stroke-linecap="round" fill="none"/>` },
  kowhai: { n: "kōwhai flowers", c: "#ffcf2e", art: `<path d="M10 24C40 12 80 12 110 26" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round" fill="none"/>${leafy(20, 22, 100, .5)}${leafy(98, 20, 60, .5)}${[[36, 18, 8], [64, 14, -2], [90, 20, -10]].map(([x, y, r], i) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${i === 1 ? 1.12 : .95})"><path d="M0 0v14" stroke="#6b8f3c" stroke-width="4" stroke-linecap="round"/><path d="M-9 14q9-8 18 0l-2 10H-7z" fill="#9a7b2a"/><path d="M-9 22C-18 40-16 60-10 74q5 6 10-2 5 8 10 2C16 60 18 40 9 22z" fill="#ffcf2e"/><path d="M0 24v46M-8 30c-4 14-4 28 0 40" stroke="#dc9e0c" stroke-width="3" stroke-linecap="round" fill="none"/></g>`).join("")}` },
  moth: { n: "moths", c: "#c9a06c", art: `<g fill="#b98a55"><path d="M56 58C40 26 10 22 6 34c-2 18 16 38 50 34zM64 58c16-32 46-36 50-24 2 18-16 38-50 34z"/></g><g fill="#d9b684"><path d="M56 64C36 62 18 78 22 92c12 8 30-4 36-22zM64 64c20-2 38 14 34 28-12 8-30-4-36-22z"/></g><g fill="#7a5632"><circle cx="30" cy="44" r="7"/><circle cx="90" cy="44" r="7"/><circle cx="38" cy="80" r="5"/><circle cx="82" cy="80" r="5"/></g><ellipse cx="60" cy="68" rx="9" ry="24" fill="#8a6238"/><path d="M56 46C50 34 44 28 36 26M64 46c6-12 12-18 20-20" stroke="#7a5632" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="56" cy="52" r="3.4" fill="#fff"/><circle cx="64" cy="52" r="3.4" fill="#fff"/>` },
  beetle: { n: "beetles", c: "#3f7f5b", art: `<g stroke="#2d3a34" stroke-width="6" stroke-linecap="round" fill="none"><path d="M34 52L16 42M30 70H10M36 88L20 102M86 52l18-10M90 70h20M84 88l16 14M50 26C46 16 40 12 32 12M70 26c4-10 10-14 18-14"/></g><circle cx="60" cy="34" r="17" fill="#2d3a34"/><path d="M60 40c26 0 34 20 34 38s-14 32-34 32-34-14-34-32 8-38 34-38z" fill="#3f8f63"/><path d="M60 42v66" stroke="#2a6344" stroke-width="5"/><path d="M38 62c2-8 8-13 14-14" stroke="#a8e2bf" stroke-width="7" stroke-linecap="round" fill="none"/><circle cx="53" cy="30" r="3.6" fill="#fff"/><circle cx="67" cy="30" r="3.6" fill="#fff"/>` },
  shoots: { n: "juicy green shoots", c: "#7ac74f", art: `<g stroke-linecap="round" fill="none" stroke-width="9"><path d="M60 108C52 70 42 44 22 22" stroke="#5fae3c"/><path d="M62 108c4-40 14-66 36-88" stroke="#5fae3c"/><path d="M60 108C58 66 58 40 62 10" stroke="#8ed85e"/><path d="M56 108C44 86 30 72 12 64M66 108c10-22 22-34 42-42" stroke="#7ac74f"/></g><rect x="38" y="82" width="44" height="13" rx="6.5" fill="#e8c06a"/>` },
};
const foodPic = (k, cls = "") => `<svg class="food ${cls}" viewBox="0 0 120 120" aria-hidden="true">${FOODS[k].art}</svg>`;

const FOAM = `<svg viewBox="0 0 60 60" aria-hidden="true"><g fill="#fff"><circle cx="30" cy="32" r="18"/><circle cx="14" cy="34" r="12"/><circle cx="46" cy="34" r="12"/><circle cx="22" cy="18" r="12"/><circle cx="40" cy="18" r="11"/><circle cx="30" cy="48" r="11"/></g><g fill="#cfeefb"><circle cx="24" cy="30" r="5"/><circle cx="42" cy="38" r="4"/><circle cx="37" cy="20" r="3.6"/><circle cx="16" cy="38" r="3"/></g></svg>`;
const MUD = `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 6c8-2 10 6 17 7 8 2 9 9 6 15 3 6 2 13-5 15-3 7-9 9-16 6-7 5-15 3-17-5C7 42 3 35 7 29c-3-8 1-14 9-14 2-7 7-10 14-9z" fill="#7a5233" stroke="#f6e6cd" stroke-opacity=".75" stroke-width="3"/><path d="M20 20c5-6 12-6 17-3" stroke="#a97b52" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="38" cy="36" r="4.5" fill="#5f3e25"/><circle cx="25" cy="38" r="3" fill="#5f3e25"/></svg>`;
// For a card: the muddy puddle that it stands in when it needs a bath, 200 x 40, and the paddling pool it has one in, 300 x 110, with
// the water around the middle. MURK is the mud in that water, which the shower washes away.
const PUDDLE = `<svg viewBox="0 0 200 40" aria-hidden="true"><path d="M12 22C8 12 34 13 46 8c18-7 34 0 54-3 24-4 42 0 54 4 16 1 34 5 34 14 2 9-20 8-34 12-18 5-34 1-52 3-26 2-44 0-58-4-18-1-31-4-32-12z" fill="#7a5233"/><path d="M26 22c0-7 22-7 34-10 16-4 28 0 42-2 20-2 34 0 44 3 14 1 28 4 28 9 0 6-16 5-28 8-16 3-30 1-44 2-22 1-36 0-48-3-14 0-28-2-28-7z" fill="#94693f"/><path d="M52 18q14-5 30-3M118 27q16 2 30-3" stroke="#b98a5e" stroke-width="3.500" stroke-linecap="round" fill="none"/><ellipse cx="7" cy="31" rx="6" ry="2.600" fill="#7a5233"/><ellipse cx="190" cy="12" rx="7" ry="2.800" fill="#7a5233"/></svg>`;
const MURK = `<svg class="murk" viewBox="0 0 300 110" aria-hidden="true"><g fill="#7a5233"><path d="M66 66v14a6 6 0 0 0 12 0v-1a4.500 4.500 0 0 1 9 0v10a6 6 0 0 0 12 0V68zM204 70v17a6 6 0 0 0 12 0v-6a4.500 4.500 0 0 1 9 0v2a6 6 0 0 0 12 0V64zM142 72v14a6 6 0 0 0 12 0V72z"/><ellipse cx="150" cy="50" rx="119" ry="30"/></g><ellipse cx="150" cy="53" rx="116" ry="26" fill="#94693f"/><path d="M62 52q12-6 24 0t24 0M190 62q12-6 24 0t24 0M118 70q10-5 20 0t20 0M196 42q9-4 18 0t18 0" stroke="#b98a5e" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M96 63c4-9 16-10 24-5-6 8-16 10-24 5z" fill="#6fae4a"/><path d="M99 63q9-1 17-4" stroke="#4c8733" stroke-width="1.800" stroke-linecap="round" fill="none"/></svg>`;
const POOL = `<svg class="pool" viewBox="0 0 300 110" aria-hidden="true"><ellipse cx="150" cy="70" rx="149" ry="39" fill="#0b3b22" opacity=".17"/><ellipse cx="150" cy="57" rx="147" ry="43" fill="#ff8f77"/><path d="M3 57c0 24 66 47 147 47s147-23 147-47c0 14-60 34-147 34S3 71 3 57z" fill="#e36a52"/><path d="M17 54a133 36.500 0 0 0 266 0" fill="none" stroke="#fff" stroke-width="12" stroke-dasharray="30 34" stroke-dashoffset="-20"/><ellipse cx="150" cy="50" rx="119" ry="30" fill="#2f9bc8"/><ellipse cx="150" cy="53" rx="116" ry="26" fill="#58bfe6"/><path d="M66 50q12-6 24 0t24 0M186 62q12-6 24 0t24 0M150 40q9-4 18 0t18 0" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".6"/></svg>`;
const SUDS = `<svg class="suds" viewBox="0 0 300 110" aria-hidden="true"><g fill="#fff">${[[58, 50, 20, 9], [92, 40, 24, 10], [120, 60, 26, 11], [150, 44, 30, 12], [182, 62, 27, 11], [212, 42, 24, 10], [242, 52, 20, 9], [150, 70, 22, 8]].map(([x, y, a, b]) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}"/>`).join("")}</g><g fill="#cfeefb"><circle cx="92" cy="40" r="5"/><circle cx="154" cy="46" r="6"/><circle cx="206" cy="44" r="4"/><circle cx="122" cy="61" r="4"/><circle cx="186" cy="62" r="5"/></g></svg>`;
const SPONGE = `<path d="M16 46q0-14 14-14h60q14 0 14 14v34q0 14-14 14H30q-14 0-14-14z" fill="#ffd24a"/><path d="M16 66h88v14q0 14-14 14H30q-14 0-14-14z" fill="#f0b028"/><g fill="#e09a1c"><circle cx="36" cy="50" r="6"/><circle cx="58" cy="44" r="4"/><circle cx="80" cy="54" r="7"/><circle cx="50" cy="60" r="4"/><circle cx="92" cy="74" r="4"/><circle cx="40" cy="78" r="5"/><circle cx="68" cy="76" r="6"/></g><g fill="#fff"><circle cx="24" cy="30" r="11"/><circle cx="42" cy="22" r="14"/><circle cx="64" cy="24" r="12"/><circle cx="82" cy="30" r="9"/></g>`;
const SHOWER = `<path d="M78 112C104 96 108 60 96 34" stroke="#8fa3b0" stroke-width="13" stroke-linecap="round" fill="none"/><path d="M92 40L64 14q-8-6-16 2L18 46q-8 8-2 16l6 6L94 42z" fill="#4fb3d9"/><path d="M22 68L96 42q4 8-2 14L38 86q-8 4-14-2z" fill="#2f8bb2"/><g stroke="#6cc9f0" stroke-width="7" stroke-linecap="round"><path d="M30 92l-6 12M48 88l-6 14M66 78l-6 14"/></g>`;
// The brush's head is at the top left, where the finger is.
const BRUSH = `<path d="M38 34L104 100" stroke="#ff6f61" stroke-width="19" stroke-linecap="round"/><path d="M56 48L98 90" stroke="#ff9d92" stroke-width="6" stroke-linecap="round"/><path d="M50 22L24 48" stroke="#ff6f61" stroke-width="15" stroke-linecap="round"/><g stroke="#fff" stroke-width="7" stroke-linecap="round"><path d="M42 18L28 4M34 26L20 12M26 34L12 20M18 42L4 28"/></g><path d="M40 6q-8 0-10 8-8 0-10 8-8 0-9 8" stroke="#7fd6f2" stroke-width="8" stroke-linecap="round" fill="none"/>`;
const GLASS = `<path d="M26 26h68l-8 78q-1 8-9 8H43q-8 0-9-8z" fill="#dff3fc"/><path d="M30 54h60l-6 50q-1 8-8 8H44q-7 0-8-8z" fill="#58bfe6"/><path d="M30 54q8-7 15 0t15 0 15 0 15 0v8H31z" fill="#9adcf5"/><path d="M38 34l6 62" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>`;
const BOWL = `<g fill="#d8342b"><circle cx="44" cy="48" r="15"/><circle cx="72" cy="46" r="16"/></g><g fill="#ee5a45"><circle cx="58" cy="36" r="16"/><circle cx="32" cy="58" r="11"/><circle cx="88" cy="58" r="12"/></g>${leafy(58, 26, 14, .8)}<path d="M8 58h104c0 32-20 50-52 50S8 90 8 58z" fill="#4fb3d9"/><path d="M8 58h104q0 7-1 13H9q-1-6-1-13z" fill="#8fd6ef"/><path d="M36 86l6-6 8 8 10-10 10 10 8-8 6 6" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".8"/>`;
const TOOLS = { feed: { n: "Feed", c: ["#ff9f43", "#d9741a"], art: BOWL }, wash: { n: "Wash", c: ["#4fb3d9", "#2b86ab"], art: SPONGE }, teeth: { n: "Teeth", c: ["#8f76e6", "#6046b8"], art: BRUSH } };
const tool = (art, cls = "") => `<svg class="tl ${cls}" viewBox="0 0 120 120" aria-hidden="true">${art}</svg>`;
const HAND = `<svg class="hand" viewBox="0 0 80 100" aria-hidden="true"><path d="M30 8c6-3 12 0 13 7l4 28c10-3 24 0 28 8 5 12 2 28-6 36-8 9-28 10-38 1C24 82 12 68 8 60c-3-6 4-13 11-8l9 7L22 18c-1-5 3-9 8-10z" fill="#fff" stroke="#21382f" stroke-width="5" stroke-linejoin="round"/><path d="M47 44l2 14M59 45l1 12" stroke="#21382f" stroke-width="4" stroke-linecap="round"/></svg>`;
// Sugar bugs: they giggle, hop off and mean no harm.
const BUGS = [["#8fd14f", "#5a9a26"], ["#c08bf0", "#8a55c4"], ["#ffb347", "#d98419"]];
const bugPic = (n) => { const [a, b] = BUGS[n % 3]; return `<svg viewBox="0 0 60 60" aria-hidden="true"><g stroke="${b}" stroke-width="5" stroke-linecap="round"><path d="M18 14L12 4M42 14l6-10M8 34l-6 4M52 34l6 4M20 50l-4 8M40 50l4 8"/></g><path d="M30 10c14 0 23 9 23 22s-9 21-23 21S7 45 7 32s9-22 23-22z" fill="${a}"/><circle cx="21" cy="28" r="7" fill="#fff"/><circle cx="39" cy="28" r="7" fill="#fff"/><circle cx="22" cy="29" r="3.6" fill="#22303a"/><circle cx="38" cy="29" r="3.6" fill="#22303a"/><path d="M20 40q10 9 20 0" stroke="#22303a" stroke-width="3.6" stroke-linecap="round" fill="none"/></svg>`; };
const TWINKLE = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 0c2 13 7 18 20 20-13 2-18 7-20 20-2-13-7-18-20-20C13 18 18 13 20 0z" fill="#fff"/></svg>`;

// What an animal sees in the mirror: its face from the front, mouth wide open. 400 x 300.
// at says where there is something to clean.
const UPPER = [[88, 140], [144, 129], [200, 125], [256, 129], [312, 140]], LOWER = [[118, 236], [172, 254], [228, 254], [282, 236]];
const eyes = (l, r, y, k = 1) => [l, r].map((x) => `<circle cx="${x}" cy="${y}" r="${25 * k}" fill="#fff"/><circle cx="${x + 2}" cy="${y + 3}" r="${16 * k}" fill="#22303a"/><circle cx="${x + 8 * k}" cy="${y - 4 * k}" r="${5.5 * k}" fill="#fff"/>`).join("");
const cheeks = (y) => `<g fill="#ff8f8f" opacity=".5"><ellipse cx="36" cy="${y}" rx="24" ry="15"/><ellipse cx="364" cy="${y}" rx="24" ry="15"/></g>`;
const SMILES = {
  teeth: (sharp) => {
    const up = sharp ? "M-23 0Q0-7 23 0L5 50q-5 8-10 0z" : "M-23 0Q0-7 23 0V36q0 12-12 12h-22q-12 0-12-12z", low = sharp ? "M-22 0Q0 8 22 0L5-42q-5-8-10 0z" : "M-23 0Q0 8 23 0V-30q0-12-12-12h-22q-12 0-12 12z";
    return { at: [...UPPER.map(([x, y]) => [x, y + 24]), ...LOWER.map(([x, y]) => [x, y - 20])],
      art: `<path d="M0 0h400v300H0z" fill="var(--a)"/><path d="M0 214q200 96 400 0v86H0z" fill="var(--b)" opacity=".45"/>${eyes(128, 272, 52)}<g fill="var(--b)"><ellipse cx="180" cy="86" rx="7" ry="5"/><ellipse cx="220" cy="86" rx="7" ry="5"/></g>${cheeks(118)}
        <path d="M42 132Q200 92 358 132 366 286 200 288 34 286 42 132z" fill="#7a2230"/><path d="M122 262q78-46 156 0-30 26-78 26t-78-26z" fill="#ff9fae"/><path d="M200 246v34" stroke="#e57f90" stroke-width="5" stroke-linecap="round"/>
        ${UPPER.map(([x, y], i) => `<g class="tooth" data-n="${i}" transform="translate(${x} ${y - 4}) rotate(${(i - 2) * -4})"><path d="${up}" fill="#fff"/><path class="film" d="${up}" fill="#e9c94c"/></g>`).join("")}${LOWER.map(([x, y], i) => `<g class="tooth" data-n="${i + 5}" transform="translate(${x} ${y + 6}) rotate(${(i - 1.5) * -7})"><path d="${low}" fill="#fff"/><path class="film" d="${low}" fill="#e9c94c"/></g>`).join("")}
        <path d="M42 132Q200 92 358 132l1 19Q200 114 41 151z" fill="#ef8797"/><path d="M50 218q16 30 66 40 84 22 168 0 50-10 66-40-8 70-150 70T50 218z" fill="#ef8797"/>` };
  },
  beak: (a, k = 1) => {
    const at = k < 1 ? [[173, 124], [227, 124], [182, 166], [221, 172], [200, 214]] : [[146, 128], [200, 118], [254, 128], [162, 172], [238, 172], [200, 216]], w = (x) => 200 + (x - 200) * k;
    return { at,
      art: `<path d="M0 0h400v300H0z" fill="var(--a)"/><path d="M0 200q200 110 400 0v100H0z" fill="var(--c)" opacity=".8"/>${eyes(94, 306, 66, 1.12)}${cheeks(128)}
        <path d="M${w(138)} 190Q200 224 ${w(262)} 190L${w(238)} 236Q200 278 ${w(162)} 236z" fill="${a.beak[1]}"/><path d="M${w(172)} 224q28-18 56 0-8 20-28 22-20-2-28-22z" fill="#ff9fae" opacity="${k < 1 ? 0 : 1}"/>
        <path d="M${w(108)} 122Q200 66 ${w(292)} 122 ${w(286)} 196 200 262 ${w(114)} 196 ${w(108)} 122z" fill="${a.beak[0]}"/><path d="M${w(292)} 122Q${w(286)} 196 200 262 ${w(236)} 190 ${w(238)} 98 ${w(272)} 106 ${w(292)} 122z" fill="${a.beak[1]}" opacity=".45"/><path d="M${w(136)} 116q26-16 48-18" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity=".45"/><g fill="#22303a" opacity=".55"><ellipse cx="${w(178)}" cy="${k < 1 ? 236 : 112}" rx="5" ry="7"/><ellipse cx="${w(222)}" cy="${k < 1 ? 236 : 112}" rx="5" ry="7"/></g>` };
  },
  jaws: () => ({ at: [[112, 168], [142, 204], [174, 232], [288, 168], [258, 204], [226, 232]],
    art: `<path d="M0 0h400v300H0z" fill="var(--a)"/><path d="M0 220q200 80 400 0v80H0z" fill="var(--b)" opacity=".5"/><g stroke="var(--d)" stroke-width="13" stroke-linecap="round" fill="none"><path d="M166 44C160 20 146 4 126-8M234 44c6-24 20-40 40-52"/></g>${eyes(88, 312, 76, 1.05)}<path d="M150 96q50-22 100 0l-10 44q-40 16-80 0z" fill="var(--b)"/>
      <path d="M140 146h120l-14 66q-46 22-92 0z" fill="#7a2230"/><g fill="var(--d)"><path d="M96 128c30-16 58-4 66 18 6 34 14 56 36 76l-4 26C140 256 78 212 96 128z"/><path d="M304 128c-30-16-58-4-66 18-6 34-14 56-36 76l4 26c54 8 116-36 98-120z"/></g><g stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none" opacity=".25"><path d="M112 148c-2 28 6 48 22 64M288 148c2 28-6 48-22 64"/></g>` }),
};

// ---------- fruit, for the second sanctuary ----------
// Each in a 120 x 120 box. n is how it is asked for, c the colour of its crumbs.
const FRUIT = {
  strawberry: { n: "a strawberry", c: "#ee4b4b", art: `<path d="M60 36C84 22 106 36 102 62 98 88 74 108 60 112 46 108 22 88 18 62 14 36 36 22 60 36z" fill="#ee4b4b"/><path d="M102 62C98 88 74 108 60 112 50 109 38 101 30 90c40 4 60-22 58-60 11 5 17 17 14 32z" fill="#c22f3a" opacity=".5"/><g fill="#ffe08a">${[[38, 56], [60, 54], [82, 56], [48, 74], [72, 74], [60, 92], [34, 74], [86, 74]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.600" ry="4"/>`).join("")}</g><path d="M60 38C50 46 38 46 30 38c8-2 12-6 14-12 6 0 10 2 13 5l1-15h6l1 15c3-3 7-5 13-5 2 6 6 10 14 12-8 8-22 8-32 0z" fill="#4fae55"/><path d="M29 50q3-8 10-11" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".55"/>` },
  banana: { n: "a banana", c: "#ffd23f", art: `<path d="M26 14l11-3 5 12c2 34 26 60 62 64l7 9-5 9C54 112 18 74 26 14z" fill="#ffd23f"/><path d="M111 96l-5 9C54 112 18 74 26 14l6-2C28 64 58 98 111 96z" fill="#e5a51e"/><path d="M26 14l11-3 4 9-14 4zM104 87l7 9-5 9-6-3z" fill="#6f4a22"/><path d="M50 40c6 20 18 34 36 42" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".6"/>` },
  pear: { n: "a pear", c: "#b7d84b", art: `<path d="M60 26c14 0 18 12 20 26 3 14 18 22 18 38 0 18-16 24-38 24S22 108 22 90c0-16 15-24 18-38 2-14 6-26 20-26z" fill="#b7d84b"/><path d="M60 26c14 0 18 12 20 26 3 14 18 22 18 38 0 18-16 24-38 24-12 0-22-2-29-7 46 4 56-26 40-46-8-12-6-24-11-35z" fill="#85ab25" opacity=".55"/><path d="M60 28c-1-8 1-14 6-19" stroke="#7c5128" stroke-width="6" stroke-linecap="round" fill="none"/>${leafy(62, 20, 30, .7)}<path d="M36 82q-3 10 3 17" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".6"/>` },
  blueberries: { n: "some blueberries", c: "#5a78e0", art: `${leafy(62, 34, 6, .85)}${leafy(56, 34, -150, .8, "#2f8d4b")}${[[36, 72], [84, 72], [60, 50], [60, 92]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="23" fill="#5a78e0"/><path d="M${x + 16} ${y - 16}a23 23 0 0 1-32 32c18 2 32-10 32-32z" fill="#3c51b0" opacity=".6"/><path d="M${x - 7} ${y - 3}l3-6 5 4 5-4 3 6-2 7h-12z" fill="#2f3f94"/><circle cx="${x - 10}" cy="${y - 11}" r="4" fill="#fff" opacity=".6"/>`).join("")}` },
  mandarin: { n: "a mandarin", c: "#ff9a35", art: `<circle cx="60" cy="68" r="44" fill="#ff9a35"/><path d="M96 43a44 44 0 0 1-62 60c36 4 66-24 62-60z" fill="#dd6f12" opacity=".5"/><path d="M60 28v8" stroke="#7c5128" stroke-width="7" stroke-linecap="round"/>${leafy(60, 30, 18, 1)}<g fill="#dd6f12" opacity=".5"><circle cx="52" cy="84" r="2.500"/><circle cx="70" cy="92" r="2.500"/><circle cx="82" cy="70" r="2.500"/><circle cx="64" cy="66" r="2.500"/><circle cx="40" cy="70" r="2.500"/></g><path d="M29 60q5-17 20-22" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".6"/>` },
  watermelon: { n: "some watermelon", c: "#ff5f73", art: `<path d="M8 44h104c0 34-22 62-52 62S8 78 8 44z" fill="#3f9b4b"/><path d="M15 44h90c0 30-19 54-45 54S15 74 15 44z" fill="#e9f7d2"/><path d="M21 44h78c0 26-16 47-39 47S21 70 21 44z" fill="#ff5f73"/><path d="M99 44c0 26-16 47-39 47-9 0-17-3-23-9 32 2 48-16 48-38z" fill="#d93a55" opacity=".45"/><g fill="#33262c">${[[40, 56], [60, 54], [80, 56], [50, 70], [70, 70], [60, 82]].map(([x, y]) => `<path d="M${x} ${y - 5}q5 6 0 10-5-4 0-10z"/>`).join("")}</g>` },
  grapes: { n: "some grapes", c: "#a062d8", art: `<path d="M60 8v18" stroke="#7c5128" stroke-width="7" stroke-linecap="round"/>${leafy(60, 22, 20, 1)}${leafy(60, 22, -146, .7, "#2f8d4b")}${[[34, 42], [60, 38], [86, 42], [46, 62], [74, 62], [60, 84], [33, 64], [87, 64], [60, 60], [48, 84], [73, 84], [60, 104]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="14.500" fill="${i % 3 ? "#a062d8" : "#8747c0"}"/><circle cx="${x - 5}" cy="${y - 5}" r="3.500" fill="#fff" opacity=".6"/>`).join("")}` },
  pineapple: { n: "a pineapple", c: "#ffc22e", art: `<g fill="#3f9b4b"><path d="M60 40C44 36 34 26 32 12c12 4 20 10 24 18C54 20 55 10 60 2c5 8 6 18 4 28 4-8 12-14 24-18-2 14-12 24-28 28z"/></g><path d="M60 34C54 24 54 14 60 6c6 8 6 18 0 28z" fill="#6cc24a"/><path d="M60 34c20 0 30 16 30 40s-10 40-30 40-30-16-30-40 10-40 30-40z" fill="#ffc22e"/><path d="M90 74c0 24-10 40-30 40-9 0-16-3-21-10 26 4 42-20 34-66 11 6 17 18 17 36z" fill="#d98e12" opacity=".5"/><path d="M36 52l44 50M32 72l34 40M52 36l37 42M84 52l-44 50M88 72l-34 40M68 36L31 78" stroke="#c67c0c" stroke-width="3.500" stroke-linecap="round" opacity=".7"/>` },
};
const fruitPic = (k) => `<svg class="food" viewBox="0 0 120 120" aria-hidden="true">${FRUIT[k].art}</svg>`;
// The bowl it goes in.
const DISH = `<svg class="dish" viewBox="0 0 240 110" aria-hidden="true"><ellipse cx="120" cy="100" rx="92" ry="9" fill="#0b3b22" opacity=".18"/><ellipse cx="120" cy="26" rx="112" ry="22" fill="#2f8bb2"/><ellipse cx="120" cy="28" rx="98" ry="15" fill="#1f6f92"/><path d="M8 26c0 44 36 76 112 76s112-32 112-76c-12 14-56 22-112 22S20 40 8 26z" fill="#4fb3d9"/><path d="M232 26c0 44-36 76-112 76-20 0-38-2-53-7 82 6 128-18 142-54 11-4 19-9 23-15z" fill="#2f8bb2" opacity=".6"/><g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".9"><path d="M46 66l13 12 13-12 13 14 14-13 14 14 14-13 14 13 13-14 13 11"/></g></svg>`;

// ---------- a pack for the album ----------
// r is how rare the card inside is (the foil gives it away), torn is how far it has been ripped open, 0 to 3.
const FOIL = [null, ["#ff8a73", "#dc4f3b"], ["#45bd84", "#1b7f50"], ["#6a92fb", "#3355c6"], ["#ffd353", "#d58d00"]];
const PACKET = (r, torn = 0) => {
  const [a, b] = FOIL[r] || FOIL[1], fold = (y) => Array.from({ length: 15 }, (_, i) => `M${20.5 + i * 8.5} ${y}v16`).join("");
  const top = torn ? "M12 46l9-5 12 7 13-6 15 5 12-7 14 6 13-5 12 6 14-6 11 5 11-4" : "M12 40H148";
  return `<svg class="pkt" viewBox="0 0 160 222" aria-hidden="true">${torn ? `<path d="M15 36h130v40H15z" fill="${b}"/>` : ""}
    ${torn > 2 ? `<rect x="27" y="8" width="106" height="120" rx="11" fill="#fffdf5"/><rect x="34" y="15" width="92" height="106" rx="7" fill="${a}" opacity=".55"/>` : ""}
    <path d="${top}V206${"l-8.5 8-8.5-8".repeat(8)}z" fill="${a}"/><path d="M12 176h136v30${"l-8.5 8-8.5-8".repeat(8)}z" fill="${b}" opacity=".35"/><path d="${fold(184)}" stroke="#fff" stroke-width="2" opacity=".3"/>
    <path d="M36 52h26L34 172H12v-22z" fill="#fff" opacity=".2"/>
    <path d="M80 62l15 30.5 33.500 4.900-24.200 23.600 5.700 33.400L80 138.600 50 154.400l5.700-33.400L31.500 97.400 65 92.500z" fill="#fff" stroke="${b}" stroke-width="5" stroke-linejoin="round"/><path d="M71 106c0-12 18-12 18-.5 0 7.500-9 7.500-9 15M80 130v.5" fill="none" stroke="${b}" stroke-width="7" stroke-linecap="round"/>
    ${torn > 2 ? "" : `<g${torn ? ` transform="rotate(${torn * 7} 148 40)"` : ""}><path d="M12 40V14${"l8.500-8 8.500 8".repeat(8)}V40z" fill="${b}"/><path d="${fold(18)}" stroke="#fff" stroke-width="2" opacity=".3"/></g>`}</svg>`;
};

// ---------- the animals ----------
// Five kinds, each strong against one and careful of another, in a ring:
// water > fire > leaf > stone > sky > water.
const KINDS = {
  leaf: { n: "Leaf", a: "leaves", b: "leaf", c: ["#5cb84f", "#e0f6d0", "#2c7434"], beats: "stone", why: "Roots can crack a rock",
    i: "M20.5 3C10 3 4 8 4 15c0 1.3.2 2.5.6 3.5L2.8 20.7l1.5 1.3 1.9-2.2c1.2.8 2.7 1.2 4.3 1.2C17 21 21.5 14 20.5 3zM7.4 17.3C9 13.3 12 10.3 16 8.3c-3 3-5.4 6-6.9 9.9-.6-.2-1.2-.5-1.7-.9z" },
  fire: { n: "Fire", a: "fire", b: "flame", c: ["#ff8746", "#ffe8d3", "#b3441a"], beats: "leaf", why: "Fire burns up leaves",
    i: "M12.6 1.8c.8 4.2 6.2 6.4 6.2 12.4a6.8 6.8 0 0 1-13.6 0c0-3.4 2.2-4.7 2.8-7.8 1.6.9 2.3 2.2 2.4 3.8 1.7-2 2.5-5 2.2-8.4zM12 20c2 0 3.2-1.4 3.2-3.2 0-2-1.6-2.8-2.2-4.6-1.2 1.2-4.2 2.4-4.2 5 0 1.7 1.4 2.8 3.2 2.8z" },
  water: { n: "Water", a: "splash", b: "drop", c: ["#3fa9e0", "#d9f1fd", "#1b6a98"], beats: "fire", why: "Water puts out fire",
    i: "M12 2C8.2 7.3 5.2 11 5.2 15a6.8 6.8 0 0 0 13.6 0C18.8 11 15.8 7.3 12 2zM8 14.6c.3 2.5 1.6 3.9 4 4.3v1.3c-3.2-.2-5.3-2.4-5.3-5.6z" },
  stone: { n: "Stone", a: "stones", b: "stone", c: ["#a78c72", "#f2e8da", "#6c5440"], beats: "sky", why: "Mountains stop the wind",
    i: "M8.4 4.5h6.2l6.9 7.3-2.3 7.7H5.2L2.5 12zM9.3 6.3l-1.5 5.4 4.4 1.6 3-5.6z" },
  sky: { n: "Sky", a: "wings", b: "feather", c: ["#8a86e8", "#e9e8ff", "#4a45ab"], beats: "water", why: "Wind pushes the waves about",
    i: "M2.5 8.2h10.7a1.7 1.7 0 1 0-1.6-2.3H9.4a3.9 3.9 0 1 1 3.8 4.5H2.5zM2.5 12.3h15.3a3.7 3.7 0 1 1-3.5 4.9h2.3a1.5 1.5 0 1 0 1.2-2.7H2.5zM2.5 16.4h8.3a2.7 2.7 0 1 1-2.6 3.6h2.2a.6.6 0 1 0 .4-1.4H2.5z" },
};
for (const k in KINDS) KINDS[k].k = k;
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
for (const a of ANIMALS) a.kind = KINDS[a.t];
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
// o.live: with all its faces, and a nightcap and a quilt ready for bed (battles).
function pic(id, look = 0, o = {}) {
  const a = BY[id] || ANIMALS[0], c = coat(a, look), h = a.hat, on = (art) => `<g transform="translate(${h[0]} ${h[1]}) rotate(${h[2]}) scale(${h[3]})">${art}</g>`;
  lively = !!o.live; const art = ART[a.id](), hat = (o.hat && HATS[o.hat] ? on(HATS[o.hat]) : "") + (o.crown ? on(`<g class="crn">${CROWN}</g>`) : "") + (o.live ? on(`<g class="cap">${NIGHTCAP}</g>`) + `<g class="quilt">${quilt(KINDS[a.t].c)}</g>` : ""); lively = false;
  return `<svg class="an${o.cls ? " " + o.cls : ""}" viewBox="0 0 200 180" style="--a:${c[0]};--b:${c[1]};--c:${c[2]};--d:${c[3]}" aria-hidden="true">${art}${hat}</svg>`;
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
// k is one of the five kinds by name, or any kind itself: the cards of an album bring their own.
const kindOf = (k) => KINDS[k] || k;
const kindIcon = (k) => `<svg class="ki" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${kindOf(k).i}"/></svg>`;
const kindDot = (k) => `<span class="kd" style="background:${kindOf(k).c[0]}" title="${esc(kindOf(k).n)}">${kindIcon(k)}</span>`;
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
  flag: "M5 2.500h2.400v19H5zM8.600 3.500h11.900l-3.400 4.700 3.400 4.800H8.600z",
  swap: "M17.7 6.3A8 8 0 0 0 4.1 11h2.1a6 6 0 0 1 10-3.3L13 11h8V3zM19.9 13h-2.1a6 6 0 0 1-10 3.3L11 13H3v8l3.3-3.3A8 8 0 0 0 19.9 13z",
  thumb: "M2 21h3.5V9.5H2zm20-10.4a2 2 0 0 0-2-2h-6l1-4.5V3.8c0-.4-.2-.8-.4-1.1L13.5 1.7 7.3 8c-.4.4-.6.9-.6 1.4V19a2 2 0 0 0 2 2h8.5c.8 0 1.5-.5 1.8-1.2l2.9-6.6c.1-.3.1-.5.1-.8z",
  one: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 20.5c0-3.6 3.6-6 8-6s8 2.4 8 6z",
  two: "M8.3 5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM16.4 6a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM1.5 20c0-3.3 3-5.6 6.8-5.6s6.8 2.3 6.8 5.6zM17 20c0-2.3-.9-4.2-2.4-5.6.6-.1 1.2-.2 1.8-.2 3.4 0 6.1 2.1 6.1 5.8z",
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
const upper = (t) => t[0].toUpperCase() + t.slice(1);
const an = (n) => (/^[AEIOU]/i.test(n) ? "an " : "a ") + n;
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
// What is kept with each one: which kinds it has beaten, its last day of battles, how it was last looked after, and its hearts.
function readLife(f) {
  const beat = {}, p = /^(\S+) (\d+)$/.exec(f.played || "") || [], [day, ...did] = (f.care || "").split(" ");
  for (const [, k, n] of (f.beat || "").matchAll(/([a-z]+) (\d+)/gi)) beat[k] = int(n);
  return { beat, wins: Object.values(beat).reduce((x, y) => x + y, 0), played: { day: p[1] || "", n: int(p[2]) }, care: { day, did }, hearts: int(f.hearts) };
}
function readAnimal(i) {
  const f = fields(i.description);
  return { uid: i.uid, name: i.summary, id: BY[f.species] ? f.species : ANIMALS[0].id, look: Math.min(LOOKS.length - 1, int(f.look)), n: int(f.n), since: f.hatched || "", ...readLife(f) };
}
const writeJob = (j) => ["icon: " + j.icon, "stars: " + j.stars, "when: " + j.when, j.days && j.days.length && j.days.length < 7 ? "days: " + j.days.join(",") : "", j.check ? "check: yes" : "", j.once ? "once: yes" : ""].filter(Boolean).join("\n");
const writeReward = (r) => ["icon: " + r.icon, "stars: " + r.stars, r.check ? "check: yes" : "", r.once ? "once: yes" : ""].filter(Boolean).join("\n");

// ---------- badges ----------
// Badges for the kinds of card an album can have, 24 x 24. Its list says which kind gets which.
const turned = (n, a, r) => Array.from({ length: n }, (_, i) => a.map(([x, y], j) => { const t = i * 2 * Math.PI / n, c = Math.cos(t), s = Math.sin(t); return `${j ? "L" : "M"}${(12 + x * c - y * s).toFixed(2)} ${(12 + x * s + y * c).toFixed(2)}`; }).join("") + "z").join("") + (r || "");
const dot = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0-${r * 2} 0z`;
const BADGES = {
  paw: `M12 11.2c3 0 6.200 3.400 6.200 6.500 0 2-1.500 3.100-3.200 3.100-1.200 0-1.900-.6-3-.6s-1.800.6-3 .6c-1.700 0-3.200-1.100-3.200-3.100 0-3.100 3.200-6.500 6.200-6.500z${dot(4.6, 11, 2.2)}${dot(9, 6, 2.4)}${dot(15, 6, 2.4)}${dot(19.4, 11, 2.2)}`,
  leaf: KINDS.leaf.i, flame: KINDS.fire.i, drop: KINDS.water.i, stone: KINDS.stone.i, wind: KINDS.sky.i,
  bolt: "M13.500 1.500L5 13.500h5.500L9 22.500l9.500-13h-5.800z",
  flake: turned(6, [[-1.1, 0], [-1.1, -10.5], [1.1, -10.5], [1.1, 0]]) + turned(6, [[-1.1, -6.2], [-4.2, -8.6], [-3, -10], [0, -7.6], [3, -10], [4.2, -8.6], [1.1, -6.200]]),
  weights: "M1.500 9.500h2.500v5H1.500zM5 6.500h3.500v11H5zM9.500 10.600h5v2.800h-5zM15.500 6.500H19v11h-3.500zM20 9.500h2.500v5H20z",
  bubbles: `${dot(9, 14.5, 6.500)}${dot(17.6, 7, 4)}${dot(19, 17.500, 2.500)}${dot(8.400, 4, 2)}M5.800 13.600c.4-1.600 1.500-2.700 3-3.100l-.4-1.300c-2 .5-3.500 2.100-3.900 4.100z`,
  hill: "M1.500 19.500L8.700 6.200q.8-1.200 1.600 0l3.700 6.500 1.900-2.700q.8-1 1.600 0l5 9.500z",
  sparkle: "M10 3c.9 5.400 3.200 7.900 8.500 9-5.300 1.100-7.600 3.600-8.500 9-.9-5.400-3.200-7.900-8.500-9C6.800 10.900 9.100 8.400 10 3zM18.700 2c.4 2.300 1.400 3.300 3.600 3.800-2.200.4-3.200 1.500-3.600 3.700-.4-2.200-1.400-3.300-3.600-3.700 2.200-.5 3.200-1.500 3.600-3.800z",
  bug: "M8.200 7.300C8.400 5 9.900 3.500 12 3.500s3.600 1.500 3.800 3.800zM11.200 8.500v13C7.500 21.200 5.500 18.400 5.500 15c0-2.700 1-5 2.400-6.500zM12.800 8.500h3.300c1.400 1.500 2.400 3.800 2.400 6.500 0 3.400-2 6.200-5.700 6.500zM2 9.500l2.700 1.300-.6 1.300-2.700-1.300zM22 9.500l-2.700 1.300.6 1.300 2.700-1.300zM1.500 15h2.800v1.500H1.500zM19.700 15h2.800v1.500h-2.800z",
  ghost: `M12 2.300A7.700 7.700 0 0 0 4.300 10v11.700l2.600-2 2.500 2 2.600-2 2.600 2 2.500-2 2.600 2V10A7.700 7.700 0 0 0 12 2.300z${dot(9.100, 10, 1.600)}${dot(14.900, 10, 1.600)}`,
  tail: "M3.500 21.500C2 12 7.500 3.500 20.500 2.500c-1.800 1.700-2.700 3.300-2.800 5.200-1.700-.6-3.200-.2-4.300 1.300-1.900-.6-3.400 0-4.400 1.700l2.200 1.300-3 1 1.800 1.800-3.200.6C5.500 17.300 4.500 19.300 3.500 21.500z",
  cog: turned(8, [[-2, -7], [-1.500, -10.800], [1.500, -10.800], [2, -7]]) + dot(12, 12, 7.600) + dot(12, 12, 3),
  flower: turned(5, [[-.5, -3], [-3.600, -5.400], [-3.300, -9], [0, -10.600], [3.300, -9], [3.600, -5.400], [.5, -3]]) + dot(12, 12, 2.500),
};

// ---------- battles: the rules ----------
// Friendly ones. An animal that runs out of hearts has a nap, and nothing is ever lost.
//
// Each turn both animals pick a move. The moves go round in a ring, and each is one of an
// animal's strengths: fast beats strong, clever beats fast, strong beats clever. A move that
// gets through takes a heart, two if the animal is good at it, and one more if its kind beats
// the other's kind. If both pick the same one, whoever is better at it takes a heart. Being
// tough is what gives an animal its hearts. After three turns it can do its special, which
// always gets through.
//
// While a move is on its way a ring closes round whoever is about to be hit. A tap just as it
// closes makes the child's own hit a heart stronger, or takes some of the visitor's away.
// Missing it costs nothing. And in each battle there is one helper: a berry that brings back
// two hearts, or a bubble that the next hit bounces off.
const MOVES = [
  { n: "Strong", s: 0, c: ["#f0643c", "#b8401d"], i: "M3 18.3C3 18.3 4 7.1 7 3l5 1-1 3.1H9v7.2h1c2-3.1 6.1-4.2 8.6-3.1 3.3 1.5 3 6.1 0 8.2C16.2 21 9 22.4 3 18.3z", plan: "is going to push!", noise: ["THUMP!", "BOOF!", "BONK!"] },
  { n: "Fast", s: 1, c: ["#1f93d6", "#11628f"], i: "M7 2v11h3v9l7-12h-4l4-8z", plan: "is going to dash!", noise: ["ZOOM!", "WHOOSH!", "ZIP!"] },
  { n: "Clever", s: 3, c: ["#8a63e0", "#5b3aa8"], i: "M12 2a7 7 0 0 0-4 12.7V17q0 1 1 1h6q1 0 1-1v-2.3A7 7 0 0 0 12 2zM9 19.6h6V21q0 1-1 1h-4q-1 0-1-1z", plan: "has a trick!", noise: ["TA-DA!", "TRICKED!", "PEEKABOO!"] },
];
const SPECIAL = 3, CHARGE = 3, BRACE = 4; // BRACE is only holding on tight, for when a special is on its way
const HEART = "M12 21C6 15.8 2.4 12.6 2.4 8.6 2.4 5.6 4.7 3.3 7.6 3.3c1.7 0 3.4.8 4.4 2.2 1-1.4 2.7-2.2 4.4-2.2 2.9 0 5.2 2.3 5.2 5.3 0 4-3.6 7.2-9.6 12.4z";
const beatenMove = (m) => (m + 2) % 3; // the one that m beats
const answerTo = (m) => (m + 1) % 3; // the one that beats m
const bestMove = (a) => MOVES.reduce((b, v, i) => (a.s[v.s] > a.s[MOVES[b].s] ? i : b), 0);
const heartsOf = (a) => 6 + Math.ceil(a.s[2] / 3);
const strong = (a, b) => [].concat(a.kind.beats).includes(b.kind.k); // a kind beats one other, or a few
const powerOf = (a, m, other) => (m === SPECIAL || a.s[MOVES[m].s] >= 7 || m === bestMove(a) ? 2 : 1) + (strong(a, other) ? 1 : 0);
const total = (a) => a.s.reduce((n, x) => n + x);

// One turn. win says who got through (0 or 1, or -1 for neither or both), lost is the hearts each gives up.
function clash(a, b, m, n) {
  if (m === SPECIAL && n === SPECIAL) return { win: -1, lost: [powerOf(b, n, a), powerOf(a, m, b)] };
  if (m === n) {
    const x = a.s[MOVES[m].s], y = b.s[MOVES[m].s];
    return x === y ? { win: -1, lost: [1, 1] } : x > y ? { win: 0, lost: [0, 1] } : { win: 1, lost: [1, 0] };
  }
  const first = m === SPECIAL || (n !== SPECIAL && beatenMove(m) === n);
  return first ? { win: 0, lost: [0, powerOf(a, m, b)] } : { win: 1, lost: [powerOf(b, n, a), 0] };
}

// A visitor plays to its strengths, but not the same way twice if it can help it.
function visitorMove(a, last) {
  const w = MOVES.map((v, i) => a.s[v.s] ** 2 * (i === last ? .5 : 1));
  let r = Math.random() * w.reduce((x, y) => x + y);
  return w.findIndex((x) => (r -= x) < 0);
}
// What a tap on the ring does to the hearts. caught: who tapped in time. Nobody is hit when neither of them got through.
function tapped(r, special, caught) {
  const lost = [...r.lost], w = r.win, l = 1 - w; if (w < 0) return lost;
  return lost.map((n, i) => (i === l ? Math.max(0, n + (caught[w] ? 1 : 0) - (caught[l] ? (special ? 2 : 1) : 0)) : n));
}
const LATE = 150; // a tap still counts this long after it has landed, in ms

// It gets harder as the wins add up. shows: how often the visitor gives away what it is about to
// do. more: extra hearts for it. special: turns until it can do its own. reach: how much better
// than the child's best animal it may be. early: how long before it lands a tap counts, and
// lead: how long the move takes until then, in ms.
//
// boss: every fifth win is against a boss, somebody big who goes round the same few moves again
// and again (turns) and then does a special. Whoever remembers them knows what comes next. more:
// extra hearts. hide: what has been found out is only shown until the next round begins.
const LEVELS = [
  { wins: 0, shows: 1, more: 1, special: 0, reach: 3, hint: true, early: 330, lead: 1300, boss: { turns: 3, more: 3 } },
  { wins: 6, shows: .65, more: 1, special: 4, reach: 6, early: 240, lead: 1150, boss: { turns: 4, more: 5 } },
  { wins: 20, shows: .35, more: 2, special: 3, reach: 99, early: 170, lead: 1050, boss: { turns: 5, more: 7, hide: true } },
];
const BOSS_EVERY = 5;
// The moves of a boss: never the same one twice running, and its special at the end.
function bossPlan(a, turns) { const p = []; while (p.length < turns) { const m = visitorMove(a, p[p.length - 1]); if (m !== p[p.length - 1]) p.push(m); } return [...p, SPECIAL]; }

// What each animal calls its strong, fast and clever moves, and its special. A card brings its own.
const tricksOf = (s) => s.tricks || TRICKS[s.id];
const TRICKS = {
  rex: ["Big stomp", "Thunder run", "Good sniff", "Mighty roar"],
  tri: ["Head push", "Gallop", "Frill flash", "Three-horn charge"],
  steg: ["Tail swing", "Little trot", "Colour flash", "Spiky spin"],
  ptera: ["Wing flap", "Swoop", "Loop the loop", "Sky dive"],
  brach: ["Heavy step", "Long stride", "Peek from above", "Earth wobble"],
  raptor: ["Big jump", "Zoom", "Sneak up", "Feather flurry"],
  anky: ["Tail thump", "Shuffle", "Play rock", "Mega tail thump"],
  plesio: ["Big splash", "Flipper dash", "Bubble trick", "Giant wave"],
  para: ["Tail push", "Quick trot", "Echo toot", "Super toot"],
  spino: ["Big shove", "River dash", "Sail trick", "Monster splash"],
  pachy: ["Head bonk", "Fast run-up", "Spin about", "Mega bonk"],
  theri: ["Giant hug", "Fluffy dash", "Tickle", "Tickle storm"],
  kiwi: ["Little kick", "Bush dash", "Fern hide", "Super kiwi kick"],
  kea: ["Beak push", "Swoop", "Shoelace trick", "Giant snowball"],
  tuatara: ["Tail flick", "Quick dart", "Stay very still", "Third-eye stare"],
  pukeko: ["Big-foot stomp", "Swamp sprint", "Tail flick", "Swamp splash"],
  hoiho: ["Belly bump", "Deep dive", "Fish trick", "Giant noise"],
  ruru: ["Wing whoosh", "Silent swoop", "Big-eye stare", "Midnight hoot"],
  tui: ["Feather puff", "Zip and dive", "Copycat", "Two-voice song"],
  kakapo: ["Branch bounce", "Bumpy jog", "Look like moss", "Big boom"],
  weta: ["Leg kick", "Scuttle", "Freeze", "Spiky wave"],
  tuna: ["Tail swish", "Slippery slide", "Mud hide", "Waterfall climb"],
  moa: ["Big kick", "Giant stride", "Look over there", "Sky-high stomp"],
  pouakai: ["Wing beat", "Swoop", "Cloud hide", "Storm dive"],
};

// ---------- drawings for battles ----------
// Bedtime for whoever runs out of hearts. An animal gets a nightcap and a quilt, drawn on it like a hat. A picture is never
// drawn on, so a card goes to bed in a tent of its own, and the picture is away until the next battle.
const NIGHTCAP = `<path d="M-25-5C-27-34-6-52 14-45 4-58-20-58-34-44c-9 9-13 20-12 31" fill="none" stroke="#5067cf" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M-25-5C-25-36 0-50 14-40c8 6 11 20 12 35z" fill="#6f86ee"/><path d="M-8-38l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1zM13-26l2 4 5 1-3 3 1 5-5-2-4 2 1-5-4-3 5-1z" fill="#ffe48a"/><circle cx="-47" cy="-7" r="9" fill="#fff"/><rect x="-32" y="-11" width="64" height="14" rx="7" fill="#fff"/>`;
const quilt = (c) => `<path d="M4 178C2 148 22 128 62 124c46-5 94-3 120 15 10 7 14 22 14 39z" fill="${c[0]}"/><path d="M62 124l-6 54h38l2-56zM136 124l6 54h30l-8-48z" fill="${c[2]}" opacity=".28"/><path d="M7 158c50-12 140-14 188-2" stroke="${c[2]}" stroke-width="3" stroke-dasharray="7 7" stroke-linecap="round" fill="none" opacity=".5"/><g fill="#fff" opacity=".9"><path d="M36 146l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1zM118 142l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1zM76 158l2 4 5 1-3 3 1 5-5-2-4 2 1-5-4-3 5-1zM158 154l2 4 5 1-3 3 1 5-5-2-4 2 1-5-4-3 5-1z"/></g><path d="M6 160C8 142 26 130 62 126c46-5 94-3 118 14 8 6 12 14 14 24" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>`;
const TENT = (k) => `<svg class="tent" viewBox="0 0 240 200" aria-hidden="true"><ellipse cx="120" cy="188" rx="112" ry="10" fill="#0b2233" opacity=".22"/><path d="M112 30L98 8M128 30l14-22" stroke="#8a5a2b" stroke-width="7" stroke-linecap="round"/>
  <path d="M120 20C94 62 54 132 16 188h208C186 132 146 62 120 20z" fill="${k.c[0]}"/><path d="M120 20c26 42 66 112 104 168h-62c-6-60-22-118-42-168z" fill="${k.c[2]}" opacity=".3"/><path d="M120 20C100 70 84 128 78 188H50C70 126 96 66 120 20z" fill="#fff" opacity=".16"/>
  <path d="M120 74C102 104 88 144 82 188h76c-6-44-20-84-38-114z" fill="#2a2550"/><path class="lamp" d="M120 74C102 104 88 144 82 188h76c-6-44-20-84-38-114z" fill="#ffd98a"/><ellipse class="lamp" cx="120" cy="182" rx="30" ry="9" fill="#fff"/>
  <path class="flap fp0" d="M121 72C102 102 87 144 81 188h40z" fill="${k.c[1]}"/><path class="flap fp1" d="M119 72c19 30 34 72 40 116h-40z" fill="${k.c[1]}"/><path class="zip" d="M120 80v106" stroke="${k.c[2]}" stroke-width="3" stroke-dasharray="5 6" stroke-linecap="round"/>
  <circle cx="120" cy="52" r="19" fill="#fffdf5"/><g transform="translate(106.500 38.500) scale(1.125)" fill="${k.c[2]}"><path fill-rule="evenodd" d="${k.i}"/></g></svg>`;
// A round piece of night to sleep in.
const NIGHT = `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#1b2454" opacity=".28"/><circle cx="100" cy="100" r="86" fill="#1b2454" opacity=".45"/><circle cx="100" cy="100" r="74" fill="#232f6b" opacity=".7"/><path d="M58 30a21 21 0 1 0 13 32 17 17 0 0 1-13-32z" fill="#fff3c4"/><g fill="#fff"><circle cx="100" cy="24" r="2.600"/><circle cx="142" cy="34" r="3.200"/><circle cx="170" cy="70" r="2.400"/><circle cx="122" cy="50" r="2"/><circle cx="28" cy="84" r="2.600"/><circle cx="24" cy="122" r="2"/><circle cx="178" cy="112" r="2.800"/></g></svg>`;
const CROWN = `<path d="M-28 2L-33-32l17 15L0-42l16 25 17-15-5 34z" fill="#ffc93a" stroke="#d18a00" stroke-width="3" stroke-linejoin="round"/><path d="M-28 2h56l1-8h-58z" fill="#e8ab1f"/><circle cx="0" cy="-12" r="5.500" fill="#ee4058"/><circle cx="-17" cy="-8" r="3.500" fill="#5fd0ff"/><circle cx="17" cy="-8" r="3.500" fill="#5fd0ff"/><circle cx="-33" cy="-33" r="4.500" fill="#fff3b0"/><circle cx="0" cy="-44" r="5" fill="#fff3b0"/><circle cx="33" cy="-33" r="4.500" fill="#fff3b0"/>`;
const crown = (cls = "crn") => `<svg class="${cls}" viewBox="-42 -52 84 60" aria-hidden="true">${CROWN}</svg>`;

// The two helpers.
const BERRY = `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 34C86 18 110 34 106 62 102 90 76 108 60 113 44 108 18 90 14 62 10 34 34 18 60 34z" fill="#ee4b4b"/><path d="M106 62C102 90 76 108 60 113 49 109 37 101 29 90c42 4 62-24 60-62 12 5 20 17 17 34z" fill="#c22f3a" opacity=".5"/><g fill="#ffe08a"><ellipse cx="36" cy="58" rx="3" ry="4.500"/><ellipse cx="60" cy="56" rx="3" ry="4.500"/><ellipse cx="84" cy="58" rx="3" ry="4.500"/><ellipse cx="48" cy="77" rx="3" ry="4.500"/><ellipse cx="73" cy="77" rx="3" ry="4.500"/><ellipse cx="60" cy="95" rx="3" ry="4.500"/></g><path d="M60 38C46 40 34 34 28 24c12-4 22-2 28 4-2-8 0-16 6-22 5 7 6 15 3 22 8-6 18-7 28-2-7 10-19 15-33 12z" fill="#3f9b4b"/><path d="M26 54c0-9 5-15 13-17" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".6"/></svg>`;
const SOAP = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#bfeaff" opacity=".3"/><circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-width="3.500" opacity=".95"/><circle cx="50" cy="50" r="41" fill="none" stroke="#ff9fd0" stroke-width="2.500" opacity=".5"/><circle cx="50" cy="50" r="37.500" fill="none" stroke="#8fe3ff" stroke-width="2.500" opacity=".6"/><path d="M20 38C24 26 33 19 44 17" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/><circle cx="17.500" cy="49" r="3.600" fill="#fff"/><path d="M80 66c-4 7-9 11-16 14" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/></svg>`;

// Little things that fly about, 24 x 24 in one colour. Each kind has its own; see KINDS and BADGES.
const BITS = {
  star: "M12 1.800l3 6.500 7.100.9-5.200 4.900 1.300 7L12 17.700l-6.200 3.400 1.300-7L1.900 9.200 9 8.300z",
  heart: HEART,
  note: "M9 3.500L20 1.500v13.200a3.600 3 0 1 1-2.400-2.800V6.800L11.400 8v9.700A3.600 3 0 1 1 9 14.900z",
  feather: "M20.500 2.500C11 3 5 8 4 16l-2 5 1.800.8 2-4.300C14 17.500 20 12 20.500 2.500zM7.500 15.500C10 11 13 8 16.500 6c-2 3.500-5 6.800-9 9.500z",
  puff: "M7 19a5 5 0 0 1-.8-9.900A6 6 0 0 1 17.500 7.600 5.800 5.800 0 0 1 17 19z",
  petal: "M12 2c5.500 4 7 9.500 5 14.500-1 2.700-3 4.500-5 5.500-2-1-4-2.800-5-5.500C5 11.500 6.500 6 12 2z",
  splat: "M12 3c1.800 0 1.600 2.800 3.400 3.300C17 6.800 18.800 4.700 20 6s-.8 3-.4 4.600c.4 1.700 3 1.700 3 3.400s-2.800 1.500-3.600 3c-.7 1.500.8 3.600-.7 4.400s-2.600-1.300-4.300-1.200c-1.600.1-2.300 2.300-3.900 1.800s-.9-2.600-2.200-3.600c-1.300-1-3.500.3-4.200-1.200-.7-1.400 1.400-2.400 1.400-4s-2.200-2.400-1.600-4c.6-1.500 2.700-.6 4-1.600C8.700 6.500 10.200 3 12 3z",
  bubble: "M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19zm0 2.200a7.300 7.300 0 1 1 0 14.600 7.300 7.300 0 0 1 0-14.600zM8 11.800c.2-2 1.400-3.500 3.200-4l-.4-1.500c-2.600.6-4.200 2.600-4.500 5.300z",
  coin: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3.200l2 4.300 4.700.6-3.500 3.200.9 4.600-4.100-2.300-4.100 2.300.9-4.600L5.300 10l4.700-.6z",
  ring: "M12 1.500a10.500 10.500 0 1 0 0 21 10.500 10.500 0 0 0 0-21zm0 3a7.500 7.500 0 1 1 0 15 7.500 7.500 0 0 1 0-15z",
  dot: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z",
  what: "M12 1.500c-4 0-6.800 2.400-6.800 6h3.900c0-1.700 1.100-2.700 2.800-2.700 1.600 0 2.700.9 2.700 2.300 0 1.300-.7 2-2.100 3-1.800 1.200-2.700 2.400-2.600 4.600v.8h3.800v-.6c0-1.300.7-1.900 2.200-2.900 1.700-1.200 2.800-2.600 2.800-4.900 0-3.400-2.800-5.600-6.700-5.600zM11.800 17.600a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z",
};
// What flies about for a badge that is no good for that itself.
const BIT_OF = { paw: "star", weights: "star", bubbles: "splat", hill: "stone", wind: "feather", tail: "sparkle", flower: "petal" };
const bit = (k, cls = "") => `<svg class="bit ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${BITS[k] || BADGES[k] || KINDS.leaf.i}"/></svg>`;

// The big ones, for things that come past, fall down or grow behind somebody.
const big = (w, h, html, cls = "") => `<svg class="big1 ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${html}</svg>`;
const BIG = {
  wave: () => big(420, 300, `<path d="M0 300C10 180 60 60 190 24 270 2 350 30 372 92c14 42-14 78-52 78-30 0-48-22-44-46 3-17 18-27 32-23-30-24-78-6-88 46-12 66 40 120 200 153z" fill="#3fa9e0"/><path d="M52 300C70 190 120 92 210 60c50-17 100-6 124 26-40-20-96-8-124 34-34 52-10 130 90 180z" fill="#1b6a98" opacity=".45"/><path d="M8 246C26 150 80 58 190 30c76-20 150 4 172 58" fill="none" stroke="#fff" stroke-width="17" stroke-linecap="round"/><path d="M36 280C52 200 96 118 170 88" fill="none" stroke="#bfe9fb" stroke-width="10" stroke-linecap="round"/><g fill="#fff"><circle cx="330" cy="170" r="17"/><circle cx="354" cy="150" r="14"/><circle cx="296" cy="160" r="13"/><circle cx="374" cy="124" r="12"/><circle cx="388" cy="182" r="9"/><circle cx="352" cy="198" r="8"/><circle cx="404" cy="150" r="6"/></g>`),
  boulder: (a = "#a79a8c", b = "#7f7266") => big(200, 200, `<path d="M58 14L132 6l52 40 10 66-36 62-74 20-60-36L6 92z" fill="${a}"/><path d="M132 6l52 40 10 66-36 62-74 20c60-34 80-110 48-188z" fill="${b}" opacity=".75"/><path d="M54 40l34-14 18 16-22 22-32-4zM40 104l26-8 14 20-20 18-24-10zM116 84l24-4 10 22-18 14-20-12z" fill="#fff" opacity=".22"/>`),
  snowball: () => big(200, 200, `<circle cx="100" cy="100" r="94" fill="#fff"/><path d="M194 100a94 94 0 0 1-164 62c70 26 140-30 130-132 21 16 34 41 34 70z" fill="#b9dcf2"/><g fill="#d7ecf8"><circle cx="66" cy="62" r="15"/><circle cx="120" cy="50" r="9"/><circle cx="58" cy="118" r="11"/><circle cx="112" cy="110" r="17"/></g>`),
  cloud: (c = "#5b6b86") => big(260, 150, `<g fill="${c}"><ellipse cx="130" cy="100" rx="118" ry="42"/><circle cx="84" cy="70" r="46"/><circle cx="146" cy="56" r="52"/><circle cx="200" cy="84" r="36"/></g><path d="M52 60c8-18 24-28 42-28M122 24c12-8 26-8 38-4" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity=".35"/>`),
  bolt: (c = "#ffd83d") => big(120, 300, `<path d="M74 0L14 150h38L28 300l84-184H72l34-116z" fill="${c}" stroke="#fff" stroke-width="9" stroke-linejoin="round"/>`),
  flame: () => big(120, 170, `<path d="M64 2c8 40 50 58 50 104a54 58 0 0 1-108 2C6 76 24 64 30 38c14 8 20 18 20 32C64 54 70 30 64 2z" fill="#ff8746"/><path d="M62 56c6 26 30 34 30 62a32 34 0 0 1-64 0c0-18 12-24 16-40 8 6 11 12 11 20 8-10 11-24 7-42z" fill="#ffd04a"/><path d="M60 104c4 10 14 14 14 26a14 15 0 0 1-28 0c0-10 10-14 14-26z" fill="#fff3c4"/>`),
  twist: (a = "#d9e8ff", b = "#8fb4ee") => big(220, 260, `<g fill="none" stroke-linecap="round"><path d="M14 36C60 8 160 8 206 36 160 64 60 64 14 36z" fill="${a}" opacity=".5" stroke="${b}" stroke-width="7"/><path d="M34 82c40 26 112 26 152 0" stroke="${a}" stroke-width="18"/><path d="M52 124c32 22 84 22 116 0" stroke="${b}" stroke-width="16"/><path d="M68 164c24 18 60 18 84 0" stroke="${a}" stroke-width="15"/><path d="M82 200c18 13 38 13 56 0" stroke="${b}" stroke-width="13"/><path d="M96 232c10 8 18 8 28 0" stroke="${a}" stroke-width="12"/></g>`),
  rainbow: () => big(460, 240, `<g fill="none" stroke-width="20"><path d="M20 236a210 206 0 0 1 420 0" stroke="#ff7d7d"/><path d="M40 236a190 186 0 0 1 380 0" stroke="#ffb95a"/><path d="M60 236a170 166 0 0 1 340 0" stroke="#fff08a"/><path d="M80 236a150 146 0 0 1 300 0" stroke="#8be29a"/><path d="M100 236a130 126 0 0 1 260 0" stroke="#7fc0ff"/><path d="M120 236a110 106 0 0 1 220 0" stroke="#c39bff"/></g>`),
  moon: () => big(160, 160, `<circle cx="80" cy="80" r="76" fill="#fff3c4"/><circle cx="54" cy="60" r="13" fill="#f0dc9a"/><circle cx="98" cy="48" r="8" fill="#f0dc9a"/><circle cx="104" cy="98" r="17" fill="#f0dc9a"/><circle cx="58" cy="112" r="9" fill="#f0dc9a"/>`),
  ghost: () => big(100, 120, `<path d="M50 4C24 4 10 24 10 52v62l14-12 13 12 13-12 13 12 13-12 14 12V52C90 24 76 4 50 4z" fill="#fff" opacity=".92"/><circle cx="36" cy="46" r="6.500" fill="#3b2d63"/><circle cx="64" cy="46" r="6.500" fill="#3b2d63"/><ellipse cx="50" cy="66" rx="7" ry="9" fill="#3b2d63"/><g fill="#ff9fb4" opacity=".7"><circle cx="26" cy="58" r="6"/><circle cx="74" cy="58" r="6"/></g>`),
  rays: (c = "#fff3b0") => big(400, 400, `<g fill="${c}">${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 200 200)" d="M200 200L176 2h48z"/>`).join("")}</g>`),
  crack: () => big(400, 90, `<path d="M0 44l52-12 30 18 46-26 38 22 44-20 40 22 46-18 34 16 70-10-62 30-44-6-36 22-46-12-40 18-44-20-42 14-34-18z" fill="#4c382b"/><path d="M52 32l-14-24M128 24l10-22M250 46l14-26M330 44l22-20M168 76l-8 12M296 66l12 18" stroke="#4c382b" stroke-width="7" stroke-linecap="round"/>`),
  mound: () => big(160, 70, `<path d="M4 68C14 34 40 8 80 6s66 28 76 62z" fill="#8a6446"/><path d="M80 6c40-2 66 28 76 62h-52C112 44 104 22 80 6z" fill="#5f4330" opacity=".6"/><g fill="#a98262"><circle cx="50" cy="38" r="8"/><circle cx="84" cy="26" r="6"/><circle cx="104" cy="50" r="7"/></g>`),
  fern: () => big(220, 190, `<g transform="translate(108 188)"><g fill="#2f8445"><path d="M0 0C-24-60-70-92-106-92c26 24 56 58 74 92z"/><path d="M0 0c20-62 60-96 104-100-28 28-50 62-66 100z"/><path d="M-10 0C-22-70-6-130 12-176 30-126 32-62 16 0z"/></g><g fill="#5cb84f"><path d="M-6 0C-40-34-84-46-108-40c32 8 58 22 76 40z"/><path d="M8 0c30-36 76-50 100-44-32 10-54 24-70 44z"/><path d="M-16 0C-44-60-52-106-46-146-18-112-6-60 2 0z"/><path d="M10 0C16-62 38-108 66-134 66-88 48-40 30 0z"/></g></g>`),
  mud: () => big(220, 120, `<path d="M10 104C4 70 30 58 48 62 50 30 92 22 108 44c18-22 62-12 60 20 26-6 50 14 42 40-10 18-190 18-200 0z" fill="#7a5233"/><path d="M168 64c26-6 50 14 42 40-6 10-60 15-110 14 50-6 76-24 68-54z" fill="#553621" opacity=".6"/><path d="M36 82c4-8 12-10 20-8M92 52c6-6 14-6 20 0" stroke="#b58a63" stroke-width="7" stroke-linecap="round" fill="none"/>`),
  butterfly: () => big(120, 100, `<g fill="#ff8fc0"><path d="M56 50C40 6 2 4 6 34c2 22 28 28 50 20z"/><path d="M64 50C80 6 118 4 114 34c-2 22-28 28-50 20z"/></g><g fill="#ffd04a"><path d="M56 54C34 54 18 70 28 86c12 12 30-10 30-28z"/><path d="M64 54c22 0 38 16 28 32-12 12-30-10-30-28z"/></g><path d="M60 40v42M58 40L46 22M62 40l12-18" stroke="#3b2a55" stroke-width="6" stroke-linecap="round" fill="none"/>`),
  line: (n) => big(160, 8, `<rect width="160" height="8" rx="4" fill="#fff" opacity="${n || .8}"/>`),
  gear: (c = "#b9c4d1") => big(200, 200, `<g fill="${c}">${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 100 100)" d="M80 34l8-32h24l8 32z"/>`).join("")}<circle cx="100" cy="100" r="74"/></g><circle cx="100" cy="100" r="50" fill="#8593a4"/><circle cx="100" cy="100" r="24" fill="#e9eef3"/>`),
};

// ---------- looking after them: the facts ----------
// One line each. eats: what it really eats, or ate. no: food to offer beside that, which it doesn't.
// say: about its food. shine: about its teeth. smile: sharp or flat teeth, beak, thin (a narrow beak) or jaws.
// mouth: where food goes. mud: where mud sits, well inside its outline and off its face. Both are in the
// animal's own 200 x 180 box. beak: its two colours.
const CARE = {
  rex: { eats: "meat", no: "fern kowhai shoots leaves", say: "T. rex ate meat.", shine: "About sixty big teeth. That's a lot of brushing!", smile: "sharp", mouth: [158, 82], mud: "104,40 80,154 118,104 172,54 30,134 120,144 66,112" },
  tri: { eats: "fern", no: "meat fish worm moth", say: "Triceratops ate ferns.", shine: "Rows of teeth that snip like scissors.", smile: "flat", mouth: [180, 110], mud: "134,50 52,154 118,122 66,94 108,84 80,130 34,116" },
  steg: { eats: "fern", no: "meat fish worm beetle", say: "Stegosaurus ate ferns, down near the ground.", shine: "Tiny teeth for such a big animal!", smile: "flat", mouth: [180, 120], mud: "96,88 22,120 62,154 142,114 108,142 58,110 126,82" },
  ptera: { eats: "fish", no: "leaves fern berries shoots", say: "Pteranodon ate fish from the sea.", shine: "My name means wings and no teeth. So let's polish my beak!", smile: "thin", mouth: [170, 68], mud: "92,72 174,48 26,48 104,126 138,68 104,92 56,66", beak: ["#ffc64d", "#d99a1c"] },
  brach: { eats: "leaves", no: "meat fish worm moth", say: "Brachiosaurus ate leaves from the treetops.", shine: "My teeth are shaped like spoons.", smile: "flat", mouth: [174, 40], mud: "130,96 24,130 86,142 58,108 140,64 98,108 52,150" },
  raptor: { eats: "meat", no: "fern kowhai shoots leaves", say: "Velociraptor ate meat.", shine: "Small teeth, and very sharp!", smile: "sharp", mouth: [174, 72], mud: "154,42 28,104 110,122 100,44 118,78 66,122 86,154" },
  anky: { eats: "fern", no: "meat fish worm beetle", say: "Ankylosaurus ate ferns.", shine: "My teeth are shaped like little leaves.", smile: "flat", mouth: [180, 122], mud: "88,86 34,120 114,154 134,108 64,136 104,120 56,98" },
  plesio: { eats: "fish", no: "leaves fern berries kowhai", say: "Plesiosaurs ate fish.", shine: "Long, thin teeth for catching fish.", smile: "sharp", mouth: [176, 40], mud: "84,118 148,58 148,110 40,122 108,142 56,136 118,118" },
  para: { eats: "leaves", no: "meat fish worm moth", say: "Parasaurolophus ate leaves and twigs.", shine: "Hundreds of teeth, all squeezed together!", smile: "flat", mouth: [184, 76], mud: "116,94 26,112 72,24 74,146 118,34 76,108 104,130" },
  spino: { eats: "fish", no: "leaves fern berries kowhai", say: "Spinosaurus ate lots of fish.", shine: "Pointy teeth, for holding slippery fish.", smile: "sharp", mouth: [184, 92], mud: "88,48 74,152 126,110 62,98 26,126 94,122 100,84" },
  pachy: { eats: "leaves", no: "fish worm moth beetle", say: "Pachycephalosaurus ate leaves and seeds.", shine: "Little teeth for nibbling leaves.", smile: "flat", mouth: [166, 78], mud: "118,28 80,154 110,96 168,54 118,136 38,134 100,60" },
  theri: { eats: "leaves", no: "meat fish worm beetle", say: "Therizinosaurus ate leaves.", shine: "A beak at the front, and little teeth behind.", smile: "flat", mouth: [160, 54], mud: "108,78 44,138 120,154 84,120 124,116 94,36 76,150" },
  kiwi: { eats: "worm", no: "fish meat kowhai fern", say: "Kiwi sniff out worms in the dark.", shine: "Birds have no teeth, so polish my beak. My nose is at the very tip!", smile: "thin", mouth: [195, 114], mud: "118,74 40,126 96,128 68,80 98,96 66,114 90,58", beak: ["#f2dcb0", "#c9a970"] },
  kea: { eats: "berries", no: "fish fern", say: "Kea love berries. But never feed a wild one!", shine: "Birds have no teeth. This beak can undo your shoelaces!", smile: "beak", mouth: [178, 80], mud: "110,44 48,152 118,130 72,96 126,92 78,130 92,68", beak: ["#5b6b73", "#33424a"] },
  tuatara: { eats: "beetle", no: "fish fern kowhai berries", say: "Tuatara eat beetles and wētā.", shine: "My teeth are part of my jaw, and I only get one set!", smile: "sharp", mouth: [184, 114], mud: "88,108 24,126 144,116 60,146 116,142 118,112 56,116" },
  pukeko: { eats: "shoots", no: "kowhai fern meat", say: "Pūkeko hold green shoots in one foot, like a parrot.", shine: "Birds have no teeth, so polish my big red beak!", smile: "beak", mouth: [192, 60], mud: "128,64 78,110 120,102 48,90 96,80 72,86 100,122", beak: ["#f0503c", "#b93325"] },
  hoiho: { eats: "fish", no: "leaves fern berries kowhai", say: "Hoiho catch fish at the bottom of the sea.", shine: "Birds have no teeth, but my tongue is spiky, to hold fish!", smile: "beak", mouth: [188, 68], mud: "100,36 126,152 80,104 146,92 114,120 108,76 86,140", beak: ["#f49a7c", "#cf6448"] },
  ruru: { eats: "moth", no: "fern kowhai berries shoots", say: "Ruru catch moths in the dark.", shine: "Birds have no teeth, so polish my little hooked beak.", smile: "thin", mouth: [108, 98], mud: "72,110 156,136 108,146 134,118 62,142 84,132 102,122", beak: ["#f0bf52", "#c08a1e"] },
  tui: { eats: "kowhai", no: "fish meat fern shoots", say: "Tūī love kōwhai flowers. They sip the nectar.", shine: "Birds have no teeth. My tongue has a tiny brush on the end!", smile: "thin", mouth: [188, 64], mud: "114,62 40,144 94,130 128,102 90,90 68,112 106,108", beak: ["#4a545c", "#2b343b"] },
  kakapo: { eats: "berries", no: "fish meat worm moth", say: "Kākāpō love berries from the rimu tree.", shine: "Birds have no teeth. I chew leaves into little balls with this beak!", smile: "beak", mouth: [176, 92], mud: "112,46 38,146 112,132 56,92 138,100 68,130 98,82", beak: ["#efe5cb", "#bfae88"] },
  weta: { eats: "leaves", no: "fish meat worm kowhai", say: "Giant wētā eat fresh leaves.", shine: "No teeth, just strong jaws that close sideways.", smile: "jaws", mouth: [176, 120], mud: "66,92 140,108 98,122 48,112 72,124 118,98 92,98" },
  tuna: { eats: "worm", no: "fern leaves kowhai berries", say: "Eels eat worms, and fish when they get bigger.", shine: "Rows of small, sharp teeth.", smile: "sharp", mouth: [188, 94], mud: "138,60 30,62 80,112 38,96 36,26 104,86 58,112" },
  moa: { eats: "leaves", no: "fish meat worm moth", say: "Moa ate leaves and twigs.", shine: "Birds have no teeth. This beak could snip off twigs!", smile: "beak", mouth: [192, 34], mud: "120,76 32,104 80,122 136,36 62,84 112,110 54,114", beak: ["#f3dfb2", "#c9ab6d"] },
  pouakai: { eats: "meat", no: "fern leaves kowhai berries", say: "Pouākai ate meat.", shine: "Birds have no teeth. What a big hooked beak!", smile: "beak", mouth: [152, 50], mud: "94,38 96,146 170,34 32,34 108,98 58,66 150,70", beak: ["#ffc63d", "#d0901a"] },
};
const places = (text) => text.split(" ").map((p) => p.split(",").map(Number));

// A job of the child's own that is the same thing, told by its picture. Doing it first makes an animal extra happy.
const OWN = { feed: "🍽 🐾 🍎 🥦 🥕 🐶 🐱 🐔 🐴", wash: "🛁 🚿 🧼 🧽", teeth: "🪥" };
const WISHES = ["feed", "wash", "teeth"];

// Where everybody lives, on a 1920 x 1080 picture: across, down (where its feet are) and how wide.
const HOMES = {
  ptera: [500, 330, 170], pouakai: [1590, 322, 180], ruru: [150, 430, 104], tui: [282, 414, 106], kea: [1838, 398, 124], tuatara: [1806, 790, 158],
  pachy: [620, 552, 150], steg: [1090, 566, 178], para: [1330, 560, 176], moa: [1636, 586, 164],
  rex: [420, 684, 232], raptor: [744, 676, 164], brach: [1216, 700, 270], theri: [1500, 716, 200],
  tri: [300, 880, 236], anky: [560, 846, 196], plesio: [1160, 890, 236], tuna: [1424, 908, 200], pukeko: [1640, 830, 130], spino: [900, 880, 238],
  kiwi: [250, 1046, 150], kakapo: [466, 1040, 172], weta: [664, 1042, 140], hoiho: [1244, 1046, 156],
};
const homeOf = (a) => { const [x, y, w] = HOMES[a.id]; return a.look ? [x + w * (a.look === 1 ? .5 : -.5), y - w * .1, w * .8] : [x, y, w]; };
// Where new things can go.
const PLOTS = [[230, 560, 150], [820, 548, 140], [960, 560, 140], [1210, 536, 140], [1450, 556, 142], [1680, 620, 160],
  [190, 720, 180], [590, 700, 176], [930, 720, 180], [1380, 730, 180], [1660, 716, 170],
  [150, 936, 210], [430, 900, 200], [720, 884, 206], [1056, 1056, 200], [358, 1062, 164], [564, 1062, 164], [848, 1062, 200], [1412, 1062, 200], [1664, 966, 160]];

// ---------- an album of cards from somewhere else ----------
// As well as its own animals the page can keep an album. Its cards come out of packs, a few in each, and a pack is one of
// the things that stars can be swapped for. What the cards are is not in this file: it is in a list on the house's own
// server (album: {list: /local/sam-album.json}). If the list says where the pictures are, each one is shown straight
// from the website it belongs to, once the child has found it or it comes to visit: whole, still, and with a credit.
// Nothing is copied or kept, no request says where it came from, and a card whose picture won't come still works.
// Whatever happens in the sanctuary or in a battle happens behind the picture or around it, never on it.
//
//   { "name": "Stamps", "first": 3, "pages": 5, "picture": "https://example.org/large/{000}.png", "small": "…", "credit": "…",
//     "site": "https://example.org", "kinds": { "Bird": "#4a90dc" }, "powers": [["Size", "#e5586b", "is very big"]],
//     "even": "is good at a bit of everything", "small_one": [55, "is little and still learning"], "full": 150,
//     "cards": [{ "no": 3, "n": "Kiwi", "k": ["Bird"], "r": 2, "p": [40], "f": 3, "a": [["kiwi", 1.1]], "b": "can't fly" }] }
//
// first is a card in the very first pack. {000} is the card's number. The pictures should have nothing behind them, because
// they stand straight on the grass; small is the same one for places no bigger than a thumb. f is the number of the first of
// its family. b is something about it, to follow its name. Without one it is described by its highest power. a is the noise it
// makes, put together from the sounds (TAKES), each [which, how fast, when in seconds, how loud]. Without one it has a tune.
//
// With two more things the cards get a sanctuary of their own and can battle, by the same rules as the animals:
//   "types": { "Bird": { "i": "wind", "a": "wings", "at": "sky", "spot": "high", "beats": ["Bug"], "moves": ["Flap", "Swoop", "Loop", "Dive"] } }
//            i is a badge (BADGES), a the sound of its special (TAKES), at a place close up (PLACES), spot where it likes to be
//            (SPOTS), and moves are what it calls its strong, fast and clever move and its special
//   on a card "s": [4, 7, 3, 6], how strong, fast, tough and clever it is, out of ten. It may have "t", the kind it battles
//            as (left out, its first one), and "x", a special of its own
const albums = new Map();
const blend = (a, b, part) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - part) + parseInt(b.slice(i, i + 2), 16) * part).toString(16).padStart(2, "0")).join("");
function albumFrom(url, seed, size) {
  const key = url + "|" + seed + "|" + size;
  if (!albums.has(key)) {
    const p = fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); }).then((d) => {
      const cards = (d.cards || []).filter((c) => c.no && c.n);
      if (!cards.length) throw new Error("no cards in " + url);
      const al = { kinds: {}, powers: [], pages: 1, full: 100, ...d, cards, by: new Map(cards.map((c) => [c.no, c])) }, sorts = {};
      for (const [k, t] of Object.entries(d.types || {})) { const c = al.kinds[k] || "#6f8a80"; sorts[k] = { k, n: k, c: [c, blend(c, "#ffffff", .8), blend(c, "#10231c", .42)], beats: [], moves: [], ...t, b: BIT_OF[t.i] || t.i, i: BADGES[t.i] || BADGES.sparkle }; }
      for (const c of cards) {
        c.r = Math.min(4, Math.max(1, int(c.r, 1))); c.k = c.k || []; c.p = c.p || []; c.f = c.f || c.no;
        const kind = sorts[c.t || c.k[0]]; Object.assign(c, { al, id: "c" + c.no, v: 1 });
        if (kind) Object.assign(c, { t: kind.k, kind, tricks: [...kind.moves.slice(0, 3), c.x || kind.moves[3]] });
      }
      // It is only a second sanctuary if every card can live there.
      al.alive = cards.every((c) => c.kind && c.s && c.s.length === 4); al.sorts = [...new Set(cards.map((c) => c.kind))].filter(Boolean).sort((a, b) => (a.n < b.n ? -1 : 1));
      al.order = dealOrder(cards, seed, d.first, size);
      return al;
    });
    p.catch(() => albums.delete(key));
    albums.set(key, p);
  }
  return albums.get(key);
}
// Which cards are in which pack. Like the eggs, it is worked out from the child's name, so every screen agrees, and
// nothing comes twice. Each sort is spread evenly over the album, so the luck never runs dry: there is a rare one or
// better in every three or four packs, and the legendary ones are far apart, with none in the first few. No pack holds
// only common ones for as long as there are others to go round, and the best in a pack is turned over last.
function dealOrder(cards, seed, first, size = 1) {
  const luck = (c, s = "") => chance(`${seed}/album/${s}${c.no}`), mix = (l) => [...l].sort((a, b) => luck(a) - luck(b)), of = (r) => mix(cards.filter((c) => c.r === r));
  const at = new Map(), spread = (l, sway) => l.forEach((c, i) => at.set(c, (i + .5 + (luck(c, "at") - .5) * sway) / l.length));
  const top = of(4), best = of(3), each = (top.length + best.length) / (top.length || 1);
  top.forEach((c, i) => best.splice(Math.max(1, Math.floor((i + .5 + (luck(c, "of") - .5) * .6) * each)), 0, c));
  spread(best, .5); spread(of(2), 1); spread(of(1), 1);
  const out = [...cards].sort((a, b) => at.get(a) - at.get(b)), one = out.findIndex((c) => c.no === first);
  if (one > 0) out.unshift(...out.splice(one, 1));
  const packs = Array.from({ length: Math.ceil(out.length / size) }, (_, i) => out.slice(i * size, (i + 1) * size)), good = (p) => p.filter((c) => c.r > 1 && c.no !== first);
  if (size > 1) packs.forEach((p, i) => {
    if (p.some((c) => c.r > 1)) return;
    // The nearest pack with one to spare swaps its plainest good one for a common one.
    const from = packs.map((q, j) => [Math.abs(j - i), q]).filter(([, q]) => good(q).length && q.filter((c) => c.r > 1).length > 1).sort((a, b) => a[0] - b[0])[0]; if (!from) return;
    const c = good(from[1]).sort((a, b) => a.r - b.r)[0], n = p.length - 1; from[1][from[1].indexOf(c)] = p[n]; p[n] = c;
  });
  return packs.flatMap((p) => p.sort((a, b) => a.r - b.r));
}
// A token stands in for a picture that won't come: a coin in the card's colour, with its badge and its name.
const token = (al, c) => `<i class="tok" style="--k:${tint(al, c)}"><span>${c.kind ? kindIcon(c.kind) : STAR}</span><b>${esc(c.n)}</b></i>`;
// A card's picture. The large one, so that it is sharp on a big screen, or the small one where it is no bigger than a thumb. If one
// won't load the page tries the other, and then shows the token. later: it isn't asked for yet.
const photo = (al, c, o = {}) => {
  const at = (url) => url && url.replace(/\{(0*)\}/, (_, z) => String(c.no).padStart(z.length, "0")), large = at(al.picture), small = at(al.small), src = (o.small && small) || large, other = src === large ? small : large;
  return `<span class="photo${src ? "" : " gone"}">${token(al, c)}${src ? `<img alt="" referrerpolicy="no-referrer" decoding="async" draggable="false"${other ? ` data-other="${esc(other)}"` : ""} ${o.later ? "data-" : ""}src="${esc(src)}">` : ""}</span>`;
};
const tint = (al, c) => al.kinds[c.k[0]] || "#6f8a80";
const bestAt = (al, c) => {
  if (c.b) return c.b;
  const top = Math.max(...c.p), few = al.small_one;
  return !c.p.length ? "" : c.p.length > 1 && top === Math.min(...c.p) ? al.even || "" : few && top < few[0] ? few[1] : (al.powers[c.p.indexOf(top)] || [])[2] || "";
};
const readFound = (i) => { const f = fields(i.description); return { uid: i.uid, name: i.summary, no: int(f.no), n: int(f.n), since: f.found || "", look: 0, ...readLife(f) }; };
// A card that is out and about: its picture, with a soft shadow behind its feet. The picture only ever moves as a whole.
const figure = (c, o) => `<span class="an figure"><i class="sh"></i>${photo(c.al, c, o)}</span>`;
function foundCard(al, c, got, have) {
  const fam = al.cards.filter((x) => x.f === c.f), best = bestAt(al, c), day = got.since && new Date(got.since + "T12:00");
  return `<article class="acard found r${c.r}" style="--k:${tint(al, c)}"><div class="in">
    <div class="ah"><b>${esc(c.n)}</b>${got.wins ? `<span class="rzp">${rosette(got.wins, bossesOf(got))}</span>` : ""}${got.hearts ? `<span class="ph"><i>${heartPic}</i>${got.hearts}</span>` : ""}<em>No. ${c.no}</em></div><div class="pane">${photo(al, c)}</div>
    <div class="meta"><span class="types">${c.k.map((k) => `<span style="background:${al.kinds[k] || "#6f8a80"}">${esc(k)}</span>`).join("")}</span><span class="rar" style="background:${RARITY[c.r].c}">${gems(c.r)}${RARITY[c.r].n}</span></div>
    <div class="stats">${al.powers.map(([n, col], i) => `<div><span>${esc(n)}</span><span class="tr"><i style="width:${Math.min(100, c.p[i] / al.full * 100)}%;background:${col}"></i></span><span>${c.p[i]}</span></div>`).join("")}</div>
    ${fam.length > 1 ? `<div class="fam"><span>Its family</span><div>${fam.map((x) => (x === c ? `<span class="self" style="--k:${tint(al, x)}">${photo(al, x, { small: true })}</span>` : have.has(x.no) ? `<button data-a="found:${x.no}" aria-label="${esc(x.n)}" style="--k:${tint(al, x)}">${photo(al, x, { small: true })}</button>` : `<button class="no" data-a="hunt:${x.no}" aria-label="Number ${x.no}, not found yet">?</button>`)).join("")}</div></div>` : ""}
    <div class="lines"><p>${best ? `${esc(c.n)} ${esc(best)}. ` : ""}${day && !isNaN(day) ? `Found on ${day.toLocaleDateString("en-NZ", { day: "numeric", month: "long" })}.` : ""}</p>${al.picture && al.credit ? `<p class="cr">${esc(al.credit)}</p>` : ""}</div>
  </div></article>`;
}

// ---------- the two worlds ----------
// The page's own animals have a sanctuary, and so have the cards of an album. Both can be looked after and can battle.
// Everything that differs between the two is here. The screens only ask: who is it, what does it look like, what does
// it eat? a is one that has been collected, or a visitor. A card is c, an animal has only an id and a look.
const spOf = (a) => a.c || BY[a.id];
const faceOf = (a, o = {}) => (a.c ? figure(a.c, o) : pic(a.id, a.look, o));
const sortOf = (a) => (a.c ? a.c.k.join(" and ") : animalName(BY[a.id], a.look));
const placeOf = (a) => place(a.c ? a.c.kind.at : BY[a.id].t);
const flies = (a) => !a.c && BY[a.id].fly;
// Where a thought comes out: across from the middle and up from the feet, as parts of its width.
const headOf = (a) => { if (a.c) return [.3, .92]; const h = BY[a.id].hat; return [h[0] / 200 - .5, (172 - h[1]) / 200]; };
// The same as places in its picture, for the styles. A thought goes on the side with more room.
const headAt = (a) => { if (a.c) return `--hx:80%;--hy:101%`; const h = BY[a.id].hat; return `--hx:${h[0] / 2}%;--hy:${(100 - h[1] / 1.8).toFixed(1)}%`; };
const bossesOf = (a) => a.beat.boss || a.beat.Boss || 0; // a card's wins are kept with a capital letter
const headLeft = (a) => !a.c && BY[a.id].hat[0] > 138;

// ---------- what it eats ----------
// An animal eats what it really eats, or ate. A card likes a piece of fruit, another one each day.
function dietOf(a) {
  if (!a.c) {
    const c = CARE[a.id], n = (k) => FOODS[k].n;
    return { want: c.eats, other: c.no.split(" "), pic: foodPic, n, crumb: (k) => FOODS[k].c, mouth: [c.mouth[0] / 200, c.mouth[1] / 180],
      ask: `${a.name} is hungry. Which food does ${a.name} eat?`, no: (k) => `${a.name} doesn't eat ${n(k)}.`, yum: `Yum! ${c.say}` };
  }
  const all = Object.keys(FRUIT), want = all[Math.floor(chance(`${isoDay()}/fruit/${a.c.no}`) * all.length)], n = (k) => FRUIT[k].n;
  return { want, other: all.filter((k) => k !== want), pic: fruitPic, n, crumb: (k) => FRUIT[k].c, mouth: [.5, 1.05], bowl: true,
    ask: `${a.name} would like ${n(want)}. Can you find it?`, no: () => `Not that one. ${a.name} would like ${n(want)}.`, yum: "Yum! Thank you." };
}
const wishPic = (op, a) => { if (op !== "feed") return tool(TOOLS[op].art); const d = dietOf(a); return d.pic(d.want); };
const wishWord = (op, a) => { if (op === "feed") { const d = dietOf(a); return d.n(d.want); } return op === "wash" ? "a wash" : beaky(a) ? "a beak polish" : "clean teeth"; };

// ---------- mud, and pictures that need a bath ----------
// On an animal mud is well inside its outline and off its face.
const mudOf = (a) => places(CARE[a.id].mud).map(([x, y]) => ({ x: x / 200, y: y / 180 }));
const patch = (x, y, s = 26) => MUD.replace("<svg ", `<svg x="${(x - s / 2).toFixed(1)}" y="${(y - s / 2).toFixed(1)}" width="${s}" height="${s}" `);
// A card's picture is never drawn on. When it needs a bath it stands in a muddy puddle, and in the bath the mud is in the water. These are
// the parts of it to rub: where each is, and where the foam comes out from behind it (across, down, how wide).
const PARTS = [
  { at: [.27, .24], foam: [[.27, .25, .44], [.1, .17, .32], [.26, .03, .27]] }, { at: [.5, .17], foam: [[.5, .2, .42], [.5, -.03, .31]] }, { at: [.73, .24], foam: [[.73, .25, .44], [.74, .03, .27], [.9, .17, .32]] },
  { at: [.2, .52], foam: [[.25, .55, .46], [.01, .43, .33], [.02, .66, .3]] }, { at: [.5, .5], foam: [[.5, .5, .5], [.38, .01, .26], [.62, .01, .26]] }, { at: [.8, .52], foam: [[.75, .55, .46], [.99, .43, .33], [.98, .66, .3]] },
  { at: [.3, .8], foam: [[.33, .8, .44], [.09, .86, .35], [.31, .98, .27]] }, { at: [.7, .8], foam: [[.67, .8, .44], [.91, .86, .35], [.69, .98, .27]] },
];
// The whole bath, for the layer behind a picture: the pool, the mud in the water, and the foam that is still to come.
const BATH = () => POOL + MURK + SUDS + PARTS.map((p, n) => p.foam.map(([x, y, w], i) => `<i class="fo" data-p="${n}" style="left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;width:${(w * 100).toFixed(1)}%"><b style="rotate:${Math.round(x * 90 + i * 50)}deg">${FOAM}</b></i>`).join("")).join("");
const muddy = (a, html) => (a.c ? html.replace('<i class="sh"></i>', `$&<i class="pud">${PUDDLE}</i>`)
  : html.replace(/<\/svg>$/, places(CARE[a.id].mud).map(([x, y]) => patch(x, y)).join("") + "</svg>"));

// ---------- teeth ----------
// An animal shows its own teeth, beak or jaws. For the cards it is a mirror with somebody's smile in it, always the
// same one, so that it is nobody's likeness.
const beaky = (a) => !a.c && ["beak", "thin"].includes(CARE[a.id].smile);
const MIRROR = ["#b4bbee", "#8d95d6", "#e4e7fd", "#ffd65a"];
function mouthOf(a) {
  if (a.c) return { ...SMILES.teeth(false), coat: MIRROR };
  const c = CARE[a.id], k = c.smile;
  return { ...(k === "sharp" || k === "flat" ? SMILES.teeth(k === "sharp") : k === "jaws" ? SMILES.jaws() : SMILES.beak(c, k === "thin" ? .6 : 1)), coat: coat(BY[a.id], a.look) };
}
const BRUSHING = ["Round and round, nice and gentle.", "Top ones first, then the bottom ones.", "Don't forget the ones at the back!", "Two minutes, twice a day. That's how teeth stay strong!"];
const shineOf = (a) => (a.c ? BRUSHING[Math.floor(chance(isoDay() + "/teeth/" + a.c.no) * BRUSHING.length)] : CARE[a.id].shine);

// ---------- where they are ----------
// The shore, 1920 x 1080: across, down (where the feet are) and how wide. Each part suits some kinds best. The ones
// marked at the end have only sky or sea above them, so a thought there never covers somebody else's picture.
const SPOTS = {
  water: [[258, 716, 150, 1], [214, 936, 180], [476, 884, 170]],
  meadow: [[770, 720, 150, 1], [716, 952, 182], [1010, 802, 160], [966, 1000, 170]],
  grass: [[1290, 748, 156, 1], [1356, 986, 184]],
  rocks: [[1632, 716, 152, 1], [1788, 964, 184]],
  high: [[1104, 590, 130, 1], [1500, 580, 130, 1]],
};
const AWAY = 12; // how many of them are out on the shore at once
const SHORE_PLOTS = [[610, 704, 140], [888, 640, 130], [1240, 568, 128], [1640, 546, 128], [440, 692, 140], [1152, 742, 126], [1168, 934, 168], [1462, 752, 160], [1572, 906, 166],
  [90, 1062, 150], [250, 1064, 150], [420, 1062, 160], [584, 1066, 138], [762, 1066, 132], [1150, 1068, 150], [66, 800, 118], [1362, 566, 120], [1852, 508, 112]];
const WORLDS = {
  animals: { cls: "hills", land: LAND, plots: PLOTS, first: ["apple", "pond", "nest"], tour: "care", garden: "garden" },
  album: { cls: "shore", land: SHORE, plots: SHORE_PLOTS, first: ["swing", "flowers", "fall"], tour: "shore", garden: "garden2" },
};

// One world as it is now: who has been collected, who would like something, and what grows there.
class Side {
  constructor(st, key) { this.st = st; this.key = key; Object.assign(this, WORLDS[key], { cardy: key === "album" }); this.helper = WORLDS[key].garden; }
  get list() {
    if (!this.cardy) return this.st.animals;
    const al = this.st.al; return al ? this.st.album.filter((a) => a.c || (al.by.has(a.no) && Object.assign(a, { c: al.by.get(a.no), id: "c" + a.no }))) : [];
  }
  get title() { return this.cardy ? "My " + this.st.al.name : "My animals"; }
  get all() { return this.cardy ? this.st.al.cards.length : ANIMALS.length; }
  get found() { return this.cardy ? this.list.length : new Set(this.st.animals.map((a) => a.id)).size; }
  get sorts() { return this.cardy ? this.st.al.sorts : Object.values(KINDS); }
  // What brings somebody new: an egg here, a pack there. Nothing if everything has been found.
  get next() { return this.st.thing(this.cardy ? "pack" : "egg"); }
  // A medal for each kind that has been beaten. All of them make a cup, and then a new set begins.
  get medals() {
    const l = this.list, n = Object.fromEntries(this.sorts.map((k) => [k.k, l.reduce((s, a) => s + (a.beat[k.k] || 0), 0)]));
    return { n, cups: Math.min(...Object.values(n)), wins: l.reduce((s, a) => s + a.wins, 0), bosses: l.reduce((s, a) => s + bossesOf(a), 0) };
  }
  get bossNext() { return this.medals.wins % BOSS_EVERY === BOSS_EVERY - 1; }
  // Who would like what today: one meal, one wash and one brush of the teeth, shared out among them.
  // It is worked out from the date, so every screen agrees and nothing has to run at midnight. One that
  // came today joins in from tomorrow, so that it never moves a wish that was already there.
  get wishes() {
    const t = isoDay(), l = this.list, old = l.filter((a) => a.since < t), all = old.length ? old : l.slice(0, this.cardy ? 3 : 1);
    const draw = all.map((a) => ({ a, k: chance(t + "/" + a.id + a.look) })).sort((x, y) => x.k - y.k);
    return draw.length ? WISHES.map((op, i) => { const { a } = draw[i % draw.length]; return { op, a, done: a.care.day === t && a.care.did.includes(op) }; }) : [];
  }
  // Hearts from looking after them turn into things for the sanctuary, one for every so many.
  get hearts() { return this.list.reduce((n, a) => n + a.hearts, 0); }
  get planted() { return this.st.val(this.helper).split(",").map((x) => x.split(":")).filter(([k, i]) => THINGS[k] && this.plots[i]).map(([k, i]) => ({ k, i: +i })); }
  get gifts() {
    const st = this.st, every = st.cfg.gift_every, had = this.planted.length, over = Math.max(0, this.hearts - had * every), full = had >= Object.keys(THINGS).length;
    return { every, full, n: full || !st.h.states[st.id[this.helper]] ? 0 : Math.floor(over / every), over };
  }
  // Who is out today, each with its place: [who, [across, down, how wide]]. All the animals fit. Of the cards it is the
  // ones that would like something, today's new ones, and others that take turns from day to day.
  get out() {
    if (!this.cardy) return this.st.animals.map((a) => [a, homeOf(a)]);
    const t = isoDay(), l = this.list, wish = new Set(this.wishes.map((w) => w.a)), fresh = l.filter((a) => a.since >= t && !wish.has(a)).slice(3 - AWAY);
    const rest = l.filter((a) => a.since < t && !wish.has(a)).map((a) => [chance(t + "/out/" + a.c.no), a]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    const free = Object.entries(SPOTS).flatMap(([z, s]) => s.map((p) => [z, p])), find = (f) => { const i = free.findIndex(f); return i < 0 ? null : free.splice(i, 1)[0][1]; };
    const take = (a) => { const z = a.c.kind.spot, w = wish.has(a); return find((f) => f[0] === z && (!w || f[1][3])) || find((f) => !w || f[1][3]) || find(() => true); };
    return [...wish, ...rest.slice(0, AWAY - wish.size - fresh.length), ...fresh].map((a) => [a, take(a)]);
  }
  ask(op, data) { return this.st.ask(op, this.cardy ? { side: "album", ...data } : data); }
}

// ---------- what Home Assistant knows ----------
const READ = { jobs: readJob, rewards: readReward, log: readLog, animals: readAnimal, album: readFound };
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
      garden: cfg.garden || `input_text.${p}_sanctuary`,
      garden2: cfg.garden2 || `input_text.${p}_second_sanctuary`,
      egg: cfg.egg_stars || `input_number.${p}_egg_stars`,
      pack: cfg.pack_stars || `input_number.${p}_pack_stars`,
      theme: cfg.theme || "input_select.seasonal_theme",
      sun: "sun.sun",
    };
    if (cfg.album) this.id.album = cfg.album.entity || `todo.${p}_album`;
    this.script = (cfg.script || `${p}_stars`).replace(/^script\./, "");
    this.order = hatchOrder(cfg.seed || p);
    this.sides = { animals: new Side(this, "animals"), album: new Side(this, "album") };
    this.jobs = []; this.rewards = []; this.log = []; this.animals = []; this.album = [];
    this.got = {};
    this.subs = {};
    this.kept = {};
  }
  set hass(h) {
    const old = this.h;
    this.h = h;
    if (this.live) this.listen();
    for (const k of ["stars", "earned", "goal", "buddy", "garden", "garden2", "egg", "pack", "theme", "sun"]) {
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
    for (const k in READ) {
      if (!this.id[k]) continue; // no album
      const s = this.h.states[this.id[k]];
      if (!s || s.state === "unavailable") { if (this.subs[k]) this.leave(k); continue; }
      if (this.subs[k]) continue;
      this.subs[k] = this.h.connection.subscribeMessage((m) => this.heard(k, m), { type: "todo/item/subscribe", entity_id: this.id[k] }).catch((e) => { delete this.subs[k]; console.warn("animal-stars", this.id[k], e); });
    }
  }
  heard(k, m) {
    if (this.secret === k) return void (this.later = m);
    const before = this.got[k] ? this[k] : null;
    this[k] = (m.items || []).map(READ[k]);
    this.got[k] = true;
    if (k === "log") this.log.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    if (k === "animals" || k === "album") this[k].sort((a, b) => a.n - b.n);
    this.changed(k, before);
  }
  // Who is in an egg or a pack is written down as soon as the stars have gone, so that nobody gets lost if the screen goes
  // off halfway. This screen keeps it a secret until the shell has cracked: the list k waits in between hush and tell.
  hush(k) { this.secret = k; this.later = null; }
  tell() { const k = this.secret, m = this.later; this.secret = this.later = null; if (k && m) this.heard(k, m); }
  get missing() { return ["jobs", "rewards", "log", "animals", "stars", "earned"].map((k) => this.id[k]).filter((e) => !this.h || !this.h.states[e]); }
  // The album, once its list and its to-do list are both here. two: it is a sanctuary as well.
  get hasAlbum() { return !!(this.al && this.got.album && this.h.states[this.id.album]); }
  get two() { return this.hasAlbum && this.al.alive && this.cfg.sanctuary !== false; }
  // Which worlds can be gone into, and which of them have somebody to send to a battle.
  get worlds() { return [this.sides.animals, ...(this.two ? [this.sides.album] : [])]; }
  get teams() { return this.cfg.battles === false ? [] : [this.sides.animals, ...(this.hasAlbum && this.al.alive ? [this.sides.album] : [])].filter((s) => s.list.length); }
  get ready() { return !!(this.got.jobs && this.got.rewards && this.got.log && this.got.animals); }
  // The last thing heard stands while Home Assistant restarts.
  val(k) { const s = this.h && this.h.states[this.id[k]]; if (s && s.state !== "unavailable") this.kept[k] = s.state === "unknown" ? "" : s.state; return this.kept[k] || ""; }
  get stars() { return int(this.val("stars")); }
  get earned() { return int(this.val("earned")); }
  get night() { return this.val("sun") === "below_horizon"; }
  get hat() { return this.val("theme"); }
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
  // Stars that are promised to a reward somebody still has to say yes to are used already, so they aren't in the count.
  get promised() { return this.log.reduce((n, l) => n + (l.state === "ask" ? l.stars : 0), 0); }
  get spare() { return Math.max(0, this.stars - this.promised); }
  // Battles for today: a few to start with and more for each job done. They don't add up from day to day, and both
  // worlds share them.
  get battles() {
    const t = isoDay(), c = this.cfg, did = Object.values(this.todays()).filter((l) => l.state === "done").length;
    const used = [...this.animals, ...this.album].reduce((n, a) => n + (a.played.day === t ? a.played.n : 0), 0);
    return { used, left: Math.max(0, c.battles_free + did * c.battles_per_job - used) };
  }
  // The child's own jobs that are the same thing: how many there are today, and whether one is done.
  own(op) { const l = OWN[op].split(" "), j = this.jobsToday().filter((x) => l.includes(x.icon.replace(/\ufe0f/g, ""))); return { any: j.length, done: j.some((x) => x.log && x.log.state === "done") }; }
  week() {
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const day = isoDay(d);
      out.push({ day: DAYS[d.getDay()], today: !i, n: this.log.reduce((n, l) => n + ((l.kind === "job" || l.kind === "gift") && l.state === "done" && (l.kind === "gift" ? l.ok || l.at : l.at).startsWith(day) ? l.stars : 0), 0) });
    }
    return out;
  }
  // ---------- what the stars can be swapped for ----------
  // An egg, a pack for the album, or one of the rewards. A star is used once, so there is one count for all of them,
  // and the child saves for one thing at a time. The script takes the stars. The very first egg and the very first pack
  // cost less than those after them, so that somebody moves in soon.
  usual(k) { const c = this.cfg; return Math.max(1, int(this.val(k), k === "egg" ? c.egg_every : c.album.every)); }
  price(k) {
    const c = this.cfg, usual = this.usual(k);
    return (k === "egg" ? this.animals : this.album).length ? usual : Math.min(usual, k === "egg" ? c.egg_first : c.album.first);
  }
  // Who is in the next egg, and what is in the next pack of the album al.
  egg() {
    const next = this.order.find((o) => !this.animals.some((a) => a.id === o.a.id && a.look === o.look)) || this.order[this.order.length - 1];
    return { n: this.animals.reduce((m, a) => Math.max(m, a.n), 0) + 1, next };
  }
  pack(al) {
    const had = new Set(this.album.map((a) => a.no)), cards = al.order.filter((c) => !had.has(c.no)).slice(0, this.cfg.album.size);
    return { n: this.album.reduce((m, a) => Math.max(m, a.n), 0) + 1, cards, best: Math.max(1, ...cards.map((c) => c.r)) };
  }
  // One thing, by its key: egg, pack or the id of a reward. can: there are enough stars. left: how many more it needs.
  thing(key) {
    const s = this.spare, aim = !!key && this.val("goal") === key, on = (o) => ({ key, aim, can: !o.asked && s >= o.stars, left: Math.max(0, o.stars - s), part: Math.min(1, s / o.stars), ...o });
    if (key === "egg") { const e = this.egg(), stars = this.price("egg"), part = aim ? s / stars : 0; return on({ kind: "egg", name: "An egg", an: "an egg", stars, egg: e, pic: eggPic(e.next, part >= 1 ? 2 : part > .66 ? 1 : 0) }); }
    if (key === "pack") { const p = this.hasAlbum && this.pack(this.al); return p && p.cards.length ? on({ kind: "pack", name: upper(an(this.al.name + " pack")), an: an(this.al.name + " pack"), stars: this.price("pack"), pack: p, pic: PACKET(p.best) }) : null; }
    const r = this.rewards.find((x) => x.uid === key && !x.away);
    return r ? on({ kind: "reward", name: r.name, an: r.name, stars: r.stars, reward: r, asked: this.log.find((l) => l.state === "ask" && l.ref === key), pic: `<span class="em">${esc(r.icon)}</span>` }) : null;
  }
  get things() { return ["egg", "pack", ...this.rewards.filter((r) => !r.away).sort((a, b) => a.stars - b.stars).map((r) => r.uid)].map((k) => this.thing(k)).filter(Boolean); }
  get goal() { return this.thing(this.val("goal")); }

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
  number(k, value) { return this.h.callService("input_number", "set_value", { value }, { entity_id: this.id[k] }); }
}

// Small things each screen remembers for itself.
const memo = {
  get(k, d = "") { try { const v = localStorage.getItem("animal-stars/" + k); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("animal-stars/" + k, v); } catch (e) { /* private window */ } },
};

// ---------- noises and sparkle ----------
// The little tunes and taps are made on the spot. The animals, and eating and washing, are recordings: see further down.
const sound = {
  off: memo.get("mute") === "1", touched: 0,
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
  rest() { clearTimeout(this.tired); if (this.c) this.c.close().catch(() => {}); this.c = null; },
  // When a noise asked for now can start. A speaker that has only just woken up swallows the first moment.
  soon(c) { return Math.max(c.currentTime + .02, .3); },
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
  tada() { [523, 659, 784, 1047].forEach((f, i) => this.note(f, i * .09, i === 3 ? .5 : .16, { vol: .28 })); this.note(1319, .36, .5, { vol: .15 }); },
  rare() { [523, 622, 784, 932, 1047, 1245, 1568].forEach((f, i) => this.note(f, i * .08, .3, { vol: .22 })); this.note(2093, .6, .9, { type: "sine", vol: .15 }); },
  crack() { this.hiss(0, .07, 2400, .75); this.hiss(.07, .06, 1600, .6); this.note(420, 0, .06, { type: "square", vol: .1 }); },
  rip() { for (let i = 0; i < 7; i++) this.hiss(i * .035, .06, 1900 + i * 240, .42); },
  no() { this.note(494, 0, .16, { to: 415, vol: .4 }); this.note(415, .14, .26, { to: 311, vol: .4 }); },
  rumble() { this.note(82, 0, .9, { to: 44, type: "sawtooth", vol: .3 }); this.hiss(0, .9, 420, .8); this.hiss(.05, .5, 900, .35); },
  // for battles
  whoosh() { this.hiss(0, .2, 800, .5); this.hiss(.07, .22, 1800, .4); this.note(300, 0, .24, { to: 900, type: "sine", vol: .12 }); },
  thump() { this.note(620, 0, .24, { to: 150, vol: .55 }); this.note(170, 0, .2, { to: 58, type: "sine", vol: .15 }); this.hiss(0, .1, 1100, .7); },
  boing() { this.note(300, 0, .17, { to: 680, vol: .5 }); this.note(680, .14, .36, { to: 260, vol: .5 }); },
  trick() { [988, 1319, 1175, 1568, 1976].forEach((f, i) => this.note(f, i * .055, .13, { type: "sine", vol: .2 })); },
  nap() { [523, 440, 392, 330].forEach((f, i) => this.note(f, i * .2, .42, { type: "sine", vol: .26 })); },
  // for looking after the animals, and for the things that grow
  giggle(i = 0) { [0, .09, .18].forEach((t, n) => this.note(1150 + (i % 3) * 130 - n * 70, t, .075, { to: 1500 - n * 60, type: "sine", vol: .26 })); },
  heart() { this.note(784, 0, .16, { vol: .26 }); this.note(1175, .12, .34, { vol: .26 }); this.note(2349, .14, .3, { type: "sine", vol: .1 }); },
  plop() { this.note(240, 0, .16, { to: 700, type: "sine", vol: .4 }); this.hiss(.02, .09, 900, .5); [784, 988, 1175].forEach((f, i) => this.note(f, .16 + i * .07, .2, { vol: .22 })); },
  knock() { [0, .17, .42].forEach((t) => { this.note(460, t, .07, { to: 210, vol: .5 }); this.hiss(t, .03, 1400, .6); }); },
  creak() { this.note(330, 0, .32, { to: 470, type: "sawtooth", vol: .24 }); this.note(470, .42, .34, { to: 310, type: "sawtooth", vol: .24 }); },
  // A card without a sound of its own has a little tune: five notes that always fit together, worked out from its number.
  tune(no, k = 1) {
    const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319], type = ["triangle", "sine", "square"][no % 3], at = [0, .13, .26, .39 + (no % 2) * .07];
    at.forEach((t, i) => { const f = scale[Math.floor(chance(`tune/${no}/${i}`) * scale.length)] * k; this.note(f, t, i === 3 ? .34 : .15, { type, vol: type === "square" ? .1 : .24 }); if (i === 3) this.note(f * 2, t + .02, .26, { type: "sine", vol: .08 }); });
  },
  whirl() { [0, .22, .44, .66].forEach((t, i) => this.hiss(t, .24, 700 + i * 160, .6)); this.note(300, 0, .8, { to: 620, type: "sine", vol: .12 }); },
};
const calm = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function move(el, frames, o) { if (!el || calm()) return null; return el.animate(frames, typeof o === "number" ? { duration: o, easing: "ease-out" } : o); }
// Somebody else's picture hops as well, but is never squashed or stretched.
const pictured = (el) => !!el && (el.classList.contains("figure") || !!el.querySelector(".figure"));
const hop = (el, h = 20) => move(el, pictured(el) ? [{ transform: "none" }, { transform: `translateY(-${h}px) rotate(-3deg)`, offset: .45 }, { transform: "none", offset: .85 }, { transform: `translateY(-${h * .14}px)`, offset: .93 }, { transform: "none" }]
  : [{ transform: "none" }, { transform: "scale(1.08,.9)", offset: .15 }, { transform: `translateY(-${h}px) scale(.96,1.05)`, offset: .48 }, { transform: "scale(1.06,.93)", offset: .82 }, { transform: "none" }], 460);
const wobble = (el, d = 7) => move(el, [0, -d, d, -d * .7, d * .7, 0].map((r) => ({ transform: `rotate(${r}deg)` })), 480);
const pop = (el) => move(el, [{ transform: "scale(.6)", opacity: 0 }, { transform: "scale(1.08)", opacity: 1, offset: .6 }, { transform: "none", opacity: 1 }], 360);
const shake = (el) => move(el, [0, -9, 9, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), 340);

// Sparkles are drawn in a layer that sits over the page, or over the dialog that is open. This one is behind everything else in
// a view, for where there are pictures: see under() in 60-page.js.
const UNDER = `<div class="fx aback"></div>`;
const PARTY = ["#ffc928", "#ff7a59", "#4fb3d9", "#6cc24a", "#b48cf2", "#ff8fb8"];
function burst(layer, x, y, n = 26, reach = 1, colours = PARTY) {
  if (calm()) return;
  for (let i = 0; i < n; i++) {
    const d = document.createElement("i"); d.className = "cf"; d.style.cssText = `left:${x}px;top:${y}px;background:${colours[i % 6]};${i % 3 ? "" : "border-radius:50%;"}`;
    layer.append(d);
    const a = (i / n) * Math.PI * 2 + Math.random() * .5, v = (90 + Math.random() * 190) * reach, dx = Math.cos(a) * v, dy = Math.sin(a) * v - 110 * reach, r = Math.random() * 720 - 360;
    d.animate([{ transform: "translate(-50%,-50%) scale(.4)" }, { transform: `translate(${dx}px,${dy}px) rotate(${r / 2}deg)`, offset: .4, easing: "cubic-bezier(.4,0,.9,.6)" }, { transform: `translate(${dx * 1.25}px,${dy + 380 * reach}px) rotate(${r}deg)`, opacity: 0 }],
      { duration: 1200 + Math.random() * 500, easing: "cubic-bezier(.1,.7,.3,1)" }).onfinish = () => d.remove();
  }
}
// One star or heart flies from one thing to another. low: without rising above where it lands.
async function flyOne(layer, from, to, what, ms = 780, low = false) {
  if (calm() || !from || !to) return; const L = layer.getBoundingClientRect(), A = from.getBoundingClientRect(), B = to.getBoundingClientRect(), s = document.createElement("i");
  const x0 = A.left + A.width / 2 - L.left, y0 = A.top + A.height / 2 - L.top, x1 = B.left + B.width / 2 - L.left - x0, y1 = B.top + B.height / 2 - L.top - y0, mx = x1 * .35 + (Math.random() * 160 - 80), my = Math.max(28 - y0, Math.min(0, y1) * .35 - (low ? 0 : 70 + Math.random() * 60)); // not over the top of the screen
  s.className = "fly"; s.innerHTML = what; s.style.cssText = `left:${x0}px;top:${y0}px`; layer.append(s);
  const go = s.animate([{ transform: "translate(-50%,-50%) scale(.3)" }, { transform: `translate(calc(-50% + ${mx}px),calc(-50% + ${my}px)) scale(1.25) rotate(120deg)`, offset: .42, easing: "ease-in" }, { transform: `translate(calc(-50% + ${x1}px),calc(-50% + ${y1}px)) scale(.7) rotate(360deg)` }], { duration: ms, easing: "ease-out" });
  await Promise.race([go.finished.catch(() => {}), wait(ms + 400)]); s.remove(); // the view it flies over may close first
}
// Up to six of them, one after another. Resolves when the first lands; each landing calls land(i).
function flyStars(layer, from, to, n, land, what = STAR) {
  const k = Math.min(Math.max(1, n), 6), still = (e) => { const r = e.getBoundingClientRect(); return { getBoundingClientRect: () => r }; }; // where it is now: it may be drawn afresh meanwhile
  if (calm() || !from || !to) { if (land) land(0, k); return Promise.resolve(); }
  const a = still(from), b = still(to);
  return Promise.race(Array.from({ length: k }, async (_, i) => { await wait(i * 95); await flyOne(layer, a, b, what); sound.star(i); if (land) land(i, k); }));
}

// ---------- real sounds ----------
// The animals' calls, and the noises of eating, washing and brushing, are recordings: short files in a folder on the
// house's own server (sounds: /local/animal-stars-sounds/), each asked for the first time it is needed and then kept. Who
// recorded them is in the folder, in CREDITS.md. The New Zealand birds are the real ones. Nobody knows what the dinosaurs
// sounded like, so theirs are put together from animals of today. Without the folder, or when a file won't come, a small
// noise made on the spot stands in.
//
// How many versions there are of each, so that nobody makes exactly the same noise every time. rex-1.mp3 is the first of rex.
const TAKES = Object.fromEntries([
  [1, "shower brush gargle"],
  [2, "bat bear bee bowl cat chick clack cow cricket croc crow dog duck eagle elephant flutter fox frog goose guinea hawk heron horse howl kitten laugh monkey mouse pig pigeon puppy purr seal sheep snake snore turkey whale"],
  [2, "bubbles chimes fire ghost gulp gurgle ice leaves metal sand shake splash stones whoosh wings zap"],
  [3, "rex tri steg ptera brach raptor anky plesio para spino pachy theri kiwi kea tuatara pukeko hoiho ruru tui kakapo weta tuna moa pouakai foam pop"],
  [4, "munch"],
].flatMap(([n, l]) => l.split(" ").map((k) => [k, n])));

const clips = {
  folder: "", tail: "", kept: new Map(), last: {},
  from(address) { const [f, q] = (address || "").split("?"); this.folder = f && !f.endsWith("/") ? f + "/" : f; this.tail = q ? "?" + q : ""; },
  // One of the versions, but never the same one twice running.
  one(name) { const n = TAKES[name], i = 1 + Math.floor(Math.random() * n), k = n > 1 && i === this.last[name] ? i % n + 1 : i; this.last[name] = k; return `${name}-${k}`; },
  // The sound itself. Those used longest ago are let go of again, because a wall panel has little memory.
  get(id, c) {
    let p = this.kept.get(id); this.kept.delete(id);
    if (!p) { p = fetch(this.folder + id + ".mp3" + this.tail).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => c.decodeAudioData(b)); p.catch(() => this.kept.delete(id)); }
    this.kept.set(id, p); if (this.kept.size > 70) this.kept.delete(this.kept.keys().next().value);
    return p;
  },
};

Object.assign(sound, {
  calls: {}, loops: {},
  // rate: faster is higher as well, for somebody smaller. at: in how many seconds. call: whose it is, so that a new one takes over from the last.
  async play(name, { rate = 1, gain = 1, at = 0, call } = {}) {
    const c = this.ctx(), due = performance.now() + at * 1000; if (!c) return;
    const b = clips.folder && TAKES[name] ? await clips.get(clips.one(name), c).catch(() => null) : null; if (this.c !== c) return;
    if (!b) return this.stand(name, rate, at);
    const late = performance.now() - due, s = c.createBufferSource(), g = c.createGain(); if (late > 1500) return; // it took so long that it no longer fits
    s.buffer = b; s.playbackRate.value = rate * (.97 + Math.random() * .06); g.gain.value = gain; s.connect(g).connect(this.out); s.start(this.soon(c) + Math.max(0, -late) / 1000);
    if (call) (this.calls[call] = this.calls[call] || []).push({ s, g, c });
  },
  // Quietens a call that is still going.
  hush(call) { for (const { s, g, c } of this.calls[call] || []) try { g.gain.setTargetAtTime(0, c.currentTime, .03); s.stop(c.currentTime + .2); } catch (e) { /* over already */ } this.calls[call] = []; },
  // A noise that goes on for as long as a finger rubs. It is asked for again and again, and fades soon after the last time.
  keep(name, gain = 1) {
    let l = this.loops[name]; if (l) clearTimeout(l.t);
    else {
      const c = this.ctx(); if (!c) return; if (!clips.folder) { if (performance.now() > (this.again || 0)) { this.again = performance.now() + 300; this.stand(name, 1, 0); } return; }
      l = this.loops[name] = {};
      clips.get(clips.one(name), c).then((b) => {
        if (this.loops[name] !== l || this.c !== c) return;
        const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime; s.buffer = b; s.loop = true; s.loopStart = .12; s.loopEnd = b.duration - .12; // inside the silence that an MP3 has at both ends
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .07); s.connect(g).connect(this.out); s.start(this.soon(c), .12);
        l.end = () => { try { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, c.currentTime, .06); s.stop(c.currentTime + .4); } catch (e) { /* the page has gone quiet */ } };
      }).catch(() => {});
    }
    l.t = setTimeout(() => { delete this.loops[name]; if (l.end) l.end(); }, 260);
  },
  // Has sounds ready before they are needed, so that they come right on time.
  ahead(names) { const c = clips.folder && this.ctx(); if (c) for (const n of names.split(" ")) for (let i = 1; i <= (TAKES[n] || 0); i++) clips.get(`${n}-${i}`, c).catch(() => {}); },
  stand(name, k, at) {
    const f = STAND_IN[name]; if (f) return f(at);
    this.note(420 * k, at, .13, { to: 640 * k, vol: .3 }); this.note(560 * k, at + .16, .2, { to: 380 * k, vol: .3 });
  },
});
const STAND_IN = {
  munch(at) { [0, .1, .21].forEach((t, i) => { sound.hiss(at + t, .075, 1500 + i * 300, .8); sound.note(260 - i * 20, at + t, .07, { to: 140, vol: .3 }); }); },
  foam(at) { sound.hiss(at, .13, 2600, .27); }, brush(at) { sound.hiss(at, .13, 3000, .27); },
  shower(at) { sound.hiss(at, .42, 2600, .24); sound.hiss(at + .1, .4, 3800, .16); },
  pop(at) { sound.note(520, at, .08, { to: 1250, type: "sine", vol: .3 }); },
  gargle(at) { sound.hiss(at, .3, 1100, .6); sound.hiss(at + .24, .3, 1500, .6); sound.hiss(at + .5, .34, 1200, .6); [0, .16, .33, .52].forEach((t, i) => sound.note(360 + i * 60, at + t, .1, { to: 620, type: "sine", vol: .2 })); },
  splash(at) { sound.hiss(at, .32, 1300, .6); [.18, .28, .4].forEach((t, i) => sound.note(420 + i * 130, at + t, .09, { to: 900 + i * 160, type: "sine", vol: .24 })); },
  leaves(at) { [0, .11, .25, .34].forEach((t, i) => sound.hiss(at + t, .13, 3400 + (i % 2) * 1200, .4)); },
  chimes(at) { [1319, 1760, 2093].forEach((f, i) => sound.note(f, at + i * .11, .5, { type: "sine", vol: .22 })); },
  whoosh(at) { sound.hiss(at, .2, 800, .5); sound.hiss(at + .07, .22, 1800, .4); }, snore() {},
};

// Somebody makes its noise. k: higher and quicker. A card's list says which sounds make up its noise (28-album.js).
const cry = (a, k = 1, gain = 1) => {
  const l = a.c ? a.c.a : [[a.id]], who = a.c ? a.c.id : a.id; sound.hush(who); if (!l) return sound.tune(a.c.no, k);
  for (const [name, rate = 1, at = 0, g = 1] of l) sound.play(name, { rate: rate * k, gain: g * gain, at: at / k, call: who });
};

// ---------- how it looks ----------
const FONT = "d09GMgABAAAAAE/YABEAAAAAodQAAE9yAAIAQgAAAAAAAAAAAAAAAAAAAAAAAAAAGoIKG8IEHIF4BmA/U1RBVFwAhCgvQhEICoGCAONyMOcSATYCJAOFLAuCWAAEIAWCTAcgG0mQFezYS7gdMHGT7oWPihoxalEjESaatLXs/xMO5Bhige6CaKvd70ViyxmF43BTyaiqMGd3V1dpiKVbrn4eGY09U+7zTn3VrYqnqASRvSonDiSMnP1EC6YQy3EM61A5cYWdj7gu7RP/gvXjygl2SnT++8y5ekR6SCfpS77JjoV8H93VRfbvb49AgLCn0Y08wLKqBRGtFrIhOwPH+ai5qzx8rvHvuUmWPxHIEkkgB0Bydcu20/GIrsISqKeKoDM8P7feRm1j24/1/39jTdVGjDHGYGSOjQqhFTByFmKCeZhYIFbAYRRmol57nqIYiYpnzavT/1fCJlk2y7Isk4yJ7SRN0qaQ9wH57EBze+7ZP8G2v+1PyI/oQuEy/X9/wPaeL4k1k3oeJCBJ76q/t6ocUznFdU/lZNykE/ROyWKWDrjGLBRj/pKzUC/UgTpQByIIDvUyNRGJJzQ2zWWxtbqAWvFygepl6g/N61bvPn8iIxgVCuDMWKG0PZQmD63pf4O4Oxtu+oFB6DPmjNsDch4AFVP7HqdpkuWZatOiVUk94gQ/RCNeJBtiu8ADpo8XNPu++d9drpF5KAoDNL7j0dXoOrXzQlikuxyGNkQUuPvVgrYwEA44YLt53XqKNbXWm3qbdl+/e1YVV17pMqLMwAADHgKBJBCCyXw5misPMPBFMqY1sm7pkmcQ9sbO2M1usBzWBZ5X1y95bCl4kxp47WTFlv07biOMMLOe5Eyaps25bKgG4NZUGSsg2KYN9dKPuHeVfmatcaXz3709ENn+QJCkAq5Tp+nTp8/P9OmqtOkAyfYDSbak0wHOv6rp+j9BqpxcCDeBqaTrRyqUsrvWLcOcYQL+J4TyKQmidCcQUi4Q6QLyikFSZ0NyI6kUnS7FpRaldYg6P4M8Xx6l870wpdYpl81bSt28esuYMducZcpWx2TKMG6N5+mX/uyHYzZxVziEjzd5u7S3l2YzKCw9n9K8ymDWcvZvlmKRtlnBXDiW0iWa8Qib5J9aHAqjFEICX2/q5s+mlaU4zShGUUR5d274bm/f98S7fA04XEoZgohIkCBBRELpvGX/eg/ZFJZ2rfF5jFm5Y/kkX7vvdkUEREAYcSxnNnVrgg0UcESc/j0yWyQ6MnqGJRvJ/NFYFCNjoxDxkiBXjakWWYdcWS4QbNlEJnvAkhlI7KETxh0uGs8pC2C5LGRS4dKqxqFlKZPVMfYYHhreGHbnxKQxi8eBRTtYg5/auS9kTBBfl7//sq0dhcaA2KsFQiepmyYEkAAjLzrkCy9OyADMe25sqgN8tgD1Jx96oOjuW8fVAQp6SjBNbnkWkCcJMtrKLx9un0jAlZ4npO9sRizr3RXPFxvNHjkqZ5Q1pUeRvqXulbctv5N2SX339kinRp8pYZF4UcOi6RvbsRj07lmsqRez+PclgLlnxQD8c9t9KWWpqKXTly5aVg5b4SWbtwfRI58KgW7u+iTq9/RvpTnrCdYOQEZFAgPW4INhQrFEShEojfmqFViYqF6DJI1StfF8C6SikF/o5xHgAgzSEdcriPqANsagP7PiHD/ZIcdPQD9ruZv15oQ3mGWWWQ9mPd/PisGkdV8MJsgS+iZZD4kqrEASKfx7oRpmliQPM4Pgqnn9JJjRBehFMhaIIb5IHEzPXEeeBGoip0JZ9UG1nLyC4p80GZRiVI1lgcNHUEokkSlUGj2GJzWRAeoIGbfIpJ9Osy5EXZLvPy3X6Uk2SR3EpbpCgV7XqGf6sgV0l2Xvfg97YQNUHw1CQzRCYyQhpDlqDLbhVqEuojtBvYIE17kkTI3+iZzKZY3RBDl5BcWcUs7c+fSlrKKWFtbWCQ0wWByeQCSRKVQaPYZPNUMGejtCximZ9NMpatVrE4fblSEga5QtnR3sHg6B6oPcq9+QQIuwkYnGtHo12Rvz55ItyRhZmMxePAVHMjzQC8T8WWhdfyUaoYv0ULDsU75TSJqdufPpS1lFLU0FaQFtnXSdD+FGSDdDYwwWhycQSWQKlUZnMFlsDhfgZUt3Z7d7OBQCim+sATdsaETi/mvu//2U6hR7h5258+lLWUVNI02QLkSERGgMFocnEElkCpVGZzBZbA4XqEfdUnewdwCLQgM05EYQ3z+tSeP8ccaAAKH4CD7VyhLLRDl5BcWceuLMXUsln76UW4FaGii0/RhsONXlQSBWApkSVWk0qjpiqI+poIusS/Q7sNhxyLh0VwC6Bq/bendk34M00NYg2fW5wS5s1L8xmmRN4dcRvl+oBJylVQ2gYLT3p73MuzbIKyjmFDhzl5Jd/eR+QVlFLTSJweLwBCKJTKHS6DHomshAb0cwNjHtonOX8F0LbA63qwrQNcejuu3THXW/OxSWoPrcgIQicRJbpf0lR/hfNpqyt2KAxeEJRBKZQqXRY4CayAB2BGMT0yxoS9+1GmqDw83Kk4LQNdVDt+hut3cAofptDUjYyFzjkMR+aX/JsTjbG05brOQtuPPpS1lFLTTCYHF4ApFEplBp9Bh0TWLVBocLxMPdSgPdD/IogSeNSo3p1nUlK1MhSbaYmaIslGalPsD+rrkQQVrqI0eNwcT2DejB9HquvX2Jvj5hOuoyEcK3QGPzvpr9psWUhKDSQyFlx8C2gRCqX58Bb+2F3IgaU5OsKeD7JzWJ8laPwWCQvrlADDWfyD4j2HM9F0Ns2F/XuBjpG7A4PIFIiowpVNpDfV3gwUjPgOa2ch3iAsMDYRL1UvhWMVKF/sq0HwVi6H+BBVAt0/xGP24rjif0eZWQ9gdCaJanj47r2egBBovDEyKiSlwZFCqNzmCy2BwuYGtn7xDoUxESAFFj7KdjHeOLwWAQCKFESLxfeO2oycFgMBgw1pY7uXF9apAFg543MhiMMwF4BYNRo+XsW7lILZqjaX+H02ZZVzV7OXkFxZQUtIl0fQuhqz2E9LJUKTQsAywOTyCSyBQqjc781jKmWQg2ONwCvPf0qkunbTgJ2ZTgvTCbKxRia5RAEARPc3V1IwfEY8luexUMh/AyEN9/i/RIXRhqgMHi8AQiiUyh0uhMFpvDBeLhwWAwkMJ7+fI6qJkTCEGn52VILaERBovDE4gkMoVKozNZbA4XiIcDu2jISdQ3Bbw/Wlpg7QYsDk8gksgUKo3OZLE5XODWWSUVMEDTdqULQuhKz6M/Jf/AnxZG44Ip3mVaf7G6/QDNYoJms8aBGNrzv3w5KMMBBVfMEy5+9tA/Ex1CaQAKpIt45joup5TymB9if/jCvSgXN6QG0+TXVtY2dFZN6ZmQttYojd8fdMtrFxfPNMga7eL97EfQRXHakNueUiL6xq0jsy6yKrcXBcczDfoWWseIwSW389frzH5q5PWFftu370zyjxxUsA3slKA7jIJEbaL8FtagfysW1n4XWc+y57reMpB0NEbxIJRW3tnYNWCUiHYkYRBl27N+4ETdnP12Z4uH+TyhxjB7PtEryQva/m2/tDC2MitWwZX5q+YIkbGfNa62bo4t+Gx7g6HYORUPqdWX5e4tpdToU6AmwO8Nna1GbJ+VhVie6r6pxR8T4J8B1jhv7+pJZR1Qw/HdnorcvmJ/mt1Gj9LOliBIPXgovQXRtztyqmH/MEuhdFhvTwfbo7tCFqrOkz5jqo8i8d/B2cWHrV/9QhpV3tLVDED7LZ6v/THq+KX4bP3aMy/z5aTYGsH1vnt+8yPI0BLU573SAxtAW7eIti3nFbk+uu20c+Qboedier73qhVqvHzwl7XqdBUZ321CYqXk9F6bt+orT43abTvUKSiMLBbL3vHUQL3+kDjTGxmfA4q6ZEp/gwwNnxYTnJCJTZm9GAjYSrAwD4p0ZKiAJNGIJkoMO7ES2EgUZVkAbIm+HOky2cthucyUZ4ehMSh0LMeQ2CGZKneE4rAJDMTAjAODlKM8+SIbYekCM7ZCXlgKHbX7ozq1M8VQ57e3c1gazM9Q1AdlEGX98ZVhGEzJxoyOO0w0rchDCxQpIr38qQVucGJzOSJVNdJysbDvxPL/EFQ0kwBgpNq9PDbmvVMSaJaIXkf564NWtaRlGlQ7g6kfO4bE8ZuNklF+ujFfTwEgVk3WyWHfmMvkvBgZewftMxPmWYNf+tKgeBwJ+iIkpFDyvmwu3HD4sXzqcoEQOti6p4skSSaRSl+ZLCZy+eXOStRyWe7D+xurlcpCHRKWmKJ7r9JRjANjw9gzttTWS4wdQ6FUF1Gaf7B9yiGg1X4mYdrtYJD//eGAIIVsHPZPWfE4yD9BdIrnxnPphITM5uabaxsAm2Zgv5UVRUBKCT9T6ZDZsGdqm+QpSEweZ9Isbp0dOvZFMq6UO1Rex4J8zuQjj7CANcqjaf/moRXumAhYxBiHiitayEIzjkPkPhoNC8W3SuZAyer44TWyTXCMGDmWnkwmesWBvcT6zUOJLz4DHeBcO/XwR2kZOEX8hdpcr9ZA/tG3McvFf+kYMDNK6q+Roaue6i62/vjtY5pIAHh83zSGVNvAJubRppalokEbO0mmrR6WFsjBBKWBaNKsO26DdLC2iZ2/lJ6dv9u8BZtuo+1+NeCsK2645a77fvenRx574Y137rnywKORSKxwj8So3sYSC8RCsVSslKI/l7GND40KPMVecG3vO+7Bf9inXkXu9gWkFeEWCVF1ar6Y0E9+seeu6+53VX1Rjbqoiwor4aIf0iKTfkmLcyVe6qWIK1i4Pqx/WPkw82Hi3zMASQwwPkHXD3p+wvoFSeBvjGQGn7Ovva2iT++9msw3SZsOiywwg9VE7RpMVW+yscZZabkVmi28BvgOqGigBALFhfx1GIL4CWWaAs2Vpdx5mG2KOX5ZwYfryY8/tQAhtELpRIhkFCVarMTrQZgiTbos2eTL5LffTEvMsoodMhsUTI7oGJwsk8qXF28qGoGCBOu2yTab9dhiu6126EICLENGwmaD5j0wgl/YT+SeKikXA8mOuH9iJNnX0jHdC7VbKtLXxPiijb8HrPoYXvsNfHngYz+uJteI+yV3JQOBfVqRECICRY5HJAWlHiJXajJ5Ts5kOUMm6WyqA/mhSGTejGzoZgpyQekMbHRRFssWldqs71hAAtFSOs9Hls9j17rlGtsoRVCIzbqyWdIT8dtQfViU3F2kpulJ23Vj0bybZm6LkB8nyETaWsGZvNETA9U60n35Ufoen3HY1B7Yev2OmNUnq7Pnmg5l/AULij6LIYKo/xm+Ad3R++TvVaC0QIgj+AB8/aQU8EVoUPFB26AWup5l74gQBWEYmqb5Cc6JhsyZqX9qoxYUed7c0+X84UEIOjvRs4/Y2eHXFSp/07CSADe/dPRAxS27cjnjwnqJyMNK+pyjy8IpcCH59FaBaJjt/AJeegkKFC4N2xCKIWPIQQfBSy5pX0CYIGcPP2Ix+Prn6Y3jyGpRJsfY5VHEuHcQX0TB2wfR9q5YLRFVXxDA3Yyse3+aBBznIo3w6vrqxkeT8iUsUBdlykwdeYPpO8jWOIMTr8wt0ky5iCRTET+Y9HsWs7bp4Axnk92xM3So2bQo96V6NgOsR5e+7JQl6NMcs9SKmH9/6cx9Q5/Jo5xQOboOxIwYh5SrXrA4skN9WjU4lhs3oKfnNe4zyK2Zh9vA3d1rhfsFmb4vSy3Wg76CA1wQKMqSeOWElk+yVTq6IztWOpL21lIkGNVi4qNxoVyrc7NdyvFIY4pp1JKkcj6omfViotpwxS1E50j9ikvHm6fxCTo3rXQNm9nij782yysjdDNjMk3vNJ2okDwBet+lrmgzJ5b4IXEvkrKcU+tAa/eIjm8Ik09alA1mrV5jEv8I8AC34DataOpGCFucgrn8kXQP92w6tLIapduGpvZAtFFlspG3aqtEd4oR1W65Wt9ug7EKadN866dUN7XxGVkinpJfrCllDZjC50VTex1PcjNJoPY0f2Fw57wLYzU1r521wdPDuMhO1QLTPY39hZetdJVjkxZmh0GX34S5ibO1iRNrW3fioQqFzvg0ThuTD51F3XtwD/hKjz70xIb9U3sKcklxzxZd/xgsOD7l9AFzVvHNP7tCzXSegnXWsCB9Hxy6ZG03P0Z1/befjqjr+8U7pUVATd374HRbtHMBRV13DMX3lESi1xFVcIJeMSdr1nxlENYOmEd/asZ5NYTKDOHu41zxMTTX/0coQI0cYoJKvnaPy26yBKswT71VpKghDNIUPbPaMMgitFlJZParAokT55cAnGFd6RxgLf1VOQp4YEGkNDAbu5kGemRMWqRfL/U73uwX6UZvA499our4/i9B2aHIsZKFO610m6E4NHBwxaGbSas9rRUu47ghWlUGETEOSe8b4duhyi1YZ/18bD1X76eflelwI71O6Xjtqrr9oxlcC+m9WpXDuxp2QUH2yrro3EJwfCO1CWT1K7b0ytobrdaghNWagmuAQ5EmTztqqbhAkmIIkVMpSzYUoRs+Bog6TcPcA4ExNrIrp9OCsNQttd0tgkupaiRmMHrNpmCGtAtY5Z68gPnV3UnHqgNqDQ7m/kf2Ox7EvhsPc4blAkfkIR6f7cEn7jVbVdFuBCPdRB4k/YGX3ObqPt2ScXmwqUrEjmHOuj4N6XOHLkeiiicFn2kzGdw6doAEae7UbW0Vvh9e/ilVpW1FcqW5yNdwGfjE3ciGhVqOkudADQvGSh60QN1D11Q7csE46bs3UU0/OoF8QRY9Tp3NqmhcFM75UqqnyfoV5Cvv25EVx0rQY5yQZ/qbu0RhdPzaD1a/GXp+JONQoO7eL962jkYyVd6Y4CzTsUcxVXRLBd388sdaL3Mo6Wmz48BryRvu2nrnSCasMDG2sIrbsh8NG3INV3RTi/j5pejSKJface/wU69uwrgzW1YdtIZuocoR+FvYf0bJ6K22KQoqkjw4tuDQWjJ1gJfYGI9WTWIB6kcMgtxGrZYehY9Eb5QEj5qpaQhVi3iUvaYT7fKY7NuRVrhjrij0/yySiL+21+gEsSrEWuAjMIzvUiTGr9OWN215uZaMpy2KA0/QUIxYW29xNW5Fq6Jh/Xod5bDnF8yy3yy0l3ZHEOpx2pVUCd/r86VVlTu5wyh0cSKcjgKCNHo8CetgXdbR8GMou3IwtFxYNFplqaKQG8R8lO5SdHvhF/M5q/ez4WdkpiWWJNau24O5PMUvcsfaP+ZRKurbhP56q/SwDf9t4R0zjrSRWck0nkBEQbNCJGzhLfxpQ/1jnYZ8OnvJrjvPl//fjEe6N9VRWBFu89dbJ1swtYjtA0kKQipZb2wGMRiyhEa8wUjOX0z9xi3uVOtUyHEChxNgzwHbNeM4uXQYURiCn88lTD3swDZ1uyrEerTa1jZ+fh+TiflocC8u0Gqmlk4ca7qq8+F+sx2e3PAsQmqrJZnJ+LR409EFizFaMUOKLJd5i0cB1d27HZTque43milwcZVBmkCwUeRAKMOfcGWSaFcq+ha/Xd6zSqDKzlu3voRG9fNx48yzQmzbhmJ9SqnD7+Adt6qHcf+b/vnd5l/iQrLB5Vyzv6QMfezchcOrB0WElmI4o+mF70I5KKG5/ozfMHLWIs/NfLhQOC4Dko1E0xyclpeEU7liES7GUs05+2cXXP2C6XnSqcevdOSDIxREdXL/5vNOuHZn4ip/TXfqdJbe5tkLiJN2amqjbhTXCzixxLdIqrz/8vDSUWkvMEZXrFbDuvlXzsNs5SO6omBH5ZxRNGc40xxqM0Ddbp2CsIGpNKJ2gJ/alanWVo0N1wtFYtL+zLVHWuQMNcpC0gXULhskedwslW1U/X5rtR9CvHkX/aJpTG05OX+lqfc6yCDcUB6+U0rUVcykK+jaUBoanCv9VOQUxhfArxMKd2bIygva32Q4W0cpYhBJZHgpki7gec7LcBBf9IakDgG4wXm4hq1+xwXmhBcIW68OhJ6GMasD3PYjgz5Y4qorjq1yjncUXPrr3h+Aq5ERo5hFYbr4Rru9/bN7B23m2fKt2b2t5IBHQOXa0oJ9QgzLKVLgOCLKNJcJvjh/WGkLu4wbaWR6yoRysG9czsjK9F4UqjTZkGiSEy9D8glweRdMqsbUwhVqBwG1XZMTCzq9RHxHO6G5A7isfxnpmGH9/HOb6VjUPdxmVbRzrN40ibIvbPq2AbH7VEdsDz+IDShJs0TLk5sgHF2e+fDUfPPJVwjNsUV6AzWB3kYJaow3tNNT7kiLsPYOxdgHpG4EkmqYq6knbYNJO1YJ32GMJoUxCKUk02jXVBjOb6CKJzgEkUFpJhAPjxKzHBVlxkOg2ogwsSWxxo/D+3+oiY8nDUcb5qpS7VPB7rhldHbcD883f9/7695r7fdghVcXqp3xCKEHQpbhh97ldt7loJKCLa1Fg9CpM3GKxqT2Nan5eyqgIhZdQndKmB/v5HG3+Yrw3HqF8NHspzcZXthEIb4K92T8e0wo9HwWvB/MY/iWEBZNVJbruCija11UujmwlID9YzkPmr5cJDmOq9w3g+7o/iD9oafcPVWo1yiygoIUWXpNqtBdSpfO6Q5xpNdvqmqkkS6ONl2MZYMGCtY+BTbAVe3EURA72TfH4jM9Icl3Zk7eZL/4qROt+oIgVVmkUVVeGKSfAaZQiXYLEi7dLm9BukeFBLULie95jIwfxAT3ViCPDiUg3V8IgtqN3BRe5RPX8x/Sch7j35uT/TC8Q6rawTxG/DSVpch3TmqC/7S8XKt/ojiC9qnBvQeiNE3e2EZ30FAvdgrwiLLAoHJjdHB1qdbAe3LFZcMSZtk5ATZYxryKjZ2MDLMrJdUbDVTgTiE6c+FwuLpNSLRVI1tX5+1VNXCBELZZkONTPWtqQTWoF0y5DgvyqX7r4o2/USbstKM7nt9xTeMIlf5obnfnELO2nBJOR2csFeLWamShWpyjNWTJwYTKT4MNSNWyb/z4/HZt/8+OVoXDJ9r1PM4v3j2LHpK+3CkuCCZRhe3VcDjSUCPUF2q6JxDcGw+BcRSs8y9xxzfiRPZnfcjgjWRW3E9H8XbPJFTdSWyN4N299rJjwQgcvNN4yG4vOKCegluVXyQ0aS8uqlmbePvgbnbihPmJQPTwgo0Ed966tFs74ap20IDETA0oKFRPj41XzcotnhQYFXtvM69IbY2P9bfmFU8MiJvklSy7Icnw9ZVmaPVJMi9PLtTqJZk+PtLMkyOgWZtEtCfhXY90oSFEmR2iUWZFhKQJPX/phqvbnCwdTi7vnWUD7rJfwHDlQLr2zrRud0votjovHV8wWbr/JPILVTPjvbnZWS4hr3s8vQgYJ5MBTCK9tszJVuKeVxoRrlGaQpx5CV76aE/7sz3wo7eIeSYW2/a9BZlz6Y7lszV0O+pxjCaSH3CTdwAm6hnDKUpfcnrKZZHTwzO3ZhwROa+gSnCyycAmJnxa/IwjDw7MKvHTu+qZQ0MV5UmxcaVj345UEuy4Fa9Y2Cn2rS+0x4TQ4BPomhrtn80HofuhMmNlm6B+Tm9Px9vNCPsIs/mJ/e9cc5kglxlV4xdrVjQZwpAqq1BorUJ1gfLc+MAQdbyviyUsAq7oJIRWC6I3KJriTTV+oJrCez32c8z179c1Nw1N596ceT474K1FnH7lo6HuHcDt2dO3cM+Edt7EKvbLy9oOWve6bp3G4c/YzLMeau8tV9zOrvATlg3oOFumczhje9nzfp3Xx+1qALUk0fbFD+8bo5WrnHrW3bofNUZh4HQpTPej/l3U49StzL5vfLh4O4jdfibd4e+U+0hVOyG0VqOD/yTzZx8IPTdj00Gij9hfdxek0wQwQfUxpj7DkXN8TPjlPLwEt+HT0zMTH3vC3Z9xYrQPAdcchL2swqlpv3t4pyl1kXKTv688KywiTenlOrfhdC63T0Q05KJ1iKXtTqM0lSZ3FhRKFctoCrlgE1BRfBOUqgjM5E/GTSpDvMLHK0WhM8hMfiqZOdSQqghtkjVQFUpag0w6lqpUUBtWNePtZiQDMXfixAwLPEY9C0gcfczimDC33JAQN0t0WI7ER/bfH+uvcLxd97VOLj/fuecwotxIVSpp7QqUsmFCN06jF9667j5MO/rsNHCgeKUqQg0ys8pPZtIZUhWePvEKlQE3kf0xkyoiQSlukhVSFUpqkUzWQFMqqNbfm4hlqjFInBUXzqhCMhBLG5BA4YWu+hix2TcmvL4pLCEgVVJOhDupvZUU0sznEkFZfyyvYaOlLkdPYb/P4p4SXUMwlHdoRKw4JgHbqHhbLjyk0B03Yn5It4MQp/YiyKzhMuQ5XNU5/VE5mG+DdI8S2JdVyFxSHbC6OQmrAO2WPByOf8Nkzp5/9AXDMfngDCds/yMnEVjPPSDEp5vhlYGKzHBNhkhz1ztFpg2XZvn7STO14SlyL0+D9CQ3Wx3rXJ0Y7NMg1Q/LFc8KpFL9fYXimR5UUgmrBc5EqtoIwlqFPAoY8gwt0ARWRF2EzW0E0WlGL8gaX8q8P8X9AVe3gUaqKdJN8LX5NgvSiCRsM0G4sRZlVe8TipZOZSHTOtlh6DJ3ds+oFoktAtebULcDgTlsQ9CAuxTpZmjMBhwPBMKdgfK0wSSBQwlHvlMh3z7AHdsHR4tWKkzktWtEJzZOgKvbCPGAdccbqtCY+XN/HOl5uACd0DIV/ENVzJ/XccXt0YWW2qqQv1kx140Qw3gBJy5lgloK3n6Y8Hg4p5MQbsMWxk1yPcmXlG3/Tv3NRJkmKdilKm5A7tbazciAguNJiHY1O59B1l3fZC2KgywP10PotDdTdhaQJaCOgls/pPFwzgacP2UsyTas4PjE1wLvWEkinqG+gFTNEDL4trkgn/1CLtMelF1EzG1AAPmY5TERbpZAtbPFaDQrVVFjDRFjY4Jdc6MNJplPs+RUrZuz+35nxQEPpVvuKeBD9k2QqwxYtndEwkEE8P9Qs0P1qbKPN/DOHCQMybHi2D+GbFDVuTZM1kBTKKn+Aig7QWsA31GTKgvVy7JV/jKTLsLCmXDRLjEkyMX10ut1SqJRYRvW38KITjOSrX3dguDWuu02UEc9/r+JBWlEzUsIfHEpbWw0994GIX1rT94BuvgrFxqcZ4dCw8t/sD8g5k7wN4StyagJD0ZXrFkgfXr2DeSKKPp5jDs1z10ULaz6GXLPPakSDdvoBg0vZj/ebT702VDLYX/9CMF3a4P8e5dCd91iq5JBrRBvMyPH43wLS70TQ1Pki+RuzY+nIRwMs8V9nKf99skVj680lrk4HdMPnN79O8z+rsN4IkcglCprb6TijDtXuJLOtat4F+DKNqCk+hpZh9kGrx60cglOtFXBWzmVL+egrK57GEHpejvM6vwUTYJ4vVOm6gLiYPIw47x89jeZ3OOQOfUN9vwNDk+AKtsI9pg93pTJpoku/wDUkXN8Ru/UV3eu/R38zyw/q8dNHxgOunRo4vQT4CmFXdcVtKwxjSpVfotfmP81863LwTo2Z/oZfuZ788gJ/xdH/Y4uHxe8tY7FrukNyfrUt5S30gzO3RVv30HW1pHWzWeA/ivvdv4Cm2Yuc94iAeloh5jZugj5Ur87egTsvf592Z+k8H++MV7fdNUm8sb/IeShYqxk3yNnvI8AJir+FmPObbWln4P7KARB6YMjMAhjtJSToP8mbVGc2pXuplKc5fhvEoSInSyCmWEK3XWjwA/uHU1evAvh9/XyDfrTfOSU3ttxYrfR3hUkk5EuCoGPbkMe3vQJhKs6CaeZ4U+9+dCROTbllz9q1qVRhNUMNyLBpqvB/CsZNrfhcaJNtQhrykaRcFMNC5na3vw5YXEKaymz0VYKTclkpFuED7cLTiGdEB7p57O6hjCC0guHpiqdEzUD1FP7qD56WLn0198Et5nsnhoEnnrVsxMdMVa00xmrLIzxtongCDfVImjNSaFwYw0LqdkoaORQ+1JwbLQPFrz+A1RiLAQbQSrAdC6iQhQRbqpB0akzr1BktesOP5A9knHFeGcVPMRMv2Zk8tYe5nIu70QlWsv8fsUZIrZriLUNo7PMR+Vy1lgAQQ1LUsgTQwb28yVX5KvfeNNbzIUZ49CcJQQub2dKKLXzYkBYikKZGDJge8qHgYK37u41HWQQfWGBAg7JVoZEysxQRaAKKpOaQ6KyXEKCM5w1RpkFKlcHQBUysyYyXamd5IpeOOmC2scLK7s9vPqIMYn7omO6gZAmWSONlKyWajVC/6NwtK/UJzvKedWOVSWGqKzAbpBvy4sUwKF//DmYH5YdbNQ465VOM/M8nf79FzghOUtEoplJiJ/YFGYwKzWxdSG66nhnXsSaopefbqUTSN+wkPjSiwIxpM4RG4OUsTyPcHZgb1qJnUnpegRycqJPlLPOORBC+0GW9PQMNt4xJBZueHHmZeW/S5b1Kenkt0aOV1CmtF8UpZSuTHeJSb78U+voyxqDwREK0VaNdMiJ9mqYgtkVF8/9bv/zHZEm3e+hcMXeiPJPggi4egP4FJTXnoz8cpjMoG29tjueRo39Nr7OLJIK9krF+xydoF/jy8cP79tUam/2Zbq44YvmWP+HV30R4k/nwuc5K1eZSh0dPJKlf8mSPSNDqspCAQzFV+qDpuUkSmcbxuTHNjsb4ZYvBEHtQvwSBUcn6piDKaHF4rBCdWCuRh9UUhpkbJBRFotFU5+JZUE7heK2UXCWSixsZmokteqKkFxVsjcHg38dJYhnLVCDcFwN6iY3BxWElwSXy8tVjNK1gAdH1wXqSsKJd/N2JduK07eIhZrgnFJ/va7IP8ii4fRJAl/b2Cavn/AO91emGoIzhT71itibYsk/OUp55Q2J+GalPEx0aAKGtRwSCQ+Nx7AJZ0EtBWoZJghKH+KbxN81Ucd8XJCYJtEVqQNyg/WBJaVBhvgqfdBUc6JMxrrjlfEtcpddhGTJsFyWT6pw8W+giqr4U4Fd/Uug+EspuHYFaOvB2KlM1lEyWMFfOpTZqmVCiWckyp9biw4Mu0BxuD2oC1f+Jceu/SlQXlPyj8t54ivHghvAuJ4jcJ/I1Romb/11YYJk0hi2nzwHdL/yugzb/RJzPq5Ep+8H4y8TG0zQJChnA0EsqYQmwmOW4Hdddiv8ppPLevxWr9sPPvwcmxYDhfMt0kJlppOXWMXPb01Js5mdFRPmnOaBPH5920Vf4Kcya+XB7p3L2eYIZtZU/I5rpxzKPyR1a5PDSWdA0R8uJ+TSpW7OJxTSdjD7pPR8jVRac16a/40tqT0PhteLJgjjsnBj+6S1r/oTeYGJBxbVF9oO+UaoYm6/bSjIe+IblcZvvrpw3caKDCyRGA/6aXxVIGuymTsS5DwyHkrlrzRzPgQpPzYz09gz1Wv3CLFADa9tL2u6enGnEDcGcZfH8Qdjo2wy6JHclbG8p5ExHzMZkXAlcvQGwc0IRCfvgcdIj56Mp+7jrtwNkq+3/4zGLsMp19gRbVfMvIc0sMfLhciYFdb+6sDxa56vtYv+XQZ0Fxhzn+LYUAv9C+MHQzj2tJkJdOcY4z/j+KcWRgtz/FMcezoeBsk9jMxzPMG5TPpMRmavgH82kwGwbu8E36Ac52a0NToabVVOCDIn+vtAWWe5vENGhp04JF2+eXIa2iIt+khAmWd5vLulILObWaqcs2UM4RPfylktaZMVmzXpEju68RCPe7ac4ZvgH2xWTmAGWH/em4Nz4n0BvEXix+UrwEV0pcdKmMYaxQVdnxym8FZtNwquynlsmQRuHuLzhsZD9AeZ7N3Cmnf9zs5HRmrx3YyU83S4+YmAP9QEorcwm4b4gidzmfR7KYzdeO3IjsDAnnc1wt3ssot0qOUej39vLiRlyXlycBVdpd0KUyifugT4KJsGr/RYhVxS8JVSULgFb7PAboi5De9kqPoEgl4jo/x6OcPYJ+D3qRggZgs9o48vOG+kV6DMfU4g6Iukd9KbVCFucPUMAij3g7FTINcene3qHS8J5x2UZrkTwcyzMTFoDN6tw0N9sxEATlcMLKz+QQGwho790RLFQ5LniIRlyTAvoOUPt110tyurAuxDNWWAZY1iWvYSCpvhqr8Vp7RWr7dkbhubHjivtGShOj1vmX95kWp+VqS8Uh+bonDXRkfyKSzqpHZXPqGcZAIOjmSFWA9tF+Mz+nPHstswThHqEoygPM75Al58gE5REhtVp4jJnh0RMyktJ2TGuIhUVuBsNvtuJkUNHcl4CTugC9D5EHwk40+pAxf6F3yz7yv18M/SSbBwtb7uz8AuQaBXgsklTJ2ocI3ywQ/afIgvxH1m/W6NFj9y4ueVUFkuMarNtsWIcLVIMUlMtI67sf+ZniGsFVwefoUEYZ9eRZ/NcMTn/sfOOjjw52ca8RZiKTous+AsiC1LqJdER0vrEpOlDdExtdL4hDppdIy0Pinp/o0SVSsJr1Vn+PpkBvr5pKb5+Mve97EXYdfGfxhshEl80W8bRKINvwvZUzDrbWjPSBu+8lrQiDadp+ZlhIbyMyPTeCHaNL56l6rtZ2SkcUHlIE9vRqSwuYDHf/4jDDbdlmVPXqCIhGJCuWxdDDNyK3fGnSFxybf9Devt+3DxvgIefiyC7dX6wD9V5iRVCp7ooOhQDic0Ggq1dZf6utpvmNr82+q2YQ7c493F4DmmPOtvfvwrsOVj001QIWRajGF1JjgPNtVd3c2cex/Dn66ECqC5T70dhUD6OWbzaGgItAzjn+2Ggf8XF7/a3vH69fz5r0pKi0tW8TQ7Ol5Ju7T0r1af82r+6r+LuQih1nZ/eQ1SPOlNTwXYk3KGK7N8EMPuNTGdzzPKhjDBUJkpfw1ggnG2F39Z8GSQTr7vc7Jv5yILPze0pvXi+NdzWFxkdCXosp3weuUowmXNwRkPJq4ZGnRkXbzqG+Y+mT44uGYeuFgoqH20fBqdTnyQnG22XvzyhM46/Lgcx2vvzJ7KoHugkrMGiDO3aPrZuPU1KPiKJeqErV0dW0wAzA1pnWFl/Y3RGjIXBqaDrV1dFQJwVdF1wm5a+dZpr9h95/fKplV0174Q02uS80vTM/LKklNySzKzLMUpFpfTnh4nXF1veHieOrktqaCsIcgvTU7OLc7MBslwP+OyLCB2d1qWB8G5S8XiZQkwlLBsUFyKZwX+YFjQ4de6c/KixS0dvvzFW7hoKpjPex9evnDXvG2q94asNVcngKcH7GdKxnq1burbOutclU+V9+DsLX0bJ47zkiwFuw4IPrfQ40RHiLTlFv0q7WFrGuusy7XftoT1Qk5lgIduyv6lumVgWpViu3c5uvfD2anhw1s6snfkHFh/BfeY44IXf7WneEz0lGVwKp0p6ilXLg2Is6EVrYf5T1/bKjz+HHkPEqCzVqcTySHrTHLx1Kut23uNZYxDotMwxgBNgW1zPkJj0iI0pjlCY9IYdHxt7OkcRntiXhjtiR0MllhvikMpoqXHrjDRoyVM9Ng+oBAx6wcUZWYN9ATt2MsP7l1XAsdaveHWjAEY8B+XXQqkAhpDu3BAqBAOoENKQu+ACetd+/ffu+4LrFr9w0SvWl9mYnvXPn/0riuCVavXTHrv2ssPbvUcABpiMqrbVCVhjQnr+r3qPT26ExdBq2fhbojR/Dmwm/nZGIxkO4TxHNswGmd3GwiHvsOxoWE4PdSFJNDJnhmgJUx1GO2JjWGiR2dEAdo/6sYGgmdjc2lh4WODDQDLkGegPgQMde9wbj4iUyKN27dSXlLVqZ8+uPA8bYtMiTRGrWx4s7Vprs9UXqurfuueo7/6ppuUK3BvuAHJCE+RcDQ31uyaTC/eSHTTUcm9kYORndP7yS5qf8QQ1ui+SwhFDoZ3Sjic43FbSD19PBSpd49HIVY0ci/AjdiWDzmVDNyNjdbk8MI7cY/zTedhG/SaPsE0xM6E9jvb422pDcmZPGOHZ+q3ONBiIdpSPxuehKwdbpFIznYgaXZsUp1TSZZnEk6SGCT9hL/JtTru+Vsf8L5/ebGbJ7VQRi2uGvR9nhEQuoiKpJgYA/E+0cnsRCR5ykyz0ub0R3awgWxCckSOz+nZmvvy6xJaikt76Sgby6nyuXFqwpvKZmuzu+ltjjfnWrJ9WBvdzm6Ptefaa+1g+1fH6oq7ld3J7rfuUfe8e99L++S+qT/bfxtsqd5D0KAfYoY5w8DwcQwfl40XJ+A4OCKT91Q6tU17pgfw0rX0AYaM4c7wZyxl3Gb6McuYrcxLEA5FQx3QXRjAqfBieAW8Ft4OX4MfIxgiRxKQ5cg2pBd5gurQLLQWnYduQo+iwyweq4S1lzXI+srWsCPZFewG9kb2MY4nZznnLZfGreAu4+7k/sFz4Lny4nlW3mbeS74tX8D34sfzm/lL+Ef5A/zL/Nv83/mP+M/57/n/C8gCmgDVAysJUIDegykgoLWCR3o+3HXYMTT2KV+kFypLnzmr3+UCrTdPR4ZA+3by5/AmU1nQ7LZFhCY3/PGk/s9fMoEOmfP+b5+d+9ni4cmHt+i8hhPzOx/lLoOKcGJnAkGQuaSwSUKvp+GZ278v/yO4ZCaDvwIp6rePzVr6f0OnfQbcgSCEeu6/lE1UwaMdVCS5EBWUkiD0kZ7Vz0P9YYmfUqSmimu98XYmCw9nufc7n1t5QHuFTX6ctDUBIfgeh7XvmeczSEucx5n8Y6c/LPbZNAGMy3bLGcDeGyPhEkKHoKdBZ24MxywGvjc/9yz01K24/X6zEMhhl8Wm2cXWq/Xm4eoQa0igEOYiBrA/fx9CBP9B7nhcAlElIOJqIQnaFEdjMhXmYNX9q/+llSGh6+LgEpwQ6mX4XDIg7lwqckFR3wdZuf1WXsjMQVYRKNk8Y5BG3G3QCtE1f4c/AF2aUk435cSiwh5ySMwqfK5FI/AwKMsFeDphiIEj8N0bd7YIVYRQ+Ft8eQ+Rc5x2Kezn+3uxE8G41yARrsO8eXjqgGuIxOoR/NrXPVkgsMAN9n0e/ZiODtE6PgFCF7qmVOggj2mcNcYuH227NlO9O/Yt6xVPE+EXPhucdJ3WYMkJykTU7w8BKIVTo4zKB8McVRfDs6jY4bhbI2p2p9vtuE03e37/OL9u0q5I8O2DmnPyMBjBujhv7ijaaHhgzDzaHNwfAl5YkJKFNjMWi4eGcBkcQrPupsOb0izodSJj6Yz/Pm0+B8CtCBhCrzR5SVcueV6SYeDrqDOliqIjxQzsn4GvKB7euXMLTd6q2cVx1spdNqxcqnwZEEdKoQO6Ip4GKxr01kQYJScohkCVAGQVbZbPVoq33eroVHDAtfH/pMdznebwvgnxBpBSBDLjeQbCp8VZWTX+G+TXItnyG7Q1+tCsnjHdRkkBqR+BxKzD/9Neqg8wfP8aBB3Vn7Lw8mP6JJdX7i+vEzVhQB6ngXaBGDbLVwfcTSi8yTrHzes5JJodDr/w1XIsOTkYsw4s8TiCb0ldZTt32d/8MBlohNhoelIXedpEY6/WMHhT6yxwhG6Ydv2f4qwkvx412mf2hTV83ZPM6V6FP7w+7Q8zWyj1blnmBpNynM9zgjQ80fC3zyKayXWleJlB4/zOVjC4ABkkeskasBrz1lfy0n4NSyQszL6UVBt835NwAVR18QIwAhHEEKL3OAUIf3pSLB6ZkADC3NTv4ny+d8pwbbOZ06n9+IRSinFu7bVV3FNP8molt6uHlieAB/sb0FYUD2/D/Esxe1aaLXmLdtVgnQjxsXPhAZp5+aMjQ3HZ/OoBGOhGKAc/D5xcj4FtGQ8IdcHdZMP9AwICw9rwHEgVg5BRIiX5Tcdfdw6fP9/o/43d/yLSBJMyhMKNynZdmzv09dcO6rmjPbmsOCelhKDKlXq97N+pvPQ7LM8vyDRFKYgrdpISTFxgQHq4hdh+0nvK7OG+tPzhl4AmHXQeDfd3wB5aaXb7P33BwfRxiHzT9FNjtzIc1MxwWUAbaw5EtcCKFsH5freO83aXtYG4syQWYOR2j3C7XW8Ouo/TFgvjqWDg22sOPg+6l1+8mCWlWq+bxaIOdFEohYcEDewhkUGhsuGul5vlbHFE8DJxlKC6nOfFOA5zpPJHiBnSbpZqSdudzKOJa/Wz9D7oxuico1DgZgrpsC/SLgd32smziCXoyTK5+0edcpxQ4C0qJtbunpp01YxZsnFS89hYlZnAtKL8uscozAlUYKgs0h/LtbyCt1ajnpJgnCO5AMUQuI/i/8lAhTYrejBa705vPfG/ElhuqUE+eAPz64oi8ycFN9rAdo3L4/xWr3nZ/81PJwzEoJ4INtpphLr8nd8Eihv2vR4ZHOyh8aSMB1j6B7FjnlM6Sr9c5t2B9IcLs6lMLn75f3PRjuuU/MKInkP1KE13eWSCa2hyVpX5t/RCKGnZDzsbEKHjSn/gkVE44P/W05aYe7YL6yf2XM4n9OHLVopBYOo5tAJXGSx6xfESUsQ6Rcy0IdmTEZgXwN79Wk8HwmHzt/HVq83ux+Smi4/W5QSGuMi0CpMbiQQauPsMP53TrkazKZon35pR885kkn9I/Q0sPQn6Erv6BlQeSadeuu0Z/HR1GG0nlaBAtXvf9OTIA58elRvE+/gj6FcBqBdIqC+EKeR186x4SwW1iJHdE7Ctb9efdAyiMWBNwMH/9dVGUhxaSTkNPMok5dgG+nGzMeKBj612PFaWICobm4e7gFSCj7BEqNQln1BRwmVUu4DohAtNDJo4dx3L+HGEigj67qg3yhvq9fodRGfV1w5VeHY4h1rFzg42BG5yJjpquiLAz6kjEigCP8LhaYGc6FBs6/2DyaLnifxqua08GQZ3QYWw5nJaSBOoI5dMasnQR4Z2GvcS9d2+Wh+8vZ/sOrqJ096CFPyCu5/C1Zk4nVzgzy2RTvaNENrprOVoUjpZbmixRE9s62gGgLj2jLasQwK+x4ycp06VTxDkhGUV2oZI/g+Mk3wSAoZ6vXomHrpumsU7Lpk5mMWQs2fti4W7sM7V3Ms5SzBZXlx8CXRcN0zybivNQCTSsU3J80f/aOt5HQnW+dODWyS3lCcKUwHPVQntDId3Ea/AzanU2cbob3oywErXapI9LxOdA5HeGT8G/F/LIM05aCWiUNrE+ct/Uo5FTpXNowcHuxsjrdrUJMeIJgpBTmz9yDKga2dVGZiaVOdcV4oHITP/kumvXOV4vj6ediuM8/2n2NnD4oGWCrlLDVQv0+BjkQeW14KK9k64FM/QyFDOgpOsb2FTzyHRK/bYpA5wGZN50M9kDcCvaZ9PshzHmqrJMljQtEjPUxTJ7nNupyHLzFtLmNQCZf2sSZKsQH5rrAVsyvtpGnpBKeUwbG0FgUXcmXvUzK8X/MGZHckw4kVO2kakZhWm92azWBltEn1MVWxhYrRAQ9SMcG2NVK6Qg2Cj+M7zkUHtC+ZRYdN7/j3Um/XbBYO5uZnxwiOcy+KsrM3jGJ52Cc9Twua5hahji6pTCgEo62rSO8Ku/QCI5m2sBsqncsOTCaqX4aPeOhpovCO0SFmIyPSjiA3VKi9y/5wITsSnapmkZyQYFIl1R3N6ktao1bJ/waRz2evukbM/gqScWqGTvqzN0q4CsIxZqtdCmeP56QunNYQlFYvK0sKebAuTz8Z8mAPA87ObE2sf0cex7RCX3ywXpgLf8Jy0YbNseYBgOYvwdaiK+lNnz6FR8P8G7FLPYa4R9oCUe0sWGkKQ24+9pg7kCV/8rrJdxV2bfA4s88y3Ww+y/Nr9U6/9faDOctek6J+6TxgYXc39XfSgqBCimwZ4U45x06JV7Bqmn9i+ARJTIcmdBDqoPaK3d/N2e+L0cTcXlVO4anC//DH7ajFrHHiaWBnJGYdD1Cbk5I3yr8P//stbnQN+j8GzZUt1je+kHRGLoizzwA0I8yH7thaR3Mh+UoNu3maZi8jBAj7gRDyzCnvT7WJuAw9sIIKfajmBd2fc+7eSOJZCC2WAaYOiKkoeeIQ4xCc4eY5kZ9taD6tstm5nABZJFzFNEUM4DUadQuqJcJbEptI8+2hnX7vFr5Z2+3oCgwmuNMMpTEaVjRkJg3Lwvd/RRcQqs3t01azQQK7jnCdCpA7G5kmAXJHc+vv7uSm4Z403Kpyqqtm76fF8I592J+Sh/xRh/WNV+gzcWifRkJ1PT/gUXN2xWZ9dl2m5dBXk3vrwv0QOUUNXeaA3gOegYkIaI5nQXs0050orwU6euHTPmqg+XCRITv/C/fFkvg3g67tiuXobAYHj9O1EQd2lWcr54tvFMAhI3vhWW4No7FI92CCRuFZXy2fdKiBqCVr6SO7DmgmhtOKca0q0gTQSUoxL3rDyKlhja/Iq7Ko0O5LlOfNcF7YszJJcAsslFX5mk7jPLQ8UKQEoBJN8sETSMrg1HQn0/nlENeV0c82Oc2PDJcvbj26HIE4q7YxWLiZCrq4R2Lbr+lGSraiMFcOY8mQqjRSCEWxWC5O2w4ASxzKGZwwFftb7KQFRzpV+HBWLzXbVEkjVCnyxk5Q6UmaTrbqOR0Mq5qy7KFq+bi9yYaNpu9i1+mfGSaRQh8XVkjwX64icBRwl2K3jEdegZRWO6JzLHS1TZXcAHESYRkkU9klH9HKbZlnuAhJZ3Bjs6YkC0diy5IogES3HgAUFX5N8pzYpIl3W827Rybei+jhUql0wtItp1g4z7nuuBD5DfdMoUTYvWG/35o05RPMGrWJDOBlkAqLwUnezDuWO5g69sSI8Ah5q5+Q61iX8qTW36s1xetci0uyJggF5lJOTwZux5IslryaQ3EW8qKJVlCCROVALcrPaZwgQNsGUu8p2BpfBC8nhO1wWlDp3bVFK6VDwzvFgO9eZUuydx/PDJ/bdCBH6fc4dJ1oXpC6W1RIe16JgRcgjC6xrK2du/8XvlpIa/9uu1WV+PT48pnaw8Pdfg82Oo2YcHS2KevC7A1mPPpmv/29p4pYM7wVpGNSk43ArIAjcA48xlpX9SpWFSRA/+X/Pvfe0C29+FUnh++U5cxprFNH6jeXZeAKw67vo0XlXpTFRsVVdbb1Y3oBdx2nVzVMCaR+nroRtHWO7Qef+QX7tl/lyI57RB8sSiS8sc6zyfCT+6ifjAaieFMC1waddx+d5U2w61vM4s4o3LniotjtM0VOfFHGcH7iPf0cVs3Nj9AxZSIcRnTTte/BfAnlmu/7VKlETfeYBcMsChP+JIgsbZlHWHayRDfvoe388tsDeUNVORGzvojTvvK8ctXgXrSxys+aIJxdVUdkc4WkYEQN1aFZ3+/chYV199P5Uzv/oPWk28Z6gZUX6mE+J8IvMniLLj+OAf6lsxsA37APLUn81DNzzuWM/DhvlLnNyHAw9i6zkemY7tVlzaeESVvv8FPvjwd3Yb7+NPuJNf/AWp7IKpziJfGR1k5bYUK15oXGWmomTEhNrLPH6RHi8par5Lm6qAvlKHkktSR0ksLcc8Z4cXqnzieffgLbNKEs2EcZ4uAHMedT7XUUcpVkKkq3emVlUzBnjc0oyptjI0W2J0+J3pJopJOtDds0V64s84UVvHj17BafoDJm6R3OTN5ij42MnZInJyS75K34+v0kk2ByIFcV9U0DBA9Y+wPooGqsWhNeJN1n1A9i/y+zJ8BQ+412cvxIZIk+PElfaefZGcuFiai9LnuCNxJYgZicjCRjcJ8nFfsQcYEmrhdBZZN/2LJSPGizkyWibUNckSF0xVCbd/k3s3Al+40YnXcEPzD/95UBrGJAYX96TKkqpIbFB8oZasnomHA1d17w7fccC2qY32N30XatBEq0vdSurTUFwun4oqG6w6PaIvTvjy+NnjATPIkdANx9MFPvMWL7NZO6wz9kr6pGMKBnMxQcag1w1zzNsgzjp5t1p6Vzg6QcyM3Ehm9GVoG3W70gADfebVy6zUR2neVE3SOXDKqlHQ93XeyWHKA5A5xbxmjm5Arp9L4ZaJ6uojev+M2iPEGHpQ0KUjcw6xXQeZQ1uN+Ow65FV6FiuZjRlArwHOgQRbQhvp8zEJZ2gJbilR52/u5apWCuurtxs4ELxzI4DDJ2k/9dWGVPjnj/RTl+0J9MB7T7VSBV9LzRwIbA3nmsQocPwGoTXQ1T4U/Q+wuOqbX5paFPFDUEx7Zz1/xcb1CwsTXGJ5J7oeYpmpbIWeJ3sTbi4/MZz67hFaa9IuOXg3i9XNEpSZonwGf/cLY3uzbQbNw6KSjXOgfk1nCNDtehd1pE2Paw9IWQPoTXbbvTYJow9ZrOsjBUfjiegTjrMh54N2pW6QeaXmY1psUmjqV9w0cYo4m3k2hotxcuQE5ZFPbnapXIyMSEmEVE83/Hmjpg3EEsuywUiGrWWl/U3J+e4Ppol6ZxJO6iPyw1DX5qyr8J6RXPZe7D3/55VP+XeezMWnjQ80qjVf+BpQc2ibmtDsANvXBvRbb9fXwfDsl+9olMa2o9n/199vcUbREYa6Dl0AcBlj92EtxaFWwS2mNyh2qsqnbRGfWUIZDTjYRgCEBbpqMjKQeD9/kIeoSdqrppGqbKwIzu5fVEKSFzyeNWsiM/LdrsrNPbEPLWzkeUDy3YDlFRyQ3pKFh1eTnuH9jvM0UlPTq+lraFAaVhf2PRq3yYgG6ifkAyoMPGuW83p1CXUILjPnbFH9HSqtqVYs+ETjFZBGSNYg/ypIl89SbP/Wzjbw/vzba6Nl8QQ45x/bgptOG/YLdDQmG9uadsejoFrH239j/37eu3vuJo0UQFf2c5xW7obHQa8CF9I1DLylcSc3Sx4CzmoAe1ay0iaN55XERYJ2J0ZWoSlkms1rvZHSGFcYNqHYxoDCD+xFIo67zp9h+jZVJ5VSDB1zBRRI3vgwdtNkfOnMAKBJlgeNqbZzogWMjLaGbFPMWZdFgl7JhJxLK8etwTCi3v9rFLBrdvjINCf7P+TFvc9u5DCIp0OwOZkvxDcUEkOz/JyOd+a/CrIVkjtPHDtKCXFgCoiVtOXCkOGQyk8F2K4Ou9OzkJ4csBuflkbfEBCCgFIIBxryrlWP2tjKQhjqykGv2oeagHa3eY5uIYCoGdHBNh2+iPhi7vDMYNP7AywnTNmlk+UrUMYEpx/BlH5OkGIsloOhyF6IggoJfdz+QctoMVgUibraMscTY2nLADflhTEM4tCxGVn1G5Iumsu+O8Bvan/djey3ww5KssT+16exDkjzXirpo7tMZWykZZewAChqj/aT/F0YFVoMxPQKP+NotkBzRv3ICxKnK22Du5mIbGQGl8Uz2MTj442iM4degmkuQbvfm9MX178omVXQd6nz5G2WMzFcqkzlvvNmWKZZH0HmPr8wajeHr/CL4hel9Ev11XUI/487hBpjr8LCefm9+2h60TcNo2z1irpsz+LqDmNahNRDD2Y9haVErhPvIqbUzVacZf0RdlMGwK4grMHwnJ99ESEP6Vgqr82BEoedSVR1n3Wd7TwVCsa9HAYoLR1/vllEfaI3aaLtkSpLZAMimzFZWWOuE3l54FVLSGUC+lMFnp6e5ddcYntEkoQIrsf76m254OP7vxwAFkOOC+K0G3fFxVmZu9ZL/JhZuEdng52L4CIV8cQZ7f+X/rs5sI9cH4g1MHT57E71SPgT4zmzUf1ZyyAaVukNyBqi2VM6/6ZkC/oMcC+/Q0jy4d2bXkwKacftuW/uu3FPD/tdivRiUcXP/jPyeNnFTfLis/MMICWJCbNVy6NkKPIWTWeunME1Pn8/2OyjyI///dH8J2LMKYueoxh9GPwnzi7cKO5fwd8soxrugF/Ayav0X6Gj6WnJvEkukyct9Qlc8jRnTMD3y0LC5WfE41rUf9oQj4w582T3AF3AbpTlv6wCUqJe2zve4S7UN7wXO1m4BZdx1Oc6xZ89nEx7xgS0Bv5BQWfvpuTbVV740GeqF/TPgueo40peIfz/xhXWJK1YRv1xokat0N1XfDZw7TKacNXcuKg/6K4JLYK72hUgd2oLk6U9/aIddFRXSr8h/Jf7cVzkA9g7wJNLOUEprnP9aZPCLWA0KwHbEpUpnV0F9wJSxWlFiQEH4C3luggwQhvsmB/ns3s8/kN6EUQmq5C2tU7oeZ4GJhPK9lHwB3DTSmfCmMN45qNbEVixC7CssCV4Ad/6ZAmc8GFs+EN6CCRVF8i8uQ+n8RCDCTtgA66j2cUfNwIRfM+AfELnsqgKp0+mEZpRLEzaginmw9OEPAB9o1JwnnwFdtKIy0o7eOakIN36FAGIia1tq3mgJbQeheDS5QCaBE/4b8gVRE1QSRrr4qWFIVCwZOJPmNPMeWVLGiiWN/KEqFM6cdQwiyR8wA5rhL7NTe8asgiiRFHf5blzWNXBTs8pRCdtrBbwDpZLipTORaW4ADUJXFzDoSPa1cXqhx4h9gkEjTkWOiptwgJPaoLoczQs/M+M0VTiUIwArQxGO1XyywPVsZBYqye6UMyq2ZjD244yqmldV8dL/Z73rcXwZlgw55mDXEbwXFLV6OqxrPV9qzWT0HSaPZobFLRmkUYk4ccKDwil/BbDj267uX1X6KqioLiqoZag1odEBBlcfb19XCRimXuvl42nz+Pjv7v4FcoyF9HXj198uD+7dM9nb+ePHfhA7n/fM4/ifpgXhk7LsBLBWNmki5fFga4nBALTaMuC7pSV4ncw8/btqHboFA5msn4Cin3QkaA28zHqlwezmKMy06EK/YMjjD6ROg1fj8Tvnw2JOTZ+5+TxXNxULotcMfnxIlL95+8HH77wx739zfDL5/cv3Q/Wy6n0MvNsXU3Z696FggfWCD03UocTQBKXVZJPdiINeRggdQhEp3wDmjj1Js9oTgmrA1Oy+kgtnwBDW5WB6QIRQTVJ9mKvBI8emtQkUWMoGF67aJAJHg0fUqtrA4rfZrH1i0JaPX7opTGB11NF2wIRBSBmynRWELdwgZ15ePcsFwQPyDD5SJuqmeDmTC25BV//JHcIT33Vdq6moyohfjcLhMXzdODVWFTL6xfZjPlQgNJPyzsSITZnqDlqBosDTHlM24N0wZ9WPk6pSBdFHisDmOrI+VdIoDM3XB9ePX3ML9hIapboZljiI5F8QbUKm0xxOAA+zECM94brciUqTJqKGGPLR+yeWi5rgMnfE4c3JYbxFk9NxfoA+0ySiofi6DI9c2JfjHD0gs742s3d8SUd5434jYxH1dD+yyY/JTfKi1uxGOduhSG4ZgyHTOldTkamKovXCFjVfn2WCLi3CkdPCJIPPdqiDygshgTCoGMAvv6/Vspr62PyKT8GRySHvq0nbULczVRTx5i5AIIXNfewXRKi36GD/Y8R13JnH2Xc2bIEFjbZh73fgeD1NYlQiLTZNdFCF7EpyJoNprAFzYcZnDpCbNNgj8D4SPA/cV73ZhgWBGDtMVgaYOfDGA7J75Em8kVX5flc5DVzBizzFWtSJEIRWbguMe0gywqGqm1gGBHhw14C4dBaQQjBcRWwejigBEIaFUQZ2kYF9qR2EETq9WsjJbK+pjv1b4TiP3PBarCgzzwYQhsk3VOmDVu037U0CkaTMzx+//oSSIoQWlEAQptFepL+3sLlx/qgWsK/4KZEnWePE+7nPNxjV60BHgyxiX41YGM72KZZAhds5JkffW6hfo/7Z4Muw0L9ycEh466344ViLO8F0mcx8ScBts8iCH2Zj/HzbCY9OhWkTSXMjXtxAczL9WfEhMeIz9i56RpnVV8uGED09HWpZvi4RasYfHSm7JHpNyei1t8xNzYCXbvsNSdDaA1hH2ol07UxC9w3FXJ1fzslCYNDZ6N+nIt5QRqWiUrW4y2rzO5uBt8EG2oKq9dnPl3turA8zUWHIlZsjjcUYDVgi+PNqvNugmMMa9uV08HxWNKUK2y1e6Zk7Z+b92dvG234hjyrAya9beaHS25K1IgfOtwkdhTBGXPoJleWkWG4IzUGUG0AtWWQjuvlAlUMO0txeBH3e+tlooAG/KiVC52BNiea0BBJjv1GHqZdq3d21Jpv5dVC5DMW0yNCkHb6oCr27yd21CXjtO9lGqT1Di/yWrYS7zttNNndRk+86yWnzZTx3swhXntEsAFbUkH3ScJY7yabXp7PaVotMs5t04NyWm1lTnSiS03PmAFd0xwwBFi/p8zyXCyvRv4D7iapQ/qKYTgQnEuKRVaCEYpkTh4iHiusUbqHp+OV82FlacWJOIp8NhjSuRnzuDXy8fEofjCMU1wpsNPK/xEVKkezOMfhQCe7Q5F+bERojl1IG+g+LenVNoImSo7gYV1NyvYLeUuHnEI0phH1qTFT7spQNl0TdXs3p+Qmm5Kj5VzW2eOF+fgiYsGB4A+T3RrvT3evS81IyUxMlxdpj42bdY2q1uWgqdpmdsKuwnXbcONlZdpyndNPpVxnieUsIjPu7Y93W+6PE5YUs15moSRK2vDDvitWJnxNJ0YeKskdoWxdm12db23aY/XIw8ebcopdHG0o21XGe22R18uGlO3ZGVxwWxg8aQNqNI72IaQQ1n5SEMQr5DcaOtLCxuW2njSVa439VtarZUtLAMzbGLf4t8oC8i40PBUDLMXBO9TJlJt1ByOkSm0u78XcZeEzzkPhV3HSd8f5ai+xPycZbdO+VsWr/gj9td9GfSgbfXjjQB8foHEkNv16bYA0v4vSDbPAL6c/PkA4McN/fd66WS5O1sB7f9ZMgD+jyL1k0bXfyq5xtt3/rWkE78GUP949mbetVG+9D3UVdLDsYtd5NsWGg+pBGy645nftwiSUmnz0ws9laB+pT7tA9x8Ns2TkOfpVXQpiWqn9zhNa/e4vpM49fJoOqRogoLbtSEM5buvkv3vKowynJrwWytu3sRJLIuHqd3lDeB0x8NWPnsdl/bOZjJ+z4sqnyA4rTc848+r9tMl1km9KxTFUW0BXs7cEeX0YRn7DueEHZ+ordhv2qhtIl6F254V71qtS8q7NdAiyTaHqHgydCUb3vcSsjSnM3DFlDMKvPy/5uJfHoa4e0CDtvLyimpDxAa+BxwkWiH6iu8bGD/o24yWXKJPFhKvkfsB8jVgsSmcE/hyCNsh9OM6gLdSLg6TPQNhZ+C105LbgnYFFhWI8iDaTUQpkRHgxPbZuXHeZ/S5EgEOb/BqeA48A2+YenZNPAteTczdWKL47KS/H/ZXzkMkj4DjxLnv3GumsVPK1sc0p9ZkwUdRoQISjCQfSMaEPRcJgEVcDiIBGpVmW4voDrIDsLiD7AGF+SAqIBQfRANi0w9yBHwbPngmoOsTZZwypepVKyKWoFKFMZqkKVGhWc3GcbKVPSUnKpVqooltxZWa1UoH1mYM6vuHSo8a6pt5Us2y0v6KtCklLemsjevSiopBm/8LeV38RAAAAA==";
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
  font-family:"Animal Stars","Baloo 2","Nunito",ui-rounded,"SF Pro Rounded",system-ui,sans-serif;font-weight:500;color:var(--ink);-webkit-tap-highlight-color:transparent}
:host(.night){--page:#16204a;--card:#2a3668;--ink:#f4f6ff;--soft:#b9c4ea;--edge:#121a3c;--line:#3a4780;--well:#1f2a58;
  --am:#4b4364;--am2:#ffc95c;--any:#274a6d;--any2:#7fcbf0;--pm:#40397a;--pm2:#bcaeff;--done:#25574d;--done2:#8fe0a0;
}
:host,.hills{--sky1:#8fdcf0;--sky2:#ffe9b8;--cloud:#fff;--far:#a9dca0;--mid:#7ccb76;--gr1:#5dbb63;--gr2:#3e9a50;--vol:#b06a4f;--vol2:#92503b;--leaf:#4db35c;--leaf2:#2f8d4b;--trunk:#a8743f;--trunk2:#7c5128;--rock:#9aa8ad;--tuft:#37914a}
:host(.night),:host(.night) .hills{--sky1:#1b2454;--sky2:#5a4b8c;--cloud:#7d78b8;--far:#3d4a80;--mid:#2f5f6b;--gr1:#2a6b5a;--gr2:#1e4f4a;--vol:#5b3b57;--vol2:#472c48;--leaf:#2f7d5c;--leaf2:#205f4a;--trunk:#6b4a55;--trunk2:#4c3340;--rock:#5e6a86;--tuft:#3a8a6c}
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
.goal .gt{flex:1;min-width:0;font-size:17px;line-height:1.15}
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
.fly{position:absolute;font-size:44px}.fx.aback{z-index:-1}.world>.aback{z-index:0}i.fly{color:#ee4058}i.fly>svg{width:1em;height:1em}
.toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#21382f;color:#fff;border-radius:99px;padding:13px 24px;font-size:19px;font-weight:600;z-index:10;max-width:calc(100vw - 32px);width:max-content;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,.25);pointer-events:none;display:flex;align-items:center;gap:16px;justify-content:center}
.toast button{pointer-events:auto;display:inline-flex;align-items:center;gap:7px;background:#fff;color:#21382f;border-radius:99px;padding:8px 16px;margin:-3px -13px -3px 0;font-size:18px;font-weight:600}
.toast.high{bottom:auto;top:18px}

/* dialogs */
dialog{border:0;padding:0;margin:auto;background:var(--card);color:var(--ink);border-radius:30px;width:min(480px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;font-family:inherit;font-weight:500}
dialog::backdrop{background:rgba(16,34,42,.6)}
dialog.sheet{width:min(1080px,calc(100vw - 24px))}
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
.eggbox .eggart{display:block;width:100%;overflow:visible}@media (min-aspect-ratio:1/1) and (max-height:480px){.eggbox{width:min(230px,50vh);margin:12px auto 8px}}
.say{color:#fff;font-size:27px;font-weight:700;text-align:center;text-shadow:0 2px 0 rgba(0,0,0,.25)}
.names{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.chip{border-radius:99px;background:var(--well);color:var(--ink);box-shadow:0 4px 0 var(--edge);padding:10px 18px;font-size:19px;font-weight:600;min-height:46px;display:inline-flex;align-items:center;gap:7px}
.chip[aria-pressed=true]{background:var(--go);color:var(--goi);box-shadow:0 4px 0 var(--go2)}
input[type=text]{font:inherit;font-size:20px;width:100%;min-height:54px;border-radius:16px;border:2px solid var(--line);background:var(--well);color:var(--ink);padding:8px 16px}
.row{display:flex;gap:10px;align-items:center;width:100%}

/* an animal's card */
.acard{--k:#5cb84f;--k2:#e0f6d0;--k3:#2c7434;position:relative;width:min(380px,calc(100vw - 38px));border-radius:28px;padding:11px;background:var(--k);color:#21382f;text-align:left;margin:0 auto}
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
.flip{perspective:1400px;width:min(380px,calc(100vw - 38px));margin:0 auto}
.back{border-radius:28px;background:var(--k);padding:11px;aspect-ratio:380/600}
.back div{height:100%;border-radius:19px;background:var(--k2);display:grid;place-items:center;color:var(--k)}
.back .ki{width:46%}
.tray{width:min(430px,100%);margin:14px auto 0;display:grid;gap:10px}
.tray .btns{margin:0}
@media (max-width:899px){.duo{grid-template-columns:1fr 1fr}.duo .btn{font-size:18px;padding:8px 10px;gap:7px}.duo .btn+.btn svg{display:none}.duo .btn:first-child,.duo .btn:last-child:nth-child(even){grid-column:1/-1;font-size:21px}}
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
.dots i{width:20px;height:20px;border-radius:50%;border:3px solid var(--soft)}.dots i.f{background:var(--ink);border-color:var(--ink);margin:0}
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

// ---------- how the purse, the star shop and a swap look ----------
const STARS_STYLE = `
/* the purse: how many stars, and what they are being saved for */
.gp{display:grid;grid-template:100%/100%;place-items:center;flex:none;width:42px;height:44px;font-size:32px}.gp>svg:not(.ic){max-width:100%;max-height:100%;width:auto;height:100%;overflow:visible}.gp .em{font-size:1em}.gp .ic{color:var(--any2);font-size:34px}
.goal .sm,.small .goal b,.small .goal .lg{display:none}.small .goal .sm{display:inline}
.goal.hot{background:linear-gradient(#ffe07a,#ffb62e);color:#3b2a00;box-shadow:0 4px 0 #d08c00}.goal.hot small{color:#5e4600;font-weight:600}
.goal small .st{width:1.1em;height:1.1em;vertical-align:-.18em;display:inline-block}
.purse.small{display:flex;align-items:center;gap:8px}.small .count{font-size:24px;min-height:50px;padding:5px 15px 5px 9px;gap:6px}.small .count .st{font-size:30px}
.small .goal{width:auto;min-height:50px;border-radius:99px;padding:4px 15px 4px 9px;gap:7px}.small .gp{width:32px;height:38px;font-size:27px}.small .gp .ic{font-size:27px}.small .goal .gt{font-size:16px;font-weight:600}.small .goal small{font-size:16px;font-weight:600;color:inherit;white-space:nowrap}.small .bar{width:66px;height:7px;margin:0 0 4px}.small .goal .bar+small{font-size:14px}
.hud.purse{left:calc(12px + var(--sl));top:calc(164px + var(--st))}.hud.purse .count,.hud.purse .goal:not(.hot){box-shadow:0 4px 0 rgba(20,50,30,.2)}.hud.purse .count{background:var(--card);color:var(--ink)}
.placing .purse,.placing .first{display:none}.land-v:has(.first:not([hidden])) .hud.purse{top:calc(12px + var(--st))}

/* nobody lives here yet: the first egg or pack, and what it costs */
.first{left:50%;top:54%;transform:translate(-50%,-50%);display:grid;justify-items:center;gap:12px;background:var(--card);color:var(--ink);border-radius:36px;padding:22px 34px 20px;box-shadow:0 6px 0 rgba(20,50,30,.22)}.first[hidden]{display:none}.first:active{transform:translate(-50%,-49%)}
.first .gp{width:auto;height:min(46vw,24dvh)}.first b{display:flex;align-items:center;gap:5px;font-size:34px;font-weight:700;line-height:1}.first .bar{width:150px;height:12px;margin:0}.first.can{background:linear-gradient(#ffe9a6,#ffc94a);color:#3b2a00;box-shadow:0 6px 0 #d08c00}.first .tag{font-size:21px;padding:8px 24px}

/* the star shop */
.shop header small{display:block;font-size:16px;font-weight:500;color:var(--soft);margin-top:1px}
.rew .rp{flex:none;width:52px;height:54px;display:grid;grid-template:100%/100%;place-items:center}.rew .rp>svg{max-width:100%;height:100%;width:auto;overflow:visible}.rew .rp .em{width:auto}
.rew b{font-weight:600}.rew small .st{width:1.15em;height:1.15em}
.fl{position:absolute;right:12px;top:-8px;display:flex;align-items:center;gap:4px;background:var(--any2);color:#fff;border-radius:99px;padding:2px 11px 2px 8px;font-size:14px;font-weight:600;line-height:1.3}:host(.night) .fl{color:#16204a}
.rew:not(.tall) .fl{right:-4px;top:-9px;width:29px;height:29px;padding:0;justify-content:center;border-radius:50%;font-size:17px}.rew:not(.tall) .fl span{display:none}
.choose header{display:flex;align-items:center;gap:10px 16px;padding-right:54px;flex-wrap:wrap}.choose h2{font-size:27px;font-weight:700;line-height:1.1}.choose .count{background:var(--well);box-shadow:none}.choose>p{font-size:19px;color:var(--soft);margin-top:8px}
.bigs{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:14px;margin-top:20px}
.rew.tall{flex-direction:column;justify-content:center;gap:9px;padding:18px 12px 16px;text-align:center;border-radius:26px;font-size:21px}.tall .rp{width:100%;height:min(170px,21dvh)}.rew.tall .rt{flex:none;width:100%}.rew.tall small{justify-content:center;font-size:20px;font-weight:600;margin-top:3px}.rew.tall .bar{width:min(180px,80%);height:12px;margin:7px auto 4px}.rew.tall .tag{font-size:19px;padding:7px 22px}
.choose .rews{padding:14px 0 0;gap:12px}

/* a swap */
dialog.swapd{width:min(540px,calc(100vw - 24px))}.swap{gap:13px}
.tp.egg,.tp.pack,.tp.reward{display:grid;grid-template:100%/100%;place-items:center;height:min(170px,20dvh)}.swap .tp>svg{height:100%;width:auto;overflow:visible}.swap .tp .em{font-size:min(110px,14dvh)}
.chart{--s:min(38px,(100vw - 148px)/10);display:grid;grid-template-columns:repeat(var(--n),var(--s));gap:4px;justify-content:center;background:var(--well);border-radius:20px;padding:12px 14px}
.chart.many{--s:min(32px,(100vw - 140px)/10,3.600dvh);gap:3px}.chart.tiny{--s:min(20px,(100vw - 150px)/20);gap:2px}
.chart i{display:block;width:var(--s);height:var(--s)}.chart .st{width:100%;height:100%}.chart i:not(.on) path{fill:none;stroke:var(--soft);opacity:.42}.chart i:not(.on) path+path{display:none}
.bar.long{width:min(420px,100%);height:22px;border-radius:22px;margin:4px 0}.bar.long i{border-radius:22px}
.sums{display:flex;align-items:center;justify-content:center;gap:5px;font-size:29px;font-weight:700;line-height:1.1}.sums .st{font-size:32px}.sums .to{transform:scaleX(-1);margin:0 9px;font-size:26px;color:var(--soft)}.sums .now{min-width:1.1em;text-align:right}
.swap .then{font-size:18px}.swap:has(.many,.tiny) .tp{height:min(170px,16dvh)}.swap .btn{white-space:nowrap}
@media (min-width:600px){.choose .rews{grid-template-columns:repeat(2,minmax(0,1fr))}.bigs{gap:18px}}
@media (min-width:900px){.choose .rews{grid-template-columns:repeat(3,minmax(0,1fr))}.choose h2{font-size:34px}.choose>p{font-size:21px}.rew.tall{font-size:25px;padding:22px 16px 20px}.rew.tall small{font-size:23px}}
@media (min-width:900px) and (min-height:960px){dialog.swapd{width:min(660px,100vw)}.swap{padding:36px 40px 34px;gap:17px}.tp.egg,.tp.pack,.tp.reward{height:210px}.swap .tp .em{font-size:130px}.chart{--s:44px;gap:6px;padding:16px 20px}.chart.many{--s:37px;gap:5px}.chart.tiny{--s:24px;gap:3px}.sums{font-size:38px}.sums .st{font-size:42px}.swap .btn{min-height:74px;font-size:25px}}
@media (min-aspect-ratio:1/1) and (max-height:480px){.swap .btns{grid-template-columns:repeat(auto-fit,minmax(0,1fr));grid-auto-flow:column}.chart.many.many{--n:20!important;--s:min(20px,(100vw - 380px)/20);gap:2px}.swap:has(.many)>p:not(.then){display:none}.swap{grid-template-columns:auto minmax(0,1fr);justify-items:start;text-align:left;gap:8px 20px;padding:16px 20px}dialog.swapd{width:min(720px,calc(100vw - 24px))}.swap .tp{grid-row:1/9;height:min(190px,48dvh)}.swap .chart{justify-self:start;--s:min(24px,5.500dvh);padding:8px 10px}.swap .sums{justify-content:flex-start;font-size:23px}.swap h2{padding-right:50px}.swap .btn{min-height:46px;font-size:18px}.rew.tall{flex-direction:row;gap:14px;padding:10px 16px}.tall .rp{width:84px;height:92px}.rew.tall .rt{flex:1;width:auto;text-align:left}.rew.tall small{justify-content:flex-start}.rew.tall .bar{margin:6px 0 4px}}
@media (min-aspect-ratio:1/1) and (max-height:350px){.swap>p:not(.then){display:none}.swap .btns{gap:8px}.swap .btn{font-size:16px;padding-left:8px;padding-right:8px;gap:5px}}
@media (max-width:480px){.swap .btns.two{grid-template-columns:auto minmax(0,1fr)}}@media (max-width:379px){.swap .btns{gap:9px}.swap .btn{font-size:17px;padding-left:10px;padding-right:10px;gap:5px;min-height:54px}}
@media (max-aspect-ratio:1/1) and (max-height:680px){.swap{gap:10px;padding-top:18px;padding-bottom:18px}.swap:has(.many)>p:not(.then){display:none}.swap:has(.many,.tiny) .tp{height:14dvh}}
@media (min-aspect-ratio:1/1){
  .small .count{font-size:max(22px,calc(var(--u,8px)*2));min-height:max(46px,calc(var(--u,8px)*3.9))}.small .count .st{font-size:max(26px,calc(var(--u,8px)*2.4))}.small .goal{min-height:max(46px,calc(var(--u,8px)*3.9));padding:4px max(14px,calc(var(--u,8px)*1.3)) 4px max(9px,calc(var(--u,8px)*.8))}
  .small .gp{width:max(30px,calc(var(--u,8px)*2.6));height:max(36px,calc(var(--u,8px)*3.1));font-size:max(25px,calc(var(--u,8px)*2.2))}.small .goal small{font-size:max(16px,calc(var(--u,8px)*1.35))}.small .goal .bar+small{font-size:max(14px,calc(var(--u,8px)*1.2))}.small .bar{width:max(66px,calc(var(--u,8px)*6))}
  .hud.purse{top:calc(max(66px,calc(var(--u)*4.9)) + var(--st))}.first .gp{height:27dvh}
}
@media (max-height:680px){.first{padding:15px 28px 14px;gap:9px}.first .gp{height:22dvh}.first b{font-size:28px}}
@container (min-width:1240px){.rew .rp{width:60px;height:62px}.bank .gp{width:48px;height:52px;font-size:38px}}
`;

// ---------- how battles look ----------
// --u is the yardstick: the same share of the screen on a tall phone and on a wide wall panel.
const BATTLE_STYLE = `
/* the way in */
.bout{display:flex;align-items:flex-end;justify-content:space-between;gap:6px;width:100%;height:92px;border-radius:24px;padding:0 14px;overflow:hidden;position:relative;background:linear-gradient(#ffd75e,#ffb62e);color:#3b2a00;box-shadow:0 5px 0 #d79a00;transition:transform .08s,box-shadow .08s;text-align:center}
.bout[hidden]{display:none}
.bout:active{transform:translateY(3px);box-shadow:0 2px 0 #d79a00}
.bout .b0,.bout .b1{width:92px;flex:none;margin-bottom:-3px}.bout .b1{transform:scaleX(-1)}.bout .b1 .an{filter:brightness(0);opacity:.32}
.bout .bw{align-self:center;display:grid;gap:6px;justify-items:center}.bout b{font-size:27px;font-weight:700;line-height:1}.bout small{font-size:16px;font-weight:600}
.pips{display:flex;gap:5px}.pips i{width:13px;height:13px;border-radius:50%;background:#fff;box-shadow:inset 0 0 0 2px rgba(59,42,0,.25)}
.bout.rest{background:var(--card);color:var(--ink);box-shadow:0 5px 0 var(--edge)}.bout.rest .b0 .eo{display:none}.bout.rest .b0 .ec{display:block}
.zoo .bout{display:none}

/* medals and rosettes */
.medals{display:flex;gap:6px;align-items:center}
.md{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--well);color:var(--soft);box-shadow:inset 0 0 0 2.5px var(--edge)}.md .ki{width:20px;height:20px;opacity:.55}
.md.on{background:var(--k);color:#fff;box-shadow:inset 0 0 0 2.5px rgba(255,255,255,.65),0 2px 0 rgba(20,50,30,.25)}.md.on .ki{opacity:1}
.cups{position:relative;width:36px;margin-left:4px}.cups .cup{width:100%}.cups:not(.on) .cup{filter:grayscale(1);opacity:.28}
.cups b{position:absolute;right:-7px;bottom:-3px;min-width:20px;height:20px;border-radius:10px;background:#21382f;color:#fff;font-size:14px;display:grid;place-items:center;padding:0 5px}
.rz{width:100%;overflow:visible}.win .rzp{position:absolute;left:9px;top:8px;width:56px;z-index:2}.mini .rzp{position:absolute;left:9px;top:9px;width:30px;z-index:1}.mini .front~.mi .rzp{top:34px}
.mp{display:inline-grid;place-items:center;width:1.5em;height:1.5em;border-radius:.42em;color:#fff;flex:none}.mp .vi,.mp .ki{width:1.12em;height:1.12em}
.spm{background:linear-gradient(135deg,#ffd75e,#f0a51c);color:#3b2a00}

/* the place */
dialog.arena{width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;border-radius:0;overflow:hidden;background:#5dbb63;--u:min(1vw,.5dvh);--hz:34%;--bh:21dvh;
  --st:var(--safe-area-inset-top,env(safe-area-inset-top,0px));--sb:var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px));--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px)}
dialog.arena>.body{height:100%}
.ring{position:relative;height:100%;overflow:hidden;isolation:isolate;display:flex;flex-direction:column}
.place{position:absolute;inset:0;z-index:-1;background:linear-gradient(var(--s1),var(--s2) var(--hz))}
.far{position:absolute;left:0;width:100%;height:var(--bh);bottom:calc(100% - var(--hz) - 2px);overflow:visible}
.land{position:absolute;left:0;right:0;top:var(--hz);bottom:0;background:linear-gradient(var(--g1),var(--g2))}
.rim{position:absolute;left:0;width:100%;height:20px;bottom:calc(100% - 1px);color:var(--g1)}.turf{position:absolute;inset:0;width:100%;height:100%}
.far.up{display:none}:host(.night) .far.up{display:block}:host(.night) .sun{display:none}
.dusk{display:none}:host(.night) .dusk{display:block;position:absolute;inset:0;background:#16204a;opacity:.52}
.arena .x{top:calc(12px + var(--st));right:calc(12px + var(--sr));box-shadow:0 3px 0 rgba(20,50,30,.2);background:var(--card)}

/* an animal, its name plate and its thoughts */
.fr{position:absolute;width:var(--w)}
.fr .act{position:relative;z-index:1;transform-origin:50% 96%}.fr.foe .face{transform:scaleX(-1)}
.fr.flys .face{transform:translateY(-11%)}.fr.foe.flys .face{transform:translateY(-11%) scaleX(-1)}
.shade{position:absolute;left:8%;right:8%;bottom:-2%;height:12%;border-radius:50%;background:#000;opacity:.16}
.naps .eo{display:none}.naps .ec{display:block}
.think{--t:calc(var(--w)*.31);position:absolute;z-index:3;bottom:calc(var(--hy) + var(--t)*.16);min-width:var(--t);height:var(--t);padding:0 6px;border-radius:calc(var(--t)*.36);background:#fff;color:#21382f;display:grid;place-items:center;font-size:calc(var(--t)*.5);box-shadow:0 4px 0 rgba(20,50,30,.18);transform-origin:50% 120%}
.think[hidden]{display:none}.think b{font-weight:700;font-size:1.25em;line-height:1}.think .ic{width:1.4em;height:1.4em;color:#3fa653}
.think:before,.think:after{content:"";position:absolute;border-radius:50%;background:#fff}
.think:before{width:20%;height:20%;bottom:-17%}.think:after{width:11%;height:11%;bottom:-27%}
.foe .think{right:calc(var(--hx) + 4%)}.foe .think:before{right:4%}.foe .think:after{right:-8%}
.me .think{left:calc(var(--hx) + 4%)}.me .think:before{left:4%}.me .think:after{left:-8%}
.plate{background:var(--card);color:var(--ink);border-radius:20px;padding:8px 13px 9px 9px;box-shadow:0 4px 0 rgba(20,50,30,.18);display:grid;gap:5px;z-index:2;max-width:100%}
.pn{display:flex;gap:8px;align-items:center;min-width:0}.pn span:last-child{min-width:0}.pn b{display:block;font-size:19px;font-weight:700;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pn small{display:block;font-size:14px;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hs{display:flex;gap:1px;color:#ee4058}.hs i{width:17px;height:17px;display:block}.hs i.off{color:var(--ink);opacity:.17}
.bestat{display:flex;align-items:center;gap:6px;font-size:14px;color:var(--soft);line-height:1}

/* choosing */
.pickv{padding:calc(12px + var(--st)) 10px calc(10px + var(--sb));gap:10px}
.guest{position:relative;flex:1 1 44%;min-height:0;container-type:size}
.guest .fr{--w:min(58cqw,72cqh);right:2cqw;bottom:5cqh}.guest .plate{position:absolute;left:0;top:0;max-width:calc(100% - 60px)}
.guest .btn{position:absolute;z-index:3;left:0;bottom:6px;background:var(--card);padding:6px 14px;font-size:16.5px}
.send{background:var(--card);border-radius:26px;padding:13px 12px 11px;box-shadow:0 5px 0 rgba(20,50,30,.2);display:flex;flex-direction:column;gap:10px;min-height:0;max-height:56%}
.send header{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between}.send h2{font-size:23px;font-weight:700;line-height:1.1}.send>p{font-size:17px;color:var(--soft);line-height:1.3}
.team{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:12px 9px;overflow:auto;overscroll-behavior:contain;padding:9px 2px 4px;margin:-7px -2px 0;scrollbar-width:thin}
.pal{position:relative;border-radius:18px;background:var(--k);color:#21382f;padding:9px 7px 7px;text-align:center;display:grid;gap:3px;justify-items:center;box-shadow:0 4px 0 color-mix(in srgb,var(--k0) 45%,var(--k));transition:transform .08s}
.pal:active{transform:scale(.96)}.pal .pp{width:86%}.pal b{font-size:17px;font-weight:600;line-height:1.1;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ph{display:flex;align-items:center;gap:4px;font-size:16px;font-weight:600}.ph .kd{width:22px;height:22px;margin-right:4px}.ph .kd .ki{width:15px;height:15px}.ph>i{width:16px;color:#ee4058}
.good{position:absolute;top:-8px;left:50%;transform:translateX(-50%);z-index:1;display:flex;align-items:center;gap:4px;background:#3fa653;color:#fff;border-radius:99px;font-size:13.5px;font-weight:600;padding:3px 9px;white-space:nowrap}
.naps .pal{opacity:.62;cursor:default}
.modes{display:grid;grid-template-columns:1fr 1fr;gap:6px;background:var(--well);border-radius:99px;padding:5px}
.modes button{height:44px;border-radius:99px;font-size:17px;font-weight:600;color:var(--soft);display:flex;align-items:center;justify-content:center;gap:7px}.modes button[aria-pressed=true]{background:var(--card);color:var(--ink);box-shadow:0 2px 0 var(--edge)}

/* the battle */
.fightv{padding:var(--st) 10px calc(10px + var(--sb));gap:8px}
.stage{position:relative;z-index:1;flex:1;min-height:0;container-type:size}
.stage .fr.me{--w:min(56cqw,52cqh);left:0;bottom:max(84px,7cqh)}.stage .fr.foe{--w:min(46cqw,40cqh);right:1cqw;top:24cqh}
.stage .plate{position:absolute}.stage .p1{left:0;top:12px;max-width:calc(100% - 62px)}.stage .p0{right:0;bottom:4px;max-width:50cqw}
.glow{position:absolute;inset:0;opacity:0;pointer-events:none}
.shout{position:absolute;left:50%;top:44%;z-index:4;opacity:0;font-size:clamp(34px,calc(var(--u)*13),130px);font-weight:700;line-height:1;color:#fff;white-space:nowrap;pointer-events:none;-webkit-text-stroke:.24em #21382f;paint-order:stroke fill}
.pow{position:absolute}.pow svg{width:100%}
.tell{position:relative;z-index:1;align-self:center;min-height:42px;max-width:100%;display:grid;place-items:center;background:var(--card);color:var(--ink);border-radius:99px;padding:7px 20px;font-size:18px;font-weight:600;line-height:1.15;text-align:center;box-shadow:0 3px 0 rgba(20,50,30,.18);text-wrap:balance}
.tell:empty{visibility:hidden}
.decks{position:relative;z-index:1;display:grid;gap:10px;touch-action:none}
.deck{position:relative;display:grid;gap:9px;transition:opacity .15s}
.mv{position:relative;border-radius:22px;background:var(--c);color:#fff;box-shadow:0 6px 0 var(--c2);padding:11px 6px 9px;min-height:122px;display:grid;gap:4px;justify-items:center;align-content:center;text-align:center;transition:transform .08s,box-shadow .08s,opacity .15s}
.mv:active:not(:disabled){transform:translateY(4px);box-shadow:0 2px 0 var(--c2)}.mv:disabled{cursor:default}
.mv>.vi,.mv>.ki{width:42px;height:42px}.nm{font-size:16.5px;font-weight:600;line-height:1.08;text-wrap:balance}
.pw{display:flex;gap:1px}.pw svg{width:16px;height:16px}
.bts{display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.94);color:#21382f;border-radius:99px;font-size:13px;font-weight:600;padding:2px 4px 2px 9px;line-height:1}.bts .mp{font-size:14px;border-radius:99px}
.mv.sp{min-height:54px;padding:6px 14px;display:flex;align-items:center;justify-content:center;gap:10px;background:rgba(255,255,255,.55);color:#3f5a4e;box-shadow:0 5px 0 rgba(20,50,30,.16)}.mv.sp>.ki{width:30px;height:30px}.mv.sp .nm{font-size:18px}
.mv.sp .pw{display:none}.mv.sp .pips i{background:rgba(20,50,30,.18);box-shadow:none}.mv.sp .pips i.on{background:#ffb62e;box-shadow:0 0 0 2px #fff}
.mv.sp.full{background:linear-gradient(#ffe07a,#ffb62e);color:#3b2a00;box-shadow:0 6px 0 #d08c00}.mv.sp.full .pips{display:none}.mv.sp.full .pw{display:flex;color:#d8342f}
.deck.off .mv{opacity:.42}.deck.off .mv.mine{opacity:1}
.deck .mv.mine{box-shadow:0 6px 0 var(--c2),0 0 0 4px #fff}
.deck.set .mv{opacity:.3}.deck.set:after{content:"Ready!";position:absolute;inset:0;display:grid;place-items:center;font-size:34px;font-weight:700;color:#fff;-webkit-text-stroke:.22em #21382f;paint-order:stroke fill}
.reminder{display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:center;font-size:18px;font-weight:600}.reminder>span{display:flex;align-items:center;gap:7px}
.result{background:var(--card);color:var(--ink);border-radius:26px;padding:16px 16px 18px;box-shadow:0 5px 0 rgba(20,50,30,.2);display:grid;grid-template-columns:auto 1fr;gap:12px 16px;align-items:center}
.rzw{width:78px}.rtx{display:grid;gap:8px;min-width:0}.rtx:first-child{grid-column:1/-1;justify-items:center;text-align:center}.result h2{font-size:26px;font-weight:700;line-height:1.05}.result p{font-size:18px;line-height:1.25;color:var(--soft)}
.result .btns{grid-column:1/-1;margin:0;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));align-items:center}
.ended .tell{display:none}

/* two people on one phone: one at each end, and pictures only */
@media (max-aspect-ratio:1/1){
  .me .think{left:auto;right:calc(102% - var(--hx))}.me .think:before{left:auto;right:4%}.me .think:after{left:auto;right:-8%}
  .fightv.duo .decks{display:contents}.duo .d1{order:-1;padding-top:62px}.duo .deck.d1.set:after{top:62px}
  .duo .mv,.duo .mv.sp{grid-column:auto;min-height:92px;display:grid;padding:8px 4px}.duo .nm{display:none}.duo .mv.sp .ki{width:36px;height:36px}.duo .stage .p1{top:4px}
  .duo .result{order:9}
}
@media (max-aspect-ratio:1/1) and (min-width:640px){.mv{min-height:170px}.mv>.vi{width:70px;height:70px}.nm{font-size:23px}.pw svg{width:24px;height:24px}.bts{font-size:18px}.bts .mp{font-size:19px}.tell{font-size:24px}.team{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}.pn b{font-size:28px}.hs i{width:26px;height:26px}.send h2{font-size:32px}}

/* anything wider than it is tall */
@media (min-aspect-ratio:1/1){
  dialog.arena{--u:min(1vw,1.78dvh);--hz:52%;--bh:36dvh}
  .pickv{flex-direction:row-reverse;align-items:flex-end;padding:calc(var(--u)*1 + var(--st)) calc(var(--u)*1 + var(--sr)) calc(var(--u)*1 + var(--sb)) calc(var(--u)*1 + var(--sl));gap:calc(var(--u)*1.2)}
  .guest{flex:1 1 38%;height:100%}.guest .fr{--w:min(82cqw,62cqh);right:9cqw;bottom:15cqh}
  .guest .plate{left:auto;right:max(64px,calc(var(--u)*4));top:calc(var(--u)*.4);max-width:80%}.guest .btn{left:auto;right:calc(9cqw + min(82cqw,62cqh)/2);transform:translateX(50%);bottom:2cqh;font-size:max(15px,calc(var(--u)*1.15));padding:8px calc(var(--u)*1.6)}.guest .btn:active{transform:translate(50%,3px)}
  .team{padding-top:calc(var(--u)*.7)}.send{flex:1 1 62%;max-height:100%;padding:calc(var(--u)*1.1);gap:calc(var(--u)*.8)}
  .send h2{font-size:max(20px,calc(var(--u)*2))}
  .team{grid-template-columns:repeat(auto-fill,max(104px,calc(var(--u)*13)));gap:max(8px,calc(var(--u)*.9))}.many .team{grid-template-columns:repeat(auto-fill,minmax(max(98px,calc(var(--u)*9.2)),1fr));gap:max(8px,calc(var(--u)*.7))}
  .pal b{font-size:max(15px,calc(var(--u)*1.15))}.ph{font-size:max(15px,calc(var(--u)*1.1))}.ph>i{width:1em}.good{font-size:max(12.5px,calc(var(--u)*.9));top:calc(var(--u)*-.6)}.send>p{font-size:max(15px,calc(var(--u)*1.2))}
  .md{width:max(28px,calc(var(--u)*2.2));height:max(28px,calc(var(--u)*2.2))}.md .ki{width:62%;height:62%}.cups{width:max(32px,calc(var(--u)*2.5))}
  .modes{max-width:520px;width:100%;align-self:center}.modes button{height:max(40px,calc(var(--u)*2.7));font-size:max(16px,calc(var(--u)*1.1))}
  .pn b{font-size:max(17px,calc(var(--u)*1.5))}.pn small{font-size:max(13px,calc(var(--u)*.95))}.pn .kd{width:max(28px,calc(var(--u)*2.2));height:max(28px,calc(var(--u)*2.2))}.pn .kd .ki{width:64%;height:64%}
  .hs{gap:2px}.hs i{width:max(16px,calc(var(--u)*1.6));height:max(16px,calc(var(--u)*1.6))}.bestat{font-size:max(13px,calc(var(--u)*.95))}
  .plate{border-radius:max(16px,calc(var(--u)*1.2));padding:max(7px,calc(var(--u)*.6)) max(12px,calc(var(--u)*.9))}
  .fightv{padding:var(--st) calc(var(--u)*1.2 + var(--sr)) calc(var(--u)*1.2 + var(--sb)) calc(var(--u)*1.2 + var(--sl));gap:calc(var(--u)*.7)}
  .stage .fr.me{--w:min(32cqw,72cqh);left:15cqw;bottom:5cqh}.stage .fr.foe{--w:min(32cqw,72cqh);right:15cqw;top:auto;bottom:5cqh}
  .stage .p0{left:0;right:auto;top:calc(var(--u)*1);bottom:auto;max-width:34cqw}.stage .p1{left:auto;right:max(58px,calc(var(--u)*3.4));top:calc(var(--u)*1)}
  .shout{top:36%;font-size:clamp(34px,calc(var(--u)*7),150px)}
  .tell{font-size:max(16px,calc(var(--u)*1.5));min-height:0;padding:max(5px,calc(var(--u)*.45)) max(18px,calc(var(--u)*1.6))}
  .decks{display:flex;justify-content:center;gap:calc(var(--u)*3)}
  .deck{gap:max(8px,calc(var(--u)*.8))}.duo .deck{flex:1;width:auto}
  .mv{min-height:calc(var(--u)*9.8);padding:calc(var(--u)*.6) calc(var(--u)*.5);gap:calc(var(--u)*.3);border-radius:max(16px,calc(var(--u)*1.4))}
  .mv>.vi,.mv>.ki,.mv.sp>.ki{width:calc(var(--u)*3.9);height:calc(var(--u)*3.9)}.nm,.mv.sp .nm{font-size:max(14px,calc(var(--u)*1.3))}
  .pw svg{width:max(13px,calc(var(--u)*1.25));height:max(13px,calc(var(--u)*1.25))}.bts{font-size:max(12px,calc(var(--u)*.85))}.bts .mp{font-size:max(12px,calc(var(--u)*.95))}
  .mv.sp{display:grid}.mv.sp .pips i{width:max(10px,calc(var(--u)*.9));height:max(10px,calc(var(--u)*.9))}
  .duo .nm,.duo .mv.sp .nm{font-size:max(13px,calc(var(--u)*1.1))}
  .deck.set:after{font-size:max(28px,calc(var(--u)*3))}
  .result{grid-template-columns:auto 1fr auto;padding:calc(var(--u)*1.1) calc(var(--u)*1.8);gap:calc(var(--u)*2);width:min(100%,calc(var(--u)*76))}.result .btns{grid-column:auto;grid-template-columns:1fr;min-width:max(190px,calc(var(--u)*15));gap:max(8px,calc(var(--u)*.7))}.rtx:first-child{grid-column:auto;justify-items:start;text-align:left}.result:not(:has(.rzw)){grid-template-columns:1fr auto}
  .rzw{width:calc(var(--u)*6.4)}.result h2{font-size:max(22px,calc(var(--u)*2.3))}.result p{font-size:max(16px,calc(var(--u)*1.3))}.result .btn{min-height:max(44px,calc(var(--u)*3.1));font-size:max(17px,calc(var(--u)*1.25))}
  .reminder{justify-content:flex-start;font-size:max(15px,calc(var(--u)*1.2))}
}
/* a phone on its side */
@media (min-aspect-ratio:1/1) and (max-height:480px){
  .mv,.mv.sp{min-height:58px;grid-template-columns:auto 1fr;justify-items:start;text-align:left;padding:5px 8px;column-gap:7px;row-gap:1px}.mv>.vi,.mv>.ki,.mv.sp>.ki{grid-row:1/3;width:28px;height:28px}.bts{display:none}
  .duo .nm{display:none}.duo .mv{justify-items:center;grid-template-columns:auto auto}.duo .mv>.vi,.duo .mv>.ki,.duo .mv.sp>.ki{grid-row:1}
  .tell{position:absolute;left:50%;transform:translateX(-50%);bottom:80px;z-index:5}.send{gap:7px}.modes button{height:36px}
  .guest .btn{min-height:36px}.stage .fr.me,.stage .fr.foe{bottom:12cqh}
  .result{width:100%;padding:9px 14px 11px;gap:14px}.result .btns p{max-width:200px;text-align:center;font-size:15px}.reminder{gap:6px 14px}
}
@container (min-width:1560px){
  .zoo{display:grid;grid-template-columns:minmax(0,1fr) 268px;gap:20px}.zoo .bout{display:flex;height:auto}.zoo:has(.bout[hidden]){display:block}.zoo .bout[hidden]{display:none}
  .zoo .bout{padding:0 4px}.zoo .bout .b0,.zoo .bout .b1{width:112px}.zoo .bout .bw{position:absolute;left:0;right:0;top:15px;gap:7px}.zoo .bout b{font-size:29px}
  .zoo:not(:has(.bout[hidden])) .shelf div{grid-template-columns:repeat(10,1fr)}.zoo:not(:has(.bout[hidden])) .shelf div button:nth-child(n+11){display:none}
}
`;

// ---------- how a battle moves ----------
const ACTS_STYLE = `
/* faces, for a moment: a blink, keen, ouch, happy, and tired for as long as there are hardly any hearts left */
.el,.ex,.eh,.cap,.quilt{display:none}
.f-shut .eo,.f-ouch .eo,.f-happy .eo,.nap .eo{display:none}.f-shut .ec,.f-ouch .ex,.f-happy .eh,.nap .ec,.low .el,.f-keen .el,.nap .cap,.nap .quilt{display:block}
.f-shut .el,.f-ouch .el,.f-happy .el,.nap .el,.nap .crn{display:none}
.f-keen .el{transform:rotate(14deg) translateY(-22%);transform-box:fill-box;transform-origin:50% 100%}
.fr{--hx0:var(--hx)}.fr.foe{--hx0:calc(100% - var(--hx))}.fr .an{transform-origin:50% 96%}
.swt{position:absolute;width:11%;z-index:2;color:#3fa9e0}.swt .bit,.pc .bit,.dz .bit,.cbits .bit{display:block;width:100%;height:auto;overflow:visible}
.plate.low .hs i:not(.off){animation:beat .8s ease-in-out 5}@keyframes beat{0%,60%,100%{transform:none}30%{transform:scale(1.32)}}
.hs.rows{display:grid;grid-template-columns:repeat(var(--n),auto);justify-content:start}

/* bed */
.bed{position:absolute;z-index:0}.bed[hidden],.soap[hidden]{display:none}.bed svg{display:block;width:100%;height:auto;overflow:visible}
.fr:not(.card) .bed{left:-27%;width:154%;top:-38%}
.nap .act{transform:translateY(2%) scale(1.04,.88);transition:transform .5s}.nap .lb,.nap .face{transition:transform .6s}.nap .lb.head{transform:rotate(7deg)}
.nap.flys .face{transform:none}.nap.foe.flys .face{transform:scaleX(-1)}.nap.flys .lb.wl{transform:rotate(-48deg)}.nap.flys .lb.wr{transform:rotate(48deg)}
.nap .an{animation:breathe 3.2s ease-in-out .8s 5}@keyframes breathe{0%,100%{transform:none}50%{transform:scale(1.012,1.045)}}
.card .bed{left:50%;bottom:-5%;width:146%;margin-left:-73%}.nap.card .act{transform:none;transition:none}.camp .act{opacity:0}.camp .shade{opacity:0}
.nt{position:absolute;left:-4%;width:108%;bottom:-3%}.bed .tent{position:relative}
.flap{transform-box:fill-box;transform-origin:0 50%}.fp1{transform-origin:100% 50%}.lamp{opacity:0}
.zz{position:absolute;left:calc(var(--hx0) + 14%);bottom:calc(var(--hy) + 9%);z-index:2;font-weight:700;color:#fff}.foe .zz{left:calc(var(--hx0) - 24%)}.card .zz,.foe.card .zz{left:64%;bottom:calc(100% - var(--w)*.04)}
.zz i{position:absolute;font-style:normal;font-size:calc(var(--w)*.17);line-height:1;-webkit-text-stroke:.2em #2c3a7c;paint-order:stroke fill;animation:zz 2.6s ease-out 5 both}.card .zz i{font-size:calc(var(--w)*.2)}.zz i:nth-child(2){animation-delay:.7s}.zz i:nth-child(3){animation-delay:1.4s}
@keyframes zz{0%{transform:translate(0,0) scale(.5);opacity:0}25%{opacity:1}100%{transform:translate(40%,-190%) scale(1.3);opacity:0}}.foe:not(.card) .zz i{animation-name:zy}@keyframes zy{0%{transform:translate(0,0) scale(.5);opacity:0}25%{opacity:1}100%{transform:translate(-40%,-190%) scale(1.3);opacity:0}}

/* what flies about, over animals and behind pictures. A picture is in front of everything: the word when it lands and the plates with the hearts as well */
.cards .behind{isolation:isolate}.cards .behind .shout{z-index:1}.cards .stage .plate{z-index:-1}
.fightv .place{inset:-18px}
.fore,.gloom{position:absolute;inset:0;pointer-events:none}.fore{z-index:3}.gloom{background:#0d1236;opacity:0;transition:opacity .25s}.dark .gloom{opacity:.62}.tell{transition:opacity .2s}.dark .tell{opacity:0}.glow{background:#fff6cf}
.pc{position:absolute;display:block;pointer-events:none;will-change:transform,opacity}.pc>svg{display:block;width:100%;height:auto;overflow:visible}.wv{display:block;width:100%;height:100%;border-radius:50%;border:max(4px,calc(var(--u)*.55)) solid #fff}.sha{border:0;background:#0b2233;opacity:.4}
.dz{position:absolute;left:var(--hx0);bottom:calc(var(--hy) - 3%);width:15%;z-index:2}.card .dz{left:50%;bottom:calc(100% + var(--w)*.21)}.card .dz.wh{bottom:calc(100% + var(--w)*.1)}.dz i{position:absolute;left:0;width:100%}.dz.wh{width:25%;margin-left:-12.5%;color:#fff}.dz.wh i{bottom:0}.wh path{stroke:#21382f;stroke-width:1.6;paint-order:stroke}

/* the ring that closes, and the bubble */
.hoop{position:absolute;pointer-events:none;--rc:#ffcf33;--rf:rgba(255,214,64,.2)}.hoop.save{--rc:#4cc3ff;--rf:rgba(92,200,255,.24)}.hoop.any{--rc:#fff;--rf:rgba(255,255,255,.26)}
.hoop b{position:absolute;inset:0;border-radius:50%}.hg{border:max(5px,calc(var(--u)*.6)) dashed #fff;opacity:.95}.hc{border:max(7px,calc(var(--u)*.95)) solid var(--rc);box-shadow:0 0 0 2px rgba(20,40,60,.35),inset 0 0 0 2px rgba(20,40,60,.35)}
.hoop.now .hg{background:var(--rf);border-style:solid}.hoop.got .hg{background:var(--rf);border:max(9px,calc(var(--u)*1.3)) solid var(--rc)}.hoop.got .hc{visibility:hidden}.hoop.off{opacity:.3}.hoop.done{opacity:0;transition:opacity .22s}
.hh1{position:absolute;left:66%;top:64%;width:30%}.hh1 svg{width:100%;height:auto}.card .hh1{left:84%;top:80%}.foe.card .hh1{left:-12%}
.act .soap{position:absolute;left:50%;top:48%;width:126%;translate:-50% -50%;z-index:2;pointer-events:none}.soap svg{display:block;width:100%;height:auto}.card .act .soap{z-index:-1;width:148%}

/* close up */
.close{position:absolute;left:0;right:0;top:36%;height:33%;translate:0 0;transform:translate(0,-50%);z-index:6;overflow:hidden;container-type:size;pointer-events:none;background:linear-gradient(100deg,var(--k2),var(--k) 46%,var(--k2));box-shadow:inset 0 max(5px,.8dvh) 0 #fff,inset 0 calc(-1*max(5px,.8dvh)) 0 #fff}
.close:before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(94deg,rgba(255,255,255,.14) 0 10px,transparent 10px 46px,rgba(255,255,255,.08) 46px 52px,transparent 52px 90px)}
.cface{position:absolute;left:2%;top:4%;width:46%;height:92%;z-index:1}.foe .cface,.close.foe .cface{left:auto;right:2%;scale:-1 1}
.cn{position:absolute;z-index:2;left:46%;right:3%;top:0;bottom:0;display:grid;place-items:center;text-align:center;text-wrap:balance;font-size:clamp(26px,min(9.5cqw,33cqh),130px);font-weight:700;line-height:1.02;color:#fff;-webkit-text-stroke:.2em #21382f;paint-order:stroke fill}.close.foe .cn{left:3%;right:46%}
.cbits i{position:absolute;left:50%;margin-left:-6%;color:var(--k1);opacity:.5}
.close.pcd{top:auto;bottom:0;height:max(112px,24dvh);transform:none}.close.pcd .cn{left:3%;right:3%;font-size:clamp(28px,min(8.6cqw,46cqh),130px)}.pcd .cbits i{width:5%!important}

/* a boss */
.crn{overflow:visible}.act>.crn{position:absolute;left:50%;bottom:98%;width:36%;translate:-50% 0}
.bout .bcr{position:absolute;left:50%;top:-6px;width:38px;margin-left:-19px;z-index:1}.bout .b1{position:relative}.crs svg{width:100%;height:auto;overflow:visible}
.bnote{display:flex;align-items:center;gap:10px;background:#fff1c9;color:#3b2a00!important;border-radius:16px;padding:7px 13px;font-weight:600}.bnote .crn{width:38px;flex:none}
.track{position:relative;z-index:1;align-self:center;display:flex;align-items:center;gap:6px;background:var(--card);border-radius:18px;padding:6px 10px;box-shadow:0 3px 0 rgba(20,50,30,.18)}.tc0{width:30px;margin-right:2px}.tc0 .crn{display:block;width:100%}
.tslot{position:relative;display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:var(--well);font-size:21px}.tslot b{font-size:22px;font-weight:700;color:var(--soft)}.tslot .mp{width:100%;height:100%;border-radius:12px}.tslot .mp .vi,.tslot .mp .ki{width:72%;height:72%}
.tslot.here{box-shadow:0 0 0 4px #ffb62e}.tslot.here:after{content:"";position:absolute;left:50%;top:-15px;margin-left:-8px;border:8px solid transparent;border-top-color:#ffb62e;border-bottom:0}.ended .track{display:none}
.zs.zs{background:#5067cf}

/* the helper, and holding on tight */
.think{transition:opacity .16s}.foe.boss:not(.card) .think{right:calc(var(--hx) + 15%)}.think.lost{opacity:.3}.think.loom{--t:calc(var(--w)*.4)}.brm{background:#2fa3a0}
.shout.gold{color:#ffdf5e}.shout.blue{color:#b5ecff}
.deck{grid-template-columns:repeat(6,1fr)}.mv{grid-column:span 2}.mv.sp{grid-column:span 4}.help2{grid-column:span 2;display:flex;gap:8px;justify-content:center;align-items:center;transition:opacity .2s}.help2.gone{opacity:0;pointer-events:none}
.hb{position:relative;width:52px;height:52px;border-radius:50%;background:#fffdf5;box-shadow:0 4px 0 rgba(20,50,30,.22);padding:7px;transition:transform .08s,box-shadow .08s,opacity .15s}.hb svg{display:block;width:100%;height:100%}.hb:active:not(:disabled){transform:translateY(3px);box-shadow:0 1px 0 rgba(20,50,30,.22)}.deck.off .hb,.deck.set .hb{opacity:.4}
.hb[data-a$=bubble]{background:#8fd3f4}.plus{position:absolute;left:50%;bottom:-5px;transform:translateX(-50%);display:flex;align-items:center;gap:1px;background:#fff;color:#21382f;border-radius:99px;padding:1px 6px;font-style:normal;font-size:12px;font-weight:700;line-height:1.1;box-shadow:0 1px 2px rgba(20,50,30,.3)}.plus svg{width:11px;height:11px;color:#ee4058}
.deck.off,.deck.off *{pointer-events:none}
.mv.br{display:none}.brace .mv:not(.sp){display:none}.brace .mv.br{display:grid;order:-1;grid-column:1/-1}.mv.br>.vi{width:46px;height:46px}.mv.br .nm{font-size:22px}

.stage .fr.foe.boss{--w:min(55cqw,47cqh);top:24cqh}.stage .fr.foe.boss.card{--w:min(50cqw,41cqh);top:max(134px,28cqh)}.bossy .stage .fr.me.card{--w:min(43cqw,36cqh)}.guest .fr.boss.card{--w:min(var(--px),43cqw,54cqh);right:5cqw}.pcr{display:none;flex:none;width:26px}
.result .medals:not(.lots){gap:5px;flex-wrap:wrap}.result .medals:not(.lots) .md{width:28px;height:28px}.result .medals:not(.lots) .cups{width:30px;margin-left:2px}
@media (max-aspect-ratio:1/1){.duo .deck{grid-template-columns:repeat(4,1fr) 46px}.duo .help2{grid-column:auto;flex-direction:column;gap:7px}.duo .hb{width:42px;height:42px;padding:6px}.duo .plus{display:none}}
@media (max-aspect-ratio:1/1) and (min-width:640px){.hb{width:84px;height:84px;padding:11px}.plus{font-size:18px}.plus svg{width:17px;height:17px}.tslot{width:60px;height:60px;font-size:33px}.tc0{width:50px}.tslot b{font-size:34px}.mv.br .nm{font-size:34px}.duo .deck{grid-template-columns:repeat(4,1fr) 84px}.duo .hb{width:74px;height:74px}}
/* a small phone, upright or on its side: plates with only what is needed on them */
@media (max-aspect-ratio:1/1) and (max-height:640px),(min-aspect-ratio:1/1) and (max-height:480px){
  .ring .plate{grid-template-columns:1fr auto;gap:3px 8px;padding:5px 9px 6px;border-radius:15px}.ring .pn small{display:none}.ring .hs{grid-row:2;grid-column:1/-1}.ring .hs i{width:14px;height:14px}.ring .bestat{font-size:0;margin:0}.ring .bestat .mp{font-size:16px}.ring .plate .kd{width:24px;height:24px}.ended .plate{display:none}
}
@media (max-aspect-ratio:1/1) and (max-height:640px){
  .stage .p1{top:8px}.guest .fr.boss{--w:min(50cqw,56cqh)}.guest .fr.boss.card{--w:min(var(--px),40cqw,50cqh)}.ended .stage .fr.foe{top:max(67px,24cqh)}.stage .fr.me{bottom:max(58px,7cqh)}.tell{min-height:34px;font-size:16px;padding:5px 15px}.tslot{width:30px;height:30px}.track{padding:4px 9px}
  .fightv:not(.duo) .mv:not(.sp){min-height:92px;padding:7px 4px 6px;gap:3px}.fightv:not(.duo) .mv>.vi{width:30px;height:30px}.nm{font-size:15px}.stage .fr.foe.boss{top:max(112px,35cqh)}.stage .fr.foe.boss.card{top:max(112px,34cqh)}
}
@media (min-aspect-ratio:1/1){
  .deck{grid-template-columns:repeat(4,1fr) auto;width:min(100%,calc(var(--u)*82))}.mv,.mv.sp,.help2{grid-column:auto}.brace .mv.br{grid-column:span 3}
  .help2{flex-direction:column;gap:max(6px,calc(var(--u)*.6))}.hb{width:max(40px,calc(var(--u)*4.7));height:max(40px,calc(var(--u)*4.7));padding:max(5px,calc(var(--u)*.6))}.plus{font-size:max(10px,calc(var(--u)*.85));bottom:calc(var(--u)*-.25)}.plus svg{width:1em;height:1em}
  .mv.br>.vi{width:calc(var(--u)*4.6);height:calc(var(--u)*4.6)}.mv.br .nm{font-size:max(17px,calc(var(--u)*2.2))}
  .track{gap:max(5px,calc(var(--u)*.6));padding:max(4px,calc(var(--u)*.5)) max(9px,calc(var(--u)*1));border-radius:max(14px,calc(var(--u)*1.4))}.tslot{width:max(32px,calc(var(--u)*3.3));height:max(32px,calc(var(--u)*3.3));font-size:max(18px,calc(var(--u)*1.9))}.tslot,.tslot .mp{border-radius:max(9px,calc(var(--u)*.9))}.tslot b{font-size:max(18px,calc(var(--u)*2))}.tc0{width:max(26px,calc(var(--u)*2.9))}
  .bnote{font-size:max(15px,calc(var(--u)*1.25))!important}.bnote .crn{width:max(34px,calc(var(--u)*3.2))}
  .close{top:37%;height:36%}.stage .fr.foe.boss{--w:min(37cqw,83cqh);right:12cqw;top:auto}.stage .fr.foe.boss.card{--w:min(var(--px),31cqw,62cqh,calc(95cqh - var(--u)*13.2));right:17cqw;top:auto}.bossy .stage .fr.me.card{--w:min(calc(var(--px)*.8),23cqw,49cqh);left:17cqw}.guest .fr.boss.card{--w:min(var(--px),66cqw,48cqh);right:15cqw}
}
@media (max-aspect-ratio:1/1) and (max-width:389px){.duo .bts{font-size:0;gap:0;padding:2px}}
/* A phone on its side. A boss's row and the line that says what happens take turns in one place, and a picture's crown goes on its plate. */
@media (min-aspect-ratio:1/1) and (max-height:480px){
  .help2{flex-direction:row;gap:7px}.hb{width:46px;height:46px}.deck{gap:7px}.duo .help2{flex-direction:column;gap:4px}.duo .hb{width:28px;height:28px;padding:4px}.duo .plus{display:none}
  .track{position:absolute;left:50%;transform:translateX(-50%);bottom:77px;z-index:5;padding:4px 9px}.tslot{width:30px;height:30px}.bossy:has(.deck.off) .track,.bossy:has(.track):not(:has(.deck.off)) .tell{visibility:hidden}
  .fightv .tell{white-space:nowrap;max-width:calc(100% - 20px);font-size:clamp(13px,2.5vw,16px);padding:5px 15px}
  .mv.br{justify-content:center}.mv.br .nm{font-size:20px}.brace .mv.br{grid-template-columns:auto auto}
  .stage .fr.me,.stage .fr.foe{bottom:14cqh}.stage .fr.card{bottom:calc(14cqh + 7px)}.stage .fr.foe.boss{--w:min(33cqw,calc(78cqh - 62px))}.bossy .stage .fr.me{--w:min(27cqw,58cqh)}.stage .fr.foe.boss.card{--w:min(28cqw,calc(82cqh - 73px));right:19cqw}.bossy .stage .fr.me.card{--w:min(22cqw,48cqh);left:20.5cqw}
  .ring .hs.rows{display:flex}.ring .hs.rows i{width:12px;height:12px}.guest .fr.boss{--w:min(66cqw,50cqh)}.guest .fr.boss.card{--w:min(60cqw,50cqh)}.pcr{display:block}.act>.crn{display:none}.card .think.loom{--t:calc(var(--w)*.31)}
}
/* in the lessons. With nine steps the dots are smaller, so that there is room for the buttons beside them */
.dots:has(:nth-child(7)){gap:5px;flex-wrap:nowrap}.tn .dots:has(:nth-child(7)) i{width:9px;height:9px;border-width:2px}
.fig svg{display:block;width:100%;height:auto;overflow:visible}.ts .over1{z-index:3}.ts .it1{transform-origin:50% 95%}.ts .late{transition:opacity .15s}.ts .tslot .mp{border-radius:26%}.ts .tslot.here{box-shadow:0 0 0 1cqw #ffb62e}.ts .tslot:after{display:none}.ts .hoop .hc{border-width:1.1cqw}.ts .hoop .hg{border-width:.8cqw}.ts .hoop.got .hg{border-width:1.5cqw}
@media (prefers-reduced-motion:reduce){.nap .an,.zz i,.plate.low .hs i:not(.off){animation:none}}
`;

// ---------- how the sanctuary looks ----------
const HAVEN_STYLE = `
/* the way in */
.play{display:grid;grid-template-columns:minmax(0,2.2fr) minmax(0,1fr);gap:10px}.play[hidden]{display:none}.play:has(>.sanc[data-k=animals][hidden]),.play:has(>.bout[hidden]){grid-template-columns:1fr}
.sanc{position:relative;display:block;width:100%;height:106px;border-radius:24px;overflow:hidden;background:linear-gradient(var(--sky1),var(--sky2) 60%);box-shadow:0 5px 0 var(--gr2);transition:transform .08s,box-shadow .08s;isolation:isolate}
.sanc[hidden],.zoo .sanc{display:none}.sanc:active{transform:translateY(3px);box-shadow:0 2px 0 var(--gr2)}
.sanc .sl{position:absolute;inset:0;width:100%;height:100%;z-index:-1}
.sanc .sn{position:absolute;left:10px;top:9px;background:var(--card);color:var(--ink);border-radius:99px;padding:4px 13px 5px;font-size:20px;font-weight:700;line-height:1.1;box-shadow:0 2px 0 rgba(20,50,30,.2)}
.sanc .sp{position:absolute;bottom:4px;width:62px}.sanc .sp0{right:14px}.sanc .sp1{right:92px;width:54px;bottom:12px}.sanc .sp2{left:16px;width:50px;bottom:6px}
.sanc .bb{position:absolute;right:-9px;top:-20px;width:28px;height:28px;border-radius:10px;background:#fff;display:grid;place-items:center;box-shadow:0 2px 0 rgba(20,50,30,.2)}.sanc .bb svg{width:21px;height:21px}.sanc .bb.ok{color:#ee4058}.sanc .sp2 .bb{right:-26px;top:-4px}
.sanc:not([hidden])~.bout{height:106px;flex-direction:column;align-items:center;justify-content:flex-start;padding:12px 4px 0;gap:4px}
.sanc:not([hidden])~.bout .b0{display:none}.sanc:not([hidden])~.bout .b1{width:70px;position:absolute;bottom:0;left:50%;margin-left:-35px}.sanc:not([hidden])~.bout .bw{align-self:auto;position:static}.sanc:not([hidden])~.bout b{font-size:21px}.sanc:not([hidden])~.bout small{font-size:13px}.sanc:not([hidden])~.bout .pips i{width:10px;height:10px}

/* the land: as wide as a wall panel, and it slides sideways on a phone */
.hv{position:relative;height:100%;overflow:hidden;isolation:isolate}
.land-v{background:linear-gradient(var(--sky1),var(--sky2) 42%)}
.pan{position:absolute;inset:0;overflow-x:auto;overflow-y:hidden;display:flex;align-items:flex-end;scrollbar-width:none;overscroll-behavior:contain}.pan::-webkit-scrollbar{display:none}
.world{position:relative;flex:none;width:max(100vw,177.78vh);width:max(100vw,177.78dvh);aspect-ratio:16/9;container-type:inline-size}
.ground{position:absolute;inset:0;width:100%;height:100%}
:host(.night) .ground .day,:host(:not(.night)) .ground .night{display:none}:host(.night) .dim{opacity:.58}
.pet,.thing,.plot,.want{position:absolute}
.pet,.thing{pointer-events:none}.pet svg *,.thing svg *{pointer-events:auto}
.pet{transform:translate(-50%,-95.6%)}.pet .an{transform-origin:50% 95%}.pet:not(.air):before{content:"";position:absolute;left:14%;right:14%;bottom:0;height:9%;border-radius:50%;background:#0b3b22;opacity:.17}.pet.wet:before{display:none}
.pet.zzz .eo{display:none}.pet.zzz .ec{display:block}
.thing{transform:translate(-50%,-92.5%)}.th{width:100%;overflow:visible;transform-origin:50% 92%}
.th .sway,.th .sails,.th .bees,.th .peeper,.th .drop{transform-box:fill-box}.th .sway{transform-origin:50% 0}.th .sails{transform-origin:50% 50%}
.glowy{opacity:0}:host(.night) .glowy{opacity:.42}:host(.night) .thing{filter:brightness(.78)}:host(.night) .thing.t-lights{filter:none}
.shift{position:absolute;z-index:2100;transform:translate(-50%,-50%);background:var(--card);color:var(--ink);border-radius:99px;padding:.5cqw 1.1cqw;font-size:max(15px,1.25cqw);font-weight:600;box-shadow:0 3px 0 rgba(20,50,30,.25)}
.plot{z-index:2050;transform:translate(-50%,-62%);aspect-ratio:1;border-radius:50%;display:grid;place-items:center}
.plot i{width:62%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#fff6c2 0 34%,#ffd04a 36% 56%,rgba(255,224,110,.35) 58%);box-shadow:0 0 0 .3cqw rgba(255,255,255,.85);animation:glow 1.1s ease-in-out 8 alternate}
@keyframes glow{to{transform:scale(1.14)}}
.want{z-index:2000;width:5.4cqw;height:5.4cqw;transform:translate(-22%,-131%);border-radius:1.8cqw;background:#fff;display:grid;place-items:center;box-shadow:0 .25cqw 0 rgba(20,50,30,.2);transform-origin:20% 110%}
.want svg{width:78%;height:78%}.want:before,.want:after{content:"";position:absolute;border-radius:50%;background:#fff}.want:before{width:22%;height:22%;left:2%;bottom:-17%}.want:after{width:13%;height:13%;left:-9%;bottom:-31%}
.want:active{transform:translate(-22%,-127%) scale(.95)}
.placing .want,.placing .shift{display:none}
.hud{position:absolute;z-index:3000}
.meter{left:calc(12px + var(--sl));top:calc(12px + var(--st));display:flex;align-items:center;gap:8px;background:var(--card);border-radius:99px;padding:6px 16px 6px 14px;box-shadow:0 4px 0 rgba(20,50,30,.18)}
.meter .mh{display:flex;gap:3px;color:#ee4058}.meter .mh i{width:20px;height:20px;display:block}.meter .mh i.off{color:var(--ink);opacity:.16}.meter .gf{width:42px;margin:-8px -6px -4px 2px;overflow:visible;transform-origin:50% 90%}.meter:not(.full) .gf{filter:grayscale(.75);opacity:.55}
.meter b{font-size:21px;font-weight:700}
.meter.full{background:linear-gradient(#ffe07a,#ffc23f)}
.asks{top:calc(76px + var(--st));left:50%;transform:translateX(-50%);display:flex;gap:10px}
.ask{position:relative;width:76px;height:76px;border-radius:50%;background:var(--card);box-shadow:0 4px 0 rgba(20,50,30,.18);display:grid;place-items:center}.ask:active{transform:translateY(3px);box-shadow:0 1px 0 rgba(20,50,30,.18)}
.ask .an{width:52px}.ask .bb{position:absolute;right:-5px;bottom:-5px;width:36px;height:36px;border-radius:50%;background:#fff;display:grid;place-items:center;box-shadow:0 0 0 3px var(--card)}.ask .bb svg{width:25px;height:25px}
.ask.ok{background:var(--done)}.ask.ok .bb{background:#ee4058;color:#fff}.ask.ok .bb svg{width:21px;height:21px}
.help{right:calc(70px + var(--sr));top:calc(12px + var(--st));width:48px;height:48px;border-radius:50%;background:var(--card);color:var(--ink);box-shadow:0 3px 0 rgba(20,50,30,.2);font-size:27px;font-weight:700;display:grid;place-items:center}
.send h2{display:flex;align-items:center;gap:10px}.help.in{flex:none;width:44px;height:44px;font-size:24px;background:var(--well);box-shadow:0 3px 0 var(--edge)}
.haven .x{z-index:3001}
.land-v .tell{position:absolute;z-index:3000;left:50%;bottom:calc(14px + var(--sb));transform:translateX(-50%);width:max-content;max-width:calc(100% - 24px);pointer-events:none;transition:opacity .4s}.land-v .tell.gone{opacity:0}
.placing .tell{bottom:auto;top:calc(78px + var(--st))}

/* close up */
.care-v{touch-action:none;display:flex;flex-direction:column;padding:var(--st) calc(10px + var(--sr)) calc(12px + var(--sb)) calc(10px + var(--sl));gap:8px;user-select:none;-webkit-user-select:none}
.care-v .plate{position:absolute;left:calc(12px + var(--sl));top:calc(12px + var(--st));max-width:calc(100% - 90px)}
.care-v .ph{gap:5px}.care-v .ph i{width:18px;height:18px;color:#ee4058}
.big{--w:min(82cqw,84cqh);left:50%;bottom:4cqh;transform:translateX(-50%)}
.big .face{position:relative}.big.flys .face{transform:translateY(-3%)}.big .think{--t:calc(var(--w)*.25);left:calc(var(--hx) + 5%);right:auto}.big .think .food,.big .think .tl{width:1.7em;height:1.7em}.big .think:before{left:4%;right:auto}.big .think:after{left:-8%;right:auto}
.big.left .think{left:auto;right:calc(102% - var(--hx))}.big.left .think:before{left:auto;right:4%}.big.left .think:after{left:auto;right:-8%}
.over{position:absolute;inset:0;pointer-events:none}.over>i{position:absolute;transform:translate(-50%,-50%)}.over>i>svg{width:100%;height:auto}
.mud{width:15%}.foam{width:19%}.tw{width:13%}
.mirror{position:absolute;left:50%;top:78px;transform:translateX(-50%);width:min(96cqw,118cqh,560px);aspect-ratio:4/3;border-radius:12%/16%;background:#9adcf5;padding:2.2%;box-shadow:0 6px 0 #5fb7d8,0 14px 30px rgba(20,50,30,.18)}
.mirror[hidden]{display:none}.glass{position:relative;width:100%;height:100%;border-radius:10.5%/14%;overflow:hidden}.glass>svg{width:100%;height:100%}
.glass .bug{width:12.5%}.glass .foam{width:15%}.glass .tw{width:11%}
.wave{position:absolute;left:-5%;right:-5%;top:100%;height:120%;background:linear-gradient(#bfeaf9,#58bfe6 30%);opacity:.75;border-radius:24% 24% 0 0/8% 8% 0 0}
.op-teeth .big{--w:min(46cqw,34cqh);left:22%;bottom:2cqh}
.bench{position:relative;z-index:2;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;min-height:124px;align-items:end;justify-items:center;max-width:680px;width:100%;margin:0 auto}
.use{position:relative;width:100%;border-radius:24px;background:var(--c);color:#fff;box-shadow:0 6px 0 var(--c2);padding:8px 6px 9px;display:grid;justify-items:center;gap:2px;font-size:20px;font-weight:700;transition:transform .08s,box-shadow .08s}.use:active{transform:translateY(4px);box-shadow:0 2px 0 var(--c2)}
.use .tl{width:min(76px,70%);height:auto}.use .bb{position:absolute;right:-5px;top:-9px;width:36px;height:36px;border-radius:50%;background:#fff;color:#ee4058;display:grid;place-items:center;box-shadow:0 2px 0 rgba(20,50,30,.2)}.use .bb svg{width:23px;height:23px}
.fd,.grip{touch-action:none;width:100%;max-width:150px;aspect-ratio:1;border-radius:30%;background:rgba(255,255,255,.9);display:grid;place-items:center;box-shadow:0 5px 0 rgba(20,50,30,.18)}
.fd .food{width:78%;height:78%;pointer-events:none}.fd.up{z-index:9}.grip{grid-column:2}.grip .tl{width:82%;height:82%;pointer-events:none}.grip.out .tl{opacity:.22}
.fed{grid-column:1/-1;display:flex;gap:8px;justify-content:center;margin-bottom:-2px}.fed i{width:18px;height:18px;border-radius:50%;background:rgba(255,255,255,.65);box-shadow:inset 0 0 0 3px rgba(20,50,30,.16)}.fed i.on{background:#ffb62e;box-shadow:0 0 0 2px #fff}
.wand{position:absolute;left:0;top:0;z-index:20;width:calc(var(--bw)*.24);pointer-events:none;opacity:0}.wand.on{opacity:1}.wand svg{width:100%;height:auto}
.drip{position:absolute;width:9px;height:15px;border-radius:50% 50% 50% 50%/65% 65% 35% 35%;background:#7fd6f2;pointer-events:none;z-index:19}
.crumb{position:absolute;width:11px;height:11px;border-radius:40%;pointer-events:none;z-index:19}

/* a present */
.picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;width:100%}
.pk{background:#e4f5d8;color:#21382f;border-radius:22px;padding:8px 6px 10px;display:grid;justify-items:center;gap:4px;font-size:17px;font-weight:600;text-align:center;line-height:1.1;box-shadow:0 5px 0 #b7d9a3}.pk:active{transform:translateY(3px);box-shadow:0 2px 0 #b7d9a3}.pk .th{width:100%;height:auto}

/* how to play */
.tour{position:absolute;inset:0;z-index:4000;background:rgba(18,40,30,.55);display:grid;place-items:center;padding:calc(12px + var(--st)) 12px calc(12px + var(--sb));touch-action:auto}
.tc{position:relative;width:min(100%,760px);max-height:100%;grid-template-columns:minmax(0,1fr);background:var(--card);color:var(--ink);border-radius:30px;padding:12px;display:grid;gap:12px;box-shadow:0 8px 0 rgba(10,30,20,.3)}
.ts{position:relative;width:100%;aspect-ratio:16/9;border-radius:22px;overflow:hidden;background:linear-gradient(#8fdcf0,#ffe9b8 56%,#5dbb63 56%,#3e9a50);container-type:size}
.ts>*{position:absolute}.ts .rain,.ts .late{opacity:0}.ts .unlit .hh{opacity:.2}.ts .an,.ts .food,.ts .tl,.ts .th,.ts .hand{width:100%;height:auto;overflow:visible}.ts .hd{width:15%;z-index:9}
.tc p{font-size:21px;font-weight:600;line-height:1.25;text-align:center;min-height:2.5em;display:grid;place-items:center;text-wrap:balance;padding:0 6px}
.tn{display:flex;align-items:center;justify-content:space-between;gap:12px}.tn .dots{margin:0;gap:9px}.tn .dots i{width:13px;height:13px}
.tn .btn{min-width:0;flex:0 1 96px;min-height:62px;font-size:30px;justify-content:center}.tn .btn.go{flex:0 1 190px}
.tc>.x{top:-14px;right:-6px;z-index:2}

@media (min-aspect-ratio:1/1){
  .asks{top:calc(max(10px,var(--u)*.9) + var(--st));gap:calc(var(--u)*1.1)}
  .ask{width:max(58px,calc(var(--u)*5.6));height:max(58px,calc(var(--u)*5.6))}.ask .an{width:68%}.ask .bb{width:46%;height:46%}.ask .bb svg,.ask.ok .bb svg{width:68%;height:68%}
  .meter{padding:max(6px,calc(var(--u)*.5)) max(16px,calc(var(--u)*1.3))}.meter .mh i{width:max(20px,calc(var(--u)*1.75));height:max(20px,calc(var(--u)*1.75))}.meter .gf{width:max(42px,calc(var(--u)*3.2))}.meter b{font-size:max(20px,calc(var(--u)*1.7))}
  .placing .tell{top:calc(14px + var(--st))}
  .big{--w:min(46cqw,98cqh);bottom:3cqh}
  .big .think,.big.left .think{--t:calc(var(--w)*.27);left:102%;right:auto;bottom:min(calc(var(--hy) - var(--t)*.7),calc(100% - var(--t)))}.big .think:before,.big.left .think:before{left:-15%;right:auto;bottom:16%}.big .think:after,.big.left .think:after{left:-28%;right:auto;bottom:9%}
  .op-teeth .big{--w:min(31cqw,66cqh);left:19%}
  .mirror{left:auto;right:7cqw;top:50%;transform:translateY(-46%);width:min(55cqw,122cqh)}
  .bench{max-width:calc(var(--u)*58);gap:calc(var(--u)*1.2);min-height:calc(var(--u)*10.6)}
  .use{grid-template-columns:auto auto;align-items:center;justify-content:center;gap:calc(var(--u)*1);font-size:max(20px,calc(var(--u)*2));border-radius:calc(var(--u)*1.8);padding:calc(var(--u)*.8)}.use .tl{width:calc(var(--u)*7);height:auto}.use .bb{width:calc(var(--u)*3);height:calc(var(--u)*3)}.use .bb svg{width:66%;height:66%}
  .fd,.grip{width:calc(var(--u)*10);max-width:none}.fed i{width:max(16px,calc(var(--u)*1.3));height:max(16px,calc(var(--u)*1.3))}
  .care-v .plate{padding:max(7px,calc(var(--u)*.6)) max(14px,calc(var(--u)*1.1))}
  .tc{width:min(calc(var(--u)*62),calc((100dvh - 260px)*1.78));min-width:340px;padding:calc(var(--u)*1)}.tc p{font-size:max(18px,calc(var(--u)*1.7));min-height:1.4em}.tn .btn{min-height:max(48px,calc(var(--u)*3.8))}
}
@media (max-width:359px){.mirror{width:90cqw}.big .think{--t:calc(var(--w)*.19);margin-left:-18px}.meter .mh{gap:1px}.meter .mh i{width:17px;height:17px}.meter .gf{width:34px}.meter{padding-left:11px;gap:6px}}
/* a phone on its side */
@media (min-aspect-ratio:1/1) and (max-height:480px){
  .bench{min-height:74px}.fd,.grip{width:72px}.use{padding:5px;font-size:17px;gap:5px}.use .tl{width:42px}.big{--w:min(46cqw,104cqh)}
  .asks{left:58%}.placing .tell{top:auto;bottom:calc(8px + var(--sb))}
  .tc{grid-template-columns:min(54vw,calc((100dvh - 48px)*1.78)) minmax(0,1fr);width:min(100%,760px);align-items:center;gap:8px 14px}.tc .ts{grid-row:1/3}.tc p{margin-top:50px;font-size:17px;padding:0}.tc>.x{top:8px;right:8px}
  .tn{flex-wrap:wrap}.tn .dots{order:3;flex:1 0 100%}.tn .btn,.tn .btn.go{flex:0 1 46%;font-size:24px}
  .care-v .tell{position:absolute;bottom:92px}.care-v.op-teeth .tell{left:calc(12px + var(--sl));transform:none;bottom:12px;max-width:calc(50% - 62px);font-size:15px}.mirror{right:max(7cqw,66px)}
  .fed{grid-column:auto;position:absolute;left:-30px;top:50%;transform:translateY(-50%);flex-direction:column;margin:0}
}
@container (min-width:760px){.play{max-width:640px;margin:0 auto;width:100%}}
/* a tablet on its side: next to Jobs and Rewards, so the jobs stay in view */
@container (min-width:940px) and (max-width:1559px){
  .main:has(>.play:not([hidden])){grid-template-columns:1fr 1fr;align-items:center}.main:has(>.play:not([hidden]))>:not(.play):not(.tabs){grid-column:1/-1}.main>.play{order:1;max-width:none}.main>.tabs{order:0}.main>.tabs~*{order:2}.main>.under:not(.play){order:-1}
}
@container (min-width:1560px){
  .play{display:none}
  .zoo .sanc:not([hidden]){display:block}.zoo:has(>.sanc:not([hidden])){display:grid;grid-template-columns:500px minmax(0,1fr) 190px}.zoo:has(>.sanc:not([hidden])):has(>.bout[hidden]){grid-template-columns:500px minmax(0,1fr)}
  .zoo .sanc,.zoo .sanc:not([hidden])~.bout{height:auto;min-height:140px}
  .zoo .sanc .sn{font-size:28px;left:16px;top:14px;padding:6px 18px 8px}.zoo .sanc .sp{width:100px}.zoo .sanc .sp0{right:20px;bottom:8px}.zoo .sanc .sp1{right:140px;width:88px;bottom:20px}.zoo .sanc .sp2{left:150px;width:76px;bottom:8px}.zoo .sanc .bb{width:42px;height:42px;border-radius:15px;right:-16px;top:-32px}.zoo .sanc .bb svg{width:32px;height:32px}.zoo .sanc .sp2 .bb{right:-16px;top:-32px}
  .zoo .sanc:not([hidden])~.bout{padding:15px 4px 0}.zoo .sanc:not([hidden])~.bout b{font-size:26px}.zoo .sanc:not([hidden])~.bout .b1{width:104px;margin-left:-52px}.zoo .sanc:not([hidden])~.bout .pips i{width:13px;height:13px}.zoo .sanc:not([hidden])~.bout small{font-size:15px}
  .zoo:has(>.sanc:not([hidden])) .shelf div{grid-template-columns:repeat(5,1fr)}.zoo:has(>.sanc:not([hidden])) .shelf div button:nth-child(n+6){display:none}
}
`;

const ALBUM_STYLE = `
/* the album's tile on the page */
.atile{position:relative;display:flex;align-items:center;gap:14px;width:100%;height:80px;border-radius:24px;padding:0 16px 0 14px;overflow:hidden;background:linear-gradient(100deg,#4767d8,#7458cf);color:#fff;box-shadow:0 5px 0 #38479e;text-align:left;transition:transform .08s,box-shadow .08s}
.atile[hidden],.zoo .atile{display:none}.atile:active{transform:translateY(3px);box-shadow:0 2px 0 #38479e}
.atile .dp{position:relative;width:50px;flex:none;align-self:flex-start;margin-top:9px;transform:rotate(-7deg)}.atile .dp .pkt{display:block;width:100%;overflow:visible}
.atile .dt{flex:1;min-width:0;display:grid;gap:7px}.atile b{font-size:22px;font-weight:700;line-height:1}.atile small{font-size:16px;font-weight:600;line-height:1.1}
.atile small .st{width:1.05em;height:1.05em;vertical-align:-.16em}
.atile .bar{background:rgba(255,255,255,.28)}.atile .bar i{background:#ffd34d}
.atile .dn{font-size:16px;font-weight:600;align-self:flex-start;margin-top:14px}
.play .atile{grid-column:1/-1}
/* opening a pack */
.packbox{display:block;margin:20px auto 18px;width:min(230px,52vw);transform-origin:50% 60%}.packbox .pkt{display:block;width:100%;overflow:visible}
.found .in{padding-bottom:2px}.found .ah em{color:#5b7265}
.pane{height:232px;margin:0 11px;border-radius:14px;background:radial-gradient(circle at 50% 44%,color-mix(in srgb,var(--k) 12%,#fff),color-mix(in srgb,var(--k) 58%,#fff) 74%);padding:9px}
.photo{position:relative;display:block;width:100%;height:100%;container-type:size}.photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
/* a token, for a picture that won't come */
.tok{display:none;position:absolute;left:50%;top:50%;width:min(88cqw,88cqh);aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle at 36% 30%,color-mix(in srgb,var(--k) 50%,#fff),var(--k) 72%);box-shadow:inset 0 0 0 3cqmin rgba(255,255,255,.65),0 1.500cqmin 0 rgba(20,50,30,.25);color:#fff;font-style:normal;text-align:center;place-content:center;justify-items:center;gap:4%}
.tok span{width:34cqmin}.tok span svg{width:100%;height:auto}.tok b{font-size:11.500cqmin;font-weight:700;line-height:1.05;max-width:76cqmin;text-shadow:0 1px 2px rgba(0,0,0,.35);overflow-wrap:anywhere}
.photo.gone .tok{display:grid}.photo.gone img{display:none}.photo:has(>img[src]):not(.here):not(.gone) .tok{display:grid;animation:late .3s 6s both}@keyframes late{from{opacity:0}}
.types{display:flex;gap:6px}.types span{color:#fff;border-radius:99px;padding:3px 11px;font-size:14.5px;font-weight:600}
.found .stats div{grid-template-columns:66px 1fr 30px}
.fam{padding:7px 15px 2px;display:flex;align-items:center;gap:10px;font-size:15px;font-weight:600}.fam>div{display:flex;gap:7px;margin-left:auto}
.fam button,.fam .self{width:54px;height:54px;border-radius:13px;background:color-mix(in srgb,var(--k) 24%,#fff);padding:3px;color:#7d9186;font-size:22px;font-weight:700;display:grid;place-items:center}.fam .self{box-shadow:inset 0 0 0 3px var(--k)}.fam .no{background:#eef3e8}
.lines .cr{font-size:13px;color:#5b7265;line-height:1.25}
.cover{position:absolute;inset:0;aspect-ratio:auto;z-index:2}.cover div .st{width:42%;height:auto}.flip.still{position:relative}
/* the album itself */
.next{margin-top:18px;max-width:460px}
.kinds .gems{margin-right:2px}
.slots{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:9px}
.slot{position:relative;border-radius:16px;padding:20px 5px 6px;background:color-mix(in srgb,var(--k) 20%,#fffdf5);box-shadow:inset 0 0 0 3px var(--k),0 3px 0 var(--edge);color:#21382f;display:grid;gap:3px;text-align:center;min-width:0;transition:transform .08s}
.slot:active{transform:scale(.97)}.slot .photo{height:78px}.slot b{font-size:15px;font-weight:600;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.slot>small{position:absolute;left:10px;top:6px;font-size:13px;font-weight:600;color:#5b7265}.slot>.gems{position:absolute;right:9px;top:9px;color:var(--rc)}.slot>.gems svg{width:9px;height:9px}
.slot.no{background:var(--well);box-shadow:none;color:var(--soft);place-items:center;min-height:125px}.slot.no>small{color:inherit}.slot.no i{font-style:normal;font-size:30px;font-weight:700;opacity:.5}
.slot.mark{box-shadow:inset 0 0 0 3px var(--k),0 0 0 5px #ffc928}
.album .cr{font-size:14.5px;margin-top:18px}
@media (min-width:760px){.slots{grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:11px}.slot .photo{height:94px}.slot.no{min-height:141px}.slot b{font-size:16px}}
@media (max-width:899px),(max-height:619px){.unpack .fam,.unpack .lines{display:none}.unpack .stats{padding-bottom:16px}.unpack .pane{height:200px}}
@media (min-aspect-ratio:1/1) and (max-height:480px){.packbox{width:min(150px,40vh);margin:12px auto}}
@container (min-width:940px) and (max-width:1559px){
  .play:has(>.atile:not([hidden])){grid-template-columns:minmax(0,1.9fr) minmax(0,1.25fr) minmax(0,1fr)}
  .play .atile{grid-column:auto}.play>.bout{order:3}.play>.atile{order:2}
}
@container (min-width:1560px){
  .zoo:has(>.atile:not([hidden])){display:grid;grid-template-columns:minmax(0,1fr) 230px}
  .zoo:has(>.sanc:not([hidden])):has(>.atile:not([hidden])){grid-template-columns:420px minmax(0,1fr) 220px 176px;gap:18px}
  .zoo:has(>.sanc:not([hidden])):has(>.atile:not([hidden])):has(>.bout[hidden]){grid-template-columns:420px minmax(0,1fr) 220px}
  .zoo:has(>.sanc[data-k=animals][hidden]):has(>.atile:not([hidden])):has(>.bout:not([hidden])){grid-template-columns:minmax(0,1fr) 220px 220px}
  .zoo:has(>.atile:not([hidden])) .shelf div{grid-template-columns:repeat(4,1fr)}.zoo:has(>.atile:not([hidden])) .shelf div button:nth-child(n+5){display:none}
  .zoo:has(>.sanc[data-k=animals][hidden]):has(>.atile:not([hidden])) .shelf div{grid-template-columns:repeat(8,1fr)}.zoo:has(>.sanc[data-k=animals][hidden]):has(>.atile:not([hidden])) .shelf div button:nth-child(-n+8){display:grid}
  .zoo .atile:not([hidden]){display:flex}
}
/* All four side by side need a wide page. With Home Assistant's own menu open there isn't the room, and My animals has its button at the top as well. */
@container (min-width:1560px) and (max-width:1819px){
  .zoo:has(>.sanc:not([hidden])):has(>.atile:not([hidden])):has(>.bout:not([hidden])){grid-template-columns:minmax(0,1fr) 230px 190px}
  .zoo:has(>.sanc:not([hidden])):has(>.atile:not([hidden])):has(>.bout:not([hidden]))>.shelf{display:none}
}
@container (min-width:940px){
  .atile{height:auto;min-height:106px;flex-direction:column;align-items:stretch;gap:0;padding:11px 14px 12px}
  .atile .dp{position:absolute;right:16px;top:12px;width:44px;margin:0;transform:rotate(8deg)}.atile .dt{flex:1;grid-template-rows:auto 1fr auto auto;gap:5px}.atile .dt b{padding-right:58px;font-size:21px}.atile .dn{order:-1;position:absolute;left:14px;top:37px;margin:0;font-size:15px}
  .atile .bar{grid-row:3;margin-right:60px}.atile small{grid-row:4;font-size:15px}
}
@container (min-width:1560px){.atile{min-height:140px;padding:15px 18px 14px}.atile .dt b{font-size:27px;padding-right:0}.atile .dn{left:18px;top:47px;font-size:17px}.atile .dp{width:64px;right:18px;top:22px}.atile .bar{margin-right:78px}.atile small{font-size:16px}}
`;

// ---------- how the two worlds look ----------
const WORLDS_STYLE = `
/* the shore has colours of its own */
.shore{--sky1:#93d3f6;--skym:#dff1fb;--sky2:#ffe3d0;--far:#b5b3ea;--far2:#9c9ade;--mid:#8fd3ae;--gr1:#a2d86a;--gr2:#68b653;--sea1:#8be0ee;--sea2:#3fb2df;--sand1:#fbe7b5;--sand2:#eccb87;--rock:#b3a7b8;--tuft:#4fa24e}
:host(.night) .shore{--sky1:#1b2454;--skym:#42376f;--sky2:#6a4b86;--far:#49478a;--far2:#3d3b78;--mid:#2f5f72;--gr1:#35705a;--gr2:#24544c;--sea1:#2f6d92;--sea2:#1f4c78;--sand1:#8d7c77;--sand2:#6f6065;--rock:#6a6488;--tuft:#3a8a6c}

.shore .land-v,.door.shore{background:linear-gradient(var(--sky1),var(--skym) 25%,var(--sky2) 42%)}

/* a picture that is out and about: always whole, upright and as it came, with nothing on it */
.figure{position:relative;display:block;aspect-ratio:1}.figure .photo{position:absolute;inset:0}
.figure .sh{position:absolute;left:15%;right:15%;bottom:2%;height:9%;border-radius:50%;background:#0b3b22;opacity:.2}.fr .figure .sh,.pet .figure .sh{display:none}
.pet.card{transform:translate(-50%,-95%)}.pet.card:before{left:15%;right:15%;height:9%;bottom:2%;opacity:.2}.care-v.card .shade,.fr.card .shade{left:13%;right:13%;bottom:1%;height:10%;opacity:.18}
/* the puddle it stands in when it needs a bath, and the bath itself, all behind it */
.pud{position:absolute;left:-17%;width:134%;bottom:-7%}.beneath>i{position:absolute;transform:translate(-50%,-50%)}.pud svg,.beneath svg{display:block;width:100%;height:auto;overflow:visible}
.beneath{position:absolute;inset:0;z-index:0;pointer-events:none}.beneath .pool,.beneath .murk,.beneath .suds{position:absolute;left:-17%;width:134%;bottom:-25%}.murk,.suds{transition:opacity .4s}.suds{opacity:0}
.beneath .fo{transform:translate(-50%,-50%) scale(0);transition:transform .4s cubic-bezier(.3,1.5,.5,1),opacity .4s}.fo b{display:block}.beneath .muck{transform:none;background:#7a5233;width:12px;height:19px}

/* the first choice */
.gate-v{position:relative;isolation:isolate;height:100%;display:flex;flex-direction:column;gap:12px;padding:calc(12px + var(--st)) calc(12px + var(--sr)) calc(14px + var(--sb)) calc(12px + var(--sl));background:linear-gradient(#8fdcf0,#fff1cf);color:#21382f}
:host(.night) .gate-v{background:linear-gradient(#16204a,#4f4384);color:#fff}
.gate-v header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:9px}.gate-v .tools{position:static}.gate-v .count,.gate-v .tool{color:var(--ink)}
.gate-v h2{order:3;flex:1 0 100%;text-align:center;font-size:30px;font-weight:700;line-height:1.05}
.doors{flex:1;min-height:0;display:grid;grid-template-rows:repeat(2,minmax(0,1fr));gap:16px}
.door{position:relative;display:block;min-width:0;border-radius:34px;overflow:hidden;isolation:isolate;container-type:size;background:linear-gradient(var(--sky1),var(--sky2) 42%);box-shadow:0 7px 0 rgba(20,50,30,.3);transition:transform .08s,box-shadow .08s}
.door:active{transform:translateY(4px);box-shadow:0 3px 0 rgba(20,50,30,.3)}.door:after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 7px #fffdf5;z-index:5;pointer-events:none}
.crowd,.extra{position:absolute;inset:0;--c:min(100cqw,118cqh)}
.crowd .sp{position:absolute;bottom:7cqh;left:50%;width:calc(var(--c)*.34);margin-left:calc(var(--c)*-.17);z-index:2}.crowd .sp1,.crowd .sp2{width:calc(var(--c)*.27);bottom:12cqh;z-index:1}.crowd .sp1{margin-left:calc(var(--c)*.175)}.crowd .sp2{margin-left:calc(var(--c)*-.455)}
.crowd .bb{position:absolute;right:-17%;top:-38%;width:41%;aspect-ratio:1;border-radius:30%;background:#fff;display:grid;place-items:center;box-shadow:0 3px 0 rgba(20,50,30,.2)}.crowd .sp1 .bb{right:-9%}.crowd .bb svg{width:76%;height:76%}.sp:has(.figure) .bb.bb{width:36%;height:auto;right:-12%;top:-27%}.crowd .bb.ok{color:#ee4058}.crowd .bb.ok svg{width:66%;height:66%}
.sign{position:absolute;left:50%;top:max(16px,5cqh);transform:translateX(-50%);z-index:3;background:#fffdf5;color:#21382f;border-radius:99px;padding:.32em 1.15em .42em;font-size:clamp(21px,min(6.4cqw,8.4cqh),62px);line-height:1.05;text-align:center;white-space:nowrap;box-shadow:0 .1em 0 rgba(20,50,30,.22)}
.sign b{display:block;font-weight:700}.sign small{display:block;font-size:.5em;font-weight:600;color:#587065}
.extra .nx{position:absolute;z-index:3;right:max(14px,4cqw);top:max(16px,5cqh);width:calc(var(--c)*.13)}.extra .gi{right:auto;left:max(14px,4cqw)}.nx svg{width:100%;height:auto;overflow:visible}
.tojobs{align-self:center;min-width:min(320px,100%);flex:none}.tojobs small{font-size:.8em;font-weight:500;opacity:.8}.tojobs .st{font-size:1.25em}

/* the two doors on the page */
/* on the page itself, the ones with a picture are in front of the confetti */
.w :is(.sanc,.bout,.atile):has(.photo){position:relative;z-index:10}
.sanc.shore{background:linear-gradient(var(--sky1),var(--sky2) 60%);box-shadow:0 5px 0 var(--sea2)}.sanc.shore:active{box-shadow:0 2px 0 var(--sea2)}
.sanc .nx{position:absolute;left:13px;bottom:8px;width:34px}.sanc:has(>.nx) .sp2,.both .sanc.sanc .sp2{display:none}
.both .sanc .sp0{width:58px;right:15px;bottom:6px}.both .sanc .sp1{display:none}.both .sanc .sn{font-size:18px;left:8px;top:8px;padding:3px 11px 4px}
.play.both{grid-template-columns:repeat(2,minmax(0,1fr))}.both .bout.bout{grid-column:1/-1;flex-direction:row;align-items:flex-end;justify-content:space-between;height:80px;padding:0 16px}
.both .bout.bout .b0{display:block;width:78px}.both .bout.bout .b1{position:static;width:78px;margin:0 0 -3px}.both .bout.bout .bw{align-self:center}.both .bout.bout b{font-size:25px}
.bout .b1.who{transform:none;align-self:center;font-size:46px;font-weight:700;line-height:1;opacity:.45;text-align:center}
.zoo.both .shelf{display:none}

/* the ways out of the land */
.hud[hidden],.dock [hidden]{display:none}
.dock{right:calc(12px + var(--sr));bottom:calc(12px + var(--sb));display:flex;gap:8px}
.dock button{position:relative;width:62px;height:62px;border-radius:20px;background:var(--card);color:var(--ink);box-shadow:0 4px 0 rgba(20,50,30,.2);display:grid;place-items:center;transition:transform .08s,box-shadow .08s}.dock button:active{transform:translateY(3px);box-shadow:0 1px 0 rgba(20,50,30,.2)}
.dock .ic{width:32px;height:32px}.dock .cup{width:40px}.dock .tofight{background:linear-gradient(#ffd75e,#ffb62e);box-shadow:0 4px 0 #d08c00}
.dock .across{width:92px;overflow:hidden;isolation:isolate;background:linear-gradient(var(--sky1),var(--sky2) 60%)}.across .sl{position:absolute;inset:0;width:100%;height:100%;z-index:-1}.across i{width:36px;height:36px;border-radius:50%;background:var(--card);color:var(--ink);display:grid;place-items:center;box-shadow:0 2px 0 rgba(20,50,30,.25)}.across i .ic{width:23px;height:23px}
.placing .dock{display:none}
.land-v:has(.dock>button) .tell{bottom:calc(88px + var(--sb))}

/* close up, with a picture, which is never shown much larger than it is */
.haven,.arena{--px:475px}@media (min-resolution:1.5dppx) and (min-width:760px){.haven,.arena{--px:400px}}
.care-v.card .big{--w:min(var(--px),68cqw,66cqh);bottom:calc(var(--w)*.27)}.care-v.card.op-teeth .big{--w:min(40cqw,28cqh);bottom:2cqh}
.bowl{position:absolute;left:50%;top:101%;width:46%;margin-left:-23%;z-index:2}.dish{width:100%;height:auto;overflow:visible}

/* battles, with pictures */
.modes.which{align-self:stretch}.modes.which button{height:42px}
.fr.card.foe .face,.fr.card.foe.flys .face{transform:none}
.guest .fr.card{--w:min(var(--px),50cqw,62cqh);bottom:7cqh}
.stage .fr.me.card{--w:min(50cqw,43cqh);left:1cqw}.stage .fr.foe.card{--w:min(43cqw,36cqh);right:1cqw}
.cards .pal{padding-top:15px}
.behind{position:absolute;inset:0;pointer-events:none}
.ring.cards .shout{left:28%;top:33%;font-size:clamp(28px,calc(var(--u)*10),104px)}
.pickv:has(.which) .send{max-height:64%}
.medals.lots{display:grid;grid-template-columns:repeat(9,minmax(0,26px));justify-content:start;align-items:center;justify-items:center;gap:4px;width:100%}.lots .md{width:100%;height:auto;aspect-ratio:1;box-shadow:inset 0 0 0 2px var(--edge)}.lots .md.on{box-shadow:inset 0 0 0 2px rgba(255,255,255,.65),0 2px 0 rgba(20,50,30,.25)}.lots .md .ki{width:62%;height:62%}.lots .cups{width:100%;transform:scale(1.15)}
@media (max-width:899px) and (max-height:900px){.found .pane{height:196px}}
.found .ah{align-items:center}.found .ah .rzp{width:30px;flex:none}.found .ah .ph{color:#21382f;flex:none}.found .ah em{margin-left:auto}

/* three to turn over */
.three{display:grid;gap:12px;margin:14px auto 0;width:min(100%,430px)}
.tcard{position:relative;display:block;width:100%;border-radius:24px;padding:6px;background:var(--k);color:#21382f;box-shadow:0 5px 0 rgba(0,0,0,.28)}.tcard.r3.up{box-shadow:0 0 0 4px #cfdcff,0 6px 0 rgba(0,0,0,.28)}.tcard.r4.up{box-shadow:0 0 0 5px #ffd353,0 7px 0 rgba(0,0,0,.28)}
.tf{display:grid;grid-template-columns:minmax(0,42%) minmax(0,1fr);align-items:center;gap:12px;background:#fffdf5;border-radius:19px;padding:9px 12px 9px 9px;height:min(172px,21dvh)}.tf .tp{display:block;height:100%;min-height:0;border-radius:14px;padding:4px;background:radial-gradient(circle at 50% 44%,color-mix(in srgb,var(--k) 12%,#fff),color-mix(in srgb,var(--k) 58%,#fff) 74%)}
.tt{display:grid;gap:7px;justify-items:start;text-align:left}.tt b{font-size:24px;font-weight:700;line-height:1.05}.tt small{font-size:16px;font-weight:600;color:#5b7265}
.tcover{position:absolute;inset:0;border-radius:24px;display:grid;place-items:center;background:repeating-linear-gradient(125deg,rgba(255,255,255,.1) 0 14px,transparent 14px 34px),linear-gradient(150deg,var(--f),var(--f2));box-shadow:inset 0 0 0 6px rgba(255,255,255,.5)}.tcover .st{font-size:76px}
.unpack .tray{min-height:60px}

@media (max-aspect-ratio:1/1) and (max-height:760px){.care-v.card.op-teeth .big{--w:min(30cqw,19cqh);bottom:2cqh}}
@media (max-aspect-ratio:1/1){.land-v:has(.dock>button):not(.placing):not(:has(.first:not([hidden]))) .tell{top:calc(231px + var(--st));bottom:auto}.ring.cards .duo .shout,.ring.cards.duo .shout{top:27%}}
@media (max-aspect-ratio:1/1) and (max-height:680px){.tf{height:16.5dvh}.unpack .tray{margin-top:12px}}
@media (min-width:640px),(min-aspect-ratio:1/1) and (min-width:500px){
  .three{grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:18px;width:min(100%,calc(var(--n)*250px))}.tf{grid-template-columns:minmax(0,1fr);height:auto;padding:12px 10px 14px;gap:10px}.tf .tp{height:auto;aspect-ratio:1}.tt{justify-items:center;text-align:center}.tt b{font-size:25px}.tcover .st{font-size:104px}
  .unpack .tray.row3{grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);width:min(620px,100%)}
}
@media (min-width:1100px) and (min-height:760px){dialog.packs{width:min(1160px,calc(100vw - 16px))}.packs .packbox{width:300px}.packs .say{font-size:36px}.three{gap:26px;width:min(100%,calc(var(--n)*350px))}.tf{padding:16px 14px 20px;gap:14px}.tt{gap:9px}.tt b{font-size:33px}.tt small{font-size:20px}.tt .rar{font-size:18px;padding:4px 14px}.tcover .st{font-size:140px}.packs .chip,.packs .btn{font-size:24px;min-height:70px;padding-left:28px;padding-right:28px}}
@media (min-aspect-ratio:1/1){
  .gate-v{gap:calc(var(--u)*1.1);padding:calc(var(--u)*1.1 + var(--st)) calc(var(--u)*1.6 + var(--sr)) calc(var(--u)*1.5 + var(--sb)) calc(var(--u)*1.6 + var(--sl))}
  .gate-v header{display:grid;grid-template-columns:1fr auto 1fr}.gate-v h2{order:0;font-size:max(25px,calc(var(--u)*3.3))}.gate-v .count{justify-self:start}.gate-v .tools{justify-self:end}
  .doors{grid-template-rows:none;grid-template-columns:repeat(2,minmax(0,1fr));gap:calc(var(--u)*1.7)}.door{border-radius:calc(var(--u)*2.6)}.door:after{box-shadow:inset 0 0 0 max(6px,calc(var(--u)*.55)) #fffdf5}
  .tojobs{min-width:calc(var(--u)*21);min-height:max(46px,calc(var(--u)*3.7));font-size:max(18px,calc(var(--u)*1.6))}
  .dock{gap:max(8px,calc(var(--u)*.8))}.dock button{width:max(56px,calc(var(--u)*4.9));height:max(56px,calc(var(--u)*4.9));border-radius:max(18px,calc(var(--u)*1.4))}.dock .ic{width:54%;height:54%}.dock .cup{width:64%}.dock .across{width:max(84px,calc(var(--u)*7.6))}.across i{width:max(32px,calc(var(--u)*2.9));height:max(32px,calc(var(--u)*2.9))}.dock .across i .ic{width:64%;height:64%}
  .land-v:has(.dock>button) .tell{bottom:calc(max(14px,var(--u)*1) + var(--sb));max-width:calc(100% - 2*max(270px,var(--u)*24))}
  .care-v.card .big{--w:min(var(--px),38cqw,74cqh);bottom:max(calc(var(--w)*.26),15cqh)}.care-v.card.op-teeth .big{--w:min(var(--px),25cqw,52cqh);bottom:5cqh}
  .guest .fr.card{--w:min(var(--px),66cqw,52cqh);right:15cqw;bottom:16cqh}
  .stage .fr.me.card{--w:min(var(--px),27cqw,64cqh);left:15.5cqw}.stage .fr.foe.card{--w:min(var(--px),27cqw,64cqh);right:15.5cqw}
  .ring.cards .shout{left:50%;top:11.5%;font-size:clamp(30px,calc(var(--u)*6.4),140px)}.pickv:has(.which) .send{max-height:100%}
  .modes.which{align-self:center}.modes.which button{height:max(38px,calc(var(--u)*2.5))}
  .medals.lots{grid-template-columns:repeat(9,max(24px,calc(var(--u)*1.75)))}
}
@media (min-aspect-ratio:1/1) and (max-height:480px){
  .three{width:min(100%,560px);gap:12px;margin-top:8px}.tf{padding:8px 7px 9px;gap:5px}.tf .tp{aspect-ratio:auto;height:31vh}.tt{gap:3px}.tt b{font-size:18px}.tt small{display:none}.unpack .tray{margin-top:10px;min-height:46px}.unpack .tray .btn{min-height:44px}
  .land-v:has(.dock>button) .tell{max-width:calc(100% - 24px);bottom:calc(6px + var(--sb));font-size:15px;padding:4px 16px}
  .hud.purse{top:calc(62px + var(--st))}.land-v:has(.dock>button) .asks{gap:9px}.land-v:has(.dock>button) .ask{width:50px;height:50px}
  .dock{flex-direction:column;top:calc(68px + var(--st));bottom:auto}.dock.dock button{width:50px;height:50px;border-radius:17px}.dock .across i{width:30px;height:30px}
  .send .medals.lots{display:none}
  .stage .fr.me.card{--w:min(25cqw,58cqh);left:20.5cqw}.stage .fr.foe.card{--w:min(25cqw,58cqh);right:21cqw}
  .gate-v h2{font-size:22px}.care-v.card .big{--w:min(38cqw,66cqh);bottom:19cqh}.care-v.card.op-teeth .big{bottom:9cqh}
  .care-v.card:not(.op-teeth) .tell{left:calc(12px + var(--sl));top:calc(68px + var(--st));bottom:auto;transform:none;max-width:calc(50% - 46cqh - 22px);min-width:112px;padding:7px 14px;border-radius:18px;font-size:15px;line-height:1.2;text-align:left}
}
@media (min-aspect-ratio:1/1) and (max-height:480px) and (max-width:640px){.land-v:has(.dock>button) .asks{left:auto;right:calc(122px + var(--sr));transform:none}}
/* small phones: a shorter card with its buttons two by two, and smaller frames where two people play */
@media (max-aspect-ratio:1/1) and (max-height:760px){.found .pane{height:124px}.tray.duo{grid-template-columns:1fr 1fr;margin-top:10px}.tray.duo .btn.btn{grid-column:auto;min-height:48px;padding:6px 8px;font-size:16px}
  .stage .fr.me.card{--w:min(45cqw,36cqh)}.stage .fr.foe.card{--w:min(38cqw,30cqh)}.duo .stage .fr.me.card{--w:min(42cqw,32cqh)}.duo .stage .fr.foe.card{--w:min(36cqw,28cqh)}}
@media (max-width:359px){.duo .bts{display:none}}
@media (min-aspect-ratio:1/1) and (max-height:480px){.side-by:has(.tray.duo){display:grid;grid-template-columns:auto minmax(0,250px);gap:16px;justify-content:center;align-items:start}.side-by .tray.duo{margin:0;position:sticky;top:12px;grid-template-columns:1fr}.tray.duo .btn.btn{grid-column:auto;min-height:48px;padding:6px 10px;font-size:17px}}
@media (min-aspect-ratio:1/1) and (max-height:480px) and (max-width:700px){.duo .decks{gap:10px}.duo .deck{gap:6px}.duo .mv.mv{grid-template-columns:auto;justify-items:center;padding:4px 2px}.duo .mv>.vi,.duo .mv>.ki,.duo .mv.sp>.ki{width:24px;height:24px}.duo .pw svg{width:11px;height:11px}.tf .tp{height:25vh}}
@container (min-width:940px){.play.both{grid-template-columns:repeat(2,minmax(0,1fr)) 128px;max-width:none}.both .bout.bout{grid-column:auto;height:106px;flex-direction:column;align-items:center;justify-content:flex-start;padding:12px 4px 0}.both .bout.bout .b0{display:none}.both .bout.bout .b1{position:absolute;bottom:0;left:50%;margin:0 0 0 -35px;width:70px}.both .bout.bout .bw{align-self:auto}.both .bout.bout b{font-size:21px}.both .bout.bout .b1.who{bottom:6px;font-size:40px}}
@container (min-width:1560px){
  .zoo.zoo.both{display:grid;grid-template-columns:repeat(2,minmax(0,1fr)) 190px;gap:20px}.zoo.zoo.both:has(>.bout[hidden]){grid-template-columns:repeat(2,minmax(0,1fr))}
  .zoo .sanc .nx{width:58px;left:22px;bottom:12px}.zoo.both .sanc .sp0{width:100px;right:28px;bottom:8px}.zoo.both .sanc .sp1{display:block;width:84px;right:152px;bottom:20px}.zoo.both .sanc .sn{font-size:28px;left:16px;top:14px;padding:6px 18px 8px}
  .zoo.both .bout.bout{height:auto;padding:15px 4px 0}.zoo.both .bout.bout .b1{width:104px;margin-left:-52px}.zoo.both .bout.bout b{font-size:26px}.zoo.both .bout.bout .b1.who{font-size:64px;bottom:12px}
}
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
    cfg.battles_free = Math.max(0, int(c.battles_free, 1));
    cfg.battles_per_job = Math.max(0, int(c.battles_per_job, 1));
    cfg.gift_every = Math.min(12, Math.max(1, int(c.gift_every, 6)));
    // An album is a setting of its own: {list: where its cards are listed, size: cards in a pack, first: stars for the very first pack, every: for each one after}.
    if (c.album && c.album.list) { const size = Math.min(5, Math.max(1, int(c.album.size, 3))); cfg.album = { ...c.album, size, first: Math.max(1, int(c.album.first, 15)), every: Math.max(1, int(c.album.every, 20 * size)) }; } else delete cfg.album;
    if (this.st) this.st.stop();
    this.cfg = cfg; clips.from(c.sounds);
    this.st = new Store(cfg, (k, before) => this.changed(k, before));
    this.busy = {};
    this.mine = new Set();
    this.hold = this.near = null;
    // Whatever was open belongs to the old settings.
    [...(this.stack || [])].reverse().forEach((d) => d.close()); this.gate = this.hv = this.arena = this.vault = this.bookOf = this.packing = this.shop = null;
    this.build(); this.loadAlbum();
    if (this.h) this.st.hass = this.h;
    if (this.isConnected) this.st.start();
  }
  set hass(h) { this.h = h; if (this.st) this.st.hass = h; }
  get hass() { return this.h; }

  connectedCallback() {
    loadFont();
    if (this.st) this.st.start();
    // A fresh visit starts with the choice between the two sanctuaries. Home Assistant can take the page out and put it back in a blink, which isn't one.
    if (!this.left || Date.now() - this.left > 3000) { this.fresh = true; this.born = Date.now(); if (this.cfg && this.cfg.album) setTimeout(() => this.changed(), 1250); }
    this.touched = Date.now(); if (!navigator.userActivation || navigator.userActivation.hasBeenActive) sound.touched = this.touched;
    this.ticker = setInterval(() => this.idle(), 6500);
    this.fit = () => { const y = this.getBoundingClientRect().top + window.scrollY; this.style.setProperty("--full", `calc(100vh - ${Math.max(0, Math.round(y))}px)`); };
    requestAnimationFrame(this.fit);
    this.away = () => { if (document.hidden) sound.rest(); }; document.addEventListener("visibilitychange", this.away);
    this.changed();
  }
  disconnectedCallback() {
    this.left = Date.now(); clearInterval(this.ticker); document.removeEventListener("visibilitychange", this.away); sound.rest();
    if (this.st) this.st.stop();
    [...(this.stack || [])].forEach((d) => d.close());
  }

  build() {
    this.root = this.shadowRoot || this.attachShadow({ mode: "open" });
    this.stack = [];
    const n = esc(this.cfg.child);
    const doors = `<button class="sanc" data-a="into:animals" data-k="animals" hidden></button><button class="sanc shore" data-a="into:album" data-k="album" hidden></button>`;
    this.root.innerHTML = `<style>${STYLE}${STARS_STYLE}${BATTLE_STYLE}${HAVEN_STYLE}${ALBUM_STYLE}${WORLDS_STYLE}${ACTS_STYLE}</style>
    <div class="w">
      <section class="hero" aria-label="${n}'s stars">${SCENE()}${EDGE}
        <div class="crew"></div><div class="nest"></div><div class="gifts"></div>
        <div class="bubble" role="status"></div>
        ${purse("bank")}
        <div class="tools">
          <button class="tool wide" data-a="book" aria-label="My animals">${ic("book")}<span>My animals</span></button>
          <button class="tool mute" data-a="mute" aria-label="Sound on or off"></button>
          ${this.cfg.home ? `<button class="tool" data-a="home" aria-label="Back to the house">${ic("home")}</button>` : ""}
          <button class="tool" data-a="grownups" aria-label="Grown-ups">${ic("lock")}<i class="badge" hidden></i></button>
        </div>
      </section>
      <div class="main" data-tab="jobs">
        <button class="goal under" data-a="goal"></button>
        <div class="play under" hidden>${doors}<button class="bout" data-a="battle" hidden></button><button class="atile" data-a="tile" hidden></button></div>
        <div class="tabs" role="tablist"></div>
        <div class="left"><div class="jobs"></div><div class="zoo">${doors}<section class="shelf"></section><button class="atile" data-a="tile" hidden></button><button class="bout" data-a="battle" hidden></button></div></div>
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
      this.root.addEventListener("error", (e) => { if (e.target.tagName === "IMG" && e.target.parentNode) this.noPicture(e.target); }, true);
      this.root.addEventListener("load", (e) => { if (e.target.tagName === "IMG" && e.target.parentNode) e.target.parentNode.classList.add("here"); }, true);
      this.root.addEventListener("pointerdown", () => { this.fresh = false; this.touched = sound.touched = Date.now(); sound.ctx(); }, { passive: true });
      // Enter, or Done on a screen keyboard, means "finished typing": on to the button the box belongs to.
      // The short wait is for the wall panel's own keyboard, which holds on to a box it has just typed in.
      this.root.addEventListener("keydown", (e) => {
        sound.touched = Date.now();
        if (e.key !== "Enter" || e.isComposing || e.target.tagName !== "INPUT") return;
        e.preventDefault(); const go = e.target.closest(".tray,.gu").querySelector(".btn.go"); setTimeout(() => go.focus(), 420);
      });
    }
  }
  // A picture that won't come at one size may come at the other. If neither does, the token that is behind it shows.
  noPicture(i) { const o = i.dataset.other; if (o) { delete i.dataset.other; i.src = o; } else i.parentNode.classList.add("gone"); }
  // Still waiting for the album's list, or for what has been found of it.
  get albumComing() { const st = this.st; return !!this.cfg.album && (this.al === undefined || !!(this.al && !st.got.album && st.h.states[st.id.album])); }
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
    if (!st.ready || (this.albumComing && Date.now() - this.born < 1200)) return; // an album is only a moment behind, and it decides what is on the page
    this.drawCrew(); this.drawNest(); this.drawBubble(); this.drawJobs(); this.drawShelf(); this.drawBout(); this.drawTile(); this.drawSanc(); this.drawSide(); this.drawHaven();
    if (this.fresh && st.two) { this.fresh = false; if (!this.top()) this.openGate(); }
    this.drawGate(); this.drawCount(); this.drawGoal(); this.drawSwaps(); // the purse last, because it is on all of them
    const n = st.waiting.length, b = this.$(".badge"); b.hidden = !n; b.textContent = n || "";
    this.put(".mute", ic(sound.off ? "mute" : "sound"));
    if (this.vault) this.drawVault();
  }
  setup() {
    const w = this.$(".w");
    this.put(w, `<div class="setup"><h2>Nearly there</h2><p>This page keeps ${esc(this.cfg.child)}'s stars in Home Assistant, and these are missing:</p><p>${this.st.missing.map((e) => `<code>${esc(e)}</code>`).join("<br>")}</p></div>`);
    this.unbuilt = true;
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
    if (this.hold != null) return; // stars are on their way
    const t = this.st.thing("egg"), e = t.egg, r = RARITY[e.next.a.r], fancy = e.next.look || e.next.a.r > 1, hot = t.can && (t.aim || e.n === 1);
    this.put(".nest", `${fancy ? `<span class="hint" style="background:${e.next.look ? "#d98a00" : r.c}">${gems(e.next.a.r)} ${e.next.look ? LOOKS[e.next.look].n.trim() : r.n} egg</span>` : ""}
      <button data-a="spend:egg" aria-label="An egg, ${plural(t.stars, "star")}"><span class="egg">${t.pic}</span>${NEST}
      <span class="left${hot ? " hot" : ""}">${hot ? "Tap me!" : t.aim ? `${t.left} ${STAR} to go` : `${t.stars} ${STAR}`}</span></button>`);
    const p = this.st.presents;
    this.put(".gifts", p.length ? `<button class="gift" data-a="present" aria-label="A present for you">${GIFT}${p.length > 1 ? `<span class="more">${p.length}</span>` : ""}</button>` : "");
  }
  // What the animal at the front has to say.
  drawBubble() {
    const st = this.st, name = this.cfg.child, jobs = st.jobsToday(), left = jobs.filter((j) => !j.log).length, g = st.goal, egg = st.thing("egg"), hr = new Date().getHours();
    let t = this.line;
    if (!t) {
      if (st.presents.length) t = "Look, a present for you!";
      else if (g && g.can && this.hold == null) t = `You have enough for ${g.an}! Tap to swap.`;
      else if (!st.animals.length) t = egg.can ? "You have enough stars for your first egg. Tap it!" : `Hello ${name}! Jobs give you stars, and ${egg.stars} stars bring your first egg.`;
      else if (jobs.length && !left) t = st.waiting.some((l) => l.state === "wait") ? "All done! Now find a grown-up." : `Every job done today. Well done, ${name}!`;
      else t = `${hr < 12 ? "Good morning" : hr < 17 ? "Hello" : "Good evening"}, ${name}! ${left ? plural(left, "job") + " to go." : ""}`;
    }
    const b = this.$(".bubble"); if (b.textContent !== t) { b.textContent = t; pop(b); }
  }
  // A line about what has just happened, wherever the child is looking.
  remark(text, ms = 7000) {
    if (this.hv && this.top() === this.hv.d) return this.note(text); if (this.top()) return this.toast(text);
    this.line = text; this.drawBubble();
    clearTimeout(this.lineEnd); this.lineEnd = setTimeout(() => { this.line = null; this.changed(); }, ms);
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
    this.put(".tabs", `<button role="tab" data-a="tab:jobs" aria-selected="${tab === "jobs"}">Jobs</button><button role="tab" data-a="tab:rewards" aria-selected="${tab === "rewards"}">Star shop${this.st.tickets.length ? `<i class="dot"></i>` : ""}</button>`);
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
    const st = this.st;
    this.put(".tix", st.tickets.map((t) => `<button class="tick" data-a="ticket:${esc(t.uid)}"><span class="em">${esc(t.icon)}</span><span>${esc(t.name)}<small>Your ticket. Tap to use it</small></span></button>`).join(""));
    const w = st.week(), top = Math.max(6, ...w.map((d) => d.n)), sum = w.reduce((n, d) => n + d.n, 0);
    this.put(".week", `<h3>My week<span>${sum} ${STAR}</span></h3><div class="days">${w.map((d) => `<div class="${d.today ? "t" : ""}"><b>${d.n || ""}</b><i style="height:${Math.round(d.n / top * 46) + 4}px"></i>${d.today ? "Today" : d.day}</div>`).join("")}</div>`);
  }

  // ---------- little helpers ----------
  // Where stars, hearts and confetti fly: over everything, or behind everything if there are pictures of cards, because nothing is
  // ever on one of those. A view with a background has a layer of its own for that, in front of the background.
  layer() { const d = this.top(); return d ? d.querySelector(".fx:not(.aback)") : this.sky; }
  under() { const d = this.top(); return d && d.querySelector(".photo") ? d.querySelector(".cards .behind,.fx.aback") : this.layer(); }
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
    d.innerHTML = `<div class="body" tabindex="-1" autofocus style="outline:0">${html}</div>${UNDER}<div class="fx"></div>`;
    this.root.append(d); this.stack.push(d);
    d.addEventListener("close", () => { this.stack = this.stack.filter((x) => x !== d); if (this.touring && d.contains(this.touring.el)) this.touring = null; d.remove(); if (closed) closed(); });
    d.addEventListener("click", (e) => { if (e.target === d) this.do_close(); });
    d.showModal(); if (cls.startsWith("arena")) move(d.firstChild, [{ opacity: 0 }, { opacity: 1 }], 240); else pop(d.firstChild);
    return d;
  }
  top() { return this.stack.filter((d) => d.open).pop(); } // a dialog leaves the stack a moment after it closes
  do_close() { const d = this.top(); if (d) d.close(); }

  // The counter that stars fly to: the one on the view that is open.
  purse() { for (const d of [...this.stack].reverse()) { const e = d.open && d.querySelector(".count .st"); if (e) return e; } return this.$(".count .st"); }
  // Stars fly to the counter, which counts up as they land.
  async payout(from, n) {
    const start = this.hold != null ? this.hold : this.shown || 0;
    this.hold = start;
    const el = this.purse();
    await flyStars(this.under(), from || spot(this.$(".main")), spot(el), n, (i, k) => {
      this.hold = start + Math.round(n * (i + 1) / k); this.drawCount(); hop(el, 7);
      if (i + 1 >= k) { this.hold = null; this.changed(); }
    });
  }
  party(big) {
    const L = this.under(), o = L.getBoundingClientRect(), r = (this.top() || L).getBoundingClientRect();
    burst(L, r.left + r.width * .5 - o.left, r.top + r.height * .42 - o.top, big ? 44 : 26, big ? 1.5 : 1);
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
    setTimeout(() => { sound.rare(); this.party(true); this.remark(`You did every single job today. Well done, ${this.cfg.child}!`, 9000); }, 700);
  }
  idle() {
    this.changed(); // moves on to the new day after midnight, and to the evening group
    if (this.top() && !this.vault && Date.now() - this.touched > 3e5) return [...this.stack].forEach((d) => d.close()); // left open and forgotten
    if (this.hold != null && !this.top()) { if (this.stuck) this.hold = null; this.stuck = !this.stuck; } else this.stuck = false; // a count that never landed
    // Now and then somebody in the land hops, and sometimes it calls out, not very loud.
    if (this.hv && this.hv.view === "land" && this.top() === this.hv.d && !document.hidden && Date.now() - this.touched < 12e4) { const l = this.hv.el.querySelectorAll(".pet:not(.zzz)"), e = l[Math.floor(Math.random() * l.length)], a = e && this.hv.side.list.find((x) => "pet:" + x.uid === e.dataset.a); if (a) { hop(e.querySelector(".an"), 9); if (Math.random() < .4) cry(a, 1, .4); } }
    if (document.hidden || this.top() || Date.now() - this.touched > 12e4 || this.$(".crew.asleep")) return;
    const all = [...this.root.querySelectorAll(".crew .an")], hot = this.$(".nest .hot");
    if (hot && Math.random() < .6) return wobble(this.$(".nest .egg"));
    if (all.length) hop(all[Math.floor(Math.random() * all.length)], 10);
  }

  // ---------- taps ----------
  do_mute() { sound.off = !sound.off; memo.set("mute", sound.off ? "1" : "0"); if (sound.off) sound.rest(); else sound.star(3); this.draw(); }
  do_home() { go(this.cfg.home); }
  do_tab(t) { this.$(".main").dataset.tab = t; sound.tap(); this.drawJobs(); }
  do_hello(uid, el) {
    const a = this.st.animals.find((x) => x.uid === uid); if (!a) return;
    const s = BY[a.id], i = this.chat = (this.chat || 0) + 1;
    el.classList.add("awake"); setTimeout(() => el.classList.remove("awake"), 5000);
    cry(a); hop(el.querySelector(".an"), 30);
    this.remark([`I'm ${a.name}! ${s.f}`, `What's ${a.name} best at? ${s.good}`, `${a.name} says hello, ${this.cfg.child}!`][(i - 1) % 3]);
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
  async do_job(uid, el) {
    const j = this.st.jobsToday().find((x) => x.uid === uid); if (!j || this.busy[uid]) return;
    if (j.log && j.log.state === "wait") { sound.tap(); return this.openWaiting(j.log); }
    if (j.log) { sound.tap(); hop(el.querySelector(".stamp svg"), 8); return this.toast("That one is done for today!"); }
    this.busy[uid] = true;
    sound.stamp();
    const from = spot(el.querySelector(".pay")), start = this.hold;
    this.hold = this.hold != null ? this.hold : this.st.spare;
    const r = await this.st.ask("claim", { id: uid });
    delete this.busy[uid];
    if (!r.ok) { this.hold = start; this.draw(); sound.no(); shake(this.$(`.job[data-a="job:${CSS.escape(uid)}"]`)); return this.toast(r.message); }
    if (r.state === "wait") { this.hold = start; this.draw(); return this.toast("Great! Now ask a grown-up.", r.key); }
    this.toast(["Well done!", "Star work!", "You did it!", "Brilliant!"][Math.floor(Math.random() * 4)], r.key);
    const lead = this.$(".crew .p0 .an"); if (lead) hop(lead, 30);
    await this.payout(from, j.stars); this.wholeDay();
  }
  async do_undo(key) {
    if (this.toastEl) this.toastEl.remove();
    const l = this.st.log.find((x) => x.key === key); if (l) this.mine.add(l.uid);
    const r = await this.st.ask("fix", { id: key }); sound.tap(); this.toast(r.ok ? "Taken back" : r.message);
  }
  do_ticket(uid) { const l = this.st.log.find((x) => x.uid === uid); if (l) { sound.tap(); this.openTicket(l); } }
  do_present() { const l = this.st.presents[0]; if (l) this.openPresent(l); }
  do_book() { sound.tap(); this.openBook(); }
}

// ---------- where the stars go ----------
// A star is used once, so it is always the child who says what it goes to. One count and one thing that is being saved for
// are on every view: together they are the purse. The star shop has everything that stars can be swapped for side by side,
// an egg, a pack for the album and the rewards. A swap shows its price as rows of stars and asks first. Then the stars can
// be seen to go, and only after that does the egg crack or the pack tear.
const purse = (cls = "") => `<div class="purse ${cls}"><button class="count" data-a="count"></button><button class="goal" data-a="goal"></button></div>`;
// The price as places for stars, ten in a row: gold for each one the child has. A very long one is a bar.
const chart = (n, have) => {
  const label = `role="img" aria-label="${Math.min(have, n)} of ${plural(n, "star")}"`; if (n > 100) return `<div class="bar long" ${label}><i style="transform:scaleX(${Math.min(1, have / n).toFixed(3)})"></i></div>`;
  return `<div class="chart${n > 60 ? " tiny" : n > 20 ? " many" : ""}" style="--n:${Math.min(n, n > 60 ? 20 : 10)}" ${label}>${Array.from({ length: n }, (_, i) => `<i${i < have ? ` class="on"` : ""}>${STAR}</i>`).join("")}</div>`;
};

Object.assign(Page.prototype, {
  // ---------- the purse ----------
  drawCount() {
    const v = this.hold != null ? this.hold : this.st.spare; this.shown = v;
    this.root.querySelectorAll(".count").forEach((c) => { if (c.dataset.a) c.setAttribute("aria-label", `${plural(v, "star")}. Where shall they go?`); if (!c.firstChild) c.innerHTML = STAR + "<b></b>"; c.lastChild.textContent = v; });
  },
  drawGoal() {
    if (this.hold != null) return; // stars are on their way
    const g = this.st.goal, hot = !!(g && g.can), was = this.near; this.near = g && { key: g.key, can: g.can };
    const html = g ? `<span class="gp">${g.pic}</span><span class="gt"><b>${esc(g.name)}</b>${hot || g.asked ? "" : `<span class="bar"><i style="transform:scaleX(${g.part.toFixed(3)})"></i></span>`}<small>${g.asked ? "Now ask a grown-up" : hot ? `<span class="lg">You have enough! Tap to swap</span><span class="sm">Swap!</span>` : `${g.left} ${STAR} to go`}</small></span>`
      : `<span class="gp">${ic("flag")}</span><span class="gt"><b>What are you saving for?</b><small><span class="lg">Tap to choose</span><span class="sm">Choose!</span></small></span>`;
    this.root.querySelectorAll(".goal").forEach((e) => { e.classList.toggle("hot", hot); e.setAttribute("aria-label", g ? `Saving for ${g.an}. ${hot ? "You have enough" : `${plural(g.left, "more star")} to go`}` : "Choose what to save for"); this.put(e, html); });
    if (g && hot && was && was.key === g.key && !was.can) setTimeout(() => this.reached(g.key), 500);
  },
  // There are enough stars for the thing that was being saved for.
  reached(key) {
    const g = this.st.goal; if (!g || g.key !== key || !g.can || this.vault) return;
    sound.tada(); this.party(); this.root.querySelectorAll(".goal").forEach((e) => wobble(e, 4)); this.remark(`You have enough for ${g.an}! Tap to swap.`, 9000);
  },
  do_count(_, el) { sound.star(2); hop(el.querySelector(".st"), 12); this.openShop(); },
  do_goal() { const g = this.st.goal; sound.tap(); if (g) this.openThing(g.key); else this.openShop(); },
  do_shop() { sound.tap(); const d = this.top(); if (d && d.matches(".swapd")) d.close(); this.openShop(); }, // "something else" puts the first thing away
  do_spend(key) { sound.tap(); this.openThing(key); },

  // ---------- the star shop ----------
  // One thing in it. Only the one that is being saved for shows how far along it is, because the stars can only go to one.
  forStars(t, big) {
    const line = t.asked ? "Now ask a grown-up" : t.aim && !t.can ? `${this.st.spare} of ${t.stars} ${STAR}` : `${t.stars} ${STAR}`;
    return `<button class="rew${big ? " tall" : ""}${t.can ? " can" : ""}${t.aim ? " aim" : ""}" data-a="spend:${esc(t.key)}" aria-label="${esc(t.name)}, ${plural(t.stars, "star")}${t.aim ? ". You are saving up for this" : ""}"><span class="rp">${t.pic}</span><span class="rt"><b>${esc(t.name)}</b>${t.aim && !t.can && !t.asked ? `<span class="bar"><i style="transform:scaleX(${t.part.toFixed(3)})"></i></span>` : ""}<small>${line}</small></span>${t.can ? `<span class="tag">Swap</span>` : ""}${t.aim ? `<span class="fl">${ic("flag")}<span>Saving up</span></span>` : ""}</button>`;
  },
  // The one on the page.
  drawSwaps() {
    if (this.hold != null) return; const all = this.st.things;
    this.put(".shop", `<div class="awn"></div><header>Star shop<small>Each star can be used once. You choose!</small></header><div class="rews">${all.map((t) => this.forStars(t)).join("")}</div>${all.some((t) => t.kind === "reward") ? "" : `<div class="none">Grown-ups can add rewards behind the padlock.</div>`}`);
    this.drawShop();
  },
  // The same over any view, when the count of stars is tapped.
  openShop() {
    if (this.shop) return; const d = this.shop = this.dialog("", "sheet stars", () => { if (this.shop === d) this.shop = null; }); this.drawShop();
  },
  drawShop() {
    if (!this.shop) return; const all = this.st.things, big = all.filter((t) => t.kind !== "reward"), more = all.filter((t) => t.kind === "reward");
    this.put(this.shop.querySelector(".body"), `<div class="vault choose">${closeX}<header><span class="count"></span><h2>Where shall your stars go?</h2></header><p>Each star can be used once. You choose!</p><div class="bigs">${big.map((t) => this.forStars(t, true)).join("")}</div>${more.length ? `<div class="rews">${more.map((t) => this.forStars(t)).join("")}</div>` : ""}</div>`);
    this.drawCount();
  },

  // ---------- a swap ----------
  openThing(key) {
    const st = this.st, t = st.thing(key); if (!t || this.busy.swap) return;
    for (const d of [this.shop, this.bookOf]) if (d) d.close();
    if (t.asked) return this.openWaiting(t.asked);
    const have = st.spare, g = st.goal, short = g && g.key !== key && !g.asked ? g.stars - (have - t.stars) : 0;
    const inside = { egg: "A new animal is inside. Who will it be?", pack: t.pack && (t.pack.cards.length > 1 ? `${["", "", "Two", "Three", "Four", "Five"][t.pack.cards.length]} new ones are inside. Who will they be?` : "A new one is inside. Who will it be?"), reward: t.reward && t.reward.check ? "A grown-up says yes to this one too." : "" }[t.kind];
    this.dialog(`<div class="dlg swap">${closeX}<div class="tp ${t.kind}">${t.pic}</div><h2>${esc(t.name)}</h2>${inside ? `<p>${inside}</p>` : ""}${chart(t.stars, have)}
      ${t.can ? `<div class="sums"><span class="now">${have}</span>${STAR}${ic("back", "to")}<span>${have - t.stars}</span>${STAR}</div>${short > 0 ? `<p class="then">You're saving for ${esc(g.an)}. It would then need ${plural(short, "more star")}.</p>` : ""}
      <div class="btns two"><button class="btn" data-a="close">Not now</button><button class="btn go" data-a="swap:${esc(key)}">Yes, swap ${t.stars} ${STAR}</button></div>`
      : `<div class="sums">${plural(t.left, "more star")} to go!</div><div class="btns">${t.aim ? "" : `<button class="btn go" data-a="aim:${esc(key)}">${ic("flag")}Save up for this</button>`}<button class="btn${t.aim ? " go" : ""}" data-a="shop">${t.aim ? "Save for something else" : "Choose something else"}</button></div>`}</div>`, "swapd");
  },
  async do_aim(key) {
    const t = this.st.thing(key); this.do_close(); if (!t) return; sound.star(3);
    await this.st.text("goal", key); this.root.querySelectorAll(".goal").forEach((e) => wobble(e, 3)); this.remark(`You're saving up for ${t.an} now.`);
  },
  // The house takes the stars and writes down what they went to in one go. If it says no, the stars stay.
  async do_swap(key, el) {
    const st = this.st, t = st.thing(key), d = this.top(); if (!t || !t.can || this.busy.swap) return;
    this.busy.swap = true; d.querySelectorAll("button").forEach((b) => { b.disabled = true; }); const have = this.hold = st.spare, list = { egg: "animals", pack: "album" }[t.kind]; if (list) st.hush(list);
    const e = t.egg, p = t.pack, ask = t.kind === "egg" ? ["hatch", { note: e.next.a.names[0], animal: { species: e.next.a.id, look: e.next.look, n: e.n } }]
      : t.kind === "pack" ? ["packet", { note: p.cards.map((c) => c.n).join(", "), animal: { cards: p.cards.map((c, i) => ({ no: c.no, n: p.n + i, name: c.n })) } }] : ["redeem", { id: key }];
    const [r] = await Promise.all([st.ask(...ask), this.pay(d, t)]);
    if (r.ok) for (let i = 0; i < 30 && st.spare > have - t.stars; i++) await wait(80); // until the house's own count has come
    this.hold = null; this.busy.swap = false;
    if (!r.ok || !this.isConnected) { st.tell(); if (d.open) d.close(); this.changed(); if (r.ok) return; sound.no(); return this.toast(r.gone ? "Somebody was quicker!" : r.message); }
    if (t.kind === "egg") this.openHatch(e); else if (t.kind === "pack") this.openPacket(p);
    if (d.open) d.close(); this.changed();
    if (list) return;
    if (r.state === "ask") { sound.star(3); return this.toast("Now ask a grown-up to say yes"); }
    sound.tada(); this.openTicket({ key: r.key, name: t.name, icon: t.reward.icon, stars: t.stars }, true);
  },
  // The stars leave their places a few at a time and go into the picture, while the count goes down.
  async pay(d, t) {
    const have = this.hold, n = t.stars, on = [...d.querySelectorAll(".chart .on")].reverse(), into = d.querySelector(".tp"), now = d.querySelector(".now"), L = this.layer(), k = calm() ? 1 : Math.min(14, n);
    await Promise.all(Array.from({ length: k }, async (_, i) => {
      await wait(i * 95); const some = on.slice(Math.floor(i * on.length / k), Math.floor((i + 1) * on.length / k)), from = spot(some[some.length >> 1] || d.querySelector(".bar.long"));
      some.forEach((x) => { x.className = ""; }); await flyOne(L, from, into, STAR, 640); sound.star(i % 6); if (into.firstElementChild) hop(into.firstElementChild, 6);
      this.hold = Math.min(this.hold, have - Math.round(n * (i + 1) / k)); this.drawCount(); if (now) now.textContent = this.hold;
    }));
    await wait(260);
  },
});

// ---------- the things that pop up ----------
const closeX = `<button class="x" data-a="close" aria-label="Close">${ic("x")}</button>`;

function animalCard(a) {
  const s = BY[a.id], k = KINDS[s.t], foe = beatenBy(s.t), rare = a.look ? 4 : s.r;
  return `<article class="acard r${rare}" style="--k:${k.c[0]};--k2:${k.c[1]};--k3:${k.c[2]}"><div class="in">
    <div class="ah"><b>${esc(a.name)}</b><em>${k.n}</em>${kindDot(s.t)}</div>
    <div class="win${s.fly ? " flys" : ""}">${a.wins ? `<span class="rzp">${rosette(a.wins, bossesOf(a))}</span>` : ""}${pic(a.id, a.look)}</div>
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

  // ---------- a ticket for a reward ----------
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
    this.busy.tear = false; sound.tada(); if (d.open) d.close(); this.party(); this.toast("Enjoy it!");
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
    this.hold = this.hold != null ? this.hold : this.st.spare;
    const r = await this.st.ask("open", { id: uid }); delete this.busy[uid];
    if (!r.ok || !l) { this.hold = null; d.close(); return this.toast(r.message || "Already opened"); }
    sound.rare();
    const lid = el.querySelector(".lid"); if (lid && !calm()) lid.animate([{ transform: "none" }, { transform: "translate(40px,-150px) rotate(50deg)", opacity: 0 }], { duration: 600, easing: "ease-out", fill: "forwards" });
    this.party(true);
    await wait(420); if (!d.open) { this.hold = null; return this.draw(); }
    d.querySelector(".body").innerHTML = `<div class="dlg" style="background:var(--card);color:var(--ink);border-radius:30px"><div class="cost" style="font-size:48px">+${l.stars} ${STAR}</div><h2>${esc(l.name)}</h2>${l.by ? `<p>From ${esc(l.by)}</p>` : ""}<div class="btns"><button class="btn go" data-a="thanks:${l.stars}">Thank you!</button></div></div>`;
    pop(d.querySelector(".dlg"));
    d.addEventListener("close", () => { if (this.hold != null) this.payout(null, l.stars); }, { once: true });
  },
  do_thanks() { this.do_close(); },

  // ---------- an egg hatches ----------
  // The stars have been used and whoever is inside has been written down, so it is only a matter of tapping it open.
  openHatch(e) {
    this.egging = { ...e, taps: 0 }; sound.star(1); sound.ahead(e.next.a.id);
    this.dialog(`<div class="hatch"><div class="say">Tap the egg!</div><button class="eggbox" data-a="crack" aria-label="Tap the egg">${eggPic(e.next, 0)}</button></div>`, "clear", () => { this.egging = null; this.st.tell(); });
    wobble(this.top().querySelector(".eggbox"));
  },
  async do_crack(_, el) {
    const g = this.egging; if (!g || g.taps >= 3) return;
    g.taps++; sound.crack(); el.innerHTML = eggPic(g.next, g.taps); wobble(el, 6 + g.taps * 4);
    const L = this.layer(), r = el.getBoundingClientRect(), o = L.getBoundingClientRect(); burst(L, r.left + r.width / 2 - o.left, r.top + r.height * .45 - o.top, 5 + g.taps * 3, .45);
    if (g.taps < 3) return;
    const d = this.top(), s = g.next.a, kid = { id: s.id, look: g.next.look, n: g.n, name: s.names[0] };
    await wait(560); if (!d.open) return;
    g.kid = kid; const k = KINDS[s.t], top = g.next.look || s.r > 2;
    (top ? sound.rare : sound.tada).call(sound); setTimeout(() => cry(kid), top ? 900 : 550);
    d.querySelector(".hatch").innerHTML = `<div class="say">${g.next.look ? `A ${LOOKS[g.next.look].n.trim().toLowerCase()} one!` : s.r > 2 ? `Wow, ${s.r === 4 ? "a legendary" : "a rare"} animal!` : "It's hatching!"}</div>
      <div class="side-by"><div class="flip"><div class="back" style="--k:${k.c[0]};--k2:${k.c[1]}"><div>${kindIcon(s.t)}</div></div></div><div class="tray" style="visibility:hidden"></div></div>`;
    const f = d.querySelector(".flip"), back = f.firstChild;
    this.party(true);
    if (!calm()) { await back.animate([{ transform: "scale(.2) rotate(-14deg)", opacity: 0 }, { transform: "scale(1.04)", opacity: 1, offset: .7 }, { transform: "none" }], { duration: 480, easing: "ease-out" }).finished; await wait(260); await back.animate([{ transform: "rotateY(0)" }, { transform: "rotateY(90deg)" }], { duration: 210, easing: "ease-in" }).finished; }
    f.innerHTML = animalCard(kid);
    if (!calm()) f.firstElementChild.animate([{ transform: "rotateY(-90deg)" }, { transform: "rotateY(0)" }], { duration: 260, easing: "ease-out" });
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
    // Into the land where it is going to live, if a door or the other land is open. Otherwise it joins the others at the top of the page.
    if (this.st.two && (this.gate || (this.hv && this.hv.side.cardy))) this.do_into("animals");
    if (this.hv && this.hv.view === "land") { this.arrive([a.uid]); this.hv.visit++; this.note(`Hello, I'm ${k.name}! ${BY[k.id].f}`); return void setTimeout(() => cry(a), 500); }
    cry(a); this.remark(`Hello, I'm ${k.name}! ${BY[k.id].f}`, 9000);
    const el = this.$(`.crew [data-a="hello:${CSS.escape(a.uid)}"] .an`); if (el) hop(el, 34);
  },

  // ---------- the collection ----------
  bookHtml() {
    const st = this.st, have = new Map(st.animals.map((a) => [a.id + a.look, a])), lead = st.buddy;
    const page = (list, look) => list.map((s) => {
      const a = have.get(s.id + look), k = KINDS[s.t], r = RARITY[s.r];
      if (!a) return `<div class="mini no" style="--rc:${r.c}"><span class="mi"><span class="mw">${pic(s.id, look)}</span><b>?</b><small>${r.n}</small>${gems(s.r)}</span></div>`;
      return `<button class="mini r${look ? 4 : s.r}" data-a="card:${esc(a.uid)}" style="--k:${k.c[0]};--k2:${k.c[1]};--rc:${r.c}">${a === lead ? `<span class="front">In front</span>` : ""}${kindDot(s.t)}<span class="mi"><span class="mw">${a.wins ? `<span class="rzp">${rosette(a.wins, bossesOf(a))}</span>` : ""}${pic(s.id, look)}</span><b>${esc(a.name)}</b><small>${esc(animalName(s, look))}</small>${gems(s.r)}</span></button>`;
    }).join("");
    const block = (title, list, look) => `<h3>${title}<span>${list.filter((s) => have.has(s.id + look)).length} of ${list.length}</span></h3><div class="grid">${page(list, look)}</div>`;
    // The golden and moonlight sets stay a surprise until the first one hatches.
    const extra = [1, 2].filter((l) => st.animals.some((a) => a.look === l));
    return `<div class="vault">${closeX}<h2>My animals</h2><p>${st.animals.length ? "Tap one to see its card." : "Hatch your first egg to start your collection."}</p>
      <div class="kinds">${Object.keys(KINDS).map((k) => `<span>${kindDot(k)}${KINDS[k].n} beats ${KINDS[KINDS[k].beats].n}</span>`).join("")}</div>
      ${extra.reverse().map((l) => block(LOOKS[l].n.trim(), ANIMALS, l)).join("")}${SETS.map(([id, n]) => block(n, ANIMALS.filter((a) => a.set === id), 0)).join("")}</div>`;
  },
  openBook() { this.bookDlg = this.dialog(this.bookHtml(), "sheet", () => { this.bookDlg = null; }); },
  redrawBook() { if (this.bookDlg) { const y = this.bookDlg.scrollTop; this.bookDlg.querySelector(".body").innerHTML = this.bookHtml(); this.bookDlg.scrollTop = y; } },
  do_card(uid) {
    const a = this.st.animals.find((x) => x.uid === uid); if (!a) return;
    const lead = this.st.buddy === a, play = this.cfg.battles !== false && this.st.battles.left;
    cry(a);
    const d = this.dialog(`<div class="side-by"><div class="flip">${animalCard(a)}</div><div class="tray duo"><button class="btn go" data-a="chat:${esc(uid)}">${ic("sound")}Make a noise!</button>${this.cfg.sanctuary === false ? "" : `<button class="btn" data-a="care:${esc(uid)}">Look after me</button>`}${play ? `<button class="btn" data-a="fight:${esc(uid)}">Go and battle</button>` : ""}${lead ? "" : `<button class="btn" data-a="front:${esc(uid)}">Stand in front</button>`}<button class="btn" data-a="rename:${esc(uid)}">${ic("pen")}Change its name</button><button class="btn" data-a="close">Back</button></div></div>`, "clear");
    if (!calm()) d.querySelector(".acard").animate([{ transform: "rotateY(-80deg)" }, { transform: "none" }], { duration: 260, easing: "ease-out" });
  },
  do_chat(uid) {
    const a = this.st.animals.find((x) => x.uid === uid); if (!a) return;
    cry(a); hop(this.top().querySelector(".win .an"), 22); this.toast(BY[a.id].f);
  },
  async do_front(uid) { sound.star(3); this.do_close(); await this.st.text("buddy", uid); this.toast("Off to the front!"); setTimeout(() => this.redrawBook(), 200); },
  do_rename(uid) {
    const a = this.st.animals.find((x) => x.uid === uid); if (!a) return;
    const tray = this.top().querySelector(".tray"); tray.classList.remove("duo");
    tray.innerHTML = `<div class="say">A new name</div><div class="names">${BY[a.id].names.map((n) => `<button class="chip" data-a="setname:${esc(uid)}:${esc(n)}" aria-pressed="${n === a.name}">${esc(n)}</button>`).join("")}</div><input type="text" maxlength="24" aria-label="Its name" placeholder="Or type one"><button class="btn go" data-a="setname:${esc(uid)}:">Save</button>`;
  },
  async do_setname(arg) {
    const [uid, n] = [arg.slice(0, arg.indexOf(":")), arg.slice(arg.indexOf(":") + 1)], typed = this.top().querySelector("input").value.trim(), name = n || typed;
    this.do_close(); if (!name) return;
    await this.st.save("animals", { item: uid, rename: name }); sound.star(3); this.toast(`Hello, ${name}!`); setTimeout(() => this.redrawBook(), 250);
  },
});

// ---------- battles: how each move is acted ----------
// A move is acted the way it is called: "Tail swing" swings a tail, "Swoop" comes from above, "Big splash" throws water.
// Words in the name choose the act, so a card's own names work as well. Without a word that is known, a strong move is a
// bump, a fast one a dash, a clever one dazzles, and a special suits its kind.
//
// Each act has two halves with a short stop between them. The first half leads up to the moment it lands: a wind-up, and then
// the move itself. The second half is the way back. Our own animals swing their tails, flap, nod and turn round. A card is a
// picture, so it only slides, leans and hops as a whole, and everything that flies about does so behind it.
const WORDS = [
  [["wings", /wing|feather/], ["tail", /tail/], ["stomp", /stomp|step|jump|bounce/], ["splash", /splash/], ["kick", /kick/], ["hug", /hug/], ["pull", /vine|tug/], ["roll", /roll/], ["throw", /zap|splat|snow|whoosh|mind|sparkle/], ["bump", /./]],
  [["tunnel", /tunnel|deep/], ["swoop", /swoop|dive|cloud/], ["slide", /slid|flipper|river/], ["blink", /blink|wall|vanish/], ["zigzag", /zigzag|skip|scuttle|dart|jog/], ["dash", /./]],
  [["hide", /hide|rock|still|freeze|moss|peekaboo/], ["tickle", /tickle|sneak|lace/], ["sing", /song|toot|copy/], ["cloud", /bubble|smoke|seed|breath|swirl|string|cloud/], ["loop", /loop/], ["spin", /spin/], ["dodge", /dodge|sniff/], ["look", /look|peek|fish/], ["dazzle", /./]],
  [["rainbow", /rainbow/], ["night", /moon|midnight|vanish/], ["song", /song/], ["roar", /roar|toot|big boom|noise|blast/], ["charge", /charge|bonk|kick|tumble|parade|nap/], ["spin", /spin/], ["dive", /dive|flight/], ["ball", /snowball/], ["snow", /snow/], ["swarm", /buzz/],
    ["bolt", /boom|pop$/], ["wave", /splash|storm wave|giant wave|waterfall/], ["quake", /wobble|thump|stomp|rumble|pop-up/], ["fire", /fire/], ["stars", /shower|stare|copy/], ["bubbles", /bubble|slow/], ["whirl", /storm|flurry|cloud|hug|wave/]],
];
const SHOW_OF = { flame: "fire", drop: "wave", stone: "quake", feather: "dive", bolt: "bolt", flake: "snow", bubble: "bubbles", bug: "swarm", ghost: "night", cog: "spin", star: "charge", sparkle: "stars" };
const actOf = (name, m, kind) => { const n = name.toLowerCase(), w = WORDS[m].find(([, r]) => r.test(n)); return w ? w[0] : SHOW_OF[kind.b] || "whirl"; };
// What flies about: something from the name, or else what belongs to its kind.
const THROWN = [["bolt", /lightning|zap|static|crackle/], ["flake", /snow|ice|frost/], ["note", /song|toot|copy/], ["bubble", /bubble/], ["heart", /hug|kind/], ["coin", /coin/], ["puff", /smoke|cloud|stinky/], ["feather", /feather|tickle|flurry|wing|fluffy/], ["dot", /seed|sand|string/], ["star", /star|moon|spoon|colour|frill|funny|vanish/], ["petal", /flower/], ["leaf", /leaf|vine|bush|fern|moss/], ["stone", /rock|pebble|rumble|stomp|wobble/], ["splat", /splat|slippy/], ["drop", /splash|swamp|river|flipper|sea|slippery/]];
const bitOf = (name, kind) => { const n = name.toLowerCase(), w = THROWN.find(([, r]) => r.test(n)); return w ? w[0] : kind.b || "star"; };
const TINTS = { star: ["#ffd04a", "#fff3b0"], heart: ["#ff6f8f", "#ffc2cf"], flake: ["#ffffff", "#bfe6fb"], puff: ["#ffffff", "#dfe7f2"], bubble: ["#ffffff", "#bfeaff"], coin: ["#ffc93a", "#ffe78a"], note: ["#ffffff", "#ffe48a"], sparkle: ["#fff3b0", "#ffffff"], bolt: ["#ffd83d", "#fff3b0"], drop: ["#3fa9e0", "#bfe9fb"],
  flame: ["#ff8746", "#ffd04a"], leaf: ["#5cb84f", "#b4e48c"], petal: ["#ff8fc0", "#ffd9e8"], feather: ["#ffffff", "#cfd6ff"], stone: ["#8d7763", "#cbb8a2"], splat: ["#a062d8", "#d4a7f2"], dot: ["#e8cf9a", "#fff3d0"], cog: ["#b9c4d1", "#e9eef3"], bug: ["#33421f", "#6f8f2e"], ghost: ["#ffffff", "#d9ccff"], ring: ["#ffffff", "#cdb8ff"], wind: ["#ffffff", "#dfe9ff"] };
const NOISES = { bump: ["BONK!", "BOOF!", "THUMP!"], tail: ["SWISH!", "THWAP!"], stomp: ["BOOM!", "THUD!"], wings: ["WHOOSH!", "FLAP!"], splash: ["SPLASH!"], kick: ["BOING!", "POW!"], hug: ["SQUEEZE!"], pull: ["YOINK!"], roll: ["RUMBLE!"], throw: { bolt: "ZAP!", flake: "BRRR!", splat: "SPLAT!", flame: "PHEW, HOT!", sparkle: "SPARKLE!", star: "SPARKLE!", ring: "WOBBLE!" },
  dash: ["ZOOM!", "ZIP!"], zigzag: ["ZIG ZAG!"], swoop: ["SWOOP!", "WHOOSH!"], slide: ["WHEEE!"], blink: ["POOF!"], tunnel: ["POP!"], hide: ["PEEKABOO!", "BOO!"], tickle: ["HEE HEE!", "TICKLE!"], sing: ["LA LA LA!"], cloud: ["POP POP!", "PUFF!"], loop: ["WHEEE!"], spin: ["TWIRL!"], dodge: ["MISSED ME!"], look: ["GOTCHA!"], dazzle: ["TA-DA!", "OOOH!"] };
const noiseOf = (act, k) => { const n = NOISES[act] || ["BOOF!"], l = Array.isArray(n) ? n : [n[k] || "WHOOSH!"]; return l[Math.floor(Math.random() * l.length)]; };

// Where somebody is: [when, how far towards the other one, how high, its shape, how solid, how it gets going]. Far is in parts of the
// way between the two, high in parts of its own height. "in" gathers speed, "out" loses it.
const PACE = { in: "cubic-bezier(.5,0,.9,.5)", out: "cubic-bezier(.1,.6,.4,1)" };
const HOME = [0, 0, 0];
// What the other one is trying meanwhile, for each move that beats it. A clever one shows off, a strong one comes stamping, and a quick one is there at once and
// finds nobody. Before a special everyone holds on tight.
const TRY = [
  [HOME, [.2, 0, .04, "rotate(-6deg)"], [.4, 0, 0, "rotate(6deg)"], [.6, 0, .04, "rotate(-5deg)"], [.8, 0, 0], [1, -.03, 0, "scale(1.08,.9)"]],
  [HOME, [.22, -.08, 0, "scale(1.08,.9)"], [.42, -.09, 0, "scale(1.1,.88) rotate(-4deg)"], [.66, .4, 0, "scale(1.03,.98) rotate(6deg)"], [.76, .42, 0, "rotate(9deg)"], [1, .4, 0, "rotate(1deg)"]],
  [HOME, [.1, -.05, 0, "scale(1.08,.92)"], [.3, .54, 0, "rotate(5deg)"], [.38, .5, 0, "rotate(-5deg)"], [.54, .5, 0, "rotate(-8deg)"], [.68, .5, 0, "rotate(8deg)"], [.82, .5, 0, "rotate(-4deg)"], [1, .5, 0]],
  [HOME, [.2, -.02, 0, "scale(1.07,.92)"], [.5, -.02, 0, "scale(1.1,.88) rotate(2deg)"], [.62, -.03, 0, "scale(1.1,.88) rotate(-2deg)"], [.74, -.03, 0, "scale(1.1,.88) rotate(2deg)"], [.86, -.04, 0, "scale(1.1,.88) rotate(-2deg)"], [1, -.04, 0, "scale(1.1,.88)"]],
];
const SWAY = [HOME, [.1, -.05, 0, "scale(1.08,.92)"], [.32, .38, 0, "rotate(5deg)"], [.45, .34, 0, "rotate(-10deg)"], [.58, .36, .02, "rotate(10deg)"], [.71, .34, 0, "rotate(-10deg)"], [.85, .36, .02, "rotate(9deg)"], [1, .35, 0]];
const BUMPED = [HOME, [.25, -.07, 0, "scale(1.08,.9)"], [.5, -.09, 0, "scale(1.1,.88)", 1, "in"], [1, .37, .02, "rotate(5deg)"]];
const GRAND = [HOME, [.12, 0, .05, "scale(1.14)"], [.3, 0, .05, "scale(1.14) rotate(-4deg)"], [.5, 0, .05, "scale(1.14) rotate(4deg)"], [.7, 0, .05, "scale(1.14)"], [1, .05, .05, "scale(1.18)"]];
const FLAP = [[0, 0], [.14, -18], [.3, 34], [.44, -24], [.58, 34], [.72, -24], [.86, 34], [1, 8]];

// A shape in numbers: turned round, leaning (forwards is more than nothing), stretched across and up. A picture is never turned round
// or stretched. Where an animal squashes, a picture leans back a little.
const pose = (t = "", card) => {
  const s = /scale\(([\d.]+)(?:,([\d.]+))?\)/.exec(t), r = +(/rotate\((-?[\d.]+)deg/.exec(t) || [0, 0])[1], a = s ? +s[1] : 1, two = !!(s && s[2]);
  return card ? { f: 1, r: Math.max(-8, Math.min(8, r - (two ? 4 : 0))), a: two ? 1 : Math.min(1.06, a), b: two ? 1 : Math.min(1.06, a) } : { f: /scaleX\(-1\)/.test(t) ? -1 : 1, r, a, b: two ? +s[2] : a };
};

// The two of them for one turn: w is the one whose move works, l the other. n is what it is called, k what flies about.
class Scene {
  constructor(page, w, name, k) {
    const g = page.arena, L = g.d.querySelector(".fore"), o = L.getBoundingClientRect(); Object.assign(this, { page, g, w, l: 1 - w, name: name.toLowerCase(), k, card: g.side.cardy, held: [], over: () => g.over || page.arena !== g });
    this.under = g.d.querySelector(".behind"); this.L = this.card ? this.under : L; // nothing is ever on a picture
    this.el = [0, 1].map((i) => page.act(i)); this.fr = this.el.map((e) => e.parentNode); this.W = o.width; this.H = o.height;
    this.at = this.fr.map((e) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2 - o.left, y: b.top + b.height * .55 - o.top, foot: b.top + b.height * .96 - o.top, top: b.top - o.top, w: b.width, h: b.height }; });
    // Two pictures meet side by side, and never cover each other.
    const [a, b] = this.at, part = (p, q, size) => size / Math.max(1, Math.abs(p - q));
    this.near = this.card ? Math.max(.12, 1 - Math.min(part(a.x, b.x, (a.w + b.w) * .47), part(a.y, b.y, (a.h + b.h) * .47))) / .82 : 1;
    this.way = [0, 1].map((i) => ({ x: (this.at[1 - i].x - this.at[i].x) * this.near, y: (this.at[1 - i].y - this.at[i].y) * this.near }));
    this.dir = Math.sign(this.way[w].x) || 1; this.size = Math.min(a.w, b.w); this.fr.forEach((e, i) => { e.style.zIndex = i === w ? 1 : 0; }); // whoever does it is in front
  }
  // Moves one of them, and its shadow and the ring round it along the ground. Without back it stays where it ends, until the way back begins.
  go(i, stops, ms, back) {
    const v = this.way[i], a = this.at[i], c = !!this.g.who[i].c, up = c ? Math.min(a.h, Math.max(0, a.top - 6) / .7) : Math.min(a.h, Math.max(a.h * .5, (a.top + a.h * .28) / .75)), side = i ? -1 : 1; this.last[i] = stops[stops.length - 1];
    const make = (f) => stops.map(([at, far, high, shape, o = 1, pace]) => ({ offset: at, easing: PACE[pace] || "ease-in-out", ...f(v.x * far, v.y * far, high, shape, o) })), opt = { duration: ms, fill: back ? "none" : "forwards" };
    const all = [[this.el[i], (x, y, h, t, o) => { const p = pose(t, c); return { transform: `translate(${x.toFixed(1)}px,${(y - h * up).toFixed(1)}px) scaleX(${p.f}) rotate(${(p.r * side).toFixed(1)}deg) scale(${p.a},${p.b})`, opacity: o }; }],
      [this.fr[i].querySelector(".shade"), (x, y, h, t, o) => { const k = Math.max(0, h); return { transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${Math.max(.45, 1 - k * .5).toFixed(2)})`, opacity: (c ? .18 : .16) * o * Math.max(.4, 1 - k * .5) }; }],
      [this.hoop && this.hoop.i === i && this.hoop.e, (x, y, h) => ({ transform: `translate(${x.toFixed(1)}px,${(y - h * up).toFixed(1)}px)` })]];
    for (const [e, f] of all) { const m = e && move(e, make(f), opt); if (!back) this.keep(m); }
  }
  // Turns a tail, a head or a wing. A picture has none. Afterwards it drops back into place.
  part(i, name, stops, ms) {
    if (this.card) return; const turn = ([offset, r]) => ({ offset, transform: `rotate(${r}deg)`, easing: "ease-in-out" }), end = stops[stops.length - 1][1];
    this.fr[i].querySelectorAll(`.lb.${name}`).forEach((e) => this.keep(move(e, stops.map(turn), { duration: ms, fill: "forwards" }), () => end && move(e, [turn([0, end]), turn([1, 0])], 340)));
  }
  keep(m, then) { if (m) this.held.push([m, then]); }
  wings(i, stops, ms) { this.part(i, "wl", stops, ms); this.part(i, "wr", stops.map(([a, r]) => [a, -r]), ms); }
  // The first half, until it lands. Whoever has nothing else to do in it goes on with what it was trying (m: the move that beats it).
  lead(act, ms, m) { this.last = []; this.back = act(this, ms) || {}; if (!this.last[this.l]) this.go(this.l, TRY[m], ms); if (!this.last[this.w]) this.go(this.w, GRAND, ms); }
  // The second half takes over from where they stopped: home again for the one, and for the other a push, further for every heart. both: for both of them.
  home(ms, lost, both) {
    const { w, l, held } = this, [W, L] = [this.last[w], this.last[l]], B = this.back; this.held = [];
    this.go(w, both ? this.pushed(W, lost) : B.w || [[0, ...W.slice(1)], [.26, W[1] * .6, Math.max(W[2], .15), "rotate(-5deg)"], [.52, W[1] * .1, 0, "scale(1.09,.89)"], [.72, 0, .05], [.86, 0, 0, "scale(1.03,.97)"], [1, 0, 0]], ms, true);
    this.go(l, (lost < 3 && B.l) || this.pushed(L, lost), ms, true); held.forEach(([m, then]) => { if (then) then(); m.cancel(); });
  }
  pushed([, far, high], n) {
    const d = !n ? .03 : this.card ? Math.min(.13, .05 + n * .025) : Math.min(.3, .07 + n * .055), up = Math.max(high, n ? .1 + n * .045 : .02);
    return [[0, far, high, "scale(.95,1.03) rotate(-9deg)", 1, "out"], [.2, far * .3 - d * .7, up, `rotate(${n ? -10 - 4 * n : -4}deg)`, 1, "in"], [.4, -d, 0, "scale(1.14,.82) rotate(-4deg)"], [.52, -d * 1.05, n ? .04 : 0, "rotate(-3deg)"], [.64, -d, 0, "scale(1.05,.94)"], [.82, -d * .4, .04], [1, 0, 0]];
  }
  when(ms, f) { setTimeout(() => !this.over() && f(), ms); }
  hear(ms, name, o) { this.when(ms, () => (typeof sound[name] === "function" && !TAKES[name] ? sound[name]() : sound.play(name, o))); }

  // One thing that flies past: where its middle is, how wide it is, and its stops: [when, across, down, size, turn, how solid, pace].
  piece(html, x, y, w, stops, ms, o = {}) {
    if (calm()) return; const e = document.createElement("i"); e.className = "pc"; e.innerHTML = html; e.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;${o.css || ""}`; (o.under ? this.under : this.L).append(e);
    e.animate(stops.map(([at, dx, dy, s = 1, r = 0, op = 1, pace]) => ({ offset: at, transform: `translate(-50%,-50%) translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) rotate(${r}deg) scale(${s})`, opacity: op, easing: PACE[pace] || pace || "linear" })), { duration: ms, delay: o.at || 0, fill: "both" }).onfinish = () => e.remove();
  }
  tint(k, n) { const t = TINTS[k] || TINTS.star; return `color:${t[n % 3 ? 0 : 1]}`; }
  // The middle of one of them. Between two pictures it is just beside the one, on the side of the other.
  side(i, out = 0) { const a = this.at[i], b = this.at[1 - i], far = Math.hypot(b.x - a.x, b.y - a.y) || 1, cut = this.card ? Math.min(.42, a.w * .44 / far) : out; return { x: a.x + (b.x - a.x) * cut, y: a.y + (b.y - a.y) * cut }; }
  // From one place to another, in a curve.
  fling(a, b, { k = this.k, n = 10, size = .17, ms = 520, gap = 34, arc = .2, wide = .5, at = 0, turn = 260 } = {}) {
    for (let i = 0; i < n; i++) { const s = this.size * size * (.7 + Math.random() * .6), q = (Math.random() - .5) * this.size * wide, dx = b.x - a.x, dy = b.y - a.y; this.piece(bit(k), a.x, a.y, s, [[0, 0, 0, .3, 0, 0], [.15, dx * .1, dy * .1 + q * .3 - this.size * arc * .4, 1, turn * .15, 1], [.5, dx * .5, dy * .5 + q - this.size * arc, 1.1, turn * .5, 1], [.9, dx * .94, dy * .94 + q * .5, .9, turn * .9, 1], [1, dx, dy + q * .4, .6, turn, 0]], ms, { at: at + i * gap, css: this.tint(k, i) }); }
  }
  // Up out of the ground, down out of the sky, or round and round.
  rise(x, y, { k = this.k, n = 9, size = .14, high = .7, wide = .7, ms = 700, gap = 20, at = 0, drop = true } = {}) { for (let i = 0; i < n; i++) { const dx = ((i + .5) / n - .5) * this.size * wide * 2 * (.8 + Math.random() * .4), h = this.size * high * (.6 + Math.random() * .6), r = Math.random() * 300 - 150; this.piece(bit(k), x, y, this.size * size * (.6 + Math.random() * .7), [[0, dx * .2, 0, .4, 0, 0], [.12, dx * .4, -h * .4, 1, r * .2, 1, "out"], [.5, dx * .8, -h, 1, r * .6, 1, "in"], [1, dx, drop ? this.size * .05 : -h * 1.4, .7, r, 0]], ms, { at: at + i * gap, css: this.tint(k, i) }); } }
  fall(x, y, { k = this.k, n = 14, size = .16, wide = .9, ms = 640, gap = 45, at = 0, slant = .1 } = {}) { for (let i = 0; i < n; i++) { const dx = (Math.random() - .5) * this.size * wide * 2, y0 = -y - this.size * .2, r = Math.random() * 360; this.piece(bit(k), x, y, this.size * size * (.6 + Math.random() * .8), [[0, dx - this.dir * this.size * slant * 4, y0, .8, 0, 1], [.85, dx, 0, 1, r, 1, "out"], [1, dx * 1.15, -this.size * .1, .5, r * 1.3, 0]], ms, { at: at + i * gap, css: this.tint(k, i) }); } }
  whirl(x, y, { k = this.k, n = 18, size = .16, r = .75, ms = 900, gap = 26, at = 0, flat = .5, turns = 1.4, under } = {}) {
    for (let i = 0; i < n; i++) { const a0 = i * 2.4, rr = this.size * r * (.6 + Math.random() * .6), up = this.size * (Math.random() - .6) * .8, st = []; for (let j = 0; j <= 8; j++) { const t = j / 8, a = a0 + t * turns * 2 * Math.PI, q = rr * (1.15 - t * .45); st.push([t, Math.cos(a) * q, Math.sin(a) * q * flat + up * (1 - t * .3), .7 + .4 * Math.sin(t * Math.PI), t * 420, j === 0 || j === 8 ? 0 : 1]); } this.piece(bit(k), x, y, this.size * size * (.7 + Math.random() * .6), st, ms, { at: at + i * gap, css: this.tint(k, i), under }); }
  }
  // Rings that spread out, along the ground (flat) or through the air.
  rings(x, y, { n = 3, size = 2, ms = 620, gap = 150, at = 0, c = "#fff", flat = 1, under } = {}) { for (let i = 0; i < n; i++) this.piece(`<b class="wv" style="border-color:${c}"></b>`, x, y, this.size * size, [[0, 0, 0, .12, 0, 0], [.12, 0, 0, .24, 0, .95, "out"], [1, 0, 0, 1, 0, 0]], ms, { at: at + i * gap, css: `height:${(this.size * size * flat).toFixed(0)}px`, under }); }
  // Dust from under somebody's feet, and lines that show how fast it goes.
  dust(i, far = 0, at = 0, n = 7) { const a = this.at[i], x = a.x + this.way[i].x * far, y = a.foot + this.way[i].y * far; for (let j = 0; j < n; j++) { const s = j % 2 ? 1 : -1, d = this.size * (.14 + Math.random() * .4) * s; this.piece(bit("puff"), x, y, this.size * (.16 + Math.random() * .14), [[0, d * .3, 0, .3, 0, .9, "out"], [1, d, -this.size * (.04 + Math.random() * .12), 1.25, 0, 0]], 520, { at: at + j * 12, css: `color:${j % 3 ? "#fff" : "#e6dccb"}` }); } }
  streaks(i, f0, f1, at, ms) { const a = this.at[i], v = this.way[i], d = (f1 - f0), turn = Math.atan2(v.y, v.x) * 180 / Math.PI, len = Math.hypot(v.x, v.y) * Math.abs(d); for (let j = 0; j < 6; j++) { const y = a.y + (j - 2.5) * a.h * .13, x = a.x + v.x * f0; this.piece(BIG.line(.75), x, y, len * (.35 + Math.random() * .3), [[0, 0, 0, .1, turn, 0], [.4, v.x * d * .45, v.y * d * .45, 1, turn, .9], [1, v.x * d * .85, v.y * d * .85, .3, turn, 0]], ms, { at: at + j * 28, under: true }); } }
  // Three little stars go round above the head of somebody who is dizzy.
  dizzy(i, at = 0, ms = 1000, far = 0) { const f = this.fr[i], v = this.way[i]; this.when(at, () => { if (calm()) return; const d = document.createElement("i"); d.className = "dz"; d.style.translate = `${(v.x * far).toFixed(0)}px ${(v.y * far).toFixed(0)}px`; f.append(d); for (let j = 0; j < 3; j++) { const e = document.createElement("i"); e.innerHTML = bit("star"); e.style.cssText = this.tint("star", 1); d.append(e); e.animate(Array.from({ length: 9 }, (_, n) => { const a = n / 8 * 4 * Math.PI + j * 2.1; return { transform: `translate(-50%,-50%) translate(${(Math.cos(a) * 160).toFixed(0)}%,${(Math.sin(a) * 45).toFixed(0)}%) scale(${(1 + Math.sin(a) * .22).toFixed(2)})`, opacity: n === 0 || n === 8 ? 0 : 1 }; }), { duration: ms, fill: "both" }); } setTimeout(() => d.remove(), ms); }); }
  // Something that is only a thought: a question mark above a head.
  wonder(i, at, far = .5) { const f = this.fr[i], v = this.way[i]; this.when(at, () => { if (calm()) return; const d = document.createElement("i"); d.className = "dz wh"; d.innerHTML = `<i>${bit("what")}</i>`; d.style.translate = `${(v.x * far).toFixed(0)}px ${(v.y * far).toFixed(0)}px`; f.append(d); pop(d.firstElementChild); setTimeout(() => d.remove(), 560); }); }
  // A soft light over the place. It never flickers, and it is never very bright.
  lit() { move(this.g.d.querySelector(".glow"), [{ opacity: .34 }, { opacity: 0 }], 460); }
  // The ground shakes: the animals and the place they are in, but not the buttons.
  quake(d = 8, ms = 280) { const n = Math.max(4, Math.round(ms / 45)); for (const e of [this.g.d.querySelector(".stage"), this.g.d.querySelector(".place")]) move(e, Array.from({ length: n + 1 }, (_, i) => { const q = d * (1 - i / n); return { transform: i === n ? "none" : `translate(${((i % 2 ? 1 : -1) * q).toFixed(1)}px,${((i % 3 - 1) * q * .6).toFixed(1)}px)` }; }), ms); }
}

// The acts. Each gets the scene and how long there is until it lands, and may say how the two get back: w for the one who did it, l for
// the other. Left out, the one goes home the plain way and the other is pushed (Scene.home).
const ACTS = {
  // Both had the same idea, and meet in the middle.
  meet(s, t) { for (const i of [0, 1]) { s.go(i, BUMPED, t); s.part(i, "head", [[0, 0], [.5, -14], [1, 16]], t); s.dust(i, -.08, t * .5, 5); } s.hear(t * .52, "whoosh"); },

  // ---- strong ones, against somebody who is busy with a trick
  bump(s, t) {
    s.go(s.w, [HOME, [.2, -.07, 0, "scale(1.07,.9)"], [.46, -.1, 0, "scale(1.1,.86) rotate(-5deg)"], [.58, -.1, 0, "scale(1.1,.86) rotate(-6deg)", 1, "in"], [1, .62, .02, "scale(1.05,.98) rotate(7deg)"]], t);
    s.part(s.w, "head", [[0, 0], [.46, -14], [.58, -15], [1, 18]], t); s.dust(s.w, -.1, t * .58); s.streaks(s.w, 0, .5, t * .62, t * .38); s.hear(t * .56, "whoosh");
  },
  tail(s, t) {
    if (s.card) { s.go(s.w, [HOME, [.3, -.07, 0, "rotate(-6deg)"], [.56, -.1, 0, "rotate(-8deg)", 1, "in"], [1, .62, 0, "rotate(8deg)"]], t); s.rings(s.at[s.l].x, s.at[s.l].y, { n: 2, at: t * .8, size: 1.7 }); s.hear(t * .56, "whoosh"); return; }
    // It walks over, turns its back and swings.
    s.go(s.w, [HOME, [.1, .1, .05], [.2, .2, 0], [.3, .31, .05], [.42, .44, 0], [.5, .5, .02], [.6, .5, 0, "scaleX(-1)"], [.78, .5, 0, "scaleX(-1) rotate(5deg)", 1, "in"], [1, .54, .01, "scaleX(-1) rotate(-6deg)"]], t);
    s.part(s.w, "tail", [[0, 0], [.55, 0], [.8, -26], [1, 34]], t); s.hear(t * .72, "whoosh");
    return { w: [[0, .54, .01, "scaleX(-1) rotate(-6deg)"], [.22, .5, 0, "scaleX(-1)"], [.38, .34, .05, "scaleX(-1)"], [.54, .2, 0, "scaleX(-1)"], [.7, .07, .05, "scaleX(-1)"], [.84, 0, 0, "scaleX(-1)"], [1, 0, 0]] };
  },
  stomp(s, t) {
    s.go(s.w, [HOME, [.16, 0, 0, "scale(1.12,.82)"], [.24, 0, 0, "scale(1.13,.8)", 1, "out"], [.52, .34, .66, "scale(.96,1.05) rotate(-5deg)"], [.7, .46, .72, "rotate(4deg)", 1, "in"], [1, .56, 0, "scale(1.18,.78)"]], t);
    s.hear(t * .2, "boing"); s.dust(s.w, 0, t * .22);
    s.when(t, () => { const a = s.at[s.w], v = s.way[s.w], x = a.x + v.x * .56, y = a.foot + v.y * .56; s.quake(13, 380); s.rings(x, y, { n: 2, size: 2.6, flat: .26, c: "#fff6dc" }); s.dust(s.w, .56, 0, 12); s.rise(x, y, { k: "stone", n: 8, high: .5, wide: 1 }); });
    return { l: [[0, 0, 0, "scale(1.05,.94)"], [.22, -.05, .34, "rotate(-9deg)"], [.44, -.07, 0, "scale(1.13,.82)"], [.58, -.05, .1, "rotate(5deg)"], [.72, -.03, 0, "scale(1.05,.94)"], [1, 0, 0]] };
  },
  wings(s, t) {
    const from = s.side(s.w, .25), to = s.at[s.l];
    s.go(s.w, [HOME, [.14, -.02, 0, "scale(1.08,.9)"], [.3, .04, .2, "rotate(-5deg)"], [.44, .05, .12], [.58, .06, .22, "rotate(-5deg)"], [.72, .07, .13], [.86, .09, .24, "rotate(-6deg)"], [1, .12, .12, "rotate(7deg)"]], t);
    s.wings(s.w, FLAP, t); s.go(s.l, [HOME, [.3, 0, 0], [.6, -.03, 0, "rotate(-5deg)"], [1, -.07, 0, "scale(1.04,.95) rotate(-10deg)"]], t);
    for (const [q, k] of [[.3, "wind"], [.5, s.k], [.64, "wind"], [.76, s.k]]) s.fling(from, to, { k, n: 5, size: k === "wind" ? .3 : .17, ms: t * .36, gap: 26, at: t * q, arc: .05, wide: .9, turn: k === "wind" ? 0 : 300 });
    for (const q of [.16, .44, .72]) s.hear(t * q, "wings", { gain: .8 });
  },
  splash(s, t) {
    const a = s.at[s.w], v = s.way[s.w];
    s.go(s.w, [HOME, [.14, 0, 0, "scale(1.1,.84)", 1, "out"], [.34, .06, .5, "rotate(-7deg)", 1, "in"], [.52, .1, 0, "scale(1.2,.74)"], [.66, .08, .06, "scale(.96,1.05)"], [.8, .07, 0], [1, .06, 0]], t);
    s.when(t * .5, () => { s.quake(5, 200); sound.play("splash"); s.rise(a.x + v.x * .1, a.foot, { k: "drop", n: 12, high: .8, wide: .9 }); });
    s.piece(BIG.wave(), a.x, a.foot - s.size * .26, s.size * .9, [[0, v.x * .1, v.y * .1, .2, 0, 0], [.2, v.x * .3, v.y * .3, .8, 0, 1], [.85, v.x * .86, v.y * .86, 1.1, 0, 1], [1, v.x, v.y, .9, 0, 0]], t * .56, { at: t * .52, css: s.dir < 0 ? "scale:-1 1" : "" });
    s.fling(s.side(s.w, .1), s.at[s.l], { k: "drop", n: 12, arc: .7, ms: t * .42, gap: 14, at: t * .52 });
  },
  kick(s, t) {
    s.go(s.w, [HOME, [.16, -.07, 0, "scale(1.07,.9)"], [.3, -.09, 0, "scale(1.08,.88) rotate(-4deg)", 1, "in"], [.6, .3, .02, "rotate(8deg)"], [.74, .42, .14, "rotate(-12deg)"], [1, .62, .16, "scale(1.05,.97) rotate(-28deg)"]], t);
    s.part(s.w, "kick", [[0, 0], [.6, 16], [1, -34]], t); s.wings(s.w, FLAP, t); s.dust(s.w, -.08, t * .3); s.hear(t * .6, "whoosh");
    return { w: [[0, .62, .16, "rotate(-28deg)"], [.3, .42, .3, "rotate(-8deg)"], [.52, .3, 0, "scale(1.12,.84)"], [.7, .16, .05], [1, 0, 0]] };
  },
  hug(s, t) {
    s.go(s.w, [HOME, [.14, .08, .05, "rotate(-5deg)"], [.28, .18, 0, "rotate(5deg)"], [.42, .28, .05, "rotate(-5deg)"], [.56, .4, 0, "rotate(5deg)"], [.72, .5, .03, "scale(1.12,.97)"], [.82, .5, .03, "scale(1.12,.97)", 1, "in"], [1, .62, 0, "scale(.95,1.04) rotate(4deg)"]], t);
    s.part(s.w, "arm", [[0, 0], [.6, -24], [.82, -30], [1, 16]], t); const x = (s.at[0].x + s.at[1].x) / 2 + s.way[s.w].x * .3;
    s.rise(s.card ? s.at[s.l].x : x, s.at[s.l].y, { k: "heart", n: 10, high: .9, wide: .8, ms: 1100, gap: 70, at: t * .84, drop: false }); s.hear(t * .5, "purr", { gain: .7 });
    return { w: [[0, .62, 0, "scale(.95,1.04) rotate(4deg)"], [.4, .6, 0, "scale(1,1) rotate(-3deg)"], [.6, .3, .06], [1, 0, 0]], l: [[0, 0, 0, "scale(.86,1.1)"], [.2, 0, 0, "scale(.88,1.08) rotate(3deg)"], [.4, 0, 0, "scale(.86,1.1) rotate(-3deg)"], [.62, -.05, .1], [.78, -.03, 0, "scale(1.1,.88)"], [1, 0, 0]] };
  },
  throw(s, t) {
    const a = s.side(s.w, .2), b = s.side(s.l, .1), k = s.k;
    s.go(s.w, [HOME, [.26, -.06, 0, "scale(1.05,.93) rotate(-8deg)"], [.52, -.08, 0, "scale(1.06,.92) rotate(-11deg)", 1, "in"], [.66, .09, .03, "rotate(9deg)"], [1, .05, 0]], t);
    s.part(s.w, "head", [[0, 0], [.5, -14], [.66, 14], [1, 0]], t); s.whirl(a.x, a.y, { k, n: 8, r: .5, ms: t * .5, gap: 12, at: t * .08, turns: 1 });
    s.piece(k === "flake" ? BIG.snowball() : bit(k), a.x, a.y, s.size * .44, [[0, 0, 0, .3, 0, 0], [.15, (b.x - a.x) * .12, (b.y - a.y) * .12 - s.size * .06, 1, 40, 1], [.55, (b.x - a.x) * .55, (b.y - a.y) * .55 - s.size * .16, 1.1, 190, 1], [1, b.x - a.x, b.y - a.y, .95, 360, 1]], t * .4, { at: t * .6, css: s.tint(k, 1) });
    s.fling(a, b, { k, n: 7, size: .15, ms: t * .36, gap: 16, at: t * .63 }); s.hear(t * .56, k === "bolt" ? "zap" : k === "flame" ? "fire" : k === "flake" ? "ice" : k === "sparkle" ? "chimes" : k === "splat" ? "gurgle" : "whoosh");
    s.when(t, () => s.rise(s.at[s.l].x, s.at[s.l].y, { k, n: 10, high: .5 }));
  },
  roll(s, t) {
    const a = s.at[s.w], v = s.way[s.w], y = a.foot - s.size * .27;
    s.go(s.w, [HOME, [.2, -.08, 0, "scale(1.06,.92)"], [.4, -.09, 0, "scale(1.08,.9) rotate(-6deg)", 1, "in"], [.54, .1, .02, "rotate(9deg)"], [1, .04, 0]], t); s.hear(t * .46, "stones"); s.hear(t * .5, "rumble");
    s.piece(BIG.boulder(), a.x, y, s.size * .6, [[0, v.x * .1, v.y * .1 - s.size * .5, .5, 0, 0], [.18, v.x * .26, v.y * .26, 1, 60 * s.dir, 1, "in"], [1, v.x * .8, v.y * .8, 1, 420 * s.dir, 1]], t * .58, { at: t * .42 });
    for (const q of [.6, .7, .8, .9]) s.dust(s.w, .3 + (q - .6) * 1.4, t * q, 4);
    s.when(t, () => { s.quake(10, 300); s.rise(s.at[s.l].x, s.at[s.l].foot, { k: "stone", n: 10, high: .7 }); });
  },
  // A vine reaches over and gives a tug.
  pull(s, t) {
    const a = s.at[s.w], v = s.way[s.w], turn = Math.atan2(v.y, v.x) * 180 / Math.PI, len = Math.hypot(v.x, v.y);
    s.go(s.w, [HOME, [.16, -.03, 0, "scale(1.06,.93)"], [.34, .06, 0, "rotate(8deg)"], [.56, .02, 0], [.74, -.1, 0, "scale(1.06,.93) rotate(-9deg)"], [1, -.1, 0, "scale(1.06,.93) rotate(-11deg)"]], t);
    s.go(s.l, [HOME, [.2, 0, .03], [.4, 0, 0], [.56, 0, 0], [.74, .2, 0, "rotate(9deg)"], [1, .26, .02, "rotate(12deg)"]], t);
    for (const d of [-.05, .05]) s.piece(`<svg class="big1" viewBox="0 0 400 40" preserveAspectRatio="none" style="height:${(s.size * .12).toFixed(0)}px"><path d="M4 20q32-28 64 0t64 0 64 0 64 0 64 0 72 0" fill="none" stroke="${d < 0 ? "#2f8445" : "#5cb84f"}" stroke-width="11" stroke-linecap="round"/></svg>`, a.x + v.x * .5, a.y + v.y * .5 + s.size * d, len * .72, [[0, -v.x * .32, -v.y * .32, .1, turn, 0], [.35, 0, 0, 1, turn, 1], [.7, 0, 0, 1, turn, 1], [.95, -v.x * .1, 0, .9, turn, 1], [1, -v.x * .2, 0, .8, turn, 0]], t * .82, { at: t * .2 });
    s.hear(t * .3, "leaves"); s.when(t * .4, () => s.rise(s.at[s.l].x, s.at[s.l].y, { k: "leaf", n: 8, high: .5 }));
    return { l: [[0, .26, .02, "rotate(12deg)"], [.24, -.02, .16, "rotate(-14deg)"], [.46, -.12, 0, "scale(1.1,.86)"], [.7, -.05, .05], [1, 0, 0]] };
  },

  // ---- quick ones, against somebody who comes stamping along
  dash(s, t) {
    s.go(s.w, [HOME, [.14, -.05, 0, "scale(1.08,.9)", 1, "out"], [.3, -.16, .18, "rotate(-7deg)"], [.44, -.18, 0, "scale(1.08,.88)"], [.64, -.18, 0, "scale(1.12,.84) rotate(-6deg)", 1, "in"], [1, .31, .01, "scale(1.1,.94) rotate(7deg)"]], t);
    s.part(s.w, "head", [[0, 0], [.6, -8], [1, 12]], t); s.dust(s.w, -.18, t * .64, 10); s.streaks(s.w, -.2, .3, t * .68, t * .34); s.hear(t * .62, "whoosh");
    const a = s.at[s.w], v = s.way[s.w]; for (let i = 0; i < 5; i++) s.when(t * (.7 + i * .055), () => s.rise(a.x + v.x * (-.16 + i * .08), a.foot, { n: 3, high: .25, wide: .25, size: .12, ms: 460 }));
  },
  zigzag(s, t) {
    s.go(s.w, [HOME, [.12, -.05, 0, "scale(1.08,.9)"], [.26, -.16, .16, "rotate(-7deg)"], [.4, -.17, 0, "scale(1.1,.86)"], [.54, -.04, .4, "rotate(-9deg)"], [.68, .04, .02, "scale(1.08,.9)"], [.82, .18, .34, "rotate(-9deg)"], [1, .32, .03, "rotate(9deg)"]], t);
    s.wings(s.w, FLAP, t); for (const [q, f] of [[.4, -.17], [.68, .04]]) { s.dust(s.w, f, t * q, 5); s.hear(t * q, "whoosh", { rate: 1.3, gain: .7 }); s.when(t * q, () => s.rise(s.at[s.w].x + s.way[s.w].x * f, s.at[s.w].foot, { n: 5, high: .4, wide: .4, ms: 480 })); }
  },
  swoop(s, t) {
    const far = s.card ? .27 : .33;
    s.go(s.w, [HOME, [.12, 0, 0, "scale(1.12,.84)", 1, "out"], [.4, -.06, 1.05, "rotate(-14deg)"], [.62, .06, 1.12, "rotate(12deg)", 1, "in"], [1, far, .26, "scale(1.06) rotate(24deg)"]], t);
    s.wings(s.w, [[0, 0], [.12, -22], [.26, 36], [.4, -26], [.54, 30], [.66, 34], [1, 40]], t); s.dust(s.w, 0, t * .12); s.hear(t * .1, "wings"); s.hear(t * .62, "whoosh");
    const a = s.at[s.w], v = s.way[s.w]; s.fling({ x: a.x + v.x * .05, y: a.y - a.h * (s.card ? .5 : 1) }, { x: a.x + v.x * .36, y: a.y + v.y * .36 - a.h * .1 }, { n: 7, ms: t * .4, at: t * .66, gap: 16, arc: 0, wide: .4 });
    return { w: [[0, far, .26, "scale(1.06) rotate(24deg)"], [.26, .24, .62, "rotate(-14deg)"], [.62, .03, .36, "rotate(-5deg)"], [.86, 0, 0, "scale(1.1,.87)"], [1, 0, 0]] };
  },
  slide(s, t) {
    s.go(s.w, [HOME, [.14, -.07, 0, "scale(1.08,.9)", 1, "out"], [.28, -.17, .13, "rotate(-7deg)"], [.42, -.18, 0, "scale(1.12,.84)"], [.62, -.18, 0, "scale(1.18,.72) rotate(5deg)", 1, "in"], [1, .33, 0, "scale(1.2,.72) rotate(8deg)"]], t);
    s.streaks(s.w, -.2, .3, t * .66, t * .36); s.hear(t * .6, s.k === "flake" ? "ice" : s.k === "drop" ? "splash" : "whoosh"); s.wings(s.w, [[0, 0], [.5, 0], [.64, 40], [1, 46]], t);
    const a = s.at[s.w], v = s.way[s.w]; for (let i = 0; i < 7; i++) s.when(t * (.64 + i * .05), () => s.rise(a.x + v.x * (-.2 + i * .08), a.foot + v.y * .1, { n: 4, high: .35, wide: .3, size: .15, ms: 520 }));
    return { w: [[0, .33, 0, "scale(1.2,.72) rotate(8deg)"], [.26, .4, .02, "scale(1.1,.86)"], [.5, .24, .3, "rotate(-8deg)"], [.8, .02, 0, "scale(1.1,.87)"], [1, 0, 0]] };
  },
  // Gone, and there again nearer by.
  blink(s, t) {
    const a = s.at[s.w], v = s.way[s.w], puff = (f) => { s.rings(a.x + v.x * f, a.y + v.y * f, { n: 1, size: 1.5, ms: 420 }); s.whirl(a.x + v.x * f, a.y + v.y * f, { n: 10, r: .5, ms: 460, gap: 6, turns: .8 }); };
    s.go(s.w, [HOME, [.14, 0, 0, "scale(1.06)"], [.24, 0, 0, "scale(.3)", 0], [.26, .3, .04, "scale(.3)", 0], [.72, .3, .04, "scale(.3)", 0], [.84, .3, .04, "scale(1.12)", 1], [.9, .28, 0, "scale(1.02)", 1, "in"], [1, .34, 0, "scale(1.05) rotate(6deg)", 1]], t);
    s.when(t * .18, () => { sound.trick(); puff(0); }); s.wonder(s.l, t * .5, .4); s.when(t * .74, () => { sound.play("pop"); puff(.3); });
  },
  // Down into the ground, or the water, and up again.
  tunnel(s, t) {
    const a = s.at[s.w], v = s.way[s.w], wet = s.k === "drop", low = s.card ? "scale(.3)" : "scale(1.1,.3)", k = wet ? "drop" : "stone";
    s.go(s.w, [HOME, [.1, 0, 0, "scale(1.08,.9)"], [.18, 0, .12, "scale(.96,1.05)"], [.28, 0, -.06, low, 1], [.3, 0, -.08, low, 0], [.76, .3, -.08, low, 0], [.8, .3, -.04, low, 1], [.9, .31, .24, "scale(.95,1.06)", 1], [1, .34, .16, "rotate(8deg)", 1]], t);
    const go = (f) => s.rise(a.x + v.x * f, a.foot + v.y * f, { k, n: 10, high: .6, wide: .7 }); s.when(t * .24, () => { sound.play(wet ? "splash" : "sand"); go(0); }); s.when(t * .78, () => { sound.play(wet ? "splash" : "stones"); go(.3); });
    if (wet) s.rings(a.x, a.foot, { n: 3, size: 1.5, flat: .28, at: t * .26, c: "#bfe9fb" });
    s.piece(wet ? `<b class="wv" style="border-color:#bfe9fb"></b>` : BIG.mound(), a.x, a.foot - s.size * .1, s.size * .5, [[0, 0, 0, .3, 0, 0], [.12, 0, 0, 1, 0, 1], [.35, v.x * .08, v.y * .08, .9, -3, 1], [.6, v.x * .18, v.y * .18, 1.05, 3, 1], [.9, v.x * .3, v.y * .3, 1, 0, 1], [1, v.x * .3, v.y * .3, .6, 0, 0]], t * .5, { at: t * .28, css: wet ? `height:${(s.size * .14).toFixed(0)}px` : "" }); s.wonder(s.l, t * .52, .4);
  },

  // ---- clever ones, against somebody who is there at once
  hide(s, t) {
    const a = s.at[s.w], what = /cloud/.test(s.name) ? "cloud" : /mud/.test(s.name) ? "mud" : /fern|moss|freeze/.test(s.name) ? "fern" : /rock|still/.test(s.name) ? "boulder" : { leaf: "fern", stone: "boulder", drop: "mud", feather: "cloud", ghost: "cloud" }[s.k] || "fern";
    const w = a.w * ({ fern: 1.15, boulder: .82, cloud: 1.25, mud: 1.15 })[what], tall = w * ({ fern: 190 / 220, boulder: 1, cloud: 150 / 260, mud: 120 / 220 })[what], y = a.foot - tall * .47 - (what === "cloud" ? a.h * .22 : 0);
    s.go(s.w, [HOME, [.1, 0, 0, "scale(1.08,.9)"], [.18, 0, 0, "scale(.72)"], [.22, 0, 0, "scale(.6)", 0], [.8, 0, 0, "scale(.6)", 0], [.84, .01, .06, "scale(.8)", 1], [.92, .05, .2, "scale(1.12)", 1], [1, .17, .05, "scale(1.08) rotate(5deg)", 1]], t);
    s.piece(what === "cloud" ? BIG.cloud("#fff") : BIG[what](), a.x, y, w, [[0, 0, tall * .3, .1, 0, 0, "out"], [.12, 0, 0, 1.08, 0, 1], [.2, 0, 0, 1, 0, 1], [.5, 0, 0, 1, 0, 1], [.55, 0, 0, 1, -4, 1], [.6, 0, 0, 1, 4, 1], [.65, 0, 0, 1, -3, 1], [.7, 0, 0, 1, 0, 1], [.92, 0, 0, 1, 0, 1], [1, 0, tall * .1, 1.15, 0, 0]], t * .86, { at: t * .08 });
    s.hear(t * .1, { fern: "leaves", boulder: "stones", cloud: "whoosh", mud: "gurgle" }[what]); s.wonder(s.l, t * .46); s.hear(t * .56, { fern: "leaves", boulder: "stones", cloud: "bubbles", mud: "gurgle" }[what], { gain: .5 });
    s.when(t * .84, () => { s.rise(a.x, a.y, { k: { fern: "leaf", boulder: "stone", cloud: "puff", mud: "splat" }[what], n: 12, high: .7, wide: .9 }); sound.play("pop"); });
  },
  dazzle(s, t) {
    const a = s.at[s.w], spread = /tail/.test(s.name) ? "tail" : "head";
    s.go(s.w, [HOME, [.14, 0, 0, "scale(1.1,.86)"], [.28, 0, .06, "scale(1.16)"], [.44, 0, .02, "scale(1.1)"], [.6, 0, .06, "scale(1.16)"], [.76, 0, .02, "scale(1.1)"], [.86, -.02, 0, "scale(1.08,.9)", 1, "in"], [1, .2, .02, "scale(1.08) rotate(6deg)"]], t); s.go(s.l, SWAY, t);
    s.part(s.w, spread, [[0, 0], [.28, -10], [.44, 8], [.6, -10], [.76, 8], [1, 0]], t); s.wings(s.w, [[0, 0], [.28, 30], [.8, 26], [1, 0]], t);
    s.piece(BIG.rays(TINTS[s.k] ? TINTS[s.k][1] : "#fff3b0"), a.x, a.y, s.size * 2.5, [[0, 0, 0, .1, 0, 0, "out"], [.2, 0, 0, 1, 12, .85], [.85, 0, 0, 1.05, 46, .85], [1, 0, 0, 1.2, 56, 0]], t * .8, { at: t * .14, under: true });
    const b = s.side(s.w, .2), c = s.side(s.l, .3); for (const q of [.26, .44, .6]) { s.rings(b.x, b.y, { n: 1, size: 2.2, ms: 560, at: t * q, c: (TINTS[s.k] || TINTS.star)[0] }); s.fling(b, c, { n: 4, size: .16, ms: t * .3, at: t * q, gap: 20, arc: .1 }); }
    s.hear(t * .2, "chimes"); s.dizzy(s.l, t * .46, t * .54, .36);
  },
  tickle(s, t) {
    const a = s.at[s.w], v = s.way[s.w], puff = (f) => { s.whirl(a.x + v.x * f, a.y + v.y * f, { k: s.k === "feather" ? "feather" : s.k, n: 9, r: .45, ms: 420, gap: 6, turns: .8 }); };
    s.when(t * .16, () => { sound.trick(); puff(0); }); s.wonder(s.l, t * .42);
    if (s.card) s.go(s.w, [HOME, [.12, 0, 0, "scale(1.06)"], [.22, 0, 0, "scale(.3)", 0], [.72, 0, 0, "scale(.3)", 0], [.82, .02, 0, "scale(1.06)", 1], [.88, .06, 0, "rotate(-6deg)", 1], [.94, .06, 0, "rotate(6deg)", 1], [1, .12, 0, "rotate(-6deg)", 1]], t);
    // Round to the back, quick as a flash.
    else s.go(s.w, [HOME, [.12, 0, 0, "scale(1.08,.9)"], [.22, 0, 0, "scale(.4)", 0], [.24, .84, 0, "scaleX(-1) scale(.4)", 0], [.66, .84, 0, "scaleX(-1) scale(.4)", 0], [.76, .84, .05, "scaleX(-1) scale(1.08)", 1], [.84, .78, 0, "scaleX(-1) rotate(8deg)"], [.92, .78, 0, "scaleX(-1) rotate(-6deg)"], [1, .76, 0, "scaleX(-1) rotate(8deg)"]], t);
    s.part(s.w, "arm", [[0, 0], [.76, 0], [.82, 18], [.88, -14], [.94, 18], [1, -14]], t); s.when(t * .7, () => { sound.play("pop"); puff(s.card ? 0 : .84); }); s.hear(t * .84, "laugh", { rate: 1.3, gain: .7 });
    return s.card ? {} : { w: [[0, .76, 0, "scaleX(-1) rotate(8deg)"], [.16, .78, 0, "scaleX(-1) scale(1.1,.84)", 1, "out"], [.46, .4, .95, "scaleX(-1) rotate(-8deg)"], [.8, 0, 0, "scaleX(-1) scale(1.12,.84)"], [.9, 0, 0, "scaleX(-1)"], [1, 0, 0]], l: [[0, .5, 0], [.12, .48, .08, "rotate(-8deg)"], [.24, .46, 0, "rotate(8deg)"], [.36, .42, .08, "rotate(-8deg)"], [.5, .3, 0, "scale(1.08,.9)"], [.75, .1, .05], [1, 0, 0]] };
  },
  sing(s, t) {
    s.go(s.w, [HOME, [.12, 0, 0, "scale(1.08,.88)"], [.26, 0, .03, "scale(.96,1.07)"], [.4, 0, 0, "scale(1.06,.94)"], [.54, 0, .03, "scale(.96,1.07)"], [.68, 0, 0, "scale(1.06,.94)"], [.82, 0, .03, "scale(.96,1.07)", 1, "in"], [1, .16, .03, "scale(1.06) rotate(6deg)"]], t); s.go(s.l, SWAY, t);
    s.part(s.w, "head", [[0, 0], [.12, 8], [.26, -16], [.4, -6], [.54, -16], [.68, -6], [.82, -16], [1, 6]], t); s.wings(s.w, [[0, 0], [.26, 20], [.4, 0], [.54, 20], [.68, 0], [.82, 20], [1, 0]], t);
    const b = s.side(s.w, .2), c = s.at[s.l], d = { x: c.x + s.way[s.l].x * .36, y: c.y + s.way[s.l].y * .36 - c.h * .3 }; for (const q of [.2, .38, .56, .74]) { s.fling({ x: b.x, y: b.y - s.at[s.w].h * .3 }, d, { k: "note", n: 3, size: .2, ms: t * .36, at: t * q, gap: 50, arc: .4, turn: 30 }); s.rings(b.x, b.y - s.at[s.w].h * .25, { n: 1, size: 1.6, ms: 520, at: t * q }); }
    s.when(t * .18, () => cry(s.g.who[s.w], 1.1)); s.when(t * .6, () => cry(s.g.who[s.w], 1.35, .8)); s.dizzy(s.l, t * .62, t * .4, .36);
  },
  cloud(s, t) {
    const b = s.side(s.w, .25), c = s.at[s.l], d = { x: c.x + s.way[s.l].x * .37, y: c.y + s.way[s.l].y * .37 };
    s.go(s.w, [HOME, [.18, -.05, 0, "scale(1.07,.92) rotate(-8deg)"], [.3, .05, .02, "scale(1.05) rotate(8deg)"], [.6, .05, .01, "scale(1.05) rotate(6deg)"], [.8, .02, 0], [.86, 0, 0, "scale(1.08,.9)", 1, "in"], [1, .2, .02, "rotate(7deg)"]], t); s.go(s.l, SWAY, t);
    s.part(s.w, "head", [[0, 0], [.18, -14], [.3, 12], [.6, 10], [1, 0]], t); s.fling(b, d, { n: 16, size: .24, ms: t * .42, gap: t * .022, at: t * .26, arc: .15, wide: .8 }); s.whirl(d.x, d.y, { n: 18, size: .24, r: .7, ms: t * .55, gap: t * .016, at: t * .42, turns: 1.1, under: s.card });
    s.hear(t * .24, { bubble: "bubbles", puff: "whoosh", flake: "ice", dot: "sand", leaf: "leaves", drop: "bubbles" }[s.k] || "bubbles"); s.when(t, () => { sound.play("pop"); s.rise(d.x, d.y, { n: 12, high: .5, wide: .9, ms: 520, gap: 6 }); });
  },
  loop(s, t) {
    if (s.card) s.go(s.w, [HOME, [.12, 0, 0, "scale(1.08,.9)"], [.3, .1, .6, "rotate(-8deg)"], [.45, 0, .95], [.6, -.12, .6, "rotate(8deg)"], [.74, -.06, .05], [.84, -.06, 0, "rotate(-6deg)", 1, "in"], [1, .2, .03, "rotate(6deg)"]], t);
    else s.go(s.w, [HOME, [.1, -.04, 0, "scale(1.1,.86)"], [.26, .14, .42, "rotate(-50deg)"], [.42, .06, 1, "rotate(-170deg)"], [.56, -.14, .62, "rotate(-270deg)"], [.7, -.06, .08, "rotate(-350deg)"], [.84, -.06, .02, "rotate(-366deg)", 1, "in"], [1, .22, .1, "rotate(-352deg)"]], t);
    s.go(s.l, SWAY, t); s.wings(s.w, FLAP, t); const a = s.at[s.w]; s.whirl(a.x, a.y - a.h * .4, { k: "wind", n: 9, size: .28, r: .8, ms: t * .6, gap: 24, at: t * .1, flat: .9, turns: 1, under: true }); s.hear(t * .1, "wings"); s.hear(t * .4, "whoosh"); s.dizzy(s.l, t * .46, t * .54, .36);
    return s.card ? {} : { w: [[0, .22, .1, "rotate(-352deg)"], [.3, .18, .2, "rotate(-364deg)"], [.8, 0, 0, "rotate(-360deg)"], [1, 0, 0, "rotate(-360deg)"]] };
  },
  spin(s, t) {
    const turn = s.card ? [[.24, 0, .02, "rotate(-7deg)"], [.36, 0, .02, "rotate(7deg)"], [.48, 0, .02, "rotate(-7deg)"], [.6, 0, .02, "rotate(7deg)"], [.72, 0, .02, "rotate(-7deg)"]] : [[.22, 0, .02, "scaleX(-1)"], [.33, 0, .03], [.44, 0, .02, "scaleX(-1)"], [.55, 0, .03], [.66, 0, .02, "scaleX(-1)"], [.77, 0, .02]];
    s.go(s.w, [HOME, [.12, 0, 0, "scale(1.1,.86)"], ...turn, [.86, -.03, 0, "scale(1.08,.9)", 1, "in"], [1, .2, .02, "rotate(7deg)"]], t); s.go(s.l, SWAY, t);
    const a = s.at[s.w]; for (const q of [.14, .34, .54]) s.rings(a.x, a.foot - s.size * .1, { n: 1, size: 1.7, flat: .34, at: t * q, ms: 480 }); s.whirl(a.x, a.y, { n: 12, r: .75, ms: t * .5, gap: 22, at: t * .12, flat: .3, turns: 1.8 }); s.hear(t * .1, "whirl"); s.dizzy(s.l, t * .46, t * .54, .36);
  },
  dodge(s, t) {
    s.go(s.w, [HOME, [.12, 0, .03, "rotate(-6deg)"], [.2, 0, 0, "scale(1.12,.84)", 1, "out"], [.4, -.05, .7, "rotate(-9deg)"], [.52, -.04, .72, "rotate(6deg)", 1, "in"], [.7, -.03, 0, "scale(1.14,.82)"], [.8, -.04, 0], [.88, -.05, 0, "scale(1.07,.92)", 1, "in"], [1, .2, .02, "rotate(8deg)"]], t);
    s.part(s.w, "head", [[0, 0], [.08, -14], [.14, 8], [.2, -14], [.5, 0], [.88, -8], [1, 14]], t); s.dust(s.w, 0, t * .2); s.dust(s.w, 0, t * .7); s.hear(t * .18, "boing"); s.wonder(s.l, t * .5);
  },
  // Look over there! What is it? A butterfly, or a fish.
  look(s, t) {
    const a = s.at[s.w], x = s.W * .5, y = Math.max(s.size * .2, Math.min(...s.at.map((q) => q.top)) - s.size * .02), fish = /fish/.test(s.name), art = fish ? `<svg class="big1" viewBox="0 0 120 70"><path d="M8 12l26 20c12-16 30-24 48-22 18 2 30 14 34 25-4 11-16 23-34 25-18 2-36-6-48-22L8 58c6-14 6-32 0-46z" fill="#8fb5c4"/><path d="M40 40c20 12 48 12 74-2-6 10-17 20-32 22-16 2-32-6-42-20z" fill="#5c8496"/><circle cx="94" cy="30" r="6" fill="#fff"/><circle cx="95" cy="30" r="3.500" fill="#22303a"/></svg>` : BIG.butterfly();
    s.go(s.w, [HOME, [.1, 0, .1], [.2, 0, 0, "scale(1.06,.93)"], [.32, 0, .03, "rotate(-9deg)"], [.6, 0, 0, "rotate(-9deg)"], [.78, 0, 0], [.86, -.03, 0, "scale(1.07,.91)", 1, "in"], [1, .2, .02, "rotate(8deg)"]], t); s.go(s.l, [HOME, [.1, -.05, 0, "scale(1.08,.92)"], [.32, .38, 0, "rotate(5deg)"], [.44, .35, 0, "rotate(-9deg)"], [.7, .35, .02, "rotate(-12deg)"], [.85, .35, 0, "rotate(-9deg)"], [1, .35, 0, "rotate(-6deg)"]], t);
    s.part(s.w, "head", [[0, 0], [.3, -16], [.6, -16], [1, 14]], t); s.part(s.l, "head", [[0, 0], [.36, 0], [.48, -20], [.86, -20], [1, -8]], t);
    const d = s.size; s.piece(art, x, y, d * .3, [[0, -s.dir * d * .8, d * .1, .6, -10, 0], [.15, -s.dir * d * .5, -d * .05, 1, 8, 1], [.35, -s.dir * d * .2, d * .08, .9, -8, 1], [.55, s.dir * d * .1, -d * .04, 1.05, 8, 1], [.75, s.dir * d * .35, d * .06, .9, -8, 1], [1, s.dir * d * .9, -d * .2, .8, 10, 0]], t * .95, { at: t * .12, css: s.dir < 0 ? "scale:-1 1" : "" }); s.hear(t * .14, fish ? "splash" : "chimes", { gain: .7 }); s.hear(t * .1, "trick");
  },
};

// ---------- battles: the specials ----------
// A special is a show. First it gets dark and the one who does it is seen close up, with its name in big letters. Then comes
// what belongs to its name or its kind: a wave for water, a rainbow, a night with a moon. The other one can only hold on tight.
const LOUD = (s, i, k = .8, g = 1) => cry(s.g.who[i], k, g);
const HOPS = [HOME, [.45, -.02, 0, "scale(1.07,.92)"], [.56, -.03, .16, "rotate(-6deg)"], [.66, -.03, 0, "scale(1.1,.86)"], [.77, -.03, .2, "rotate(6deg)"], [.88, -.03, 0, "scale(1.1,.86)"], [1, -.04, .1, "rotate(-8deg)"]];

const SHOWS = {
  roar(s, t) {
    const a = s.at[s.w], x = a.x + s.way[s.w].x * (s.card ? .2 : .16), y = a.y - a.h * (s.card ? 0 : .22), b = s.at[s.l];
    s.go(s.w, [HOME, [.14, -.05, 0, "scale(1.08,.9) rotate(-9deg)"], [.25, .04, .03, "scale(1.14) rotate(8deg)"], [.38, .02, .01, "scale(1.1) rotate(4deg)"], [.5, .05, .03, "scale(1.15) rotate(8deg)"], [.64, .02, .01, "scale(1.1) rotate(4deg)"], [.78, -.06, 0, "scale(1.1,.88) rotate(-10deg)", 1, "in"], [1, .1, .03, "scale(1.18) rotate(9deg)"]], t);
    s.go(s.l, [HOME, [.24, 0, 0], [.36, -.04, 0, "rotate(-8deg)"], [.5, -.02, 0, "scale(1.06,.93)"], [.62, -.06, 0, "rotate(-10deg)"], [.8, -.05, 0, "scale(1.09,.89)"], [1, -.07, 0, "scale(1.1,.88) rotate(-6deg)"]], t);
    s.part(s.w, "head", [[0, 0], [.14, 14], [.25, -18], [.38, -8], [.5, -20], [.64, -8], [.78, 14], [1, -20]], t); s.wings(s.w, [[0, 0], [.14, -10], [.25, 30], [.5, 32], [.78, -14], [1, 40]], t);
    for (const [q, n] of [[.22, 3], [.47, 3], [.84, 2]]) { s.rings(x, y, { n, size: 3.4, ms: 760, gap: 120, at: t * q }); s.when(t * q, () => { s.quake(6, 300); LOUD(s, s.w, q > .8 ? .7 : .85); }); s.fling({ x, y }, b, { n: 8, ms: t * .3, at: t * q, gap: 22, arc: .1, wide: 1.1 }); }
  },
  charge(s, t) {
    const back = (q, n) => { s.dust(s.w, -.12, t * q, n); s.hear(t * q, "sand", { gain: .7, rate: .9 }); };
    s.go(s.w, [HOME, [.1, -.1, 0, "scale(1.05,.95)"], [.2, -.1, 0, "rotate(-6deg)"], [.27, -.12, 0, "scale(1.08,.9)"], [.36, -.1, 0, "rotate(-6deg)"], [.43, -.12, 0, "scale(1.08,.9)"], [.54, -.14, 0, "scale(1.12,.84) rotate(-7deg)"], [.66, -.15, 0, "scale(1.14,.82) rotate(-8deg)", 1, "in"], [1, .64, .03, "scale(1.12,.96) rotate(9deg)"]], t);
    s.part(s.w, "head", [[0, 0], [.2, 12], [.27, -6], [.36, 12], [.43, -6], [.66, -16], [1, 20]], t); s.wings(s.w, FLAP, t); back(.2, 5); back(.36, 5); back(.66, 14); s.streaks(s.w, -.1, .6, t * .68, t * .3); s.hear(t * .64, "rumble"); s.hear(t * .7, "whoosh");
    const a = s.at[s.w], v = s.way[s.w]; for (let i = 0; i < 8; i++) s.when(t * (.7 + i * .035), () => s.rise(a.x + v.x * (-.1 + i * .08), a.foot + v.y * (-.1 + i * .08), { n: 4, high: .5, wide: .35, size: .17, ms: 560, gap: 8 })); s.when(t * .1, () => LOUD(s, s.w));
  },
  spin(s, t) {
    const st = [HOME, [.08, 0, 0, "scale(1.12,.84)"]], n = 12; for (let i = 0; i <= n; i++) { const q = i / n, far = q < .5 ? 0 : (q - .5) * 1.1; st.push([.14 + q * .8, far, .04 + .05 * Math.sin(q * 9), s.card ? `rotate(${i % 2 ? 7 : -7}deg)` : i % 2 ? "scaleX(-1) scale(1.06)" : "scale(1.06)"]); } st.push([1, .6, .05, "scale(1.1) rotate(6deg)"]);
    s.go(s.w, st, t); const a = s.at[s.w], v = s.way[s.w], C = TINTS[s.k] || TINTS.star;
    s.piece(BIG.twist(C[1], C[0]), a.x, a.y, s.size * 1.35, [[0, 0, 0, .2, 0, 0], [.2, 0, 0, .9, 4, .9], [.35, 0, 0, 1, -4, .9], [.55, v.x * .05, v.y * .05, 1.05, 5, .9], [.75, v.x * .25, v.y * .25, 1.05, -5, .9], [1, v.x * .6, v.y * .6, 1.15, 4, .9]], t * .9, { at: t * .1, under: true });
    s.whirl(a.x, a.y, { n: 16, r: .9, ms: t * .5, gap: 24, at: t * .12, flat: .4, turns: 2.4 }); for (const q of [.1, .4, .7]) s.hear(t * q, "whirl"); s.dust(s.w, 0, t * .16, 10);
    s.fling(a, s.at[s.l], { n: 12, ms: t * .3, gap: 18, at: t * .66, arc: .15 }); s.when(t * .1, () => LOUD(s, s.w, .9)); s.when(t, () => { s.quake(12, 380); s.whirl(s.at[s.l].x, s.at[s.l].y, { n: 12, r: .8, ms: 620, gap: 8, turns: 1 }); });
  },
  dive(s, t) {
    const a = s.at[s.w], v = s.way[s.w], b = s.at[s.l], top = s.card ? 1 : 1.9;
    s.go(s.w, [HOME, [.1, 0, 0, "scale(1.14,.8)", 1, "out"], [.28, .02, top * .7, "rotate(-12deg)", 1], [.38, .06, top, "rotate(-6deg)", 0], [.72, .5, top, "rotate(20deg)", 0, "in"], [.78, .52, top * .8, "rotate(22deg)", 1, "in"], [1, .62, .2, "scale(1.1) rotate(24deg)", 1]], t);
    s.wings(s.w, [[0, 0], [.1, -24], [.2, 38], [.28, -20], [.38, 34], [.72, 40], [1, 46]], t); s.go(s.l, [HOME, [.3, 0, 0], [.42, 0, .02, "rotate(-8deg)"], [.62, 0, 0, "rotate(-10deg)"], [.78, -.02, 0, "scale(1.12,.84)"], [1, -.03, 0, "scale(1.16,.78)"]], t); s.part(s.l, "head", [[0, 0], [.42, -20], [.7, -22], [.8, 6], [1, 10]], t);
    s.dust(s.w, 0, t * .12, 12); s.hear(t * .08, "wings"); s.hear(t * .16, "wings"); s.wonder(s.l, t * .46, 0); s.when(t * .3, () => LOUD(s, s.w, 1.1, .7)); s.hear(t * .7, "whoosh", { rate: .8 });
    // Its shadow gets bigger, and then it is there.
    s.piece(`<b class="wv sha"></b>`, b.x, b.foot, s.size * 1.1, [[0, 0, 0, .2, 0, 0], [.4, 0, 0, .5, 0, .5], [1, 0, 0, 1.1, 0, 1]], t * .5, { at: t * .48, css: `height:${(s.size * .24).toFixed(0)}px`, under: true });
    s.fling({ x: a.x + v.x * .3, y: -s.size * .2 }, { x: b.x, y: b.y - b.h * .2 }, { n: 14, ms: t * .26, gap: 14, at: t * .72, arc: 0, wide: .8 });
    s.when(t, () => { s.quake(14, 420); s.rings(b.x, b.foot, { n: 2, size: 2.8, flat: .28 }); s.dust(s.l, 0, 0, 14); s.rise(b.x, b.y, { n: 12, high: .8, wide: 1 }); });
    return { w: [[0, .62, .2, "scale(1.1) rotate(24deg)"], [.24, .44, .7, "rotate(-12deg)"], [.6, .06, .4, "rotate(-5deg)"], [.84, 0, 0, "scale(1.1,.87)"], [1, 0, 0]] };
  },
  quake(s, t) {
    const a = s.at[s.w], b = s.at[s.l], v = s.way[s.w], len = Math.hypot(v.x, v.y), turn = Math.atan2(v.y, v.x) * 180 / Math.PI;
    s.go(s.w, [HOME, [.08, 0, 0, "scale(1.1,.86)"], [.17, 0, .28, "rotate(-5deg)", 1, "in"], [.26, 0, 0, "scale(1.16,.8)"], [.34, 0, 0, "scale(1.08,.9)"], [.44, 0, .42, "rotate(5deg)", 1, "in"], [.54, 0, 0, "scale(1.18,.78)"], [.62, 0, 0, "scale(1.12,.84)", 1, "out"], [.78, .02, .85, "scale(1.04)"], [.86, .03, .85, "scale(1.08)", 1, "in"], [1, .04, 0, "scale(1.24,.72)"]], t); s.go(s.l, HOPS, t);
    [[.26, 8], [.54, 11]].forEach(([q, d]) => s.when(t * q, () => { s.quake(d, 320); sound.play("stones"); s.rings(a.x, a.foot, { n: 1, size: 2.2, flat: .26, c: "#fff6dc" }); s.dust(s.w, 0, 0, 10); s.rise(b.x, b.foot, { k: "stone", n: 5, high: .4, wide: .8 }); })); s.when(t * .1, () => LOUD(s, s.w));
    s.when(t * .96, () => s.piece(BIG.crack(), a.x + v.x * .52, a.foot + v.y * .52, len * .95, [[0, -v.x * .4, -v.y * .4, .1, turn, 0, "out"], [.12, 0, 0, 1, turn, 1], [.7, 0, 0, 1, turn, 1], [1, 0, 0, 1, turn, 0]], 1100, { under: true }));
    s.when(t, () => { s.quake(17, 560); sound.rumble(); s.rings(a.x, a.foot, { n: 3, size: 3.6, flat: .24, c: "#fff6dc", gap: 90 }); s.dust(s.l, 0, 0, 14); s.rise(b.x, b.foot, { k: "stone", n: 14, high: 1, wide: 1, size: .2 }); if (s.k !== "stone") s.rise(b.x, b.foot, { n: 8, high: .9 }); });
    return { l: [[0, -.04, .1, "rotate(-8deg)", 1, "out"], [.26, -.12, .62, "rotate(-26deg)", 1, "in"], [.48, -.2, 0, "scale(1.16,.8)"], [.6, -.2, .1, "rotate(-6deg)"], [.72, -.18, 0, "scale(1.05,.94)"], [1, 0, 0]] };
  },
  whirl(s, t) {
    const a = s.at[s.w], b = s.at[s.l], v = s.way[s.w], C = TINTS[s.k] || TINTS.wind;
    s.go(s.w, GRAND, t); s.wings(s.w, FLAP, t); s.part(s.w, "tail", [[0, 0], [.25, 26], [.5, -22], [.75, 26], [1, -10]], t);
    s.go(s.l, s.card ? [HOME, [.5, 0, 0], [.6, 0, .04, "rotate(-7deg)"], [.7, 0, .07, "rotate(7deg)"], [.8, 0, .1, "rotate(-7deg)"], [.9, 0, .12, "rotate(7deg)"], [1, -.02, .1, "rotate(-7deg)"]] : [HOME, [.5, 0, 0], [.58, 0, .08, "scaleX(-1)"], [.66, 0, .16], [.74, 0, .22, "scaleX(-1)"], [.82, 0, .26], [.9, 0, .28, "scaleX(-1)"], [1, -.02, .26, "rotate(-8deg)"]], t);
    s.piece(BIG.twist(C[1], C[0]), a.x, a.y, s.size * 1.3, [[0, v.x * .1, v.y * .1, .1, 0, 0], [.16, v.x * .2, v.y * .2, .6, 6, .95], [.32, v.x * .42, v.y * .42, .85, -6, .95], [.46, v.x * .7, v.y * .7, 1, 6, .95], [.6, v.x * .98, v.y * .98, 1.1, -5, .95], [.75, v.x, v.y, 1.18, 6, .95], [.9, v.x, v.y, 1.22, -6, .95], [1, v.x, v.y, 1.3, 0, 0]], t * .94, { at: t * .1 });
    s.whirl(a.x + v.x * .3, a.y + v.y * .3, { n: 12, r: .7, ms: t * .4, gap: 20, at: t * .12, turns: 1.6 }); s.whirl(b.x, b.y, { n: 24, r: .9, ms: t * .46, gap: 18, at: t * .44, turns: 2 }); for (const q of [.1, .36, .62]) s.hear(t * q, "whirl"); s.hear(t * .2, "whoosh"); s.when(t * .08, () => LOUD(s, s.w));
    s.when(t, () => { s.quake(10, 340); s.rise(b.x, b.y, { n: 16, high: .9, wide: 1.1 }); });
  },
  wave(s, t) {
    const a = s.at[s.w], b = s.at[s.l], v = s.way[s.w], flip = s.dir < 0 ? "scale:-1 1;" : "", w = s.size * 1.9;
    s.go(s.w, [HOME, [.12, 0, 0, "scale(1.1,.86)", 1, "out"], [.26, 0, .4, "rotate(-6deg)"], [.38, 0, 0, "scale(1.16,.8)"], [.5, 0, .05, "scale(1.12)"], [.75, 0, .05, "scale(1.12) rotate(4deg)"], [1, .04, .05, "scale(1.16) rotate(6deg)"]], t); s.wings(s.w, FLAP, t); s.part(s.w, "tail", [[0, 0], [.26, 20], [.38, -16], [.7, 16], [1, -8]], t);
    s.when(t * .34, () => { sound.play("splash"); s.rise(a.x, a.foot, { k: "drop", n: 14, high: 1, wide: 1 }); s.quake(6, 260); }); s.when(t * .1, () => LOUD(s, s.w)); s.hear(t * .5, "shower", { gain: .8 }); s.hear(t * .4, "rumble");
    // A small one first, and then the big one behind it.
    s.piece(BIG.wave(), a.x, a.foot - w * .16, w * .55, [[0, v.x * .1, v.y * .1, .2, 0, 0], [.2, v.x * .35, v.y * .35, .9, 0, 1], [.85, v.x * .95, v.y * .95, 1, 0, 1], [1, v.x * 1.05, v.y * 1.05, .7, 0, 0]], t * .5, { at: t * .36, css: flip });
    s.piece(BIG.wave(), a.x, a.foot - w * .32, w, [[0, v.x * .05, v.y * .05 + w * .1, .15, 0, 0], [.18, v.x * .2, v.y * .2, .7, 0, 1], [.5, v.x * .5, v.y * .5, 1.05, 0, 1, "in"], [.8, v.x * .96, v.y * .96, 1.15, 0, 1], [.9, v.x * 1.15, v.y * 1.15 + w * .05, 1.1, 0, .9], [1, v.x * 1.35, v.y * 1.35 + w * .2, .8, 0, 0]], t * .62, { at: t * .49, css: flip });
    for (const q of [.55, .7, .85]) s.fling(s.side(s.w, .2 + (q - .5)), b, { k: "drop", n: 7, ms: t * .26, at: t * q, gap: 16, arc: .8 });
    s.when(t, () => { sound.play("splash"); s.quake(12, 420); s.rise(b.x, b.foot, { k: "drop", n: 22, high: 1.2, wide: 1.1, size: .18, ms: 900 }); s.rise(b.x, b.y, { k: "bubble", n: 8, high: .8, ms: 1000, drop: false }); });
    return { l: [[0, -.04, 0, "scale(1.1,.88)", 1, "out"], [.3, -.2, .22, "rotate(-20deg)"], [.52, -.26, 0, "scale(1.14,.82)"], [.66, -.26, 0, "rotate(8deg)"], [.74, -.26, 0, "rotate(-8deg)"], [.82, -.24, 0, "rotate(6deg)"], [1, 0, 0]] };
  },
  // Flames pop up out of the ground, one after another, all the way across. The ground gets hot, and the other one hops.
  fire(s, t) {
    const a = s.at[s.w], v = s.way[s.w], b = s.at[s.l], n = 6;
    s.go(s.w, [HOME, [.12, -.04, 0, "scale(1.08,.9) rotate(-9deg)"], [.3, -.05, 0, "scale(1.12,.88) rotate(-11deg)", 1, "in"], [.4, .06, .03, "scale(1.12) rotate(8deg)"], [.7, .06, .02, "scale(1.12) rotate(7deg)"], [1, .07, .03, "scale(1.16) rotate(8deg)"]], t); s.go(s.l, HOPS, t); s.part(s.w, "head", [[0, 0], [.3, -16], [.4, 14], [1, 12]], t);
    s.whirl(a.x, a.y, { k: "flame", n: 12, r: .8, ms: t * .4, gap: 16, at: t * .04, turns: 1.2 }); s.hear(t * .3, "fire"); s.hear(t * .62, "fire"); s.when(t * .36, () => LOUD(s, s.w));
    for (let i = 0; i < n; i++) { const f = s.card ? .3 + i * .09 : .22 + i * .145, big1 = s.size * (.34 + i * .05); s.piece(BIG.flame(), a.x + v.x * f, a.foot + v.y * f - big1 * .6, big1, [[0, 0, big1 * .6, .1, -6, 0, "out"], [.22, 0, 0, 1.1, 5, 1], [.4, 0, 0, .95, -5, 1], [.6, 0, 0, 1.08, 5, 1], [.8, 0, 0, .95, -4, 1], [1, 0, big1 * .4, .2, 4, 0]], t * .52, { at: t * (.38 + i * .085) }); }
    s.fling(s.side(s.w, .2), b, { k: "flame", n: 12, size: .2, ms: t * .34, at: t * .5, gap: 24, arc: .15, wide: .8 });
    s.when(t, () => { s.quake(9, 320); s.rise(b.x, b.foot, { k: "flame", n: 14, high: 1, wide: .9, size: .24, ms: 760, drop: false }); s.rise(b.x, b.y - b.h * .2, { k: "puff", n: 6, high: .9, ms: 1100, gap: 60, drop: false }); });
  },
  bolt(s, t) {
    const b = s.at[s.l], a = s.at[s.w], y = Math.max(s.size * .16, b.top - s.size * .16), h = Math.max(s.size * .7, b.foot - y), w = h * .4;
    s.go(s.w, GRAND, t); s.go(s.l, [HOME, [.3, 0, 0], [.42, 0, .02, "rotate(-8deg)"], [.52, -.02, 0, "scale(1.08,.9)"], [.6, -.02, .05, "rotate(6deg)"], [.7, -.02, 0, "scale(1.1,.88)"], [.8, -.02, .05, "rotate(-6deg)"], [1, -.03, 0, "scale(1.12,.86)"]], t); s.part(s.l, "head", [[0, 0], [.42, -20], [.6, 0], [1, 8]], t);
    s.whirl(a.x, a.y, { k: "bolt", n: 14, r: .85, ms: t * .5, gap: 16, at: t * .02, turns: 1.6 }); s.hear(t * .04, "zap", { gain: .7 }); s.when(t * .1, () => LOUD(s, s.w));
    s.piece(BIG.cloud("#4d5a7a"), b.x, y, s.size * 1.25, [[0, s.dir * s.size, -s.size * .3, .5, 0, 0], [.3, 0, 0, 1, 0, 1], [.9, 0, 0, 1.05, 0, 1], [1, 0, -s.size * .2, .9, 0, 0]], t * 1.2, { at: t * .14, under: s.card });
    const flash = (q, dx, k) => { s.piece(BIG.bolt(), b.x + dx * s.size, y + h * .5, w * k, [[0, 0, -h * .12, .7, 0, 0], [.14, 0, 0, 1, 0, 1], [.6, 0, 0, 1, 0, 1], [1, 0, 0, 1, 0, 0]], 380, { at: t * q, under: s.card }); s.when(t * q, () => { sound.play("zap"); s.quake(6, 180); s.lit(); }); };
    flash(.5, -.42, .7); flash(.68, .42, .75); flash(.985, 0, 1.15);
    s.when(t, () => { s.quake(14, 420); s.rings(b.x, b.y, { n: 2, size: 2.4, c: "#fff3b0" }); s.rise(b.x, b.y, { k: "bolt", n: 16, high: .9, wide: 1.1 }); });
  },
  snow(s, t) {
    const b = s.at[s.l], a = s.at[s.w]; s.go(s.w, GRAND, t); s.wings(s.w, FLAP, t); s.when(t * .08, () => LOUD(s, s.w)); s.hear(t * .06, "ice"); s.hear(t * .3, "whoosh"); s.hear(t * .6, "ice");
    s.go(s.l, [HOME, [.36, 0, 0], ...[.44, .52, .6, .68, .76, .84, .92].map((q, i) => [q, -.02, 0, `scale(1.05,.95) rotate(${i % 2 ? 5 : -5}deg)`]), [1, -.03, 0, "scale(1.1,.88)"]], t); // it shivers
    s.whirl(a.x, a.y, { k: "flake", n: 14, r: .85, ms: t * .46, gap: 18, at: t * .02, turns: 1.4 }); s.fall(b.x, b.foot, { k: "flake", n: 34, size: .15, wide: 1.1, ms: t * .46, gap: t * .017, at: t * .16, slant: .16 });
    s.piece(BIG.cloud("#dfeaf6"), b.x, Math.max(s.size * .14, b.top - s.size * .2), s.size * 1.35, [[0, -s.dir * s.size * .8, 0, .5, 0, 0], [.25, 0, 0, 1, 0, 1], [.9, 0, 0, 1.05, 0, 1], [1, 0, -s.size * .1, 1, 0, 0]], t * 1.15, { at: t * .06, under: s.card });
    // A heap of snow grows round it, and flies apart when it shakes itself.
    s.piece(BIG.snowball(), b.x, b.foot - s.size * .17, s.size * 1.25, [[0, 0, 0, .1, 0, 0, "out"], [.2, 0, 0, .45, 0, 1], [1, 0, 0, 1, 0, 1]], t * .62, { at: t * .38, css: `height:${(s.size * .46).toFixed(0)}px;overflow:hidden;transform-origin:50% 100%` });
    s.when(t, () => { s.quake(9, 320); s.rise(b.x, b.foot, { k: "flake", n: 22, high: 1.1, wide: 1.1, size: .2 }); s.rise(b.x, b.foot, { k: "puff", n: 8, high: .5, wide: 1, size: .3 }); });
  },
  // A snowball that gets bigger and bigger as it rolls.
  ball(s, t) {
    const a = s.at[s.w], v = s.way[s.w], b = s.at[s.l], w = s.size * .95;
    s.go(s.w, [HOME, [.12, .02, 0, "scale(1.08,.9)"], [.22, .06, .04, "rotate(10deg)"], [.32, .02, 0, "scale(1.08,.9)"], [.42, .08, .05, "rotate(12deg)"], [.5, .02, 0, "scale(1.1,.88) rotate(-6deg)", 1, "in"], [.6, .16, .02, "rotate(12deg)"], [1, .1, .02, "scale(1.1)"]], t); s.part(s.w, "head", [[0, 0], [.22, 14], [.32, -8], [.42, 14], [.5, -12], [.6, 16], [1, 0]], t);
    s.go(s.l, [HOME, [.4, 0, 0], [.52, 0, .03, "rotate(-8deg)"], [.64, -.02, 0, "scale(1.08,.92) rotate(-5deg)"], [.8, -.03, .03, "rotate(-9deg)"], [1, -.05, 0, "scale(1.12,.86)"]], t); s.wonder(s.l, t * .5, 0); s.when(t * .08, () => LOUD(s, s.w)); s.hear(t * .1, "ice"); s.hear(t * .5, "rumble"); s.hear(t * .6, "sand");
    const f0 = s.card ? .3 : .24; s.piece(BIG.snowball(), a.x, a.foot - w * .5, w, [[0, v.x * f0, v.y * f0 + w * .36, .15, 0, 0], [.12, v.x * f0, v.y * f0 + w * .34, .25, 60 * s.dir, 1], [.42, v.x * (f0 + .02), v.y * (f0 + .02) + w * .26, .42, 170 * s.dir, 1, "in"], [1, v.x * .86, v.y * .86 - w * .06, 1.12, 640 * s.dir, 1]], t * .92, { at: t * .08 });
    for (const q of [.62, .72, .82, .9]) s.dust(s.w, .3 + (q - .6) * 1.5, t * q, 5);
    s.when(t, () => { s.quake(16, 480); sound.play("ice"); s.rise(b.x, b.y, { k: "flake", n: 26, high: 1.1, wide: 1.2, size: .2, ms: 900 }); s.rise(b.x, b.foot, { k: "puff", n: 10, high: .7, wide: 1.1, size: .34, ms: 800 }); });
  },
  rainbow(s, t) {
    const a = s.at[s.w], b = s.at[s.l], v = s.way[s.w], w = Math.max(s.size * 1.5, Math.abs(b.x - a.x) * 1.12), y = (a.y + b.y) / 2 - w * .16;
    s.go(s.w, GRAND, t); s.wings(s.w, FLAP, t); s.hear(t * .06, "chimes"); s.hear(t * .4, "chimes"); s.when(t * .12, () => LOUD(s, s.w, 1.1)); s.go(s.l, SWAY.map(([q, f, ...r]) => [q, f * .2, ...r]), t);
    s.piece(BIG.rainbow(), (a.x + b.x) / 2, y, w, [[0, -v.x * .3, w * .2, .2, 0, 0, "out"], [.25, 0, 0, 1, 0, .95], [.85, 0, 0, 1, 0, .95], [1, 0, 0, 1.06, 0, 0]], t * 1.1, { at: t * .08, under: true });
    // Stars slide along it, and come down on the other one.
    for (let i = 0; i < 14; i++) { const k = ["star", "sparkle", "heart"][i % 3], W = w * .43; s.piece(bit(k), (a.x + b.x) / 2, y + w * .24, s.size * .17, Array.from({ length: 9 }, (_, j) => { const q = j / 8, z = Math.PI * (1 - q); return [q, Math.cos(z) * W * s.dir, -Math.sin(z) * W * .95 + (j === 8 ? w * .06 : 0), .7 + .5 * Math.sin(z), q * 300, j ? 1 : 0]; }), t * .5, { at: t * .28 + i * t * .024, css: `color:${["#ff7d7d", "#ffb95a", "#fff08a", "#8be29a", "#7fc0ff", "#c39bff"][i % 6]}` }); }
    s.when(t, () => { s.quake(8, 300); sound.play("chimes"); for (const [k, n] of [["star", 9], ["heart", 7], ["sparkle", 7]]) s.rise(b.x, b.y, { k, n, high: 1, wide: 1.1, ms: 900 }); });
  },
  // Night falls. The one who does it melts away into the dark, and then it is right there.
  night(s, t) {
    const a = s.at[s.w], b = s.at[s.l], v = s.way[s.w], x = s.W * .5, y = Math.max(s.size * .28, Math.min(a.top, b.top) + s.size * .06), spook = s.k === "ghost" || /vanish/.test(s.name);
    s.go(s.w, [HOME, [.12, 0, .04, "scale(1.08)"], [.3, 0, .06, "scale(1.1)", 1], [.42, 0, .08, "scale(1.04)", 0], [.44, s.card ? .06 : .36, .08, "scale(.9)", 0], [.8, s.card ? .06 : .36, .1, "scale(.9)", 0], [.88, s.card ? .08 : .38, .12, "scale(1.14)", 1, "in"], [1, s.card ? .16 : .46, .08, "scale(1.18) rotate(8deg)", 1]], t); s.wings(s.w, [[0, 0], [.3, 30], [.8, -10], [.9, 40], [1, 30]], t);
    s.go(s.l, [HOME, [.4, 0, 0], [.5, 0, 0, "rotate(-7deg)"], [.6, 0, 0, "rotate(7deg)"], [.7, 0, 0, "rotate(-7deg)"], [.8, 0, 0, "scale(1.05,.94)"], [.9, -.04, .12, "rotate(-8deg)"], [1, -.06, 0, "scale(1.1,.86)"]], t);
    s.piece(BIG.moon(), x, y, s.size * .55, [[0, 0, s.size * .5, .5, -10, 0, "out"], [.3, 0, 0, 1, 0, 1], [.88, 0, 0, 1.05, 4, 1], [1, 0, 0, 1.05, 4, 0]], t * 1.3, { under: true });
    for (let i = 0; i < 16; i++) s.piece(bit("sparkle"), s.W * (.06 + .88 * ((i * .618) % 1)), s.H * (.04 + .34 * ((i * .377) % 1)), s.size * (.06 + .05 * (i % 3)), [[0, 0, 0, .1, 0, 0], [.2, 0, 0, 1.2, 30, 1], [.5, 0, 0, .7, 60, .6], [.75, 0, 0, 1.2, 90, 1], [1, 0, 0, .3, 120, 0]], t * .9, { at: t * .1 + i * 40, css: "color:#fff3c4", under: true });
    if (spook) for (let i = 0; i < 5; i++) s.piece(BIG.ghost(), a.x, a.y, s.size * .26, [[0, v.x * .1, v.y * .1, .2, 0, 0], [.2, v.x * .3, v.y * .3 - s.size * (.3 + i * .08), 1, i % 2 ? 10 : -10, .95], [.5, v.x * .62, v.y * .62 + s.size * (i % 2 ? .2 : -.4), 1.05, i % 2 ? -10 : 10, .95], [.8, v.x * .9, v.y * .9 + s.size * (i % 2 ? -.45 : .15), 1.1, 6, .95], [1, v.x, v.y - s.size * .3, 1.3, 0, 0]], t * .56, { at: t * (.4 + i * .03) });
    else s.whirl(b.x, b.y, { n: 16, r: .9, ms: t * .5, gap: 24, at: t * .42, turns: 1.4 });
    s.hear(t * .04, spook ? "ghost" : "chimes", { gain: .8 }); s.when(t * .14, () => LOUD(s, s.w, .85)); s.wonder(s.l, t * .56, 0); s.when(t * .84, () => { sound.play(spook ? "ghost" : "pop"); LOUD(s, s.w, 1); }); s.when(t, () => { s.quake(10, 340); s.rise(b.x, b.y, { n: 14, high: .9, wide: 1 }); });
  },
  song(s, t) {
    const a = s.at[s.w], b = s.at[s.l], m = { x: s.side(s.w, .2).x, y: s.side(s.w, .2).y - (s.card ? 0 : a.h * .25) };
    s.go(s.w, [HOME, [.1, 0, 0, "scale(1.08,.88)"], ...[.2, .32, .44, .56, .68, .8].map((q, i) => [q, 0, i % 2 ? .01 : .06, i % 2 ? "scale(1.08,.93) rotate(5deg)" : "scale(1.02,1.1) rotate(-6deg)"]), [.88, 0, 0, "scale(1.12,.84)", 1, "in"], [1, .06, .06, "scale(1.18) rotate(8deg)"]], t);
    s.go(s.l, [HOME, [.2, 0, 0], ...[.3, .41, .52, .63, .74, .85].map((q, i) => [q, i % 2 ? .02 : -.02, i % 2 ? 0 : .07, `rotate(${i % 2 ? 9 : -9}deg)`]), [1, -.03, 0, "scale(1.12,.86)"]], t); // it can't help dancing
    s.part(s.w, "head", [[0, 0], [.1, 10], ...[.2, .32, .44, .56, .68, .8].map((q, i) => [q, i % 2 ? -6 : -20]), [.88, 8], [1, -22]], t); s.wings(s.w, FLAP, t); s.part(s.w, "tail", [[0, 0], [.2, 18], [.4, -14], [.6, 18], [.8, -14], [1, 20]], t);
    [.12, .3, .48, .66, .82].forEach((q, i) => { s.rings(m.x, m.y, { n: 1, size: 2.6, ms: 700, at: t * q, c: ["#ffe48a", "#ffc2dd", "#bfeaff"][i % 3] }); s.fling(m, { x: b.x, y: b.y - b.h * .2 }, { k: "note", n: 5, size: .24, ms: t * .36, at: t * q, gap: 60, arc: .45, wide: .8, turn: 24 }); s.when(t * q, () => LOUD(s, s.w, [1, 1.15, 1.35, 1.15, .9][i], .8)); });
    s.when(t, () => { s.quake(10, 340); s.rings(b.x, b.y, { n: 3, size: 2.8, gap: 80 }); s.rise(b.x, b.y, { k: "note", n: 14, high: 1, wide: 1.1, size: .2, ms: 900 }); });
  },
  stars(s, t) {
    const a = s.at[s.w], b = s.at[s.l], C = TINTS[s.k] || TINTS.star; s.go(s.w, GRAND, t); s.wings(s.w, FLAP, t); s.part(s.w, "head", [[0, 0], [.3, -14], [.7, -14], [1, 10]], t);
    s.piece(BIG.rays(C[1]), a.x, a.y, s.size * 2.4, [[0, 0, 0, .1, 0, 0, "out"], [.25, 0, 0, 1, 16, .7], [.8, 0, 0, 1.05, 60, .7], [1, 0, 0, 1.2, 74, 0]], t * .9, { at: t * .02, under: true }); s.hear(t * .04, "chimes"); s.hear(t * .36, "chimes"); s.hear(t * .66, "chimes"); s.when(t * .1, () => LOUD(s, s.w));
    s.fall(b.x, b.foot, { k: "star", n: 20, size: .22, wide: 1, ms: t * .4, gap: t * .02, at: t * .26, slant: .3 }); if (s.k !== "star") s.fall(b.x, b.foot, { n: 14, size: .18, wide: 1, ms: t * .4, gap: t * .028, at: t * .3, slant: .3 });
    s.when(t * .86, () => s.piece(bit("star"), b.x, b.y, s.size * .7, [[0, -s.dir * s.size * 1.2, -b.y - s.size * .4, 1, -90, 1, "in"], [.8, 0, 0, 1.1, 40, 1], [1, 0, 0, 1.9, 60, 0]], t * .18, { css: "color:#ffd83d" }));
    s.when(t, () => { s.quake(12, 380); s.rings(b.x, b.y, { n: 2, size: 2.6, c: "#fff3b0" }); s.rise(b.x, b.y, { k: "star", n: 16, high: 1, wide: 1.1, size: .2 }); });
  },
  swarm(s, t) {
    const a = s.at[s.w], b = s.at[s.l]; s.go(s.w, GRAND, t); s.wings(s.w, FLAP, t); s.go(s.l, [HOME, [.36, 0, 0], ...[.46, .56, .66, .76, .86].map((q, i) => [q, i % 2 ? .04 : -.05, i % 2 ? .06 : 0, `rotate(${i % 2 ? 8 : -8}deg)`]), [1, -.04, 0, "scale(1.1,.87)"]], t);
    s.whirl(a.x, a.y, { k: "bug", n: 14, size: .15, r: .8, ms: t * .4, gap: 14, at: t * .02, turns: 1.3 }); s.fling(s.side(s.w, .2), b, { k: "bug", n: 20, size: .17, ms: t * .36, at: t * .3, gap: 18, arc: .25, wide: 1.1, turn: 90 }); s.whirl(b.x, b.y, { k: "bug", n: 26, size: .17, r: .9, ms: t * .44, gap: 14, at: t * .46, turns: 1.9, flat: .7 });
    s.hear(t * .04, "bee"); s.hear(t * .36, "bee", { rate: 1.1 }); s.hear(t * .62, "bee", { rate: 1.2 }); s.when(t * .16, () => LOUD(s, s.w)); s.when(t, () => { s.quake(9, 320); s.rise(b.x, b.y, { k: "bug", n: 14, high: 1.1, wide: 1.3, drop: false, ms: 900 }); });
  },
  // Big slow bubbles lift the other one off its feet, and then they pop.
  bubbles(s, t) {
    const a = s.at[s.w], b = s.at[s.l], v = s.way[s.w], m = s.side(s.w, .2);
    s.go(s.w, [HOME, [.1, -.03, 0, "scale(1.08,.9) rotate(-7deg)"], [.22, .04, .02, "scale(1.1) rotate(7deg)"], [.34, 0, 0, "scale(1.06,.93) rotate(-5deg)"], [.46, .04, .02, "scale(1.1) rotate(7deg)"], [.8, .03, .01, "scale(1.1) rotate(4deg)"], [1, .06, .03, "scale(1.16) rotate(8deg)"]], t); s.part(s.w, "head", [[0, 0], [.1, -12], [.22, 14], [.34, -10], [.46, 14], [1, 10]], t);
    s.go(s.l, s.card ? [HOME, [.5, 0, 0], [.66, 0, .1, "rotate(-5deg)"], [.8, 0, .2, "rotate(5deg)"], [.95, 0, .26, "rotate(-4deg)"], [1, 0, .26]] : [HOME, [.5, 0, 0], [.64, 0, .16, "rotate(-8deg)"], [.78, 0, .34, "rotate(8deg)"], [.93, 0, .46, "rotate(-6deg)"], [1, 0, .47]], t);
    for (let i = 0; i < 12; i++) { const k = .3 + .3 * ((i * .618) % 1), y = (((i * .377) % 1) - .5) * s.size * .9; s.piece(SOAP, m.x, m.y, s.size * k, [[0, 0, 0, .15, 0, 0], [.18, v.x * .12, v.y * .12 + y * .3, .8, 0, 1], [.6, v.x * .5, v.y * .5 + y - s.size * .15, 1, 20, 1], [.92, b.x - m.x + y * .5, b.y - m.y + y * .7, 1.08, 40, 1], [1, b.x - m.x + y * .5, b.y - m.y + y * .7, 1.5, 40, 0]], t * .62, { at: t * .08 + i * t * .026 }); }
    s.piece(SOAP, b.x, b.y, s.size * 1.35, [[0, 0, 0, .2, 0, 0], [.35, 0, 0, 1, 0, 1], [.6, 0, -b.h * (s.card ? .14 : .24), 1.02, 0, 1], [.98, 0, -b.h * (s.card ? .24 : .46), 1.04, 0, 1], [1, 0, -b.h * (s.card ? .24 : .46), 1.3, 0, 0]], t * .56, { at: t * .44, under: s.card });
    for (const q of [.06, .26, .46]) s.hear(t * q, "bubbles"); s.when(t * .14, () => LOUD(s, s.w, .9)); s.when(t, () => { s.quake(9, 300); sound.play("pop"); setTimeout(() => sound.play("pop"), 90); s.rise(b.x, b.y - b.h * .3, { k: "bubble", n: 16, high: .8, wide: 1.2 }); s.rise(b.x, b.y, { k: "drop", n: 10, high: .7, wide: 1 }); });
  },
  // Two at once: everything flies together in the middle.
  both(s, t) {
    const [a, b] = s.at, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; for (const i of [0, 1]) { const k = s.g.sp[i].kind.b; s.go(i, GRAND, t); s.wings(i, FLAP, t); s.when(t * (.06 + i * .14), () => LOUD(s, i)); s.whirl(s.at[i].x, s.at[i].y, { k, n: 12, r: .8, ms: t * .44, gap: 16, turns: 1.4 }); for (const q of [.3, .5, .68]) s.fling(s.side(i, .2), { x, y }, { k, n: 9, size: .2, ms: t * .3, at: t * q, gap: 16, arc: .2, wide: .8 }); s.hear(t * (.3 + i * .16), s.g.sp[i].kind.a || "whoosh"); }
    s.when(t, () => { s.quake(17, 520); sound.rumble(); s.rings(x, y, { n: 3, size: 3.4, gap: 80 }); for (const i of [0, 1]) s.rise(x, y, { k: s.g.sp[i].kind.b, n: 14, high: 1, wide: 1.3, size: .2 }); });
  },
};

// ---------- battles: on the screen ----------
const heartPic = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${HEART}"/></svg>`;
const moveIcon = (m) => `<svg class="vi" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${MOVES[m].i}"/></svg>`;
const movePic = (m) => `<span class="mp" style="background:${MOVES[m].c[0]}">${moveIcon(m)}</span>`;
const RING = `<div class="reminder">${[1, 2, 0].map((m) => `<span>${movePic(m)}beats${movePic(beatenMove(m))}</span>`).join("")}</div>`;
const POW = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 2l9 24 20-16-6 25 26-3-21 17 21 17-26-3 6 25-20-16-9 26-9-26-20 16 6-25-26 3 21-17L1 32l26 3-6-25 20 16z" fill="#fff"/><path d="M50 22l6 15 13-9-4 16 16-1-13 10 13 10-16-1 4 16-13-9-6 16-6-16-13 9 4-16-16 1 13-10-13-10 16 1-4-16 13 9z" fill="#ffd04a"/></svg>`;
const CUP = `<svg class="cup" viewBox="0 0 120 120" aria-hidden="true"><path d="M26 20H8c0 27 10 41 32 43l-5-11C24 50 19 43 19 31h9zM94 20h18c0 27-10 41-32 43l5-11c11-2 16-9 16-21h-9z" fill="#d9971a"/><path d="M24 10h72c2 45-8 67-29 72v14H53V82C32 77 22 55 24 10z" fill="#ffc93a"/><path d="M77 10h19c2 45-8 67-29 72v14h-6V80c14-14 18-40 16-70z" fill="#e8ab1f"/><path d="M34 106q0-11 11-11h30q11 0 11 11v8H34z" fill="#8a5a2b"/><path d="M35 20c0 22 3 36 10 45" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".65"/></svg>`;
// A rosette with the number of wins on it: blue to begin with, silver from 5 and gold from 15. Whoever has beaten a boss has a crown on it.
const FRILL = `M50 3${Array.from({ length: 12 }, (_, i) => { const a = (i + 1) * Math.PI / 6; return `A12 12 0 0 1 ${(50 + 43 * Math.sin(a)).toFixed(1)} ${(46 - 43 * Math.cos(a)).toFixed(1)}`; }).join("")}z`;
const rosette = (n, crowns) => {
  const [a, b, c] = n >= 15 ? ["#ffc93a", "#d18a00", "#fff4cf"] : n >= 5 ? ["#b6c4d1", "#8194a6", "#f5f8fb"] : ["#5b8df0", "#3a61c0", "#e6eeff"];
  return `<svg class="rz" viewBox="0 0 100 126" role="img" aria-label="${plural(n, "win")}${crowns ? `, ${plural(crowns, "crown")}` : ""}"><path d="M36 70L20 122l16-8 11 11 12-44z" fill="${b}"/><path d="M64 70l16 52-16-8-11 11-12-44z" fill="${a}"/><path d="${FRILL}" fill="${a}"/><circle cx="50" cy="46" r="33" fill="${b}"/><circle cx="50" cy="46" r="29" fill="${c}"/><text x="50" y="${n > 99 ? 54 : 57}" text-anchor="middle" font-size="${n > 99 ? 23 : 32}" font-weight="700" fill="#21382f">${n}</text>${crowns ? `<g transform="translate(50 12) scale(.72)">${CROWN}</g>` : ""}</svg>`;
};

Object.assign(Page.prototype, {
  // Which world battles start in: the one that was visited last, if it has anybody to send.
  teamNow(key = memo.get("world")) { const l = this.st.teams; return l.find((s) => s.key === key) || l[0]; },
  // Who has come. It is a boss when the next win would be the fifth, the tenth and so on, but not for two people.
  guestOf(side, two) {
    const g = this.guests = this.guests || {}, f = g[side.key]; if (!two && side.bossNext) return f && f.boss ? f : (g[side.key] = this.bossOf(side));
    return f && !f.boss ? f : (g[side.key] = this.visitor(side));
  },
  // The way in: the one at the front, and the shadow of whoever has come to visit. A card is never shown as a shadow.
  drawBout() {
    const st = this.st, side = this.teamNow(), on = !!side, n = st.battles.left, lead = on && (side.cardy ? side.list[side.list.length - 1] : st.buddy), boss = on && side.bossNext;
    const html = on ? `<span class="b0">${faceOf(lead, { hat: st.hat })}</span><span class="bw"><b>${boss ? "Boss!" : "Battle!"}</b>${n ? `<span class="pips">${"<i></i>".repeat(Math.min(n, 6))}</span>` : "<small>Do a job to play</small>"}</span><span class="b1${side.cardy ? " who" : ""}">${boss ? crown("bcr") : ""}${side.cardy ? "?" : faceOf(this.guestOf(side))}</span>` : "";
    const more = this.goes != null && n > this.goes; this.goes = n;
    this.root.querySelectorAll(".bout").forEach((e) => { e.hidden = !on; if (more) setTimeout(() => wobble(e, 3), 900); e.classList.toggle("rest", !n); e.setAttribute("aria-label", n ? `Battle, ${n} left today${boss ? ". A boss has come" : ""}` : "Battle. Do a job to play"); this.put(e, html); });
  },
  levelNow(side) {
    const set = int(this.cfg.battle_level), w = side.medals.wins;
    return LEVELS[set ? Math.min(LEVELS.length, Math.max(1, set)) - 1 : LEVELS.filter((l) => w >= l.wins).length - 1];
  },
  // Everybody who might come. It can be any animal. A card is one that has been found, or one that is in the next two packs and is having a look.
  around(side) { const l = side.list, had = new Set(l.map((a) => a.id)); return side.cardy ? [...(l.length > 1 ? l.map((a) => a.c) : []), ...this.al.order.filter((c) => !had.has(c.id)).slice(0, 2 * this.cfg.album.size)] : ANIMALS; },
  asGuest(side, a) {
    if (side.cardy) return { c: a, id: a.id, look: 0, name: a.n };
    const names = a.names.filter((n) => !side.list.some((x) => x.name === n)), l = names.length ? names : a.names; return { id: a.id, look: 0, name: l[Math.floor(Math.random() * l.length)] };
  },
  // Somebody about as good as the child's best one, not seen lately, and more often of a kind that still has a medal to win.
  visitor(side) {
    const md = side.medals, best = Math.max(...side.list.map((a) => total(spOf(a)))), key = side.cardy ? "visitors2" : "visitors", seen = memo.get(key).split(" "), reach = this.levelNow(side).reach;
    const pool = this.around(side), near = pool.filter((a) => total(a) <= best + reach), list = [near.filter((a) => !seen.includes(a.id)), near, pool].find((l) => l.length);
    const w = list.map((a) => (md.n[a.t] > md.cups ? 1 : 2.5) * (a.r === 4 ? .4 : 1));
    let r = Math.random() * w.reduce((x, y) => x + y);
    const a = list[w.findIndex((x) => (r -= x) < 0)] || list[0]; memo.set(key, [a.id, ...seen].slice(0, 4).join(" "));
    return this.asGuest(side, a);
  },
  // A boss is one of the strongest of them. It stays the same one, with the same moves, until it is beaten: this screen remembers it, what has
  // been found out about it, and how often it has won, because each time it comes back with a heart less.
  bossOf(side) {
    const key = "boss/" + side.key, lv = this.levelNow(side), all = this.around(side); let b = {}; try { b = JSON.parse(memo.get(key, "{}")); } catch (e) { /* a new one, then */ }
    let a = all.find((x) => x.id === b.id);
    if (!a || !Array.isArray(b.plan)) {
      const best = Math.max(...side.list.map((x) => total(spOf(x)))), top = all.filter((x) => total(x) <= best + lv.reach + 2).sort((x, y) => total(y) - total(x)).slice(0, 6); a = top[Math.floor(Math.random() * top.length)] || all[0];
      b = { id: a.id, name: "Boss " + this.asGuest(side, a).name, plan: bossPlan(a, lv.boss.turns), seen: [], less: 0 };
    }
    b.save = () => memo.set(key, JSON.stringify(b)); b.done = () => memo.set(key, "{}"); b.save();
    return { ...this.asGuest(side, a), name: b.name, boss: b };
  },
  medalRow(side, md, fresh, full) {
    const l = side.sorts;
    return `<div class="medals${l.length > 6 ? " lots" : ""}" role="img" aria-label="Medals">${l.map((k) => `<span class="md${full || md.n[k.k] > md.cups ? " on" : ""}${k.k === fresh ? " fresh" : ""}" style="--k:${k.c[0]}" title="${esc(k.n)}">${kindIcon(k)}</span>`).join("")}<span class="cups${md.cups ? " on" : ""}">${CUP}${md.cups > 1 ? `<b>${md.cups}</b>` : ""}</span>${md.bosses ? `<span class="cups crs on" title="${plural(md.bosses, "boss", "bosses")} beaten">${crown()}${md.bosses > 1 ? `<b>${md.bosses}</b>` : ""}</span>` : ""}</div>`;
  },
  plate(a, i, hp, max) {
    const s = spOf(a), rows = max > 10 ? Math.ceil(max / 2) : 0;
    return `<div class="plate p${i}"><div class="pn">${kindDot(s.kind)}${a.boss ? crown("pcr") : ""}<span><b>${esc(a.name)}</b><small>${esc(sortOf(a))}</small></span></div><div class="hs${rows ? " rows" : ""}"${rows ? ` style="--n:${rows}"` : ""} role="img" aria-label="${plural(hp, "heart")}">${Array.from({ length: max }, (_, n) => `<i${n < hp ? "" : ` class="off"`}>${heartPic}</i>`).join("")}</div><div class="bestat">Best at ${movePic(bestMove(s))}</div></div>`;
  },
  // A thought sits just above the head, and the place for a party hat says where that is. A picture is never turned round, and nothing is
  // ever on it: its crown floats above it, and the bed and the bubble are behind it. live: with all its faces, for a battle.
  fighter: (a, i, live) => `<div class="fr ${i ? "foe" : "me"}${flies(a) ? " flys" : ""}${a.c ? " card" : ""}${a.boss ? " boss" : ""}" style="${headAt(a)}"><i class="shade"></i><div class="bed" hidden></div><div class="act"><i class="soap" hidden>${SOAP}</i><div class="face">${faceOf(a, a.c ? {} : { live, crown: a.boss })}</div>${a.c && a.boss ? crown("crn") : ""}</div><div class="think" hidden></div></div>`,

  do_battle() { sound.tap(); this.openBattle(null, this.hv ? this.hv.side.key : undefined); },
  do_fight(uid) { const h = this.hv, key = this.st.sides.album.list.some((a) => a.uid === uid) ? "album" : "animals"; this.clearTo(h && h.side.key === key ? h.d : null); this.openBattle(uid, key); },
  openBattle(uid, key) {
    const side = this.teamNow(key); if (this.arena || !side) return;
    const g = this.arena = { side, two: false, foe: this.guestOf(side) };
    g.d = this.dialog(`<div class="ring"></div>`, "arena", () => { g.over = true; clearTimeout(g.nudge); clearTimeout(g.still); this.guests[g.side.key] = g.met ? null : g.foe; this.arena = null; this.changed(); });
    // Moves are heard as the finger goes down, so two people can press at the same moment, and so is a tap on the ring.
    g.d.addEventListener("pointerdown", (e) => { if (g.hoop && !e.target.closest(".x")) return this.catchIt(e); const b = e.target.closest(".mv,.hb"); if (b && !b.disabled) this[b.matches(".hb") ? "useHelper" : "do_move"](b.dataset.a.slice(5)); });
    g.d.addEventListener("keydown", (e) => { if (g.hoop && [" ", "Enter"].includes(e.key) && !e.repeat) { e.preventDefault(); this.catchIt(e); } });
    if (uid && this.st.battles.left) { if (!g.foe.boss && g.foe.id === "c" + (side.list.find((a) => a.uid === uid) || {}).no) g.foe = this.visitor(side); this.do_send(uid); } else this.pickView(true);
  },
  ringHtml(cls, html) { const g = this.arena, r = g.d.querySelector(".ring"); r.className = `ring ${cls}${g.side.cardy ? " cards" : ""}${g.foe.boss ? " bossy" : ""}`; r.innerHTML = placeOf(g.foe) + closeX + html; return r; },

  // ---------- choosing who goes ----------
  pickView(hello) {
    const g = this.arena, st = this.st, side = g.side, f = g.foe, s = spOf(f), can = g.two || st.battles.left > 0, md = side.medals, teams = st.teams, tired = side.cardy ? "Everybody is resting" : "Your animals are resting";
    const edge = (a) => (strong(spOf(a), s) ? 1 : strong(s, spOf(a)) ? -1 : 0);
    const team = side.list.filter((a) => !f.c || a.id !== f.id).sort((x, y) => edge(y) - edge(x) || y.n - x.n);
    const hp = this.heartsFor(f), note = !can ? "Do a job and they'll wake up for another battle." : g.two ? `The other person plays ${f.name}, the visitor.` : f.boss ? `${crown()}A boss! It does the same moves over and over. Can you work them out?` : "";
    this.ringHtml(`pickv${team.length > 6 ? " many" : ""}`, `<div class="guest">${this.plate(f, 1, hp, hp)}${this.fighter(f, 1)}<button class="btn slim" data-a="another">${ic("swap")}Somebody else</button></div>
      <div class="send"><header><h2>${can ? "Who will you send?" : tired}<button class="help in" data-a="tour:all" aria-label="How battles work">?</button></h2>${this.medalRow(side, md)}</header>${teams.length > 1 ? `<div class="modes which">${teams.map((x) => `<button data-a="team:${x.key}" aria-pressed="${x === side}">${esc(x.cardy ? this.al.name : "Animals")}</button>`).join("")}</div>` : ""}${note ? `<p${f.boss && can ? ` class="bnote"` : ""}>${f.boss && can ? note : esc(note)}</p>` : ""}
        <div class="team${can ? "" : " naps"}">${team.map((a) => { const x = spOf(a), c = x.kind.c; return `<button class="pal" data-a="send:${esc(a.uid)}" style="--k:${c[1]};--k0:${c[0]}"${can ? "" : " disabled"}>${!can ? `<span class="good zs">${ic("moon")}Zzz</span>` : edge(a) > 0 ? `<span class="good">${ic("thumb")}Good pick</span>` : ""}<span class="pp">${faceOf(a, { later: true })}</span><b>${esc(a.name)}</b><span class="ph">${kindDot(x.kind)}<i>${heartPic}</i>${heartsOf(x)}</span></button>`; }).join("")}</div>
        <div class="modes"><button data-a="mode:1" aria-pressed="${!g.two}">${ic("one")}On my own</button><button data-a="mode:2" aria-pressed="${g.two}">${ic("two")}With someone</button></div></div>`);
    if (side.cardy) this.lookOut(g.d);
    if (!hello) return;
    // The lessons come one at a time: how it goes before the first battle, the ring and the helper before the next one, and a boss when it is there.
    const seen = (t) => memo.get("tour/" + t) === "1", some = seen("battle") || st.teams.some((x) => x.medals.wins); if (can && !g.two && !some) return this.do_tour("battle");
    if (can && !g.two && !g.taught && !seen("ring")) return this.do_tour("ring");
    if (can && !g.two && f.boss && !seen("boss")) return this.do_tour("boss");
    cry(f, f.boss ? .85 : 1); sound.ahead(`${s.kind.a || ""} whoosh snore`);
    this.enter(1);
  },
  // How many hearts the visitor has. After a battle that was lost the next one is a little easier.
  heartsFor(f) { const g = this.arena, n = heartsOf(spOf(f)), lv = this.levelNow(g.side); return g.two ? n : Math.max(3, f.boss ? n + lv.boss.more - Math.min(4, f.boss.less || 0) : n + lv.more - (memo.get("soft") === "1" ? 1 : 0)); },
  do_team(key) { const g = this.arena; sound.tap(); if (g.side.key === key) return; this.guests[g.side.key] = g.foe; g.side = this.teamNow(key); g.foe = this.guestOf(g.side, g.two); this.pickView(true); },
  enter(i) { const el = this.act(i), w = el.offsetWidth * (i ? .8 : -.8); move(el, [{ transform: `translateX(${w}px)`, opacity: 0 }, { transform: `translateX(${w * .4}px) translateY(-12%)`, opacity: 1, offset: .4 }, { transform: "none", offset: .7 }, { transform: "translateY(-7%)", offset: .85 }, { transform: "none" }], 640); },
  do_another() { sound.tap(); this.arena.foe = this.visitor(this.arena.side); this.pickView(true); },
  do_mode(n) { const g = this.arena, two = n === "2"; sound.tap(); if (g.two === two) return; g.two = two; const f = this.guestOf(g.side, two), other = !!g.foe.boss !== !!f.boss; if (other) g.foe = f; this.pickView(other); },
});

// ---------- battles: turn by turn ----------
// A turn: both pick, what they picked shows, and then it is acted out (73-acts.js, 74-shows.js). It has a first half, up to
// the moment it lands, a short stop in which a tap still counts, and a second half in which the hearts go and both get home.
const HOLDING = `<svg class="vi" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M12 1.500a10.500 10.500 0 1 0 0 21 10.500 10.500 0 0 0 0-21zm0 2.800a7.700 7.700 0 1 1 0 15.400 7.700 7.700 0 0 1 0-15.400z"/><circle cx="12" cy="12" r="4.300" fill="currentColor"/></svg>`;
const BANGS = ["KABOOM!", "WOWEE!", "KAPOW!"];
const each = (n, f) => { for (let i = 0; i < n; i++) f(i); };

Object.assign(Page.prototype, {
  act(i) { return this.arena.d.querySelector(`.fr.${i ? "foe" : "me"} .act`); },
  // How somebody looks for a moment: keen, ouch, happy. Each animal is drawn with all its faces (see looks in 10-art.js).
  face(i, look, ms = 700) { const f = this.act(i).parentNode; clearTimeout(f.faced); f.classList.remove("f-keen", "f-ouch", "f-happy", "f-shut"); f.classList.add("f-" + look); f.faced = setTimeout(() => f.classList.remove("f-" + look), ms); },
  do_send(uid) {
    const g = this.arena, a = g && g.side.list.find((x) => x.uid === uid); if (!a || g.step === "fight") return;
    const mine = spOf(a), it = spOf(g.foe), lv = this.levelNow(g.side), boss = g.foe.boss;
    Object.assign(g, { step: "fight", met: true, lv, boss, who: [a, g.foe], sp: [mine, it], ready: [0, 0], pick: [null, null], last: -1, turn: 0, busy: true, helper: [1, 1], soap: [false, false], seen: new Set(boss && !lv.boss.hide ? boss.seen : []), hoop: null });
    g.max = [heartsOf(mine), this.heartsFor(g.foe)]; g.hp = [...g.max];
    this.fightView();
  },
  deck(i) {
    const g = this.arena, a = g.sp[i], o = g.sp[1 - i], t = tricksOf(a), hs = (m) => `<span class="pw">${heartPic.repeat(powerOf(a, m, o))}</span>`;
    return `<div class="deck d${i} off" data-i="${i}">${MOVES.map((v, m) => `<button class="mv" data-a="move:${i}:${m}" style="--c:${v.c[0]};--c2:${v.c[1]}" aria-label="${t[m]}. ${v.n}. Beats ${MOVES[beatenMove(m)].n}" disabled>${moveIcon(m)}<span class="nm">${t[m]}</span>${hs(m)}<span class="bts">beats${movePic(beatenMove(m))}</span></button>`).join("")}
      <button class="mv sp" data-a="move:${i}:${SPECIAL}" aria-label="${t[SPECIAL]}. Special" disabled>${kindIcon(a.kind)}<span class="nm">${t[SPECIAL]}</span>${hs(SPECIAL)}<span class="pips">${"<i></i>".repeat(CHARGE)}</span></button>
      <button class="mv br" data-a="move:${i}:${BRACE}" style="--c:#2fa3a0;--c2:#1c6f6d" aria-label="Get ready to block it" disabled>${HOLDING}<span class="nm">Get ready!</span></button>
      <span class="help2"><button class="hb" data-a="help:${i}:berry" aria-label="Give it a berry. Two hearts back" disabled>${BERRY}<i class="plus">+2${heartPic}</i></button><button class="hb" data-a="help:${i}:bubble" aria-label="Blow a bubble. The next hit bounces off" disabled>${SOAP}</button></span></div>`;
  },
  async fightView() {
    const g = this.arena, [a, f] = g.who, [x, y] = g.sp, cards = g.side.cardy, word = `<div class="shout" aria-hidden="true"></div>`; // behind pictures, like everything else
    this.ringHtml("fightv" + (g.two ? " duo" : ""), `<div class="glow"></div><div class="gloom"></div><div class="stage"><div class="behind">${cards ? word : ""}</div>${this.fighter(a, 0, true)}${this.fighter(f, 1, true)}<div class="fore"></div>${this.plate(a, 0, g.hp[0], g.max[0])}${this.plate(f, 1, g.hp[1], g.max[1])}${cards ? "" : word}</div>
      <div class="tell" role="status"></div>${g.boss ? `<div class="track"></div>` : ""}<div class="decks">${this.deck(0)}${g.two ? this.deck(1) : ""}</div>`);
    if (g.boss) this.drawTrack(-1);
    cry(a); this.enter(0); this.enter(1); sound.ahead("whoosh pop munch");
    const up = strong(x, y), down = strong(y, x), why = (p, q) => p.kind.why || `${p.kind.n} is strong against ${q.kind.n}`;
    const line = up && down ? `${why(x, y)}. An extra heart each time for both of them!` : up ? `${why(x, y)}! An extra heart each time for ${a.name}.` : down ? `Careful of ${f.name}. ${why(y, x)}!` : `${a.name} against ${f.name}!`;
    this.tell(line); await wait(700); if (g.over) return;
    cry(f, g.boss ? .85 : 1); await wait(up || down ? 2400 : 900); // long enough to read
    if (!g.over) this.nextTurn();
  },
  tell(t) { const el = this.arena.d.querySelector(".tell"); if (!el) return; el.textContent = t; move(el, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], 180); },
  bubble(i, html, cls = "") {
    const d = this.arena.d, f = d.querySelector(`.fr.${i ? "foe" : "me"}`), b = f.querySelector(".think"); b.className = "think " + cls; b.hidden = !html; if (!html) return; b.innerHTML = html; b.style.translate = "";
    // Above a tall one there may be the edge of the screen, a plate or a boss's row of moves. Then it goes lower, and further from the head.
    const r = b.getBoundingClientRect(), q = f.getBoundingClientRect(), hx = q.width * parseFloat(f.style.getPropertyValue("--hx")) / 100; let down = Math.max(0, d.querySelector(".stage").getBoundingClientRect().top + 6 - r.top);
    for (const e of d.querySelectorAll(".plate,.track")) { const p = e.getBoundingClientRect(); if (r.left < p.right - 2 && r.right > p.left + 2 && r.top + down < p.bottom + 4 && r.bottom + down > p.top) down = p.bottom + 4 - r.top; }
    if (down > 0) { const out = Math.sign(r.left + r.width / 2 - (i ? q.right - hx : q.left + hx)); b.style.translate = `${Math.round(out * (this.arena.who[i].c ? (out < 0 ? r.right - q.left : q.right - r.left) + 4 : Math.min(down, q.width * .15)))}px ${Math.round(down)}px`; }
    pop(b);
  },
  plan(i, m) { return m === SPECIAL ? `<span class="mp spm">${kindIcon(this.arena.sp[i].kind)}</span>` : m === BRACE ? `<span class="mp brm">${HOLDING}</span>` : movePic(m); },
  // Puts the buttons as they should be: off while something is happening, the special only once it is charged, and when the
  // visitor's own special is coming there is nothing to do but hold on tight, or be special as well.
  decks(off) {
    const g = this.arena;
    g.d.querySelectorAll(".deck").forEach((el) => {
      const i = +el.dataset.i, got = g.pick[i] != null, full = g.ready[i] >= CHARGE, sp = el.querySelector(".sp"), brace = !!g.brace && !i;
      el.classList.toggle("off", !!off); el.classList.toggle("set", g.two && got && !off); el.classList.toggle("brace", brace);
      el.querySelectorAll(".mv").forEach((b, m) => { b.disabled = !!off || got || (m === SPECIAL ? !full : (m === BRACE) !== brace); b.classList.toggle("mine", got && !g.two && g.pick[i] === m); });
      el.querySelectorAll(".hb").forEach((b) => { b.disabled = !!off || got || !g.helper[i]; }); el.querySelector(".help2").classList.toggle("gone", !g.helper[i]);
      sp.querySelectorAll(".pips i").forEach((p, n) => p.classList.toggle("on", n < g.ready[i]));
      if (full && !sp.classList.contains("full")) { sound.star(4); wobble(sp, 3); }
      sp.classList.toggle("full", full);
    });
  },
  // A boss's moves in a row: what is known of them, and where it is now. Its special is at the end, and everybody can see that coming.
  drawTrack(at) {
    const g = this.arena, e = g.d.querySelector(".track"), k = kindIcon(g.sp[1].kind), was = e.children.length ? [...e.querySelectorAll(".tslot")].map((x) => x.classList.contains("on")) : [];
    e.innerHTML = `<span class="tc0">${crown()}</span>` + g.boss.plan.map((m, n) => { const on = m === SPECIAL || g.seen.has(n); return `<i class="tslot${on ? " on" : ""}${n === at ? " here" : ""}" role="img" aria-label="${n + 1}: ${m === SPECIAL ? "its special" : on ? MOVES[m].n : "not known yet"}">${m === SPECIAL ? `<span class="mp spm">${k}</span>` : on ? movePic(m) : "<b>?</b>"}</i>`; }).join("");
    e.querySelectorAll(".tslot").forEach((x, n) => { if (was.length && x.classList.contains("on") !== was[n]) move(x, [{ transform: "scaleX(0)" }, { transform: "scaleX(1.12)", offset: .7 }, { transform: "none" }], 320); else if (n === at) hop(x, 6); });
  },
  nextTurn() {
    const g = this.arena; if (!g || g.over || g.step !== "fight") return;
    const name = g.who[1].name, it = g.sp[1];
    g.turn++; g.pick = [null, null]; g.busy = false; g.brace = false; this.fidgets();
    if (g.two) { this.decks(); this.bubble(0, "<b>…</b>"); this.bubble(1, "<b>…</b>"); return this.tell(g.turn > 1 ? "Pick again!" : "Both pick a move. No peeking!"); }
    let shown;
    if (g.boss) {
      const n = (g.turn - 1) % g.boss.plan.length; if (!n && g.lv.boss.hide) g.seen.clear();
      g.plan = g.boss.plan[n]; shown = g.plan === SPECIAL || g.seen.has(n); this.drawTrack(n);
    } else {
      g.plan = g.lv.special && g.ready[1] >= g.lv.special ? SPECIAL : visitorMove(it, g.last); shown = g.plan === SPECIAL || Math.random() < g.lv.shows; if (g.plan !== SPECIAL) g.last = g.plan;
    }
    const own = g.brace = g.plan === SPECIAL; this.decks();
    this.bubble(1, shown ? this.plan(1, g.plan) : "<b>?</b>", own ? "loom" : "");
    this.tell(own ? `${name} is doing its special! Get ready to block it.` : shown ? `${name} ${MOVES[g.plan].plan}` : `What will ${name} do${g.boss ? " next" : ""}?`);
    if (own) { sound.note(196, 0, .3, { vol: .3 }); sound.note(185, .26, .5, { vol: .3 }); } else if (!shown) wobble(g.d.querySelector(".p1 .bestat"), 5); // the clue, when it isn't telling
    // The youngest get a nudge: if nothing is pressed for a while, the button that would work gives a hop.
    clearTimeout(g.nudge);
    if (g.lv.hint && shown) { let n = 0; const nudge = () => { if (g.over || g.busy) return; hop(g.d.querySelector(`.d0 .mv:nth-of-type(${(own ? BRACE : answerTo(g.plan)) + 1})`), 14); if (++n < 5) g.nudge = setTimeout(nudge, 2600); }; g.nudge = setTimeout(nudge, own ? 2200 : 3800); }
  },
  do_move(arg) {
    const g = this.arena, [i, m] = arg.split(":").map(Number); if (!g || g.over || g.busy || g.step !== "fight" || g.pick[i] != null || (m === SPECIAL ? g.ready[i] < CHARGE : (m === BRACE) !== !!g.brace)) return;
    g.pick[i] = m; sound.tap(); clearTimeout(g.nudge);
    if (!g.two) g.pick[1] = g.plan;
    else { this.decks(); this.bubble(i, ic("ok")); if (g.pick[1 - i] == null) return; }
    g.busy = true; this.exchange();
  },

  // ---------- while they wait ----------
  // They blink, look about and shift their weight: a few times, and then they keep still until something happens.
  fidgets() {
    const g = this.arena; clearTimeout(g.still); if (calm()) return; let n = 0;
    const next = () => { g.still = setTimeout(() => { if (g.over || g.busy) return; this.fidget(n % 2); if (++n < 14) next(); }, 500 + Math.random() * 900); }; next();
  },
  fidget(i) {
    const g = this.arena, a = g.who[i], el = this.act(i), f = el.parentNode, svg = el.querySelector(".an"), r = Math.random(), low = f.classList.contains("low"), one = (k, d, ms) => f.querySelectorAll(`.lb.${k}`).forEach((e) => move(e, d.map((x) => ({ transform: `rotate(${x}deg)`, easing: "ease-in-out" })), ms));
    if (low) this.pant(i);
    if (a.c) return void move(el, r < .5 ? [{ transform: "none" }, { transform: `rotate(${i ? 2.5 : -2.5}deg)` }, { transform: "none" }] : [{ transform: "none" }, { transform: "translateY(-3%)" }, { transform: "none" }], { duration: 700, easing: "ease-in-out" });
    if (r < .55) { this.face(i, "shut", 130); if (r < .12) setTimeout(() => !g.over && !g.busy && this.face(i, "shut", 120), 260); }
    else if (r < .7) one("head", [0, -7, -7, 5, 0], 900);
    else if (r < .82) one("tail", [0, 12, -8, 10, 0], 900);
    else if (r < .9 && f.querySelector(".lb.wl")) { one("wl", [0, 16, 0, 12, 0], 520); one("wr", [0, -16, 0, -12, 0], 520); }
    else move(svg, [{ transform: "none" }, { transform: "scale(1.03,.95)" }, { transform: "none" }], { duration: 760, easing: "ease-in-out" });
  },
  // Nearly out of hearts: drops fly off beside its head, and it is short of breath.
  pant(i) {
    const f = this.act(i).parentNode, card = this.arena.who[i].c, w = f.offsetWidth;
    each(2, (n) => { const d = document.createElement("i"), s = n ? 1 : -1; d.className = "swt"; d.innerHTML = bit("drop"); d.style.cssText = card ? `left:${s > 0 ? 99 : 1}%;top:${16 + n * 6}%` : `left:calc(var(--hx0) + ${s * 17}%);top:calc(100% - var(--hy) + 10%)`; f.append(d); const m = move(d, [{ transform: "translate(-50%,0) scale(.3)", opacity: 0 }, { opacity: 1, offset: .25 }, { transform: `translate(calc(-50% + ${s * w * .1}px),${(-w * .07).toFixed(0)}px) scale(1) rotate(${s * 35}deg)`, opacity: 1, offset: .55 }, { transform: `translate(calc(-50% + ${s * w * .15}px),${(w * .05).toFixed(0)}px) scale(.8) rotate(${s * 60}deg)`, opacity: 0 }], { duration: 760, delay: n * 120, fill: "both" }); if (m) m.onfinish = () => d.remove(); else d.remove(); });
    if (!card) move(f.querySelector(".an"), [{ transform: "none" }, { transform: "scale(1.02,.95)" }, { transform: "none" }, { transform: "scale(1.02,.95)" }, { transform: "none" }], { duration: 900, easing: "ease-in-out" });
  },
  // Tired from the last two hearts on.
  mood(i) { const g = this.arena, low = g.hp[i] > 0 && g.hp[i] <= 2; g.d.querySelector(`.fr.${i ? "foe" : "me"}`).classList.toggle("low", low); g.d.querySelector(`.plate.p${i}`).classList.toggle("low", low); },

  // ---------- the helper ----------
  // One for each battle: a berry, or a bubble. It can be used while a move is being picked, and doesn't cost a turn.
  useHelper(arg) {
    const g = this.arena, [n, what] = arg.split(":"), i = +n; if (!g || g.over || g.busy || g.step !== "fight" || g.pick[i] != null || !g.helper[i]) return;
    const b = g.d.querySelector(`.d${i} .hb[data-a$="${what}"]`), a = g.who[i], el = this.act(i);
    if (what === "berry" && g.hp[i] >= g.max[i]) { sound.note(330, 0, .12, { vol: .3 }); wobble(b, 9); return this.tell(`${a.name} has all its hearts. Keep the berry for later!`); }
    g.helper[i] = 0; sound.star(3);
    if (what === "berry") {
      const all = g.d.querySelectorAll(`.plate.p${i} .hs i`), n0 = g.hp[i]; g.hp[i] = Math.min(g.max[i], n0 + 2); this.mood(i);
      const r = el.getBoundingClientRect(), feet = { getBoundingClientRect: () => ({ left: r.left, width: r.width, top: r.bottom + Math.max(20, r.height * .06), height: 0 }) }; // never over a picture
      flyOne(this.layer(), b, a.c ? feet : el, BERRY, 520, !!a.c).then(() => { if (g.over) return; sound.play("munch"); this.face(i, "happy", 900); hop(el, el.offsetHeight * .12); });
      for (let h = n0; h < g.hp[i]; h++) { all[h].className = ""; move(all[h], [{ transform: "scale(0)" }, { transform: "scale(0)", offset: .55 }, { transform: "scale(1.9)", offset: .8 }, { transform: "none" }], 900 + (h - n0) * 160); }
      all[0].parentNode.setAttribute("aria-label", plural(g.hp[i], "heart")); this.tell(`Yum! ${plural(g.hp[i] - n0, "heart")} back for ${a.name}.`);
    } else { g.soap[i] = true; const s = el.querySelector(".soap"); s.hidden = false; pop(s); sound.play("bubbles"); this.tell(`A bubble for ${a.name}! The next hit bounces off.`); }
    this.decks();
  },
  burstSoap(i) { const g = this.arena, s = this.act(i).querySelector(".soap"), r = this.midOf(i); g.soap[i] = false; sound.play("pop"); s.hidden = true; if (g.scene) g.scene.rise(r[0], r[1], { k: "bubble", n: 12, high: .6, wide: 1 }); },

  // ---------- the ring ----------
  // It closes round whoever is about to be hit, just as it lands. A tap then makes the hit stronger, or softer. It goes wherever they go: over
  // an animal, and behind a picture. i: who is hit, s: the scene.
  hoopOn(i, ms, mine, s) {
    const g = this.arena, e = document.createElement("i"), a = s.at[i], w = a.w * (s.card ? 1.36 : 1.14), span = Math.min(1000, ms - 80), from = ms - span, q = g.hoop = s.hoop = { e, i, hit: performance.now() + ms, got: [null, null], wait: [0, 0] }, later = (at, f) => setTimeout(() => g.hoop === q && !g.over && f(), at);
    e.className = `hoop ${mine}${i ? " foe" : ""}${s.card ? " card" : ""}`; e.style.cssText = `left:${(a.x - w / 2).toFixed(1)}px;top:${(a.y - a.h * .07 - w / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${w.toFixed(1)}px`; e.innerHTML = `<b class="hg"></b><b class="hc"></b>`; s.L.append(e); later(ms - g.lv.early, () => e.classList.add("now"));
    move(e.children[1], [{ transform: "scale(2.3)", opacity: 0 }, { transform: "scale(1.97)", opacity: 1, offset: .25 }, { transform: "scale(1)", opacity: 1 }], { duration: span, delay: from, fill: "both", easing: "linear" });
    move(e.children[0], [{ opacity: 0, transform: "scale(1.15)" }, { opacity: 1, transform: "none" }], { duration: 220, delay: from, fill: "both" });
    each(3, (n) => later(from + n * span / 3, () => sound.note(560 + n * 90, 0, .07, { type: "sine", vol: .16 })));
    // The first few times it says so, and a finger shows when.
    const n = int(memo.get("ringed")); if (n >= 5) return; memo.set("ringed", n + 1); this.tell(mine === "save" ? "Tap when the ring closes, to block it!" : "Tap when the ring closes!");
    const h = document.createElement("i"); h.className = "hh1"; h.innerHTML = HAND; e.append(h); move(h, [{ transform: "translate(40%,30%)", opacity: 0 }, { transform: "translate(20%,14%)", opacity: 1, offset: .35 }, { transform: "translate(10%,8%)", opacity: 1, offset: .82 }, { transform: "none", opacity: 1 }], { duration: span, delay: from, fill: "both" });
  },
  // A tap, anywhere on the screen. With two people each has half of it: the lower one or the left one is for the child's animal.
  catchIt(e) {
    const g = this.arena, q = g.hoop, R = g.d.getBoundingClientRect(), i = !g.two || e.clientX == null ? 0 : R.height > R.width ? (e.clientY < R.height / 2 ? 1 : 0) : e.clientX < R.width / 2 ? 0 : 1, now = performance.now(), at = Math.abs(now - e.timeStamp) < 1500 ? e.timeStamp : now, t = at - q.hit;
    if (q.got[i] != null || t > LATE) return; if (at < q.wait[i]) return void (q.wait[i] = Math.max(q.wait[i], at + 200));
    if (t < -g.lv.early) { // too early. The youngest can just try again, but not by drumming on the screen
      if (g.lv.hint) q.wait[i] = at + 350; else { q.got[i] = false; if (!g.two) q.e.classList.add("off"); }
      sound.note(300, 0, .06, { vol: .16 }); return void move(q.e, [0, -5, 5, 0].map((x) => ({ translate: `${x}px 0` })), 160);
    }
    q.got[i] = true; q.e.classList.add("got"); sound.star(3); move(q.e.children[0], [{ transform: "scale(1)" }, { transform: "scale(1.3)", offset: .4 }, { transform: "scale(1.12)" }], 220);
    if (g.scene) { const [x, y] = this.midOf(g.scene.l); g.scene.rings(x, y, { n: 1, size: 2.2, ms: 420, c: "#fff3b0" }); }
  },
  // Who tapped in time, once it is over.
  hoopOff() { const g = this.arena, q = g.hoop; g.hoop = null; if (!q) return [false, false]; q.e.classList.add("done"); setTimeout(() => q.e.remove(), 260); return q.got.map((x) => x === true); },

  // ---------- one turn, acted out ----------
  midOf(i) { const o = this.arena.d.querySelector(".fore").getBoundingClientRect(), b = this.act(i).getBoundingClientRect(); return [b.left + b.width / 2 - o.left, b.top + b.height * .55 - o.top]; }, // the middle of it, right now
  async exchange() {
    const g = this.arena, [m, n] = g.pick, r = clash(g.sp[0], g.sp[1], m, n), none = r.win < 0, w = none ? 0 : r.win, l = 1 - w, wm = g.pick[w], special = wm === SPECIAL, same = m === n && !special, names = g.who.map((a) => a.name), kind = g.sp[w].kind;
    const name = tricksOf(g.sp[w])[wm], act = special ? (none ? "both" : actOf(name, SPECIAL, kind)) : same ? "meet" : actOf(name, wm, kind), k = bitOf(name, kind), stop = () => g.over || this.arena !== g;
    // What they both picked, and which of the two beats the other.
    this.decks(); this.bubble(0, this.plan(0, m)); this.bubble(1, this.plan(1, n)); this.face(0, "keen", 6500); this.face(1, "keen", 6500);
    await wait(g.two ? 700 : 460); if (stop()) return;
    if (!none && !same && !g.brace) { const b = g.d.querySelectorAll(".fr .think"); hop(b[w], 10); b[l].classList.add("lost"); sound.note(620, 0, .09, { vol: .16 }); } await wait(260); if (stop()) return;
    this.decks(true); this.bubble(0, ""); this.bubble(1, "");
    if (special) { g.d.querySelector(".ring").classList.add("dark"); for (const i of none ? [0, 1] : [w]) { await this.closeUp(i); if (stop()) return; } }
    // The first half.
    const ms = calm() ? 1100 : special ? g.lv.lead + 700 : g.lv.lead, s = g.scene = new Scene(this, w, name, k);
    if (!none) this.hoopOn(l, ms, g.two ? "any" : w ? "save" : "more", s);
    s.lead(special ? SHOWS[act] : ACTS[act], ms, wm);
    await wait(ms); if (stop()) return;
    // It lands, and everything stops for a moment.
    const hit = none ? [0, 1] : [l], h = this.act(0).offsetHeight; hit.forEach((i) => { this.face(i, "ouch", 900); this.pow(i, this.midOf(i), h * (special ? 1.35 : 1)); });
    if (same) sound.boing(); else sound.thump(); if (!special) s.quake(same ? 5 : 7, 200);
    await wait(LATE); if (stop()) return;
    // The second half: what it cost, and home again.
    const caught = this.hoopOff(), lost = tapped(r, special, caught), before = [...lost]; hit.forEach((i) => { if (lost[i] && g.soap[i]) { lost[i] = 0; this.burstSoap(i); } });
    if (!g.two && g.hp[0] <= lost[0] && g.hp[1] <= lost[1]) lost[0] = g.hp[0] - 1; // the child's animal just hangs on, unless two people are playing
    const safe = !none && !lost[l], soapy = safe && before[l] > 0, good = !none && !g.two && caught[0], took = lost[l], noise = safe ? (soapy ? "BOING!" : "BLOCKED!") : special ? BANGS[Math.floor(Math.random() * 3)] : same ? "BUMP!" : noiseOf(act, k);
    this.shout(noise, safe ? "blue" : good && !w ? "gold" : good ? "blue" : ""); if (soapy) sound.boing(); if (safe) this.face(l, "happy", 1200);
    s.home(calm() ? 300 : 900, none ? Math.max(...lost) : took, none); hit.forEach((i) => this.hurt(i, lost[i]));
    if (!none) setTimeout(() => { if (!stop()) { this.face(safe ? l : w, "happy", 1000); if (!special) cry(g.who[safe ? l : w], 1, .8); } }, 240); // whoever did well is pleased
    const did = none ? (special ? "Two specials at once!" : "Both the same. Bump!") : special ? `${names[w]} did ${an(name.toLowerCase())}!` : same ? `Both the same, but ${names[w]} did it better!` : [`${names[w]} pushed right through the trick!`, `Too quick! ${names[l]} missed.`, `${names[w]} tricked ${names[l]}!`][wm];
    this.tell(soapy ? "Boing! It bounced off the bubble." : safe ? `${names[l]} blocked it!` : good && !w ? `${did} Good tap: one more heart!` : good ? `${did} You blocked some of it!` : did);
    if (g.boss && g.plan !== SPECIAL) { const at = (g.turn - 1) % g.boss.plan.length; if (!g.seen.has(at)) { g.seen.add(at); g.boss.seen = [...new Set([...g.boss.seen, at])]; g.boss.save(); setTimeout(() => !stop() && this.drawTrack(at), 500); } }
    g.d.querySelector(".ring").classList.remove("dark");
    await wait(900 + (special ? 700 : 480)); if (stop()) return;
    g.scene = null; g.ready = g.ready.map((c, i) => (g.pick[i] === SPECIAL ? 0 : c + 1));
    if (g.hp[0] <= 0 || g.hp[1] <= 0) this.finish(); else this.nextTurn();
  },
  // Before a special everything stops, and whoever does it is seen close up. An animal's face goes past on a wide band, with the name in big
  // letters. A picture comes to the middle itself, whole and never larger than it is, with the name well away from it.
  async closeUp(i) {
    const g = this.arena, a = g.who[i], k = g.sp[i].kind, name = tricksOf(g.sp[i])[SPECIAL] + "!", ring = g.d.querySelector(".ring"), e = document.createElement("div"), ms = 1150, bits = Array.from({ length: 9 }, (_, n) => `<i style="top:${(n * 37) % 88 + 3}%;width:${7 + (n % 3) * 4}%;--n:${n}">${bit(k.b)}</i>`).join("");
    e.className = `close ${i ? "foe" : "me"}${a.c ? " pcd" : ""}`; e.style.cssText = `--k:${k.c[0]};--k1:${k.c[1]};--k2:${k.c[2]}`; e.innerHTML = `<div class="cbits">${bits}</div><b class="cn">${esc(name)}</b>`;
    if (!a.c) {
      const from = this.act(i).querySelector(".an"), f = from.cloneNode(true), eye = from.querySelector(".eo").getBoundingClientRect(), b = from.getBoundingClientRect(), x = (eye.left + eye.width / 2 - b.left) / b.width * 200, y = (eye.top + eye.height / 2 - b.top) / b.height * 180;
      f.setAttribute("viewBox", `${((i ? 200 - x : x) - 43).toFixed(1)} ${(y - 29).toFixed(1)} 86 60`); f.setAttribute("preserveAspectRatio", "xMidYMid slice"); f.classList.add("cface"); e.classList.add("f-keen"); e.prepend(f);
    }
    ring.append(e); sound.rumble(); setTimeout(() => !g.over && cry(a, .8), 160); sound.ahead(k.a || "");
    if (calm()) { await wait(1000); e.remove(); return; }
    const side = i ? 1 : -1; move(e.querySelector(".cn"), [{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1.12)", opacity: 1, offset: .22 }, { transform: "none", opacity: 1, offset: .3 }, { transform: "scale(1.04)", opacity: 1 }], ms); e.querySelectorAll(".cbits i").forEach((q, n) => move(q, [{ transform: `translateX(${side * 60}cqw) rotate(0)` }, { transform: `translateX(${-side * 160}cqw) rotate(${n % 2 ? 300 : -300}deg)` }], { duration: 900 + (n % 4) * 160, delay: n * 45, easing: "linear", fill: "both" }));
    if (!a.c) { move(e, [{ transform: `translate(${side * 100}%,-50%)` }, { transform: "translate(0,-50%)", offset: .14 }, { transform: "translate(0,-50%)", offset: .87 }, { transform: `translate(${-side * 100}%,-50%)` }], { duration: ms, easing: "ease-out", fill: "both" }); move(e.querySelector(".cface"), [{ transform: `translateX(${side * 7}%)` }, { transform: `translateX(${-side * 3}%)` }], ms); }
    else {
      const el = this.act(i), o = g.d.querySelector(".fore").getBoundingClientRect(), b = el.getBoundingClientRect(), size = parseFloat(getComputedStyle(g.d).getPropertyValue("--px")) || 475, room = Math.min(o.height, e.getBoundingClientRect().top - o.top - 10), z = Math.min(size / b.width, o.width * .72 / b.width, o.height * .8 / b.height, room * .97 / b.height), mid = Math.min(o.height * .54, room - z * b.height * .5), dx = o.left + o.width / 2 - b.left - b.width / 2, dy = o.top + mid - b.top - b.height / 2, there = `translate(${dx.toFixed(1)}px,${(dy + (z - 1) * b.height * .46).toFixed(1)}px) scale(${z.toFixed(3)})`, t = { duration: ms, easing: "ease-in-out" };
      const s = new Scene(this, i, name, k.b); move(el, [{ transform: "none" }, { transform: there, offset: .2 }, { transform: there, offset: .84 }, { transform: "none" }], t); move(this.act(1 - i), [{ opacity: 1 }, { opacity: 0, offset: .08 }, { opacity: 0, offset: .94 }, { opacity: 1 }], t); el.parentNode.style.zIndex = 2; setTimeout(() => { el.parentNode.style.zIndex = ""; }, ms);
      s.piece(BIG.rays(k.c[1]), o.width / 2, mid, Math.max(o.width, o.height) * .9, [[0, 0, 0, .1, 0, 0, "out"], [.22, 0, 0, 1, 14, .8], [.8, 0, 0, 1.05, 48, .8], [1, 0, 0, 1.2, 60, 0]], ms); move(e, [{ transform: "translateY(110%)" }, { transform: "none", offset: .16 }, { transform: "none", offset: .78 }, { transform: "translateY(110%)", offset: .87 }, { transform: "translateY(110%)" }], { duration: ms, easing: "ease-out", fill: "both" });
    }
    await wait(ms); e.remove();
  },
  shout(t, cls = "") { const s = this.arena.d.querySelector(".shout"), T = "translate(-50%,-50%) rotate(-7deg)"; s.textContent = t; s.className = "shout " + cls; move(s, [{ transform: `${T} scale(.3)`, opacity: 0 }, { transform: `${T} scale(${cls ? 1.3 : 1.12})`, opacity: 1, offset: .16 }, { transform: `${T} scale(${cls ? 1.12 : 1})`, opacity: 1, offset: .75 }, { transform: "translate(-50%,-60%) rotate(-7deg)", opacity: 0 }], 1050); },
  // A bang where it lands. Behind a card it is bigger, and shows all round it.
  pow(i, [x, y], h) {
    if (calm()) return; const p = document.createElement("i"), g = this.arena, fr = g.who[i].c && this.act(i).querySelector(".face"); p.className = "pow"; p.innerHTML = POW; p.style.cssText = fr ? "left:50%;top:46%;width:172%;z-index:-1" : `left:${x}px;top:${y}px;width:${h * .8}px`;
    if (fr) fr.before(p); else g.d.querySelector(".fore").append(p);
    p.animate([{ transform: "translate(-50%,-50%) scale(.2) rotate(-20deg)", opacity: 1 }, { transform: "translate(-50%,-50%) scale(1.08)", opacity: 1, offset: .28 }, { transform: "translate(-50%,-50%) scale(1)", opacity: 1, offset: .5 }, { transform: "translate(-50%,-50%) scale(1.2) rotate(8deg)", opacity: 0 }], { duration: 520, easing: "ease-out" }).onfinish = () => p.remove();
  },
  // The hearts go one at a time.
  hurt(i, n) {
    const g = this.arena, p = g.d.querySelector(`.plate.p${i} .hs`), all = p.children; if (!n) return; if (!calm()) shake(p);
    for (let j = 0; j < n && g.hp[i] > 0; j++) { const h = all[--g.hp[i]]; setTimeout(() => { h.className = "off"; move(h, [{ transform: "scale(1.9)" }, { transform: "none" }], 320); sound.note(420 - j * 45, 0, .1, { vol: .2 }); }, 60 + j * 190); }
    p.setAttribute("aria-label", plural(g.hp[i], "heart")); this.mood(i);
  },

  // ---------- bedtime, and how it ended ----------
  // An animal lies down, shuts its eyes and gets a nightcap and a quilt. A picture stays as it is, so whoever is in it walks into a tent, the
  // light goes out and the door is shut.
  toBed(i) {
    const g = this.arena, f = this.act(i).parentNode, el = this.act(i), a = g.who[i], bed = f.querySelector(".bed"), w = f.offsetWidth; f.classList.remove("low", "f-keen", "f-ouch", "f-happy"); g.d.querySelector(`.plate.p${i}`).classList.remove("low"); bed.hidden = false; f.classList.add("nap");
    if (!a.c) { bed.innerHTML = NIGHT; move(bed, [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }], 700); move(f.querySelector(".cap"), [{ transform: "translateY(-46px) rotate(-14deg)", opacity: 0 }, { transform: "translateY(-46px) rotate(-14deg)", opacity: 1, offset: .35 }, { transform: "scale(1.1,.86)", opacity: 1, offset: .8 }, { transform: "none", opacity: 1 }], 900); move(f.querySelector(".quilt"), [{ transform: "translateY(70px)", opacity: 0 }, { transform: "translateY(70px)", opacity: 0, offset: .3 }, { transform: "translateY(-5px)", opacity: 1, offset: .85 }, { transform: "none", opacity: 1 }], 1050); setTimeout(() => !g.over && sound.play("leaves", { gain: .5 }), 200); }
    else {
      bed.innerHTML = `<i class="nt">${NIGHT}</i>${TENT(g.sp[i].kind)}`; f.classList.add("camp"); if (!calm()) { const door = `translateY(${(w * -.02).toFixed(1)}px) scale(.3)`, q = (s, k, ms, delay = 0) => move(bed.querySelector(s), k, { duration: ms, delay, fill: "both", easing: "ease-in-out" });
        move(bed, [{ transform: "scale(.1)", opacity: 0 }, { transform: "scale(1.08,1.02)", opacity: 1, offset: .6 }, { transform: "scale(.98,1.01)", opacity: 1, offset: .8 }, { transform: "none", opacity: 1 }], 520);
        el.animate([{ transform: "none", opacity: 1 }, { transform: "none", opacity: 1, offset: .32 }, { transform: "translateY(-4%) scale(.8)", opacity: 1, offset: .5 }, { transform: door, opacity: 1, offset: .86 }, { transform: door, opacity: 0 }], { duration: 1500, easing: "ease-in-out", fill: "forwards" }); f.querySelector(".shade").animate([{ opacity: .18 }, { opacity: 0 }], { duration: 400, delay: 600, fill: "forwards" });
        for (const [s, x] of [[".fp0", 1], [".fp1", -1]]) q(s, [{ transform: "scaleX(.14)" }, { transform: "scaleX(.14)", offset: .1 }, { transform: "scaleX(1)" }], 480, 1560 + (x < 0 ? 60 : 0)); q(".zip", [{ opacity: 0 }, { opacity: 1 }], 200, 2040); q(".nt", [{ opacity: 0 }, { opacity: 1 }], 900, 1100); bed.querySelectorAll(".lamp").forEach((e) => move(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 1420, fill: "both" })); setTimeout(() => !g.over && sound.play("leaves", { gain: .7 }), 120); setTimeout(() => !g.over && sound.play("whoosh", { rate: 1.4, gain: .6 }), 1600); }
    }
    setTimeout(() => !g.over && f.isConnected && !calm() && f.insertAdjacentHTML("beforeend", `<span class="zz"><i>z</i><i>z</i><i>z</i></span>`), a.c ? 2100 : 1000);
  },
  async finish() {
    const g = this.arena, out = [0, 1].filter((i) => g.hp[i] <= 0), w = out.length > 1 ? -1 : 1 - out[0], names = g.who.map((a) => a.name), me = g.who[0], boss = g.boss, kind = boss ? (g.side.cardy ? "Boss" : "boss") : g.sp[1].t;
    g.step = "end"; clearTimeout(g.still); this.decks(true); sound.nap(); setTimeout(() => !g.over && sound.play("snore", { gain: .8 }), 1500);
    out.forEach((i) => this.toBed(i)); if (w >= 0) this.mood(w);
    this.tell(w < 0 ? "Both of them are off to bed!" : `${names[1 - w]} is off to bed. Night night!`);
    const side = g.side, md = side.medals, fresh = !g.two && !w && !boss && md.n[kind] <= md.cups ? kind : "", cup = fresh && side.sorts.every((k) => k.k === kind || md.n[k.k] > md.cups), wins = me.wins + (w ? 0 : 1), crowns = bossesOf(me) + (!w && boss ? 1 : 0);
    let left = this.st.battles.left;
    if (!g.two) {
      left = Math.max(0, left - 1); if (!boss) memo.set("soft", w ? "1" : ""); else if (w) { boss.less = (boss.less || 0) + 1; boss.save(); } else boss.done();
      side.ask("battle", { id: me.uid, approve: !w, note: kind }).then((r) => { if (!r.ok) this.toast(r.message); });
    }
    const line = g.two ? (w < 0 ? "Nobody won that one. Again?" : "What a battle!") : w ? (boss ? "It will be back, and it always does the same moves in the same order." : `${me.name} is having a sleep. Look which move beats which:`) : boss ? `A crown for ${me.name}!` : cup ? `All ${side.sorts.length} medals. You won the cup!` : fresh ? `You won the ${g.sp[1].kind.n.toLowerCase()} medal!` : `That's ${plural(wins, "win")} for ${me.name}.`;
    const title = w < 0 ? "It's a draw!" : w && !g.two ? "Good try!" : !g.two && boss ? "You beat the boss!" : `${names[w]} won!`;
    await wait(2200); if (g.over) return;
    if (w >= 0) { const d = this.act(w); this.face(w, "happy", 6000); each(3, (i) => setTimeout(() => !g.over && hop(d, d.offsetHeight * .18), i * 480)); setTimeout(() => !g.over && cry(g.who[w]), 350); }
    if (g.two ? w >= 0 : !w) { (cup || boss ? sound.rare : sound.tada).call(sound); this.party(!!cup || g.two || !!boss); }
    if (cup) md.cups++; if (!w && boss) md.bosses++;
    const n = { ...md.n, ...(fresh || md.n[kind] ? { [kind]: md.n[kind] + (w ? 0 : 1) } : {}) };
    g.d.querySelector(".decks").innerHTML = `<div class="result">${g.two || w ? "" : `<div class="rzw">${cup ? CUP : rosette(wins, crowns)}</div>`}<div class="rtx"><h2>${esc(title)}</h2><p>${esc(line)}</p>${g.two ? "" : w ? RING : this.medalRow(side, { ...md, n }, fresh, cup)}</div>
      <div class="btns">${g.two || left ? `<button class="btn go" data-a="rematch">${ic("swap")}Play again</button><button class="btn" data-a="close">Finish</button>` : `<p>That's all for today. Do a job for another one!</p><button class="btn go" data-a="close">Finish</button>`}</div></div>`;
    g.d.querySelector(".ring").classList.add("ended");
    move(g.d.querySelector(".result"), [{ transform: "translateY(40px)", opacity: 0 }, { transform: "none", opacity: 1 }], 260);
    pop(g.d.querySelector(".rzw")); if (fresh) setTimeout(() => !g.over && pop(g.d.querySelector(".md.fresh")), 500);
    this.tell("");
  },
  do_rematch() { sound.tap(); const g = this.arena; g.step = "pick"; g.boss = null; this.guests[g.side.key] = null; g.foe = this.guestOf(g.side, g.two); this.pickView(true); },
});

// ---------- the first choice ----------
// With an album there are two sanctuaries, and the page opens on two big doors, one to each. Who would like something
// behind a door, and whether a present is waiting there, can be seen on it. Without an album there is nothing to choose, and the page opens as it always did.
const HILLS = `<svg class="sl" viewBox="0 0 500 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 76C70 40 150 44 230 72 310 36 420 40 500 66v80H0z" fill="var(--far)"/><path d="M0 92C130 70 260 86 500 82v60H0z" fill="var(--gr1)"/><ellipse cx="250" cy="122" rx="66" ry="14" fill="#58bfe6"/>${tree(44, 100, .5, "leaf2")}${tree(296, 96, .42)}</svg>`;
const BAY = `<svg class="sl" viewBox="0 0 500 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M210 74l52-40q8-7 16 0l34 26 34-30q8-7 16 0l60 48z" fill="var(--far)"/><path d="M0 62h330v60H0z" fill="var(--sea1)"/><path d="M0 62h330v5H0z" fill="#fff" opacity=".5"/><path d="M40 80q8-5 16 0t16 0M150 76q8-5 16 0t16 0M96 94q8-5 16 0t16 0" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".6"/><path d="M0 108C70 98 150 108 230 84 330 58 420 66 500 70v76H0z" fill="var(--sand1)"/><path d="M190 146C220 104 300 78 400 80c40 0 74 0 100 4v62z" fill="var(--gr1)"/>${tree(330, 92, .4, "leaf2")}${tree(462, 96, .5)}</svg>`;
const MINI = { animals: HILLS, album: BAY };

Object.assign(Page.prototype, {
  // Who is on a door: first those that would like something, then the newest.
  atDoor(s, n = 3) { const w = s.wishes, todo = w.filter((x) => !x.done), lead = s.cardy ? null : this.st.buddy; return { w, todo, who: [...new Set([...todo, ...w].map((x) => x.a).concat(lead || [], [...s.list].reverse()))].slice(0, n) }; },
  folkHtml(s, o) {
    const { w, todo, who } = this.atDoor(s), hat = this.st.hat;
    return who.map((a, i) => { const x = todo.find((y) => y.a === a); return `<span class="sp sp${i}">${faceOf(a, { hat, ...o })}${x ? `<i class="bb">${wishPic(x.op, a)}</i>` : w.length && !todo.length && !i ? `<i class="bb ok">${heartPic}</i>` : ""}</span>`; }).join("");
  },
  // The doors on the page itself: a little view of each land, with somebody who would like something.
  drawSanc() {
    const st = this.st, two = st.two, on = { animals: this.cfg.sanctuary !== false && (two || st.animals.length > 0), album: two };
    this.root.querySelectorAll(".zoo,.play").forEach((e) => e.classList.toggle("both", two));
    this.root.querySelectorAll(".sanc").forEach((e) => {
      const k = e.dataset.k, s = st.sides[k]; e.hidden = !on[k]; if (!on[k]) return void this.put(e, "");
      const left = s.wishes.filter((x) => !x.done).length, name = !two ? "Sanctuary" : s.cardy ? this.al.name : "Animals";
      e.setAttribute("aria-label", `${name}. ${!s.list.length ? "Nobody is here yet" : left ? "Someone would like something" : "Everyone is happy"}${s.gifts.n ? ", and a present is waiting" : ""}`);
      this.put(e, `${MINI[k]}<span class="sn">${esc(name)}</span>${this.folkHtml(s, { later: true })}${two && s.gifts.n ? `<i class="nx">${GIFT}</i>` : ""}`);
    });
    const p = this.$(".play"); p.hidden = ![...p.children].some((e) => !e.hidden);
    if (two) this.lookOut(this.$(".w"));
  },

  openGate() {
    if (this.gate || !this.st.two) return;
    const g = this.gate = this.dialog(`<div class="gate-v">${UNDER}<header>${purse("small")}<h2>Where shall we go?</h2><div class="tools"><button class="tool mute" data-a="mute" aria-label="Sound on or off"></button>${this.cfg.home ? `<button class="tool" data-a="home" aria-label="Back to the house">${ic("home")}</button>` : ""}</div></header>
      <div class="doors">${this.st.worlds.map((s) => `<button class="door ${s.cls}" data-a="into:${s.key}">${s.land()}<span class="crowd"></span><span class="sign"></span><span class="extra"></span></button>`).join("")}</div><button class="btn go tojobs" data-a="close"></button></div>`, "arena gate", () => { if (this.gate === g) this.gate = null; this.changed(); });
    this.drawCount(); this.drawGoal(); this.drawGate();
    this.gate.querySelectorAll(".door").forEach((e, i) => move(e, [{ transform: "translateY(60px) scale(.94)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, delay: i * 110, easing: "cubic-bezier(.2,1.3,.4,1)", fill: "backwards" }));
  },
  drawGate() {
    const d = this.gate, st = this.st; if (!d) return; if (!st.two) return d.close();
    for (const s of st.worlds) {
      const el = d.querySelector(`[data-a="into:${s.key}"]`), g = s.gifts.n;
      this.put(el.querySelector(".crowd"), this.folkHtml(s)); this.put(el.querySelector(".sign"), `<b>${esc(s.title)}</b><small>${s.found} of ${s.all}</small>`);
      this.put(el.querySelector(".extra"), g ? `<i class="nx gi">${GIFT}</i>` : "");
      el.setAttribute("aria-label", `${s.title}, ${s.found} of ${s.all}${g ? ". A present is waiting" : ""}`);
    }
    const jobs = st.jobsToday(), left = jobs.filter((j) => !j.log).length;
    this.put(d.querySelector(".tojobs"), `${STAR}<span>My jobs</span><small>${!jobs.length ? "and the star shop" : left ? `${left} to go` : "all done!"}</small>`);
    this.put(d.querySelector(".mute"), ic(sound.off ? "mute" : "sound"));
  },
  // Into one of them, from a door or from the other one. The new view comes in on top before the old one goes.
  do_into(k) {
    const h = this.hv, g = this.gate; sound.tap();
    if (h && h.side.key === k) return g && g.close();
    if (h) { h.over = true; this.hv = null; }
    this.openHaven(null, k); setTimeout(() => { if (h && h.d.open) h.d.close(); if (g && g.open) g.close(); }, 260);
  },
});

// ---------- the sanctuary: on the screen ----------
const at = (x, y, w, z) => `left:${(x / 19.2).toFixed(2)}%;top:${(y / 10.8).toFixed(2)}%;width:${(w / 19.2).toFixed(2)}%;z-index:${z == null ? Math.round(y) : z}`;
// Awake at night, like the real ones.
const NIGHT_OWLS = ["ruru", "kiwi", "kakapo", "tuatara", "weta", "tuna"];
const three = (l) => l.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

Object.assign(Page.prototype, {
  // Closes whatever is on top of one of the big views, or everything if it isn't open.
  clearTo(d) { const i = d ? this.stack.indexOf(d) : -1; this.stack.slice(i + 1).reverse().forEach((x) => x.close()); },
  do_care(uid) {
    const h = this.hv, key = this.st.sides.album.list.some((a) => a.uid === uid) ? "album" : "animals"; sound.tap();
    if (h && h.side.key === key) { this.clearTo(h.d); return this.careView(uid); }
    this.clearTo(); if (h) this.hv = null; this.openHaven(uid, key);
  },
  openHaven(uid, key = "animals") {
    const side = this.st.sides[key]; if (this.hv || (!this.st.two && !side.list.length)) return;
    const h = this.hv = { side }; memo.set("world", key);
    h.d = this.dialog(`<div class="hv"></div>`, `arena haven ${side.cls}`, () => { h.over = true; clearInterval(h.drops); if (this.hv === h) this.hv = null; this.changed(); });
    h.el = h.d.querySelector(".hv");
    for (const [ev, f] of [["pointerdown", "grab"], ["pointermove", "drag"], ["pointerup", "drop"], ["pointercancel", "drop"]]) h.d.addEventListener(ev, (e) => { if (this.hv === h) this[f](e); });
    if (uid) this.careView(uid); else this.landView(true);
  },

  // Every view and every activity is a visit of its own. What is still running from an earlier one asks stay() and stops.
  visit() { const h = this.hv; h.visit = (h.visit || 0) + 1; clearInterval(h.drops); clearTimeout(h.rest); },
  stay() { const h = this.hv, v = h.visit; return () => !h.over && h.visit === v; },

  // ---------- the land ----------
  landView(hello) {
    const h = this.hv, st = this.st, side = h.side, other = st.worlds.find((s) => s !== side);
    this.visit(); Object.assign(h, { view: "land", op: null, tool: null, held: null, marks: [], busy: false });
    h.el.className = "hv land-v";
    h.el.innerHTML = `<div class="pan"><div class="world">${side.land()}${side.cardy ? UNDER : ""}<div class="yard"></div><div class="folk"></div><div class="wants"></div></div></div>
      <button class="hud meter" data-a="gift"></button><div class="hud asks"></div><button class="hud help" data-a="tour:${side.tour}" aria-label="How to look after them">?</button>${closeX}
      ${purse("hud small")}<button class="hud first" data-a="spend:${side.cardy ? "pack" : "egg"}" hidden></button><div class="hud dock">${other ? `<button data-a="shelf" aria-label="${esc(side.title)}">${ic("book")}</button>${this.cfg.battles === false ? "" : `<button data-a="battle" class="tofight" aria-label="Battle">${CUP}</button>`}<button data-a="into:${other.key}" class="across ${other.cls}" aria-label="Go to ${esc(other.title)}">${MINI[other.key]}<i>${ic("swap")}</i></button>` : ""}</div><div class="tell" role="status"></div>`;
    this.drawHaven(); this.drawCount(); this.drawGoal();
    const first = side.wishes.find((w) => !w.done); this.lookAt(h.pet || (first && first.a)); h.pet = null;
    if (!hello) return;
    if (!side.list.length) return this.greet();
    if (!side.hearts && memo.get("tour/" + side.tour) !== "1") return this.do_tour(side.tour);
    this.greet();
  },
  // Slides the land along to somebody, on a screen too narrow for all of it.
  lookAt(a) { const h = this.hv, pan = h.el.querySelector(".pan"), o = a && h.side.out.find((x) => x[0].uid === a.uid); if (pan) pan.scrollLeft = pan.scrollWidth * (o ? o[1][0] : 960) / 1920 - pan.clientWidth / 2; },
  greet() {
    const s = this.hv.side, todo = s.wishes.filter((w) => !w.done), many = new Set(todo.map((w) => w.a)).size, nx = s.list.length ? null : s.next;
    const t = nx ? this.hv.hint = this.nobody(nx) : s.gifts.n ? "There's a present for the sanctuary. Tap it!"
      : !todo.length ? "Everyone is happy today." : many > 1 ? `${["", "", "Two", "Three"][many]}${s.cardy ? "" : " animals"} would like something.` : `${todo[0].a.name} would like something.`;
    this.note(t); this.hv.el.querySelectorAll(".want").forEach((e, i) => setTimeout(() => pop(e.firstElementChild), 250 + i * 160));
    if (!todo.length) return; const a = todo[0].a, here = this.stay(); setTimeout(() => here() && !this.touring && cry(a, 1, .7), 700); // the one that would like something says so
  },
  nobody: (t) => `Nobody lives here yet. ${t.can ? "Tap it to swap your stars!" : `${plural(t.left, "more star")} to go!`}`,
  // A line at the bottom.
  note(t) {
    const h = this.hv, el = h && h.el.querySelector(".tell"); if (!el) return; clearTimeout(h.gone);
    el.textContent = t; el.classList.remove("gone"); if (!calm()) el.animate([{ opacity: 0 }, { opacity: 1 }], 180);
    if (h.view === "land" && !h.placing) h.gone = setTimeout(() => el.classList.add("gone"), 8000); // so that it hides nobody for long
  },
  drawHaven() {
    const h = this.hv, st = this.st; if (!h) return; const side = h.side;
    if (side.cardy && !st.two) return h.d.close();
    if (h.view === "care" && h.pet && !side.list.some((a) => a.uid === h.pet.uid)) { this.toast(`${h.pet.name} has gone.`); this.landView(); }
    if (h.view !== "land") return;
    const hr = new Date().getHours(), late = st.night && (hr >= 20 || hr < 6), wishes = side.wishes, todo = wishes.filter((w) => !w.done), g = side.gifts, had = side.planted, out = side.out, home = new Map(out.map(([a, p]) => [a, p]));
    this.put(h.el.querySelector(".yard"), had.map(({ k, i }) => { const [x, y, w] = side.plots[i]; return `<button class="thing t-${k}" data-a="thing:${k}" style="${at(x, y, w * 1.12, y - 40)}" aria-label="${THINGS[k].n}">${thingPic(k)}</button>`; }).join(""));
    this.put(h.el.querySelector(".folk"), out.map(([a, [x, y, w]]) => { const dirty = todo.some((q) => q.a === a && q.op === "wash"), p = faceOf(a, { hat: st.hat, later: true }); return `<button class="pet${flies(a) ? " air" : ["plesio", "tuna"].includes(a.id) ? " wet" : ""}${a.c ? " card" : late && !NIGHT_OWLS.includes(a.id) ? " zzz" : ""}" data-a="pet:${esc(a.uid)}" style="${at(x, y, w)}" aria-label="${esc(a.name)}">${dirty ? muddy(a, p) : p}</button>`; }).join(""));
    const n = {};
    this.put(h.el.querySelector(".wants"), todo.map((q) => { const [x, y, w] = home.get(q.a), [dx, dy] = headOf(q.a), i = n[q.a.uid] = (n[q.a.uid] || 0) + 1, next = x + dx * w > 1580 ? -112 : 112; return `<button class="want" data-a="wish:${q.op}:${esc(q.a.uid)}" style="left:${((x + dx * w + (i - 1) * next + 14) / 19.2).toFixed(2)}%;top:${((y - dy * w + 2) / 10.8).toFixed(2)}%" aria-label="${esc(q.a.name)} would like ${wishWord(q.op, q.a)}">${wishPic(q.op, q.a)}</button>`; }).join("")
      + (h.placing ? side.plots.map(([x, y, w], i) => (had.some((p) => p.i === i) ? "" : `<button class="plot" data-a="plot:${i}" style="${at(x, y, w * .8, 2050)}" aria-label="Put it here"><i></i></button>`)).join("") : ""));
    h.el.classList.toggle("placing", !!h.placing);
    this.put(h.el.querySelector(".asks"), h.placing ? "" : wishes.map((q) => `<button class="ask${q.done ? " ok" : ""}" data-a="${q.done ? "pet" : `wish:${q.op}`}:${esc(q.a.uid)}" aria-label="${esc(q.a.name)}${q.done ? " is happy" : ` would like ${wishWord(q.op, q.a)}`}">${faceOf(q.a)}<i class="bb">${q.done ? heartPic : wishPic(q.op, q.a)}</i></button>`).join(""));
    const m = h.el.querySelector(".meter"), shown = h.wait ? Math.max(0, g.over - h.wait) : g.over, full = !g.full && shown >= g.every && g.n > 0; m.hidden = h.el.querySelector(".help").hidden = !side.list.length;
    m.classList.toggle("full", full); m.setAttribute("aria-label", full ? "A present for the sanctuary" : g.full ? plural(side.hearts, "heart") : `${plural(Math.max(0, g.every - shown), "more heart")} for a present`);
    this.put(m, g.full ? `<span class="mh"><i>${heartPic}</i></span><b>${side.hearts}</b>` : `<span class="mh">${Array.from({ length: g.every }, (_, i) => `<i class="${i < shown ? "on" : "off"}">${heartPic}</i>`).join("")}</span>${GIFT}`);
    this.drawFirst(); if (side.cardy) this.lookOut(h.d);
  },
  // While nobody lives here yet, the first egg or the first pack is in the middle, with what it costs. It only fills up if it
  // is what the stars are being saved for.
  drawFirst() {
    const h = this.hv, e = h.el.querySelector(".first"), t = h.side.list.length ? null : h.side.next, f = h.el.querySelector(".tofight"); if (f) f.hidden = !h.side.list.length; e.hidden = !t; if (!t) return;
    e.classList.toggle("can", t.can); e.setAttribute("aria-label", `${t.name}, ${plural(t.stars, "star")}`);
    this.put(e, `<span class="gp">${t.pic}</span><b>${t.stars}${STAR}</b>${t.can ? `<span class="tag">Swap</span>` : t.aim ? `<span class="bar"><i style="transform:scaleX(${t.part.toFixed(3)})"></i></span>` : ""}`);
    if (h.hint && this.hold == null && h.hint !== this.nobody(t)) this.note(h.hint = this.nobody(t));
  },
  do_shelf() { if (this.hv.side.cardy) { sound.tap(); this.openAlbum(); } else this.do_book(); },
  // Somebody new comes into the land.
  arrive(uids) {
    const h = this.hv; if (!h || h.view !== "land") return; this.drawHaven(); const l = uids.map((u) => h.side.list.find((a) => a.uid === u)).filter(Boolean); if (!l.length) return;
    this.lookAt(l[l.length - 1]);
    l.forEach((a, i) => { const e = this.petEl(a.uid); if (e) move(e, [{ transform: "translateY(-160%)", opacity: 0 }, { transform: "none", opacity: 1, offset: .55, easing: "ease-out" }, { transform: "translateY(-14%)", offset: .72, easing: "ease-in" }, { transform: "none", offset: .88 }, { transform: "translateY(-4%)", offset: .94 }, { transform: "none" }], { duration: 900, delay: i * 260, easing: "ease-in", fill: "backwards" }); setTimeout(() => this.hv === h && sound.boing(), 420 + i * 260); });
  },
  do_land() { sound.tap(); this.landView(); },
  petEl(uid) { return this.hv.el.querySelector(`.pet[data-a="pet:${CSS.escape(uid)}"] .an`); },
  do_pet(uid) { if (this.hv.placing) return; const w = this.hv.side.wishes.find((x) => x.a.uid === uid && !x.done); this.careView(uid, w && w.op); },
  do_wish(arg) { const i = arg.indexOf(":"); sound.tap(); this.careView(arg.slice(i + 1), arg.slice(0, i)); },

  // ---------- things that grow ----------
  do_gift(_, el) {
    const h = this.hv, side = h.side, g = side.gifts; if (h.placing) return;
    if (!g.n) { sound.heart(); hop(el, 8); const n = g.every - g.over; return this.note(g.full ? `The sanctuary is full of good things! You have ${plural(side.hearts, "heart")}.` : `${plural(n, "more heart")} for a present.`); }
    const had = side.planted.map((x) => x.k), free = Object.keys(THINGS).filter((k) => !had.includes(k)), luck = (k) => chance((side.cardy ? "shore" : "") + had.length + k);
    // The same three on every screen: to begin with a tree, a pond and a nest, or for the cards a swing, flowers and a waterfall.
    const list = had.length ? free.sort((a, b) => luck(a) - luck(b)).slice(0, 3) : side.first;
    sound.star(3);
    this.dialog(`<div class="dlg">${closeX}<h2>A present!</h2><p>What shall we add to the sanctuary?</p><div class="picks">${list.map((k) => `<button class="pk" data-a="take:${k}">${thingPic(k)}<span>${THINGS[k].n}</span></button>`).join("")}</div></div>`);
  },
  do_take(k) { this.do_close(); sound.tap(); this.placing(k, "Where shall it go? Tap a glowing spot."); },
  do_moveit(k) { sound.tap(); this.placing(k, "Tap a new spot for it."); },
  placing(k, t) { const h = this.hv; if (!h || h.view !== "land") return; h.placing = k; this.drawHaven(); this.note(t); },
  async do_plot(i, el) {
    const h = this.hv, k = h && h.placing; if (!k || h.busy) return; h.busy = true; const here = this.stay();
    const r = await h.side.ask("plant", { note: k, stars: +i }); if (!here()) return; h.busy = false; h.placing = null;
    if (!r.ok) { sound.no(); this.drawHaven(); return this.note(r.message); }
    for (let n = 0; n < 20 && !h.side.planted.some((x) => x.k === k && x.i === +i); n++) await wait(80);
    if (!here()) return; this.drawHaven();
    const e = h.el.querySelector(`.t-${k} .th`); sound.plop(); if (!e) return;
    move(e, [{ transform: "scale(.1)", opacity: 0 }, { transform: "scale(1.14,.9)", opacity: 1, offset: .5 }, { transform: "scale(.95,1.06)", offset: .75 }, { transform: "none" }], 620);
    const L = this.under(), o = L.getBoundingClientRect(), b = e.getBoundingClientRect(); burst(L, b.left + b.width / 2 - o.left, b.top + b.height * .7 - o.top, 18, .7);
    this.note(`${THINGS[k].n}! What a lovely spot.`);
    h.el.querySelectorAll(".pet .an").forEach((a, n) => setTimeout(() => hop(a, 16), 300 + n * 45));
  },
  // Tap a thing and something happens.
  do_thing(k, el) {
    const h = this.hv, t = THINGS[k], e = el.querySelector(".th"), $ = (q) => e.querySelector(q); if (h.placing) return;
    if (sound[t.s]) sound[t.s](); else sound.play(t.s);
    const L = this.under(), o = L.getBoundingClientRect(), b = e.getBoundingClientRect(), mid = [b.left + b.width / 2 - o.left, b.top + b.height * .72 - o.top], turn = (list) => list.map((r) => ({ transform: `rotate(${r}deg)` }));
    if (k === "apple") { wobble(e, 3); move($(".drop"), [{ transform: "none" }, { transform: "translateY(90px)", offset: .4, easing: "ease-in" }, { transform: "translateY(70px)", offset: .55 }, { transform: "translateY(90px)", offset: .7 }, { transform: "translateY(90px)", opacity: 1, offset: .92 }, { transform: "translateY(90px)", opacity: 0 }], 1700); }
    else if (k === "swing") move($(".sway"), turn([0, 24, -22, 16, -12, 6, 0]), { duration: 2600, easing: "ease-in-out" });
    else if (k === "mill") move($(".sails"), turn([0, 720]), { duration: 2400, easing: "cubic-bezier(.3,0,.2,1)" });
    else if (k === "hive") move($(".bees"), ["none", "translate(12px,-16px)", "translate(-16px,-8px)", "translate(10px,8px)", "none"].map((x) => ({ transform: x })), 1300);
    else if (k === "house") move($(".peeper"), ["none", "translateX(9px) scale(1.25)", "translateX(9px) scale(1.25)", "none"].map((x) => ({ transform: x })), 1300);
    else if (k === "lights") e.querySelectorAll(".glowy").forEach((g, i) => move(g, [{ opacity: 0 }, { opacity: .8 }, { opacity: .15 }, { opacity: .8 }, { opacity: 0 }], { duration: 1500, delay: i * 90 }));
    else if (t.s === "splash" || k === "mud") { burst(L, ...mid, 14, .45, k === "mud" ? ["#7a5233", "#9b6d45", "#8a5d3a", "#7a5233", "#b98a5e", "#9b6d45"] : ["#7fd6f2", "#fff", "#58bfe6", "#bfeaf9", "#7fd6f2", "#fff"]); move(e, [{ transform: "none" }, { transform: "scale(1.04,.93)" }, { transform: "none" }], 300); }
    else if (t.s === "boing") hop(e, 14); else wobble(e, t.s === "knock" ? 2 : 4);
    // and for a moment it can be moved
    h.el.querySelectorAll(".shift").forEach((x) => x.remove());
    const s = document.createElement("button"); s.className = "shift"; s.dataset.a = "moveit:" + k; s.textContent = "Move it"; s.style.cssText = `left:${el.style.left};top:calc(${el.style.top} - ${el.style.width} * 1.05)`;
    h.el.querySelector(".world").append(s); setTimeout(() => s.remove(), 4500);
  },

  // ---------- close up ----------
  careView(uid, op) {
    const h = this.hv, st = this.st, a = h && h.side.list.find((x) => x.uid === uid); if (!h || !a) return;
    const s = spOf(a), left = headLeft(a); // the thought goes on the side with more room
    this.visit(); Object.assign(h, { view: "care", pet: a, op: null, tool: null, held: null, marks: [], busy: false, placing: null });
    h.el.className = `hv care-v${a.c ? " card" : ""}`;
    h.el.innerHTML = `${placeOf(a)}${a.c ? UNDER : ""}<button class="x" data-a="land" aria-label="Back to the sanctuary">${ic("back")}</button><div class="plate">${this.careName(a)}</div>
      <div class="stage"><div class="fr big${left ? " left" : ""}${flies(a) ? " flys" : ""}" style="${headAt(a)}"><i class="shade"></i><div class="beneath"></div><div class="act" data-a="tickle"><div class="face">${faceOf(a, { hat: op ? "" : st.hat })}<div class="over"></div></div></div><div class="think" hidden></div></div><div class="mirror" hidden></div></div>
      <div class="tell" role="status"></div><div class="bench"></div><div class="wand"></div>`;
    cry(a); sound.ahead("munch gulp"); move(this.big(), [{ transform: "translateY(30px) scale(.7)", opacity: 0 }, a.c ? { transform: "scale(1.03)", opacity: 1, offset: .6 } : { transform: "scale(1.04,.97)", opacity: 1, offset: .6 }, { transform: "none" }], 420);
    if (op) this["care_" + op](); else this.benchTools(true);
  },
  careName(a) { return `<div class="pn">${kindDot(spOf(a).kind)}<span><b>${esc(a.name)}</b><small>${esc(sortOf(a))}</small></span></div>${a.hearts ? `<div class="ph"><i>${heartPic}</i>${a.hearts}</div>` : ""}`; },
  big() { return this.hv.el.querySelector(".act"); },
  over() { return this.hv.el.querySelector(".face .over"); },
  beneath() { return this.hv.el.querySelector(".beneath"); },
  mind(html) { const b = this.hv.el.querySelector(".think"); b.hidden = !html; if (html) { b.innerHTML = html; pop(b); } },
  bench(html) { return this.put(this.hv.el.querySelector(".bench"), html); },
  // Where a point of the drawing is on the screen just now.
  where(m) { const b = this.hv.box.getBoundingClientRect(); return [b.left + b.width * m.x, b.top + b.height * m.y]; },
  sprinkle(x, y, n, colours, cls = "crumb", into = this.hv.el) {
    if (calm()) return; const o = into.getBoundingClientRect();
    for (let i = 0; i < n; i++) { const d = document.createElement("i"); d.className = cls; d.style.cssText = `left:${x - o.left}px;top:${y - o.top}px;background:${colours[i % colours.length]}`; into.append(d); const dx = (Math.random() - .5) * (cls === "drip" ? 520 : 150); d.animate([{ transform: "none" }, { transform: `translate(${dx * .6}px,-${20 + Math.random() * 50}px)`, offset: .35, easing: "ease-in" }, { transform: `translate(${dx}px,${120 + Math.random() * 90}px) rotate(${dx * 3}deg)`, opacity: 0 }], { duration: 620 + Math.random() * 300, easing: "ease-out" }).onfinish = () => d.remove(); }
  },
  twinkle(x, y, holder = this.over()) { if (calm()) return; const e = document.createElement("i"); e.className = "tw"; e.innerHTML = TWINKLE; e.style.cssText = `left:${x * 100}%;top:${y * 100}%`; holder.append(e); e.animate([{ transform: "translate(-50%,-50%) scale(0) rotate(0)" }, { transform: "translate(-50%,-50%) scale(1.15) rotate(40deg)", offset: .45 }, { transform: "translate(-50%,-50%) scale(0) rotate(90deg)" }], 640).onfinish = () => e.remove(); },

  benchTools(hello) {
    const h = this.hv, a = h.pet, w = h.side.wishes.filter((x) => x.a.uid === a.uid && !x.done).map((x) => x.op), hr = new Date().getHours();
    this.visit(); h.el.classList.remove("op-teeth", "op-wash"); h.el.querySelector(".mirror").hidden = true; this.over().innerHTML = this.beneath().innerHTML = ""; this.dish(false); this.mind(""); h.op = h.tool = null; h.busy = false; h.marks = [];
    this.bench(WISHES.map((k) => `<button class="use" data-a="use:${k}" style="--c:${TOOLS[k].c[0]};--c2:${TOOLS[k].c[1]}">${tool(TOOLS[k].art)}${k === "teeth" && beaky(a) ? "Beak" : TOOLS[k].n}${w.includes(k) ? `<i class="bb">${heartPic}</i>` : ""}</button>`).join(""));
    this.note(hello ? `${a.name} says ${hr < 12 ? "good morning" : hr < 17 ? "hello" : "good evening"}!` : `What next for ${a.name}?`);
  },
  do_use(op) { if (this.hv.busy) return; sound.tap(); this["care_" + op](); },
  do_tickle(_, el) { const h = this.hv; if (h.tool || h.busy || h.op) return; cry(h.pet, 1.08); hop(el, el.offsetHeight * .1); },

  // ---------- dinner ----------
  care_feed() {
    const h = this.hv, a = h.pet, c = h.diet = dietOf(a); this.visit(); h.op = "feed"; h.eaten = 0; h.box = h.el.querySelector(".face"); h.tool = null;
    const list = three([c.want, ...three(c.other).slice(0, 2)]);
    this.mind(c.pic(c.want)); this.dish(c.bowl);
    this.bench(`<div class="fed">${"<i></i>".repeat(3)}</div>${list.map((k) => `<button class="fd" data-a="food:${k}" data-k="${k}" aria-label="${c.n(k)}">${c.pic(k)}</button>`).join("")}`);
    this.note(c.ask);
  },
  // For the cards there is a bowl at their feet, so that nothing is ever put on the picture.
  dish(on) { const f = this.hv.el.querySelector(".face"), d = f.querySelector(".bowl"); if (!on) { if (d) d.remove(); return; } if (d) return; const e = document.createElement("i"); e.className = "bowl"; e.innerHTML = DISH; f.append(e); pop(e.firstElementChild); },
  do_food(k, el, e) { if (!e.detail) this.serve(k, el); }, // with a keyboard. Fingers are looked after by grab and drop
  async serve(k, el) {
    const h = this.hv, c = h.diet; if (h.busy || h.op !== "feed") return; h.busy = true; const here = this.stay();
    const p = el.querySelector(".food"), r = p.getBoundingClientRect(), [x, y] = this.where({ x: c.mouth[0], y: c.mouth[1] }), dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2, now = getComputedStyle(p).transform;
    const right = k === c.want, go = !calm() && p.animate([{ transform: now }, { transform: `translate(${dx}px,${dy}px) scale(${right ? .55 : .8})` }], { duration: 300, easing: "ease-in-out", fill: "forwards" });
    if (go) await go.finished.catch(() => {}); if (!here()) return;
    const act = this.big();
    if (!right) {
      sound.no(); move(act.firstElementChild, [0, -5, 5, -4, 4, 0].map((d) => ({ translate: `${d}%` })), 520); this.note(c.no(k));
      p.style.transform = ""; if (go) { go.cancel(); move(p, [{ transform: `translate(${dx}px,${dy}px) scale(.8)` }, { transform: "none" }], 380); }
      await wait(420); if (here()) h.busy = false; return;
    }
    p.style.visibility = "hidden"; if (go) go.cancel(); p.style.transform = ""; sound.play("munch"); this.sprinkle(x, y, 9, [c.crumb(k), "#fff", c.crumb(k)]);
    move(act, [1, .94, 1.03, .94, 1.03, .96, 1].map((v) => ({ transform: c.bowl ? `translateY(${((1 - v) * 60).toFixed(1)}%) rotate(${((1 - v) * 40).toFixed(1)}deg)` : `scale(${2 - v},${v})` })), 620);
    const dot = h.el.querySelectorAll(".fed i")[h.eaten++]; if (dot) { dot.className = "on"; pop(dot); }
    await wait(h.eaten < 3 ? 520 : 700); if (!here()) return;
    if (h.eaten >= 3) { sound.play("gulp"); return this.cared("feed"); }
    p.style.visibility = ""; pop(p); h.busy = false;
  },

  // ---------- rubbing: a sponge, a shower or a brush over the things that need it ----------
  // Each mark has a place on the drawing and a number of rubs left. at tells what a rub does.
  rubbing(o) {
    const h = this.hv; Object.assign(h, { lx: 0, ly: 0, run: 0, busy: false }, o);
    this.bench(`<button class="grip" data-a="rub" aria-label="${o.name}">${tool(o.tool)}</button>`);
    h.wand = h.el.querySelector(".wand"); h.wand.innerHTML = tool(o.tool); h.wand.className = "wand"; h.el.style.setProperty("--bw", h.box.getBoundingClientRect().width * (o.size || 1) + "px");
  },
  wandTo(x, y, ms) {
    const h = this.hv, o = h.el.getBoundingClientRect(), w = h.wand.offsetWidth, [ox, oy] = h.grip, to = `translate(${x - o.left - w * ox}px,${y - o.top - w * oy}px)`;
    h.wand.classList.add("on"); if (ms && !calm() && h.wand.style.transform) h.wand.animate([{ transform: h.wand.style.transform }, { transform: to }], { duration: ms, easing: "ease-in-out" });
    h.wand.style.transform = to;
  },
  rub(x, y, first) {
    const h = this.hv, W = h.box.getBoundingClientRect().width, gone = first ? Infinity : Math.hypot(x - h.lx, y - h.ly); h.lx = x; h.ly = y; let any = false;
    for (const m of h.marks) {
      if (m.n <= 0) continue; const [mx, my] = this.where(m);
      if (h.falls ? Math.abs(mx - x) > W * .15 || my < y - W * .05 : Math.hypot(mx - x, my - y) > W * h.reach) continue;
      any = true; m.run += gone; if (m.run >= W * .1) { m.run = 0; this.rubbed(m); }
    }
    if (any) this.rubNoise();
  },
  // The noise of it: a brush goes on for as long as it rubs, a sponge squeaks now and then. The shower is heard while it rains.
  rubNoise(first) { const h = this.hv; if (h.falls || !h.noise) return; if (h.noise === "brush") sound.keep("brush"); else if (first || performance.now() > (h.next || 0)) { h.next = performance.now() + 210; sound.play(h.noise, { gain: .9 }); } },
  rubbed(m) { const h = this.hv; m.n--; h.rubbed(m); if (!h.busy && h.marks.every((x) => x.n <= 0)) { h.busy = true; h.held = null; h.wand.className = "wand"; clearInterval(h.drops); h.done(); } },
  // The tool itself, tapped: it does the next one by itself.
  do_rub(_, el, e) { if (!e.detail) this.rubNext(); },
  rubNext() { const h = this.hv, m = h.marks.find((x) => x.n > 0); if (!m || h.busy) return; const [x, y] = this.where(m); this.wandTo(x, h.falls ? y - h.box.getBoundingClientRect().height * .25 : y, 200); this.rubNoise(true); if (h.falls) this.rain(); this.rubbed(m); clearTimeout(h.rest); h.rest = setTimeout(() => { if (!h.held && h.wand) h.wand.className = "wand"; }, 900); },

  grab(e) {
    const h = this.hv; if (!h || h.view !== "care" || h.busy || h.held || e.button > 0 || e.target.closest(".tour,.x")) return;
    const f = e.target.closest(".fd"), o = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
    if (f && h.op === "feed") { h.held = { ...o, food: f.dataset.k, el: f }; f.classList.add("up"); }
    else if (h.tool) { const g = e.target.closest(".grip"); h.held = { ...o, grip: !!g }; h.run = 0; clearTimeout(h.rest); if (!g) { this.wandTo(o.x, o.y); this.rub(o.x, o.y, true); if (h.falls && h.held) this.rains(); } }
    else return;
    try { h.el.setPointerCapture(e.pointerId); } catch (x) { /* the finger has gone already */ }
  },
  drag(e) {
    const h = this.hv, g = h && h.held; if (!g || g.id !== e.pointerId) return;
    g.far = Math.max(g.far, Math.hypot(e.clientX - g.x, e.clientY - g.y)); g.now = [e.clientX, e.clientY];
    if (g.food) { g.el.querySelector(".food").style.transform = `translate(${e.clientX - g.x}px,${e.clientY - g.y}px) scale(1.12)`; return; }
    if (g.grip && g.far < 12) return;
    if (g.grip) { g.grip = false; h.el.querySelector(".grip").classList.add("out"); if (h.falls) this.rains(); h.lx = e.clientX; h.ly = e.clientY; }
    this.wandTo(e.clientX, e.clientY); this.rub(e.clientX, e.clientY);
  },
  drop(e) {
    const h = this.hv, g = h && h.held; if (!g || g.id !== e.pointerId) return; h.held = null;
    if (g.food) {
      g.el.classList.remove("up"); const p = g.el.querySelector(".food"), c = h.diet, b = h.box.getBoundingClientRect(), [x, y] = this.where({ x: c.mouth[0], y: c.mouth[1] });
      if (g.far < 12 || Math.hypot(e.clientX - x, e.clientY - y) < b.width * .3 || (e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom)) return this.serve(g.food, g.el);
      const from = p.style.transform; p.style.transform = ""; move(p, [{ transform: from }, { transform: "none" }], 260); return;
    }
    clearInterval(h.drops); const k = h.el.querySelector(".grip"); if (k) k.classList.remove("out");
    if (g.grip && e.type === "pointerup") return this.rubNext();
    h.rest = setTimeout(() => { if (!h.held && h.wand) h.wand.className = "wand"; }, 700);
  },
  // Drops fall from the shower. Behind a picture, so that they are only seen around it.
  rain() { const h = this.hv; sound.keep("shower"); if (calm() || !h.wand) return; const b = h.wand.getBoundingClientRect(), into = h.pet.c ? this.beneath() : h.el, o = into.getBoundingClientRect(); for (let i = 0; i < 3; i++) { const d = document.createElement("i"); d.className = "drip"; d.style.cssText = `left:${b.left - o.left + b.width * (.12 + Math.random() * .5)}px;top:${b.top - o.top + b.height * .75}px`; into.append(d); d.animate([{ transform: "none", opacity: .95 }, { transform: `translate(-14px,${h.box.offsetHeight * .5}px)`, opacity: .2 }], { duration: 430, easing: "ease-in" }).onfinish = () => d.remove(); } },
  rains() { const h = this.hv; clearInterval(h.drops); this.rain(); h.drops = setInterval(() => this.rain(), 75); },
  speck(cls, html, m, holder = this.over()) { const e = document.createElement("i"); e.className = cls; e.innerHTML = html; e.style.cssText = `left:${m.x * 100}%;top:${m.y * 100}%`; holder.append(e); return e; },

  // ---------- bath time ----------
  care_wash() {
    const h = this.hv, a = h.pet, box = h.el.querySelector(".face"); this.visit(); h.op = "wash"; this.mind(""); this.over().innerHTML = ""; this.dish(false); sound.ahead("foam shake");
    if (a.c) return this.bath();
    const marks = mudOf(a).map((m) => ({ ...m, n: 3, run: 0 })); for (const m of marks) m.el = this.speck("mud", MUD, m);
    this.rubbing({ box, marks, tool: SPONGE, name: "Sponge", grip: [.5, .5], reach: .1, falls: false, noise: "foam",
      rubbed: (m) => { m.el.style.opacity = m.n / 3; if (m.n) { if (!m.foam) { m.foam = this.speck("foam", FOAM, { x: m.x + .015, y: m.y - .01 }); m.foam.style.opacity = .9; pop(m.foam.firstElementChild); } else wobble(m.foam.firstElementChild, 12); } else { m.el.remove(); sound.play("pop"); pop(m.foam && m.foam.firstElementChild); } },
      done: () => { this.note("Now rinse off the bubbles."); this.rinse(marks, (m) => { if (m.n) return void (m.foam.style.opacity = .55); const e = m.foam; if (calm()) return e.remove(); e.animate([{ translate: "0 0", opacity: .6 }, { translate: "0 60px", opacity: 0 }], { duration: 420, easing: "ease-in" }).onfinish = () => e.remove(); }, marks.slice(0, 5)); } });
    this.note(`${a.name} is all muddy! Rub it off.`);
  },
  // A picture has its bath in a paddling pool. It is rubbed all over: mud runs off into the water, and foam comes out from behind it
  // until it is up to its ears. The shower takes the foam off and leaves the water clear. The picture itself is left as it is:
  // everything is in a layer behind it.
  bath() {
    const h = this.hv, a = h.pet, u = this.beneath(); h.el.classList.add("op-wash");
    u.innerHTML = BATH();
    const [pool, murk, suds] = u.children, marks = PARTS.map((p, i) => ({ x: p.at[0], y: p.at[1], n: 3, run: 0, foam: [...u.querySelectorAll(`.fo[data-p="${i}"]`)] }));
    for (const e of [pool, murk]) move(e, [{ transform: "translateY(30%) scale(.6)", opacity: 0 }, { transform: "scale(1.03)", opacity: 1, offset: .7 }, { transform: "none" }], 420); sound.play("splash", { gain: .7 });
    this.rubbing({ box: h.el.querySelector(".face"), marks, tool: SPONGE, name: "Sponge", grip: [.5, .5], reach: .2, falls: false, noise: "foam",
      rubbed: (m) => { this.runoff(m); m.foam.forEach((e) => { e.style.transform = `translate(-50%,-50%) scale(${[1, .74, .42][m.n]})`; }); if (!m.n) { sound.play("pop"); m.foam.forEach((e) => wobble(e.firstElementChild, 10)); } },
      done: () => { this.note("So many bubbles! Now rinse them off."); let left = marks.length * 2; this.rinse(marks, (m) => {
        m.foam.forEach((e) => { e.style.transform = m.n ? "translate(-50%,-50%) scale(.72)" : `translate(-50%,${Math.round((1 - e.offsetTop / u.offsetHeight) * u.offsetHeight / e.offsetWidth * 100)}%) scale(.4)`; e.style.opacity = m.n ? 1 : 0; });
        murk.style.opacity = --left / (marks.length * 2); suds.style.opacity = Math.min(1, +suds.style.opacity + .16);
      }, [[-.07, .2], [1.07, .14], [.5, -.1], [-.1, .62], [1.1, .56]].map(([x, y]) => ({ x, y }))); } });
    this.note(`${a.name} has been playing in the mud! Rub all over.`);
  },
  // Drops of mud fall into the water, more to the side than the part that is being rubbed, so that they can be seen.
  runoff(m) {
    if (calm()) return; const u = this.beneath();
    for (let i = 0; i < 3; i++) {
      const d = document.createElement("i"), x = m.x * 1.6 - .3 + (Math.random() - .5) * .3, y = m.y + Math.random() * .12; d.className = "drip muck"; d.style.left = x * 100 + "%"; d.style.top = y * 100 + "%"; u.append(d);
      d.animate([{ transform: "scale(.3)" }, { transform: "none", offset: .3, easing: "ease-in" }, { transform: `translateY(${(1.04 - y) * u.offsetHeight}px)`, opacity: .8 }], { duration: 640 - y * 260, delay: i * 70, fill: "backwards" }).onfinish = () => d.remove();
    }
  },
  // The shower takes the foam off. off says what happens to it at each mark, and shine is where it sparkles afterwards.
  rinse(was, off, shine) {
    this.rubbing({ box: this.hv.box, marks: was.map((m) => ({ x: m.x, y: m.y, n: 2, run: 0, foam: m.foam })), tool: SHOWER, name: "Shower", grip: [.47, .34], falls: true, noise: "", rubbed: off,
      done: async () => {
        const act = this.big(), here = this.stay(), suds = this.beneath().querySelector(".suds"), into = this.hv.pet.c ? this.beneath() : this.hv.el; sound.play("shake"); wobble(act, 6); const b = act.getBoundingClientRect(); this.sprinkle(b.left + b.width / 2, b.top + b.height * .4, 22, ["#bfeaf9", "#7fd6f2"], "drip", into);
        await wait(420); if (!here()) return; wobble(act, 5); if (suds) suds.style.opacity = 0; sound.trick(); shine.forEach((m, i) => setTimeout(() => here() && this.twinkle(m.x, m.y), i * 110));
        await wait(700); if (here()) this.cared("wash");
      } });
  },

  // ---------- teeth ----------
  care_teeth() {
    const h = this.hv, a = h.pet, m = mouthOf(a), c = m.coat; this.visit(); h.op = "teeth"; this.dish(false); this.mind(""); h.el.classList.add("op-teeth"); sound.ahead("brush gargle");
    const mir = h.el.querySelector(".mirror"); mir.hidden = false; mir.innerHTML = `<div class="glass"><svg viewBox="0 0 400 300" style="--a:${c[0]};--b:${c[1]};--c:${c[2]};--d:${c[3]}" aria-hidden="true">${m.art}</svg><div class="over"></div></div>`; pop(mir.firstElementChild);
    const glass = mir.firstElementChild, over = glass.lastElementChild, teeth = glass.querySelectorAll(".tooth"), marks = m.at.map(([x, y], i) => ({ x: x / 400, y: y / 300, n: 3, run: 0, i })); for (const k of marks) k.el = this.speck("bug", bugPic(k.i), k, over);
    this.rubbing({ box: glass, marks, tool: BRUSH, name: "Toothbrush", grip: [.27, .22], reach: .085, falls: false, noise: "brush", size: 1.55,
      rubbed: (k) => {
        const t = teeth[k.i], f = t && t.querySelector(".film"); if (f) f.style.opacity = k.n / 3 * .9;
        if (k.n) { if (!k.foam) { k.foam = this.speck("foam", FOAM, { x: k.x, y: k.y + .02 }, over); over.prepend(k.foam); } wobble(k.el.firstElementChild, 14); return; }
        sound.giggle(k.i); const e = k.el, d = k.x < .5 ? -1 : 1; if (calm()) return e.remove();
        e.animate([{ translate: "0 0" }, { translate: `${d * 60}px -90px`, rotate: `${d * 160}deg`, offset: .45, easing: "ease-in" }, { translate: `${d * 150}px 220px`, rotate: `${d * 420}deg`, opacity: 0 }], { duration: 760, easing: "ease-out" }).onfinish = () => e.remove();
      },
      done: () => { this.note("Now a big rinse."); this.gargle(marks, over); } });
    this.note(shineOf(a));
  },
  gargle(marks, over) {
    const h = this.hv; let sipped = false;
    this.rubbing({ box: h.box, marks: [{ x: .5, y: .62, n: 1, run: 0 }], tool: GLASS, name: "Glass of water", grip: [.5, .4], reach: .45, falls: false, noise: "", size: .95, rubbed: () => {},
      done: async () => {
        if (sipped) return; sipped = true; const here = this.stay(); sound.play("gargle"); const w = document.createElement("div"); w.className = "wave"; over.append(w);
        const up = !calm() && w.animate([{ transform: "none" }, { transform: "translateY(-62%) rotate(3deg)", offset: .3 }, { transform: "translateY(-56%) rotate(-3deg)", offset: .5 }, { transform: "translateY(-62%) rotate(3deg)", offset: .7 }, { transform: "none" }], { duration: 1300, easing: "ease-in-out" });
        await wait(560); marks.forEach((k) => k.foam && k.foam.remove()); if (up) await up.finished.catch(() => {}); w.remove(); if (!here()) return;
        sound.trick(); marks.forEach((k, i) => setTimeout(() => here() && this.twinkle(k.x, k.y, over), i * 80)); await wait(marks.length * 80 + 350);
        if (here()) this.cared("teeth");
      } });
  },

  // ---------- all done ----------
  async cared(op) {
    const h = this.hv, st = this.st, side = h.side, a = h.pet, w = side.wishes.find((x) => x.a.uid === a.uid && x.op === op && !x.done), own = st.own(op), n = w ? (own.done ? 2 : 1) : 0, here = this.stay();
    h.busy = true; h.tool = null; this.bench(""); this.mind(n ? `<span style="color:#ee4058;width:1.3em">${heartPic}</span>` : "");
    const act = this.big(); for (const i of [0, 1]) setTimeout(() => here() && hop(act, act.offsetHeight * .12), i * 480);
    sound.heart(); setTimeout(() => here() && cry(a, 1.06), 380); this.party(false);
    const more = own.done && n ? " You did yours today too, so that's two hearts!" : op === "teeth" && own.any && !own.done ? " Now it's your turn to brush!" : "", t = { feed: dietOf(a).yum, wash: "All clean! Thank you.", teeth: "So shiny! Thank you." }[op] + more;
    this.note(t);
    const plate = h.el.querySelector(".plate"), saved = n ? side.ask("care", { id: a.uid, note: op, stars: n }) : null;
    if (n) { const r = await Promise.all([saved, flyStars(this.under(), h.el.querySelector(".think"), plate, n, () => {}, heartPic)]); if (!r[0].ok) this.toast(r[0].message); if (!here()) return; if (r[0].ok) { this.put(plate, this.careName({ ...a, hearts: a.hearts + n })); pop(plate.querySelector(".ph")); } }
    await wait(more ? 3200 : 2100);
    if (!here()) return; // gone somewhere else in the meantime
    if (n) this.homeAgain(a, n); else this.benchTools();
  },
  // Back to the land, where the hearts go into the row at the top.
  async homeAgain(a, n) {
    const h = this.hv, side = h.side; h.wait = n; this.landView(); const here = this.stay(); await wait(350); if (!here()) { h.wait = 0; return; }
    const e = this.petEl(a.uid); if (!e) { h.wait = 0; return this.drawHaven(); } hop(e, 18);
    await flyStars(this.under(), e, h.el.querySelector(".meter"), n, () => { h.wait = Math.max(0, h.wait - 1); if (!here()) return; this.drawHaven(); hop(h.el.querySelector(".meter"), 6); }, heartPic);
    h.wait = 0; await wait(n * 110 + 200); if (!here()) return; this.drawHaven();
    const g = side.gifts, all = side.wishes.every((w) => w.done);
    if (all) { sound.tada(); this.party(true); h.el.querySelectorAll(".pet .an").forEach((x, i) => setTimeout(() => hop(x, 22), i * 60)); }
    if (g.n) { setTimeout(() => here() && wobble(h.el.querySelector(".meter .gf"), 10), 300); this.note(`${all ? "Everyone is happy! And look" : "Look"}, a present for the sanctuary. Tap it!`); }
    else if (all) this.note(`Everyone is happy today. Well done, ${this.cfg.child}!`);
    else { const next = side.wishes.find((w) => !w.done); this.note(`${next.a.name} would like something too.`); }
  },
});

// ---------- how to play ----------
// Short lessons in pictures: one for looking after the animals, one for the shore, and three for battles: how one goes, what comes
// a little later (the ring and the helper), and what a boss does. In each step a hand shows what to do, with one line under it. A step
// plays three times and then keeps still.
const put = (x, y, w, html, cls = "") => `<div class="${cls}" style="left:${x}%;top:${y}%;width:${w}%">${html}</div>`;
const hand = (x, y) => put(x, y, 11, HAND, "hd");
const heartsRow = (n, w = 4.6) => `<div style="display:flex;gap:4%;color:#ee4058">${Array.from({ length: n }, () => `<i class="hh" style="display:block;flex:1">${heartPic}</i>`).join("")}</div>`;
const tile = (html = "") => `<div style="background:rgba(255,255,255,.92);border-radius:32%;aspect-ratio:1;display:grid;place-items:center;box-shadow:0 3px 0 rgba(20,50,30,.2)"><div style="width:78%">${html}</div></div>`;
// a thought, with its two little dots on the side of whoever thinks it: 1 = down to the left, -1 = down to the right
const thought = (html, side = 1) => `<div style="position:relative">${tile(html)}${[[22, -8, -19], [13, -20, -32]].map(([w, x, y]) => `<i style="position:absolute;width:${w}%;aspect-ratio:1;border-radius:50%;background:#fff;${side > 0 ? "left" : "right"}:${x}%;bottom:${y}%"></i>`).join("")}</div>`;
// Moves something from place to place over the picture. Each stop is [across, down, scale, when].
function glide(ts, el, stops, ms) {
  const r = ts.getBoundingClientRect(); if (!el || calm()) return wait(ms);
  return el.animate(stops.map(([x, y, s = 1, offset]) => ({ transform: `translate(${(x / 100 * r.width).toFixed(1)}px,${(y / 100 * r.height).toFixed(1)}px) scale(${s})`, easing: "ease-in-out", ...(offset == null ? {} : { offset }) })), { duration: ms, fill: "forwards" }).finished.catch(() => {});
}
const TOURS = {
  care: (p) => {
    const a = p.st.buddy, s = BY[a.id], c = CARE[a.id], k = coat(s, a.look), me = pic(a.id, a.look), m = mouthOf(a), w = 46, x0 = 14, y0 = 14, H = w * .9 * 16 / 9, head = [x0 + s.hat[0] / 200 * w, y0 + s.hat[1] / 180 * H], mouth = [x0 + c.mouth[0] / 200 * w, y0 + c.mouth[1] / 180 * H];
    const foods = [c.no.split(" ")[0], c.eats, c.no.split(" ")[1]], mud = places(c.mud).slice(0, 5);
    return [
      { say: "This is where your animals live. Tap a thought bubble to see what they would like.", art: put(x0 - 6, y0 + 4, w, me) + put(58, 7, 16, thought(foodPic(c.eats)), "th1") + hand(82, 76),
        film: async (ts, $) => { const to = [66 - 82, 28 - 76]; await glide(ts, $(".hd"), [[0, 0], [...to, 1, .6], [...to, .84, .75], [...to, 1]], 1900); hop($(".th1"), 10); hop($(".an"), 14); await wait(900); } },
      { say: "Give them the food in the bubble. Drag it, or just tap it.", art: put(4, y0 + 4, w, me) + put(52, 6, 14, thought(foodPic(c.eats))) + foods.map((_, i) => put(56 + i * 14.5, 66, 12.5, tile())).join("") + foods.map((f, i) => put(57.3 + i * 14.5, 68.4, 9.9, foodPic(f), "f" + i)).join("") + hand(76, 82),
        film: async (ts, $) => { const to = [mouth[0] - 10 - 76.8, mouth[1] + 4 - 77]; $(".f1").style.opacity = 1; await glide(ts, $(".hd"), [[0, 0], [-2, -4, .85]], 700); await Promise.all([glide(ts, $(".hd"), [[-2, -4, .85], [to[0] - 1, to[1] + 2, .85]], 1300), glide(ts, $(".f1"), [[0, 0], [to[0], to[1], .8]], 1300)]); $(".f1").style.opacity = 0; hop($(".an"), 10); await wait(900); glide(ts, $(".f1"), [[0, 0], [0, 0]], 1); $(".f1").style.opacity = 1; await wait(200); } },
      { say: "Rub off the mud with the sponge. Then rinse with the shower.", art: put(26, y0, w, me) + mud.map(([x, y], i) => put(26 + (x - 14) / 200 * w, y0 + (y - 14) / 180 * H, 7, MUD, "m" + i) + put(26 + (x - 17) / 200 * w, y0 + (y - 17) / 180 * H, 8.4, FOAM, "late o" + i)).join("") + put(76, 40, 14, tool(SPONGE), "sp") + put(76, 34, 17, tool(SHOWER), "rain") + hand(82, 60),
        film: async (ts, $) => {
          const go = mud.map(([x, y]) => [26 + x / 200 * w - 83, y0 + y / 180 * H - 52]), show = (q, v) => { const e = $(q); if (e) e.style.opacity = v; }; mud.forEach((_, i) => { show(".m" + i, 1); show(".o" + i, 0); }); show(".sp", 1); show(".rain", 0);
          const stops = [[0, 0], ...go.flatMap(([x, y]) => [[x - 3, y], [x + 3, y - 2], [x, y]]), [0, 0]]; go.forEach((_, i) => setTimeout(() => { show(".m" + i, 0); show(".o" + i, .9); if ($(".o" + i)) pop($(".o" + i)); }, 3400 * ((i * 3 + 3) / (stops.length - 1))));
          await Promise.all([glide(ts, $(".sp"), stops, 3400), glide(ts, $(".hd"), stops, 3400)]); await wait(300);
          show(".sp", 0); show(".rain", 1); const by = [...mud.keys()].sort((a, b) => mud[a][0] - mud[b][0]), rinse = [[0, 0], [26 + w * .8 - 84, -20], [26 + w * .1 - 84, -20], [0, 0]]; by.reverse().forEach((i, n) => setTimeout(() => { const e = $(".o" + i); if (e && e.style.opacity > 0) { move(e, [{ transform: "none", opacity: .9 }, { transform: "translateY(26px)", opacity: 0 }], 380); e.style.opacity = 0; } }, 900 + n * 260));
          await Promise.all([glide(ts, $(".rain"), rinse, 2600), glide(ts, $(".hd"), rinse, 2600)]); hop($(".an"), 12); await wait(700); } },
      { say: beaky(a) ? "Polish the beak until it shines. Birds have no teeth!" : "Brush every tooth until it shines.", art: `<div style="left:20%;top:9%;width:60%;height:80%;border-radius:9%/12%;overflow:hidden;border:1.2cqw solid #9adcf5"><svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;--a:${k[0]};--b:${k[1]};--c:${k[2]};--d:${k[3]}" aria-hidden="true">${m.art}</svg></div>` + m.at.map(([x, y], i) => put(21.2 + x / 400 * 57.6 - 3.4, 11.1 + y / 300 * 75.8 - 6, 6.8, bugPic(i), "g" + i)).join("") + put(80, 50, 17, tool(BRUSH), "br"),
        film: async (ts, $) => {
          const all = ts.querySelectorAll(".film"), at = m.at.map(([x, y]) => [21.2 + x / 400 * 57.6 - 84.5, 11.1 + y / 300 * 75.8 - 57]), stops = [[0, 0], ...at.flatMap(([x, y]) => [[x - 1.5, y + 1], [x + 1.5, y]]), [0, 0]]; all.forEach((f) => { f.style.opacity = .9; }); m.at.forEach((_, i) => { $(".g" + i).style.opacity = 1; });
          m.at.forEach((_, i) => setTimeout(() => { const e = $(".g" + i); if (!e) return; move(e, [{ transform: "none", opacity: 1 }, { transform: `translate(${i % 2 ? 30 : -30}px,-40px) rotate(120deg)`, opacity: 0 }], 420); e.style.opacity = 0; if (all[i]) all[i].style.opacity = 0; }, 3600 * ((i * 2 + 2) / (stops.length - 1))));
          await glide(ts, $(".br"), stops, 3600); await wait(900); } },
      { say: "Happy animals give you hearts. Hearts turn into presents for the sanctuary!", art: put(5, 10, 44, heartsRow(p.cfg.gift_every), "unlit") + put(52, 3, 15, GIFT, "gi") + put(7, 34, 34, me) + put(48, 28, 36, thingPic("apple"), "late tr") + hand(84, 78),
        film: async (ts, $) => {
          const hs = [...ts.querySelectorAll(".hh")]; hs.forEach((e) => { e.style.opacity = .2; }); $(".tr").style.opacity = 0;
          hop($(".an"), 16); for (const e of hs) { e.style.opacity = 1; pop(e); await wait(230); } wobble($(".gi"), 12); await glide(ts, $(".hd"), [[0, 0], [58 - 84, 20 - 78, 1, .7], [58 - 84, 20 - 78, .82, .85], [58 - 84, 20 - 78]], 1500);
          const t = $(".tr"); if (!t) return; t.style.opacity = 1; hop($(".an"), 14); move(t.firstElementChild, [{ transform: "scale(.1)" }, { transform: "scale(1.12,.92)", offset: .6 }, { transform: "none" }], 560); await wait(1300); } },
    ];
  },
  shore: (p) => {
    const side = p.st.sides.album, a = side.list[side.list.length - 1], d = dietOf(a), me = faceOf(a), w = 32, x0 = 12, y0 = 22, H = w * 16 / 9, name = p.al.name;
    const foods = [d.other[0], d.want, d.other[3]], W = 34, X = 28, Y = 13, h2 = W * 16 / 9;
    return [
      { say: `This is where your ${name} live. Tap a thought bubble to see what they would like.`, art: put(x0, y0, w, me) + put(48, 6, 16, thought(d.pic(d.want)), "th1") + hand(82, 76),
        film: async (ts, $) => { const to = [56 - 82, 28 - 76]; await glide(ts, $(".hd"), [[0, 0], [...to, 1, .6], [...to, .84, .75], [...to, 1]], 1900); hop($(".th1"), 10); hop($(".an"), 14); await wait(900); } },
      { say: "Find the fruit in the bubble, and put it in the bowl.", art: put(x0, y0 - 8, w, me) + put(x0 + w / 2 - 10, y0 + H - 7, 20, DISH) + put(45, 4, 14, thought(d.pic(d.want))) + foods.map((_, i) => put(56 + i * 14.5, 66, 12.5, tile())).join("") + foods.map((f, i) => put(57.3 + i * 14.5, 68.4, 9.9, d.pic(f), "f" + i)).join("") + hand(76, 82),
        film: async (ts, $) => { const to = [x0 + w / 2 - 5 - 71.8, y0 + H - 13 - 68.4]; $(".f1").style.opacity = 1; await glide(ts, $(".hd"), [[0, 0], [-2, -4, .85]], 700); await Promise.all([glide(ts, $(".hd"), [[-2, -4, .85], [to[0] - 1, to[1] + 2, .85]], 1300), glide(ts, $(".f1"), [[0, 0], [to[0], to[1], .8]], 1300)]); $(".f1").style.opacity = 0; hop($(".an"), 10); await wait(900); glide(ts, $(".f1"), [[0, 0], [0, 0]], 1); $(".f1").style.opacity = 1; await wait(200); } },
      { say: "Bath time! Rub all over with the sponge. Then rinse off the bubbles.", art: put(X, Y, W, `<div class="beneath">${BATH()}</div><div style="position:relative">${me}</div>`, "tub") + put(76, 40, 14, tool(SPONGE), "sp") + put(76, 34, 17, tool(SHOWER), "rain") + hand(82, 60),
        film: async (ts, $) => {
          const go = [2, 1, 0, 3, 4, 5, 7, 6], at = go.map((i) => [X + PARTS[i].at[0] * W - 83, Y + PARTS[i].at[1] * h2 - 52]), show = (q, v) => { const e = $(q); if (e) e.style.opacity = v; }, all = (i, q) => ts.querySelectorAll(`${q}[data-p="${i}"]`), big = (e, k) => { e.style.transform = `translate(-50%,-50%) scale(${k})`; };
          PARTS.forEach((_, i) => all(i, ".fo").forEach((e) => { e.style.opacity = 1; big(e, 0); })); show(".murk", 1); show(".sp", 1); show(".rain", 0);
          const stops = [[0, 0], ...at.flatMap(([x, y]) => [[x - 2, y], [x + 2, y - 1]]), [0, 0]]; go.forEach((i, n) => setTimeout(() => all(i, ".fo").forEach((e) => big(e, 1)), 3800 * ((n * 2 + 2) / (stops.length - 1))));
          await Promise.all([glide(ts, $(".sp"), stops, 3800), glide(ts, $(".hd"), stops, 3800)]); await wait(300);
          show(".sp", 0); show(".rain", 1); const rinse = [[0, 0], [X + W * .9 - 84, -30], [X + W * .1 - 84, -30], [0, 0]]; [5, 2, 7, 1, 4, 6, 0, 3].forEach((i, n) => setTimeout(() => { all(i, ".fo").forEach((e) => { e.style.opacity = 0; big(e, .5); }); show(".murk", 1 - (n + 1) / 8); }, 700 + n * 180));
          await Promise.all([glide(ts, $(".rain"), rinse, 2600), glide(ts, $(".hd"), rinse, 2600)]); hop($(".an"), 12); await wait(900); } },
      { say: "Happy ones give you hearts. Hearts turn into presents for the sanctuary!", art: put(5, 8, 44, heartsRow(p.cfg.gift_every), "unlit") + put(52, 3, 15, GIFT, "gi") + put(10, 34, 28, me) + put(48, 28, 36, thingPic(side.first[0]), "late tr") + hand(84, 78),
        film: async (ts, $) => {
          const hs = [...ts.querySelectorAll(".hh")]; hs.forEach((e) => { e.style.opacity = .2; }); $(".tr").style.opacity = 0;
          hop($(".an"), 16); for (const e of hs) { e.style.opacity = 1; pop(e); await wait(230); } wobble($(".gi"), 12); await glide(ts, $(".hd"), [[0, 0], [58 - 84, 20 - 78, 1, .7], [58 - 84, 20 - 78, .82, .85], [58 - 84, 20 - 78]], 1500);
          const t = $(".tr"); if (!t) return; t.style.opacity = 1; hop($(".an"), 14); move(t.firstElementChild, [{ transform: "scale(.1)" }, { transform: "scale(1.12,.92)", offset: .6 }, { transform: "none" }], 560); await wait(1300); } },
    ];
  },
  battle: (p) => {
    const c = cast(p), { a, f } = c, night = f.c ? 45 : 52, big = (m, x, y, w = 13, cls = "") => put(x, y, w, `<div style="aspect-ratio:1;border-radius:26%;background:${MOVES[m].c[0]};color:#fff;display:grid;place-items:center;box-shadow:0 4px 0 ${MOVES[m].c[1]}"><div style="width:70%">${moveIcon(m)}</div></div>`, cls);
    const strongOne = (x, w) => put(x, 5, w, thought(`<div style="border-radius:26%;background:${MOVES[0].c[0]};color:#fff">${moveIcon(0)}</div>`, -1), "th1");
    return [
      { say: "It's only a game, and nobody gets hurt. When the hearts run out, it's off to bed.", art: put(c.x[1] + c.w / 2 - night / 2, f.c ? 4 : 2, night, NIGHT, "late fig ng") + (f.c ? put(c.x[1] - c.w * .23, 15, c.w * 1.46, TENT(spOf(f).kind), "late fig tt") : "") + c.me(24) + c.it(24) + put(12, 8, 22, heartsRow(5)) + put(66, 8, 22, heartsRow(5), "h2"),
        film: async (ts, $) => {
          const hs = [...ts.querySelectorAll(".h2 .hh")], it = $(".it1"), tent = $(".tt"), show = (q, v) => { const e = $(q); if (e) e.style.opacity = v; };
          it.getAnimations().forEach((m) => m.cancel()); it.classList.remove("nap"); it.style.cssText += ";transform:none;opacity:1"; show(".ng", 0); show(".tt", 0); hs.forEach((e) => { e.style.opacity = 1; }); await wait(500);
          for (const e of hs.reverse()) { hop($(".me1"), 8); move(e, [{ transform: "scale(1.8)" }, { transform: "none" }], 260); e.style.opacity = .2; await wait(400); } if (!$(".it1")) return;
          if (tent) {
            const doors = tent.querySelectorAll(".flap"), lamps = tent.querySelectorAll(".lamp"); doors.forEach((d) => { d.style.transform = "scaleX(.14)"; }); lamps.forEach((d) => { d.style.opacity = 1; }); show(".tt", 1);
            move(tent, [{ transform: "scale(.1)", opacity: 0 }, { transform: "scale(1.06)", opacity: 1, offset: .7 }, { transform: "none", opacity: 1 }], 480); await wait(560); if (!calm()) await it.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(20%) scale(.3)", opacity: 1, offset: .85 }, { transform: "translateY(20%) scale(.3)", opacity: 0 }], { duration: 1000, easing: "ease-in-out" }).finished.catch(() => {});
            it.style.opacity = 0; show(".ng", 1); move($(".ng"), [{ opacity: 0 }, { opacity: 1 }], 500); lamps.forEach((d) => { d.style.opacity = 0; }); doors.forEach((d) => { d.style.transform = "none"; move(d, [{ transform: "scaleX(.14)" }, { transform: "none" }], 420); });
          } else {
            it.classList.add("nap"); it.style.transition = "transform .5s"; it.style.transform = "scale(1.04,.88)"; show(".ng", 1); move($(".ng"), [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }], 500);
            move(it.querySelector(".cap"), [{ transform: "translateY(-46px)", opacity: 0 }, { transform: "none", opacity: 1 }], 600); move(it.querySelector(".quilt"), [{ transform: "translateY(70px)", opacity: 0 }, { transform: "none", opacity: 1 }], 700);
          } await wait(2100); } },
      { say: "The bubble shows what the visitor is going to do.", art: c.me(24) + c.it(24) + strongOne(47, 14) + hand(78, 78),
        film: async (ts, $) => { pop($(".th1")); await wait(300); await glide(ts, $(".hd"), [[0, 0], [54 - 78, 28 - 78, 1, .65], [54 - 78, 28 - 78, .86, .8], [54 - 78, 28 - 78]], 1700); hop($(".th1"), 10); await wait(900); } },
      { say: "Fast beats strong. Clever beats fast. Strong beats clever.", art: [1, 2, 0].map((m, i) => big(m, 22, 6 + i * 31, 14, "a" + i) + put(41, 15 + i * 31, 18, `<div style="text-align:center;font-weight:700;font-size:4.4cqw;color:#21382f;background:rgba(255,255,255,.88);border-radius:99px">beats</div>`) + big(beatenMove(m), 64, 6 + i * 31, 14, "b" + i)).join(""),
        film: async (ts, $) => { for (const i of [0, 1, 2]) { const x = $(".a" + i), y = $(".b" + i); if (!x) return; hop(x, 14); await wait(420); move(y, [{ transform: "none" }, { transform: "rotate(-14deg) scale(.7)", opacity: .45, offset: .5 }, { transform: "none", opacity: 1 }], 1100); await wait(1500); } } },
      { say: "So press the one that beats it!", art: c.me(8, 4) + c.it(8, 4) + strongOne(46, 13) + [0, 1, 2].map((m) => big(m, 22 + m * 21, 68, 14, "k" + m)).join("") + hand(82, 84),
        film: async (ts, $) => { await glide(ts, $(".hd"), [[0, 0], [48 - 82, 80 - 84, 1, .7], [48 - 82, 80 - 84, .82, .85], [48 - 82, 80 - 84]], 1600); hop($(".k1"), 10); glide(ts, $(".me1"), [[0, 0], [22, 0, 1.04, .45], [16, 0, 1, .55], [0, 0]], 1100); await wait(480); shake($(".it1")); await wait(1500); } },
      { say: "After three turns your special lights up. It always works!", art: c.me(8, 4) + c.it(8, 4) + put(38, 66, 24, `<div class="sp1" style="border-radius:20px;background:rgba(255,255,255,.7);padding:6% 10%;display:grid;gap:8px;justify-items:center;color:#3b2a00;box-shadow:0 4px 0 rgba(20,50,30,.2)"><div style="width:44%">${kindIcon(spOf(a).kind).replace("<svg ", '<svg style="width:100%;height:auto" ')}</div><span class="pips">${"<i></i>".repeat(3)}</span></div>`) + hand(80, 82),
        film: async (ts, $) => { const b = $(".sp1"), d = [...ts.querySelectorAll(".pips i")]; b.style.background = "rgba(255,255,255,.7)"; d.forEach((i) => { i.style.background = ""; }); for (const i of d) { await wait(420); i.style.background = "#b8660a"; pop(i); } b.style.background = "linear-gradient(#ffe07a,#ffb62e)"; wobble(b, 4); await glide(ts, $(".hd"), [[0, 0], [52 - 80, 82 - 82, 1, .7], [52 - 80, 82 - 82, .82, .85], [52 - 80, 82 - 82]], 1400); hop($(".me1"), 16); shake($(".it1")); await wait(1300); } },
    ];
  },
  // What came later: the ring to tap, and the helper.
  ring: (p) => {
    const c = cast(p), row = (x, cls) => put(x, 5, 22, heartsRow(5), cls), helper = (x, art, cls, color) => put(x, 59, 15, `<div class="fig" style="background:${color};border-radius:50%;aspect-ratio:1;padding:13%;box-shadow:0 4px 0 rgba(20,50,30,.22)">${art}</div>`, cls);
    return [
      { say: "Tap as the ring closes! Your hits get stronger, and you can block theirs. If you miss it, never mind.", art: c.ring(0, 26, "save", "rg0") + c.ring(1, 26, "more", "rg1") + c.me(26) + c.it(26) + row(12, "h1") + row(66, "h2") + hand(48, 78),
        film: async (ts, $) => {
          const two = [...ts.querySelectorAll(".h2 .hh")], one = [...ts.querySelectorAll(".h1 .hh")], off = (e) => { move(e, [{ transform: "scale(1.8)" }, { transform: "none" }], 260); e.style.opacity = .2; }; [...one, ...two].forEach((e) => { e.style.opacity = 1; }); $(".rg0").style.opacity = $(".rg1").style.opacity = 0; await wait(300);
          await Promise.all([closing(ts, $, ".rg1", [6, -12]), glide(ts, $(".me1"), [[0, 0], [-3, 0, 1, .3], [18, 0]], 1250)]); shake($(".it1")); off(two[4]); await wait(200); off(two[3]); glide(ts, $(".me1"), [[18, 0], [0, 0]], 500); await wait(1300); if (!$(".rg0")) return;
          $(".rg1").style.opacity = 0; await Promise.all([closing(ts, $, ".rg0", [-16, -12]), glide(ts, $(".it1"), [[0, 0], [3, 0, 1, .3], [-18, 0]], 1250)]); hop($(".me1"), 12); glide(ts, $(".it1"), [[-18, 0], [0, 0]], 500); await wait(1500); const e = $(".rg0"); if (e) e.style.opacity = 0; } },
      { say: "You have one helper in each battle: a berry for two more hearts, or a bubble that stops one hit.", art: c.soap(18) + c.me(18, 4) + c.it(18, 4) + put(10, 3, 22, heartsRow(5), "h1") + helper(38, BERRY, "hb1", "#fffdf5") + helper(57, SOAP, "hb2", "#8fd3f4") + put(40, 62, 11, BERRY, "late fig fly") + hand(80, 77),
        film: async (ts, $) => {
          const hs = [...ts.querySelectorAll(".h1 .hh")], fly = $(".fly"), soap = $(".so1"), to = [c.x[0] + c.w * .55 - 45.5, -30], b = 45 - 80, s = 64 - 80; hs.forEach((e, i) => { e.style.opacity = i < 2 ? 1 : .2; }); fly.style.opacity = soap.style.opacity = 0; await wait(300);
          await glide(ts, $(".hd"), [[0, 0], [b, 0, 1, .7], [b, 0, .82, .85], [b, 0]], 1300); if (!$(".fly")) return; fly.style.opacity = 1; await glide(ts, fly, [[0, 0], [to[0] / 2, to[1] - 12, 1.1], [...to, .6]], 600); fly.style.opacity = 0; hop($(".me1"), 12);
          for (const e of hs.slice(2, 4)) { e.style.opacity = 1; pop(e); await wait(260); } await wait(1100);
          await glide(ts, $(".hd"), [[b, 0], [s, 0, 1, .6], [s, 0, .82, .82], [s, 0]], 1200); if (!$(".so1")) return; soap.style.opacity = 1; pop(soap.firstElementChild); await wait(600);
          await glide(ts, $(".it1"), [[0, 0], [3, 0, 1, .3], [-20, 0]], 700); soap.style.opacity = 0; move(soap.firstElementChild, [{ transform: "none", opacity: 1 }, { transform: "scale(1.3)", opacity: 0 }], 220); await glide(ts, $(".it1"), [[-20, 0], [4, -5, 1, .7], [0, 0]], 600); hop($(".me1"), 10); await wait(1300); } },
    ];
  },
  boss: (p) => {
    const c = cast(p), f = p.arena.foe, plan = [0, 2, 1], face = (m) => (m === SPECIAL ? `<span class="mp spm">${kindIcon(spOf(f).kind)}</span>` : m < 0 ? "<b>?</b>" : movePic(m)), slot = (i, m) => put(27 + i * 13, 74, 10.5, `<i class="tslot" style="width:100%;height:auto;aspect-ratio:1;font-size:6.2cqw;border-radius:26%">${face(m)}</i>`, "sl" + i);
    const at = async ($, i, m) => { for (let n = 0; n < 4; n++) { const e = $(`.sl${n} .tslot`); if (!e) return; e.classList.toggle("here", n === i); } const e = $(`.sl${i} .tslot`); if (m != null && !e.querySelector(".mp")) { await wait(260); e.innerHTML = face(m); move(e, [{ transform: "scaleX(0)" }, { transform: "scaleX(1.12)", offset: .7 }, { transform: "none" }], 320); } hop($(".it1"), i === 3 ? 16 : 8); await wait(900); };
    return [
      { say: "A boss does the same moves over and over. The row shows the ones you have seen.", art: c.me(12, 6) + c.it(12) + put(24, 71, 57, `<div style="background:var(--card);border-radius:18px;aspect-ratio:57/12.5;box-shadow:0 3px 0 rgba(20,50,30,.2)"></div>`) + [-1, -1, -1, SPECIAL].map((m, i) => slot(i, m)).join(""),
        film: async (ts, $) => { [0, 1, 2].forEach((i) => { const e = $(`.sl${i} .tslot`); e.innerHTML = face(-1); e.classList.remove("here"); }); $(".sl3 .tslot").classList.remove("here"); await wait(400); for (const [i, m] of [...plan, null].entries()) await at($, i, m); await at($, 0); await wait(900); } },
      { say: "Its special comes at the end. Press Get ready, then tap as the ring closes!", art: c.ring(0, 14, "save", "rg0", 6) + c.me(14, 6) + c.it(12) + put(27, 74, 40, `<div class="gr1" style="display:flex;align-items:center;justify-content:center;gap:4%;border-radius:20px;padding:5% 0;background:#2fa3a0;color:#fff;font-weight:700;font-size:4.6cqw;box-shadow:0 4px 0 #1c6f6d"><span style="width:16%;display:block">${HOLDING}</span>Get ready!</div>`) + hand(78, 84),
        film: async (ts, $) => {
          $(".rg0").style.opacity = 0; $(".it1").style.transform = ""; wobble($(".it1"), 3); await wait(500); await glide(ts, $(".hd"), [[0, 0], [54 - 78, 0, 1, .7], [54 - 78, 0, .82, .85], [54 - 78, 0]], 1300); hop($(".gr1"), 8); await wait(300); if (!$(".rg0")) return;
          await Promise.all([closing(ts, $, ".rg0", [54 - 78, 0]), glide(ts, $(".it1"), [[0, 0], [3, 0, 1, .3], [-20, 0]], 1250)]); hop($(".me1"), 14); glide(ts, $(".it1"), [[-20, 0], [0, 0]], 500); await wait(1700); const e = $(".rg0"); if (e) e.style.opacity = 0; } },
    ];
  },
};
// Who plays in the lessons about battles: one of his own and the visitor. Each stands at the same place in every step, y down; less: how
// much smaller, to leave room for buttons. A ring goes over an animal and behind a picture, so it has to come before them.
function cast(p) {
  const g = p.arena, f = g.foe, own = [...g.side.list].reverse(), card = g.side.cardy, a = card ? own.find((x) => x.id !== f.id) || own[0] : p.st.buddy, w = card ? 28 : 36, x = [card ? 9 : 5, card ? 63 : 59], tall = (v) => v * (card ? 1 : .9) * 16 / 9;
  const one = (who, i, y, less = 0) => put(x[i] + (i ? less / 2 : less / 2), y, w - less, `${i && f.boss && f.c ? `<div class="fig" style="position:absolute;left:38%;top:-19%;width:24%">${crown("cr1")}</div>` : ""}<div${i && !f.c ? ` style="transform:scaleX(-1)"` : ""}>${faceOf(who, who.c ? {} : { live: true, crown: !!i && f.boss })}</div>`, `${i ? "it1" : "me1"}${flies(who) ? " flys" : ""}`);
  const round = (i, y, less, k, html, cls) => { const s = (w - less) * k; return put(x[i] + w / 2 - s / 2, y + tall(w - less) / 2 - s * 8 / 9, s, html, cls); };
  return { a, f, w, x, me: (y, less) => one(a, 0, y, less), it: (y, less) => one(f, 1, y, less), soap: (y) => round(0, y, 4, card ? 1.42 : 1.24, `<div>${SOAP}</div>`, `late fig so1${card ? "" : " over1"}`), ring: (i, y, kind, cls, less = 0) => round(i, y, less, card ? 1.36 : 1.12, `<div style="aspect-ratio:1"><i class="hoop ${kind}" style="inset:0"><b class="hg"></b><b class="hc"></b></i></div>`, `late ${cls}${card ? "" : " over1"}`) };
}
// A ring closes, and the hand taps just as it does. to: where the hand waits.
async function closing(ts, $, q, to) {
  const e = $(q), h = e && e.querySelector(".hoop"); if (!h) return; e.style.opacity = 1; h.classList.remove("got", "now"); move(h.children[1], [{ transform: "scale(1.9)", opacity: 0 }, { transform: "scale(1.75)", opacity: 1, offset: .2 }, { transform: "none", opacity: 1 }], { duration: 1250, easing: "linear" });
  await glide(ts, $(".hd"), [[...to], [...to, 1, .8], [...to, .8]], 1250); if (!$(q)) return; h.classList.add("got"); move(h.children[0], [{ transform: "scale(1)" }, { transform: "scale(1.24)", offset: .4 }, { transform: "scale(1.08)" }], 260); setTimeout(() => { e.style.opacity = 0; }, 620);
}

Object.assign(Page.prototype, {
  do_tour(name) {
    const g = this.arena, of = name !== "all" ? [name] : ["battle", "ring", ...(g && g.foe.boss ? ["boss"] : [])], home = name === "care" || name === "shore", box = home ? this.hv && this.hv.el : g && g.d.querySelector(".ring"); if (!box || this.touring) return;
    const t = this.touring = { of, home, steps: of.flatMap((n) => TOURS[n](this)), i: 0, el: document.createElement("div") };
    t.el.className = "tour"; t.el.innerHTML = `<div class="tc"><button class="x" data-a="tourend" aria-label="Close">${ic("x")}</button><div class="ts"></div><p role="status"></p><div class="tn"><button class="btn" data-a="tourstep:-1" aria-label="Back">${ic("back")}</button><div class="dots">${t.steps.map(() => "<i></i>").join("")}</div><button class="btn go" data-a="tourstep:1"></button></div></div>`;
    box.append(t.el); pop(t.el.firstElementChild); this.tourShow();
  },
  async tourShow() {
    const t = this.touring, s = t.steps[t.i], n = t.turn = (t.turn || 0) + 1, last = t.i === t.steps.length - 1, ts = t.el.querySelector(".ts"), live = () => this.touring === t && t.turn === n && t.el.isConnected, $ = (q) => (live() ? ts.querySelector(q) : null); // a film that has been left finds nothing to move in the next step
    ts.innerHTML = s.art; t.el.querySelector("p").textContent = s.say; t.el.querySelectorAll(".dots i").forEach((d, i) => d.classList.toggle("f", i <= t.i));
    const [back, , go] = t.el.querySelector(".tn").children; back.style.visibility = t.i ? "" : "hidden"; go.innerHTML = last ? ic("ok") : ic("back").replace("<svg ", '<svg style="transform:scaleX(-1)" '); go.setAttribute("aria-label", last ? "Let's play" : "Next");
    for (let i = 0; i < 3; i++) { await wait(450); if (!live()) return; try { await s.film(ts, $); } catch (e) { if (live()) console.warn("animal-stars", e); return; } if (!live()) return; }
    hop(go, 10);
  },
  do_tourstep(d) { const t = this.touring; if (!t) return; sound.tap(); t.i += +d; if (t.i >= t.steps.length) return this.do_tourend(); t.i = Math.max(0, t.i); this.tourShow(); },
  do_tourend() {
    const t = this.touring; if (!t) return; this.touring = null; for (const n of t.of) memo.set("tour/" + n, "1"); t.el.remove();
    if (t.home) { if (this.hv && this.hv.view === "land") this.greet(); } else if (this.arena) { if (t.of.includes("battle")) this.arena.taught = true; this.pickView(true); }
  },
});

Object.assign(Page.prototype, {
  // ---------- the album ----------
  // The list is fetched once. If it won't come, or if the album's to-do list is missing, the page goes on without an album.
  loadAlbum() {
    const c = this.cfg.album, had = (al) => { if (this.cfg.album !== c) return; this.al = this.st.al = al; this.changed(); }; if (!c) { this.al = this.st.al = null; return; }
    this.al = undefined; this.st.al = null;
    albumFrom(c.list, this.cfg.seed || this.cfg.prefix, c.size).then(had).catch((e) => { console.warn("animal-stars", "the album's list won't load", e); had(null); });
  },
  // The album's tile on the page, for an album that is not a sanctuary.
  drawTile() {
    const st = this.st, al = this.al, on = st.hasAlbum && !st.two;
    const html = on ? `<span class="dp">${PACKET(3)}</span><span class="dt"><b>${esc(al.name)}</b><small>${st.album.length ? "Have a look" : "Swap stars for a pack"}</small></span><span class="dn">${st.album.length} of ${al.cards.length}</span>` : "";
    this.root.querySelectorAll(".atile").forEach((e) => { e.hidden = !on; e.setAttribute("aria-label", on ? `${al.name}. ${st.album.length} of ${al.cards.length} found` : ""); this.put(e, html); });
    if (this.bookOf && st.hasAlbum) this.redrawAlbum();
  },
  do_tile() { sound.tap(); this.openAlbum(); },

  // ---------- opening a pack ----------
  // The stars have been used and the cards have been written down. Three taps tear the pack open. Then they lie face down,
  // and are turned over one at a time.
  openPacket(p) {
    const me = this.packing = { ...p, taps: 0, up: 0 }; sound.star(1);
    // The pictures are asked for now, so that they are there when the cards are turned over.
    for (const c of p.cards) { const src = /src="([^"]+)"/.exec(photo(this.al, c)); if (src) { const i = new Image(); i.referrerPolicy = "no-referrer"; i.src = src[1].replace(/&amp;/g, "&"); } }
    this.dialog(`<div class="hatch unpack"><div class="say">Tap the pack!</div><button class="packbox" data-a="rip" aria-label="Tap the pack">${PACKET(p.best)}</button></div>`, "clear packs", () => { if (this.packing === me) this.packing = null; this.st.tell(); if (!me.gone) this.unpacked(me); });
    wobble(this.top().querySelector(".packbox"), 7);
  },
  async do_rip(_, el) {
    const g = this.packing; if (!g || g.taps >= 3) return;
    g.taps++; sound.rip(); el.innerHTML = PACKET(g.best, g.taps); wobble(el, 4 + g.taps * 2);
    const L = this.layer(), r = el.getBoundingClientRect(), o = L.getBoundingClientRect(); burst(L, r.left + r.width / 2 - o.left, r.top + r.height * .2 - o.top, 5 + g.taps * 3, .45);
    if (g.taps < 3) return;
    const d = this.top(), al = this.al, box = d.querySelector(".unpack"), n = g.cards.length; await wait(620); if (!d.open) return;
    sound.tada(); this.party(true); g.open = true; for (const c of g.cards) for (const [name] of c.a || []) sound.ahead(name);
    box.innerHTML = `<div class="say">${n > 1 ? `${["", "", "Two", "Three", "Four", "Five"][n]} new ones! Tap to turn them over.` : "A new one! Tap to turn it over."}</div><div class="three" style="--n:${n}">${g.cards.map((c, i) => `<button class="tcard r${c.r}" data-a="turn:${i}" style="--k:${tint(al, c)};--f:${FOIL[g.best][0]};--f2:${FOIL[g.best][1]}" aria-label="A card, face down"><span class="tf"><span class="tp">${photo(al, c)}</span><span class="tt"><b>${esc(c.n)}</b><small>${esc(c.k.join(" and "))}</small><span class="rar" style="background:${RARITY[c.r].c}">${gems(c.r)}${RARITY[c.r].n}</span></span></span><span class="tcover">${STAR}</span></button>`).join("")}</div><div class="tray row3" style="visibility:hidden"></div>`;
    box.querySelectorAll(".tcard").forEach((e, i) => move(e, [{ transform: "translateY(120px) scale(.3)", opacity: 0 }, { transform: "scale(1.04)", opacity: 1, offset: .7 }, { transform: "none" }], { duration: 460, delay: i * 130, easing: "ease-out", fill: "backwards" }));
  },
  // The picture is never moved or changed: its cover is lifted away from it.
  async do_turn(i, el) {
    const g = this.packing, c = g && g.cards[i]; if (!c || !g.open) return;
    if (el.classList.contains("up")) { cry({ c }); return void hop(el.querySelector(".photo"), 10); }
    el.classList.add("up"); el.setAttribute("aria-label", c.n); g.up++; const last = g.up === g.cards.length, d = this.top(), wow = ["", "", "", "a rare one", "a legendary one"][c.r];
    const cover = el.querySelector(".tcover"), L = this.under(), o = L.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (c.r > 2) { sound.rare(); this.party(true); } else { sound.trick(); burst(L, b.left + b.width / 2 - o.left, b.top + b.height * .2 - o.top, c.r > 1 ? 16 : 9, .5); }
    setTimeout(() => d.open && cry({ c }), c.r > 2 ? 700 : 340);
    const go = calm() ? null : cover.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-70px) rotate(-9deg) scale(1.02)", opacity: 0 }], { duration: 380, easing: "ease-in" }); if (go) await go.finished.catch(() => {}); cover.remove();
    if (!last || !d.open) return;
    await wait(500); if (!d.open) return; const tray = d.querySelector(".tray"), home = this.st.two;
    d.querySelector(".say").textContent = c.r > 2 ? `Wow, ${wow}!` : g.cards.length > 1 ? "All new!" : "You found a new one!";
    tray.innerHTML = `<button class="btn go" data-a="keep">${home ? "To the sanctuary!" : "Put them in my album"}</button>`; tray.style.visibility = ""; pop(tray);
  },
  // What happens after a pack: the new ones go into their sanctuary, or into the album if they have none.
  async unpacked(g) {
    g.gone = true; const last = g.cards[g.cards.length - 1]; await this.noted(last.no);
    if (this.hv && this.hv.side.cardy) { if (this.hv.view !== "land") return; this.arrive(g.cards.map((c) => (this.st.album.find((a) => a.no === c.no) || {}).uid)); this.hv.visit++; this.note(`Welcome, ${g.cards.map((c) => c.n).join(", ").replace(/, ([^,]*)$/, " and $1")}!`); }
  },
  // Waits for the house to have written the last one down.
  async noted(no) { for (let i = 0; i < 25 && !this.st.album.some((a) => a.no === no); i++) await wait(120); },
  async do_keep() {
    const g = this.packing; sound.star(3); if (!g) return this.do_close();
    if (this.st.two && this.hv && this.hv.side.cardy) return this.do_close();
    g.gone = true; this.do_close(); await this.noted(g.cards[g.cards.length - 1].no);
    if (this.st.two) { this.do_into("album"); this.unpacked(g); } else this.openAlbum(g.cards[g.cards.length - 1].no);
  },

  // ---------- looking through it ----------
  do_album() { sound.tap(); const d = this.top(); if (d) this.do_close(); this.openAlbum(); },
  albumHtml(mark) {
    const st = this.st, al = this.al, got = new Map(st.album.map((a) => [a.no, a])), n = al.cards.length, p = st.thing("pack"), per = Math.max(1, Math.floor(n / al.pages));
    const slot = (c) => (got.has(c.no) ? `<button class="slot${mark === c.no ? " mark" : ""}" data-a="found:${c.no}" aria-label="${esc(c.n)}" style="--k:${tint(al, c)};--rc:${RARITY[c.r].c}"><small>${c.no}</small>${gems(c.r)}${photo(al, c, { small: true, later: true })}<b>${esc(c.n)}</b></button>` : `<button class="slot no" data-a="hunt:${c.no}" aria-label="Number ${c.no}, not found yet"><small>${c.no}</small><i>?</i></button>`);
    const block = (title, list, note) => `<h3>${title}<span>${note || `${list.filter((c) => got.has(c.no)).length} of ${list.length}`}</span></h3><div class="slots">${list.map(slot).join("")}</div>`;
    const pages = Array.from({ length: Math.min(al.pages, n) }, (_, i) => al.cards.slice(i * per, i === al.pages - 1 ? n : (i + 1) * per)).filter((l) => l.length);
    const last = [...st.album].reverse().slice(0, 6).map((a) => al.by.get(a.no)).filter(Boolean);
    return `<div class="vault album">${closeX}<h2>My ${esc(al.name)}</h2><p>${got.size ? `${got.size} of ${n} found. Tap one to see its card.` : "They come in packs. A pack is one of the things in the star shop."}</p>${p ? `<div class="next">${this.forStars(p)}</div>` : ""}
      <div class="kinds">${[1, 2, 3, 4].map((r) => { const l = al.cards.filter((c) => c.r === r); return l.length ? `<span style="color:${RARITY[r].c}">${gems(r)}<span style="color:var(--ink)">${RARITY[r].n} ${l.filter((c) => got.has(c.no)).length} of ${l.length}</span></span>` : ""; }).join("")}</div>
      ${last.length ? block("Newest", last, " ") : ""}${pages.map((l, i) => block(pages.length > 1 ? `Page ${i + 1}` : "The album", l)).join("")}
      ${al.picture && al.credit ? `<p class="cr">${esc(al.credit)}</p>` : ""}</div>`;
  },
  openAlbum(mark) {
    if (!this.al || this.bookOf) return;
    this.bookOf = this.dialog(this.albumHtml(mark), "sheet", () => { this.bookOf = null; }); this.bookOf.mark = mark; this.bookOf.seen = this.albumNow(); this.lookOut(this.bookOf);
  },
  albumNow() { return [this.st.album.length, this.st.spare, this.st.val("goal")].join("/"); },
  // Only the pictures on the screen are asked for, once it has stopped moving there. d is a dialog, or the page itself.
  lookOut(d) {
    if (d.eye) d.eye.disconnect();
    const near = new Set(), had = d.had = d.had || new Set(), here = () => (d.showModal ? d.open : d.isConnected); let t;
    const eye = d.eye = new IntersectionObserver((l) => {
      for (const e of l) near[e.isIntersecting ? "add" : "delete"](e.target);
      clearTimeout(t); t = setTimeout(() => { if (here()) for (const i of near) { eye.unobserve(i); had.add(i.src = i.dataset.src); } near.clear(); }, 150);
    }, { root: d.showModal ? d : null, rootMargin: "80px" });
    d.querySelectorAll("img[data-src]:not([src])").forEach((i) => { if (had.has(i.dataset.src)) i.src = i.dataset.src; else eye.observe(i); });
  },
  redrawAlbum() {
    const d = this.bookOf, now = this.albumNow(); if (!d || d.seen === now) return;
    d.seen = now; const y = d.scrollTop; d.querySelector(".body").innerHTML = this.albumHtml(d.mark); d.scrollTop = y; this.lookOut(d);
  },
  do_hunt(no) { sound.tap(); this.toast(`Number ${no} is still hiding in a pack.`); },
  do_found(no) {
    const al = this.al, c = al && al.by.get(int(no)), a = c && this.st.album.find((x) => x.no === c.no); if (!a) return;
    const st = this.st, play = al.alive && this.cfg.battles !== false && st.battles.left, u = esc(a.uid);
    cry(a); const up = this.top(), html = `<div class="side-by"><div class="flip still">${foundCard(al, c, a, new Set(st.album.map((x) => x.no)))}</div><div class="tray duo"><button class="btn go" data-a="noise:${c.no}">${ic("sound")}Make a noise!</button>${st.two ? `<button class="btn" data-a="care:${u}">Look after it</button>` : ""}${play ? `<button class="btn" data-a="fight:${u}">Go and battle</button>` : ""}<button class="btn" data-a="close">Back</button></div></div>`;
    if (up && up.card) { up.querySelector(".body").innerHTML = html; up.scrollTop = 0; } else this.dialog(html, "clear").card = true; // on to another of its family
  },
  do_noise(no) { const c = this.al.by.get(int(no)), d = this.top(); if (!c) return; cry({ c }); hop(d && d.querySelector(".pane .photo"), 14); },
});

// ---------- behind the padlock ----------
const sw = (act, on, title, sub) => `<button class="sw" role="switch" aria-checked="${!!on}" data-a="${act}"><i></i><span>${title}${sub ? `<small>${sub}</small>` : ""}</span></button>`;
const stepper = (act, n) => `<div class="step"><button class="sb" data-a="${act}:-1" aria-label="Fewer">${ic("minus")}</button><span>${n}${STAR}</span><button class="sb" data-a="${act}:1" aria-label="More">${ic("plus")}</button></div>`;

// One step up or down: one at a time to begin with, and five at a time from 20.
const nextStars = (n, d) => Math.max(1, Math.min(500, d > 0 ? (n < 20 ? n + 1 : n - n % 5 + 5) : n <= 20 ? n - 1 : Math.ceil(n / 5) * 5 - 5));

Object.assign(Page.prototype, {
  async do_grownups() {
    sound.tap(); if (this.vault) return;
    const r = await this.grown("who"); if (!r.ok || this.vault) return r.cancelled || r.ok ? null : this.toast(r.message);
    this.pin = r.pin || "";
    this.vault = { tab: "answer", who: r.who, give: { n: 1, why: GIFT_IDEAS[0] }, edit: null };
    this.vaultDlg = this.dialog("", "sheet", () => { this.vault = null; this.vaultDlg = null; this.pin = ""; clearInterval(this.locker); this.changed(); });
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
  // An egg and a pack are always in the shop. What they cost is kept in two helpers, which the script that moves the stars reads as well.
  tab_rewards() {
    const st = this.st, c = this.cfg, two = [["egg", "🥚", "An egg", c.egg_first, st.animals.length], ...(st.hasAlbum ? [["pack", "🃏", `A pack of ${esc(this.al.name)}`, c.album.first, st.album.length]] : [])];
    const fixed = two.map(([k, m, n, first, some]) => { const h = st.h.states[st.id[k]], now = st.usual(k); return `<div class="li q"><span class="em">${m}</span><span class="lt">${n}<small>${some || first >= now ? "Something new in every one" : `The very first one is ${plural(Math.min(first, now), "star")}`}</small></span>${h ? stepper(`price:${k}`, now) : `<span class="pay">${now}${STAR}</span>`}</div>`; }).join("");
    return this.listTab("rewards", REW_IDEAS, (on, line) => { const l = [...on].sort((a, b) => a.stars - b.stars); return `<div class="sec">Always in the star shop</div>${fixed}<div class="sec">Your rewards</div>${l.length ? l.map((x) => line(x, l)).join("") : `<div class="none">No rewards yet. Tap an idea below, or add your own.</div>`}`; });
  },
  async do_price(arg) {
    const [k, d] = arg.split(":"); sound.tap();
    try { await this.st.number(k, nextStars(this.st.usual(k), int(d))); } catch (e) { this.toast("That didn't save, please try again"); }
  },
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
      ${sw("flag:check", e.check, "A grown-up says yes first", job ? "You get a push with Yes and Not yet" : "If you say no, the stars go back")}
      ${sw("flag:once", e.once, "One-off", job ? "Put away once it's done" : "Leaves the shop once it has been swapped for")}</div></div>
      <div class="btns${e.uid ? " two" : ""}" style="margin-top:18px">${e.uid ? `<button class="btn warn" data-a="drop">${e.sure ? "Tap again to delete" : "Delete"}</button>` : ""}<button class="btn go" data-a="savedit">Save</button></div>`;
  },
  readEdit() { const i = this.vaultDlg.querySelector("[data-f=name]"); if (i) this.vault.edit.name = i.value.trim(); },
  redit(f) { this.readEdit(); const box = this.vaultDlg.querySelector(".emos"), y = box ? box.scrollTop : 0, s = this.vaultDlg.scrollTop; f(this.vault.edit); this.drawVault(true); const b = this.vaultDlg.querySelector(".emos"); if (b) b.scrollTop = y; this.vaultDlg.scrollTop = s; sound.tap(); },
  do_editback() { this.vault.edit = null; this.drawVault(true); },
  do_face(m) { this.redit((e) => { e.icon = m; }); },
  do_worth(d) { this.redit((e) => { e.stars = e.k === "rewards" ? nextStars(e.stars, int(d)) : Math.max(1, Math.min(500, e.stars + int(d))); }); },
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
    return Object.keys(days).slice(0, 21).map((d) => `<div class="day">${d === today ? "Today" : d === isoDay(y) ? "Yesterday" : new Date(d + "T12:00").toLocaleDateString("en-NZ", { weekday: "long", day: "numeric", month: "long" })}</div>${days[d].map((l) => `<div class="li"><span class="em">${esc(l.icon)}</span><span class="lt">${esc(l.name)}<small>${[clock(l.at), said(l), l.by ? (l.kind === "gift" ? "from " : "yes from ") + esc(l.by) : ""].filter(Boolean).join(", ")}</small></span><span class="pay">${["reward", "egg", "pack"].includes(l.kind) ? "−" : "+"}${l.stars}${STAR}</span>${l.state === "spent" ? "" : `<button class="sb" data-a="fix:${esc(l.uid)}" aria-label="Undo">${ic("undo")}</button>`}</div>`).join("")}`).join("") || `<div class="none">Nothing yet. Every star is written down here: how it was earned, and what it went to.</div>`;
  },
  async do_fix(uid, el) {
    if (this.vault.sure !== uid) { this.vault.sure = uid; el.classList.add("y"); el.textContent = "Undo?"; return; }
    this.mine.add(uid); const r = await this.grown("fix", { id: uid }); if (!r.cancelled) this.toast(r.ok ? "Undone" : r.message); this.vault && (this.vault.sure = 0);
  },

  tab_more() {
    const st = this.st, c = this.cfg, v = this.vault, name = esc(c.child), al = st.hasAlbum && this.al, two = st.two, cards = al ? esc(al.name) : "", files = Object.entries(c.prints || {}).filter(([id]) => BY[id]);
    return `<div class="li"><span class="em">⭐</span><span class="lt">${plural(st.spare, "star")} to use${st.promised ? `, and ${st.promised} waiting for a yes` : ""}<small>${st.earned} earned altogether, ${plural(st.animals.length, "animal")} hatched${al ? `, ${st.album.length} ${esc(al.name)} found` : ""}</small></span></div>
      <div class="sec">How it works</div><p style="line-height:1.45;color:var(--soft)">Jobs earn stars. In the star shop each star is used once: ${name} chooses whether it goes to an egg${al ? `, a pack of ${cards}` : ""} or a reward, and saves up for one thing at a time. What they cost is in the Rewards tab. Stars are never taken away as a punishment. The only way to remove one is to undo a mistake in the diary.</p>${c.sanctuary === false ? "" : `<p style="line-height:1.45;color:var(--soft);margin-top:10px">${two ? `There are two sanctuaries, one for the animals and one for the ${cards}, and the page opens on the choice between them. In each, up to three a day would` : "Sanctuary: up to three animals a day would"} like food, a wash or clean teeth. Each gives a heart, or two if ${name} has done the same job that day: brushing teeth (🪥), a bath (🛁), or a plate or pets job (🍽️ 🐾). Every ${c.gift_every} hearts bring something new to put there. Nothing goes wrong if a day is missed, and hearts are never swapped for stars.</p>`}${c.battles === false ? "" : `<p style="line-height:1.45;color:var(--soft);margin-top:10px">Battles: ${c.battles_free} a day${c.battles_per_job ? `, and ${c.battles_per_job === 1 ? "one" : c.battles_per_job} more for each job done` : ""}${al && al.alive ? `, shared between the animals and the ${cards}. The rules are this page's own` : ""}. They never cost or earn stars. ${al && al.alive ? "Whoever" : "An animal that"} loses goes to bed, and is fine again straight away. A tap as the ring closes makes a hit stronger or blocks one, and missing it costs nothing. Every fifth win is against a boss, which does the same moves in the same order until it is beaten. Playing with someone doesn't use one up, and doesn't count for ribbons or medals.</p>`}
      ${al ? `<p style="line-height:1.45;color:var(--soft);margin-top:10px">${cards} come ${c.album.size > 1 ? `in packs of ${["", "", "two", "three", "four", "five"][c.album.size]}` : "one at a time"}, and nothing comes twice. In every hundred, about ${[1, 2, 3, 4].map((r) => [Math.round(al.cards.filter((x) => x.r === r).length / al.cards.length * 100), RARITY[r].n.toLowerCase()]).filter(([n]) => n).map(([n, w]) => `${n} are ${w}`).join(", ")}.${c.album.size > 1 ? " Every pack holds something better than common, and the last one turned over is the best." : ""}${al.picture ? ` Each picture is shown from the website it belongs to, once it has been found${al.alive ? " or when it comes to visit for a battle" : ""}. It is shown as it is, and none are kept here.` : ""}${al.site ? ` <a href="${esc(al.site)}" target="_blank" rel="noopener noreferrer" style="color:inherit">See them all on the official site</a>.` : ""}</p>` : ""}
      ${clips.folder ? `<p style="line-height:1.45;color:var(--soft);margin-top:10px">The noises are recordings. The living New Zealand birds are real ones, most of them from the Department of Conservation, and the dinosaurs are mixed from other animals. Everyone who recorded them is named in CREDITS.md, beside the sound files.</p>` : ""}
      ${files.length ? `<div class="sec">Animals to 3D print</div>${files.map(([id, url]) => `<a class="li pr" href="${esc(url)}" target="_blank" rel="noopener"><span class="mw">${pic(id, 0)}</span><span class="lt">${esc(BY[id].n)}<small>Opens the file to print. Check it over before it's played with.</small></span>${ic("print")}</a>`).join("")}` : ""}
      <div class="sec">Start fresh</div><p style="line-height:1.45;color:var(--soft);margin-bottom:12px">Clears the stars, the diary, the animals${two ? `, the ${cards} and both sanctuaries` : al ? `, the sanctuary and the ${cards}` : " and the sanctuary"}, for when you have finished trying it out. Your jobs and rewards stay.</p>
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
    const lead = st.buddy, e = st.egg(), g = st.goal, jobs = st.jobsToday(), left = jobs.filter((j) => !j.log).length, n = st.waiting.length, name = esc(this.cfg.child);
    const line = !st.ready ? (st.missing.length ? "Not set up yet" : "") : n ? `${plural(n, "thing")} to say yes to` : st.presents.length ? "A present to open" : g && g.can ? `Enough stars for ${g.an}` : !jobs.length ? "No jobs today" : left ? `${plural(left, "job")} to go today` : "Every job done today";
    const html = `<style>
      :host{display:block;container-type:inline-size}
      ha-card{display:flex;align-items:center;gap:14px;padding:12px 16px;cursor:pointer;position:relative;overflow:hidden;font-family:"Animal Stars",var(--ha-font-family-body,system-ui),sans-serif;height:100%;box-sizing:border-box;color:#21382f;background:linear-gradient(#bfeaf5,#dff3cf 62%,#7ccb76 63%,#5dbb63)}
      .a{width:84px;flex:none;align-self:flex-end;margin-bottom:-4px}.a svg{width:100%;display:block;overflow:visible}.ec{display:none}.e{width:58px;margin:0 13px}
      .t{flex:1;min-width:0;background:#fffdf5;border-radius:16px;padding:8px 14px}.t b{display:block;font-size:18px;font-weight:600;line-height:1.2}.t span{font-size:15px;color:#4f685c}
      .s{display:flex;align-items:center;gap:4px;font-size:26px;font-weight:700;background:#fffdf5;border-radius:99px;padding:5px 13px 5px 8px}.s svg{width:30px;height:30px}
      .b{position:absolute;right:8px;top:6px;min-width:22px;height:22px;border-radius:11px;background:#e5484d;color:#fff;font-size:14px;font-weight:700;display:grid;place-items:center;padding:0 5px;box-sizing:border-box}
      @container (min-width:640px){.t{flex:0 1 auto;padding:8px 24px 8px 18px}.s{margin-left:auto}}
      @container (max-width:370px){ha-card{gap:8px;padding:10px}.a{width:60px}.e{width:42px;margin:0 9px}.t{padding:7px 10px;border-radius:14px}.t b{font-size:16px}.t span{display:block;font-size:14px;line-height:1.2}.s{font-size:20px;gap:2px;padding:4px 9px 4px 5px}.s svg{width:22px;height:22px}}</style>
      <ha-card role="button" tabindex="0" aria-label="${name}'s stars: ${st.spare}. ${esc(line)}"><div class="a">${lead ? pic(lead.id, lead.look, { hat: st.hat }) : `<div class="e">${eggPic(e.next, 0)}</div>`}</div><div class="t"><b>${name}'s stars</b><span>${esc(line)}</span></div><div class="s">${STAR}${st.spare}</div>${n ? `<div class="b">${n}</div>` : ""}</ha-card>`;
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
