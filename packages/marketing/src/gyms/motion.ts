import { fanPlace, HOUR_COLOURS, LOOKS } from "./looks";
import { moneyIn } from "./money";
import type { SceneId } from "./words";

/*
 * What moves on the gyms page, over the server's own markup: nothing here
 * draws words of its own. A scene gains `on1`, `on2`, … on its beats while it
 * is on screen and plays again when tapped. One pause button stops everything
 * that moves by itself (WCAG 2.2.2); with reduced motion each scene rests on
 * its last beat.
 */
const BEATS: Record<SceneId, readonly number[]> = {
    fees: [500, 900, 900, 900, 900],
    places: [300, 260, 260, 260, 260, 260, 450, 900],
    wait: [900, 1000, 1300, 1200],
    remind: [900, 700, 900, 800, 800, 900],
    qr: [700, 1300, 1000, 1300, 1000],
    trainer: [500, 800, 800, 800, 900],
    lead: [600, 1300, 900, 900],
    bill: [500, 900, 700, 900],
    ask: [500, 1700, 1100, 1200],
    shop: [700, 900, 900, 900],
    account: [500, 800, 800, 900],
    checkin: [500, 1000, 700, 800, 700, 1000],
    nudge: [700, 1000, 1000, 1000],
    batch: [350, 350, 350, 350, 350, 1100],
    line: [500, 700, 700, 700, 900],
    wa: [600, 1000, 1000, 900],
};
/** A finished scene rests this long before it starts over. */
const REST_MS = 2600;
const LOOK_MS = 3400;
/** One step finishes before the next begins. */
const STEP_MS = 1400;

export const isCalm = () =>
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;

const counting = new WeakMap<HTMLElement, number>();

/** Count a figure up or down to `to`. */
export function countTo(
    el: HTMLElement,
    to: number,
    show: (n: number) => string,
    still = isCalm(),
) {
    const from = counting.get(el) ?? to;
    counting.set(el, to);
    if (still || from === to) {
        el.textContent = show(to);
        return;
    }
    const began = performance.now();
    const frame = (now: number) => {
        if (counting.get(el) !== to) return;
        const k = Math.min(1, Math.max(0, (now - began) / 600));
        el.textContent = show(
            Math.round(from + (to - from) * (1 - (1 - k) ** 3)),
        );
        if (k < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
}

/** The address a gym's name would get: a sample, not a check that it is free. */
export const addressOf = (name: string) =>
    `${name.toLowerCase().replace(/[^a-z0-9]+/g, "") || "yourgym"}.saroh.app`;

/** Start the page under `root`; the returned function stops all of it. */
export function startMotion(root: HTMLElement): () => void {
    const calm = isCalm();
    const off = new AbortController();
    const stops: (() => void)[] = [];
    const onPause: (() => void)[] = [];
    let moving = true;
    const all = <T extends HTMLElement = HTMLElement>(q: string, el = root) => [
        ...el.querySelectorAll<T>(q),
    ];
    const listen = (
        el: EventTarget,
        type: string,
        fn: (e: Event) => void,
        passive = false,
    ) => el.addEventListener(type, fn, { signal: off.signal, passive });
    /** Tell `fn` each time `el` comes on or goes off screen. */
    const watch = (
        el: Element,
        fn: (on: boolean) => void,
        threshold: number,
    ) => {
        if (typeof IntersectionObserver === "undefined") return fn(true);
        const io = new IntersectionObserver(
            (es) => fn(es[es.length - 1].isIntersecting),
            { threshold },
        );
        io.observe(el);
        stops.push(() => io.disconnect());
    };
    const once = (el: Element, fn: () => void, threshold: number) => {
        let done = false;
        watch(
            el,
            (on) => {
                if (!on || done) return;
                done = true;
                fn();
            },
            threshold,
        );
    };
    const { symbol = "", locale = "en-US" } = root.dataset;
    const money = moneyIn(symbol, locale);

    function runScene(el: HTMLElement) {
        const beats = BEATS[el.dataset.scene as SceneId];
        const last = beats.length;
        let k = 0;
        let timer = 0;
        let live = false;
        let seen = false;
        const set = (n: number, still = calm) => {
            for (let i = 1; i <= last; i++)
                el.classList.toggle(`on${i}`, i <= n);
            for (const o of all("[data-odo]", el)) {
                const figures = (o.dataset.odo ?? "").split(",").map(Number);
                const at = Math.min(Math.max(n - 1, 0), figures.length - 1);
                countTo(
                    o,
                    figures[at],
                    "plain" in o.dataset ? String : money,
                    still,
                );
            }
        };
        // The queue moves up by the width of its first name.
        const first = el.querySelector<HTMLElement>(".q1");
        if (first)
            void document.fonts.ready.then(() =>
                el.style.setProperty("--q", String(first.offsetWidth + 10)),
            );
        if (calm) return set(last);
        set(0, true);
        const reset = (then: () => void) => {
            el.classList.add("swap");
            timer = window.setTimeout(() => {
                el.classList.add("cut");
                k = 0;
                set(0, true);
                void el.offsetWidth;
                el.classList.remove("cut", "swap");
                timer = window.setTimeout(then, 600);
            }, 320);
        };
        const next = () => {
            if (!live) return;
            if (k < last) {
                k++;
                set(k);
                timer = window.setTimeout(next, beats[k - 1]);
            } else timer = window.setTimeout(() => reset(next), REST_MS);
        };
        const stop = () => {
            live = false;
            window.clearTimeout(timer);
        };
        const go = () => {
            if (live || !moving || !seen) return;
            live = true;
            el.classList.remove("swap");
            timer = window.setTimeout(next, 250);
        };
        watch(
            el,
            (on) => {
                seen = on;
                if (on) go();
                else stop();
            },
            0.35,
        );
        onPause.push(() => (moving ? go() : stop()));
        stops.push(stop);
        listen(el, "click", () => {
            if (!moving) return;
            stop();
            live = true;
            reset(next);
        });
    }

    /** The five looks take turns until the visitor picks one. */
    function runLooks(hero: HTMLElement) {
        const buttons = all<HTMLButtonElement>("button[data-k]", hero);
        const phones = all(".lk", hero);
        let k = 0;
        let timer = 0;
        let auto = !calm;
        let seen = false;
        const paint = () => {
            const look = LOOKS[k];
            for (const b of buttons) {
                const chosen = Number(b.dataset.k) === k;
                b.classList.toggle("on", chosen);
                b.setAttribute("aria-pressed", String(chosen));
            }
            hero.style.setProperty("--bg", look.bg);
            hero.style.setProperty("--fg", look.fg);
            for (const n of all<HTMLImageElement>("[data-lookimg]"))
                n.src = n.src.replace(/look-[a-z]+/, `look-${look.id}`);
            for (const n of all("[data-looknm],[data-stepnm]")) {
                n.dataset.look = look.id;
                n.style.background = look.bar;
                n.style.color = look.barFg;
            }
            phones.forEach((p, j) => {
                p.dataset.pos = String(fanPlace(j, k));
            });
        };
        const plan = () => {
            window.clearTimeout(timer);
            if (auto && seen && moving)
                timer = window.setTimeout(() => {
                    k = (k + 1) % LOOKS.length;
                    paint();
                    plan();
                }, LOOK_MS);
        };
        for (const b of buttons)
            listen(b, "click", () => {
                k = Number(b.dataset.k);
                auto = false;
                paint();
                plan();
            });
        watch(
            hero,
            (on) => {
                seen = on;
                plan();
            },
            0.3,
        );
        onPause.push(plan);
        stops.push(() => window.clearTimeout(timer));
        paint();
    }

    /** The gym's name, typed in either box, on everything that carries it. */
    function runName() {
        const boxes = all<HTMLInputElement>("[data-gym]");
        const paint = (name: string) => {
            for (const n of all("[data-name]"))
                n.textContent = name || "Your Gym";
            for (const n of all("[data-name-or]"))
                n.textContent = name || (n.dataset.nameOr ?? "");
            for (const n of all("[data-slug]")) n.textContent = addressOf(name);
            for (const n of all("[data-looknm]")) n.hidden = !name;
            for (const n of all("[data-pay]"))
                n.textContent = `${name ? addressOf(name) : n.dataset.pay}/pay`;
            for (const n of all("[data-typed]"))
                n.textContent = name || "Iron Temple";
            for (const n of all("[data-slug2]"))
                n.textContent = addressOf(name || "Iron Temple");
        };
        for (const box of boxes)
            listen(box, "input", () => {
                for (const other of boxes)
                    if (other !== box) other.value = box.value;
                paint(box.value.trim());
            });
        // A browser may bring the typed name back with the page.
        paint(boxes[0]?.value.trim() ?? "");
    }

    /** The day's clock, sun and colours follow the hour being read. */
    function runDay(day: HTMLElement) {
        const hours = all(".hour", day);
        const clock = day.querySelector<HTMLElement>("[data-clock]");
        const sun = day.querySelector<HTMLElement>("[data-sun]");
        let now = -1;
        let frame = 0;
        const tell = () => {
            frame = 0;
            let k = 0;
            hours.forEach((h, j) => {
                if (h.getBoundingClientRect().top < window.innerHeight * 0.55)
                    k = j;
            });
            if (k === now) return;
            now = k;
            const [bg, fg] = HOUR_COLOURS[k];
            day.style.setProperty("--bg", bg);
            day.style.setProperty("--fg", fg);
            if (clock) clock.textContent = hours[k].dataset.time ?? "";
            if (sun)
                sun.style.transform = `translateX(${(k / (hours.length - 1)) * 100}%)`;
        };
        listen(
            window,
            "scroll",
            () => {
                if (!frame) frame = requestAnimationFrame(tell);
            },
            true,
        );
        stops.push(() => cancelAnimationFrame(frame));
        tell();
    }

    /** The phone's start bar: up past the first screen, away at the closing one. */
    function runBar(bar: HTMLElement) {
        const html = document.documentElement;
        const closing = root.querySelector("[data-closing]");
        const tell = () => {
            const up =
                window.scrollY > window.innerHeight * 0.8 &&
                (closing?.getBoundingClientRect().top ?? Infinity) >
                    window.innerHeight * 0.7;
            bar.classList.toggle("up", up);
            bar.inert = !up;
            // The header drops its own start button while the bar shows (kit/sticky-bar).
            html.toggleAttribute("data-sticky-cta", up);
        };
        listen(window, "scroll", tell, true);
        stops.push(() => html.removeAttribute("data-sticky-cta"));
        tell();
    }

    all(".scene").forEach(runScene);
    /** Steps play once each, as they are seen: first to last, one at a time. */
    function runSteps(rail: HTMLElement) {
        rail.classList.add("play");
        const seen = new Set<number>();
        let timer = 0;
        const next = () => {
            timer = 0;
            if (!seen.size) return;
            const step = Math.min(...seen);
            seen.delete(step);
            rail.classList.add(`go${step + 1}`);
            timer = window.setTimeout(next, STEP_MS);
        };
        rail.querySelectorAll(".st").forEach((el, k) =>
            once(
                el,
                () => {
                    seen.add(k);
                    // A moment, so steps seen together start from the first.
                    if (!timer) timer = window.setTimeout(next, 80);
                },
                0.5,
            ),
        );
        stops.push(() => window.clearTimeout(timer));
    }

    all(".h-looks").forEach(runLooks);
    runName();
    all(".day").forEach(runDay);
    all(".stick").forEach(runBar);
    if (!calm) all("[data-steps]").forEach(runSteps);
    if (!calm)
        for (const el of all(".tile,.plan,.pipe,.close h2")) {
            el.classList.add("rise");
            once(el, () => el.classList.add("in"), 0.12);
        }

    const pauses = all<HTMLButtonElement>("[data-still]");
    for (const b of pauses) {
        b.hidden = calm;
        listen(b, "click", () => {
            moving = !moving;
            root.classList.toggle("quiet", !moving);
            for (const p of pauses)
                p.setAttribute("aria-pressed", String(!moving));
            onPause.forEach((f) => f());
        });
    }

    return () => {
        off.abort();
        stops.forEach((stop) => stop());
    };
}
