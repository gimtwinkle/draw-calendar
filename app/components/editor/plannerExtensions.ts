import { Extension, Mark, type JSONContent } from "@tiptap/core";
import Document from "@tiptap/extension-document";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import { UndoRedo } from "@tiptap/extensions";
import type { Node as PMNode, Mark as PMMark } from "@tiptap/pm/model";
import { isHistoryTransaction } from "@tiptap/pm/history";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { authorColor } from "../../lib/me";
import { runsOf } from "../../lib/runs";
import { styleLabel } from "../../lib/styles";
import { formatMinutes, parseTime } from "../../lib/time";
import { newId, type Entry, type Run, type StyleKey } from "../../lib/types";
import { textStyleClass } from "../textStyles";
import { L } from "../../lib/lang";

/** Live values the editor reads from React. */
export interface PlannerContext {
  me: () => string;
  /** my display name, put on every line I write ("" until chosen) */
  myName: () => string;
  /** name tags are shown only when someone else writes here too */
  showNames: () => boolean;
  /** a member's name in the shared schedule */
  memberName: (id: string) => string | null;
  /** Style for whatever gets typed next. Text already written keeps its own style. */
  current: () => { styles: StyleKey[]; sticker: string };
  flashIds: () => Set<string>;
}

export const ALLOW_FOREIGN = "allowForeignEdit";
export const REFRESH = "plannerRefresh";

// ---------- schema ----------

/** One planner line. Each line remembers who wrote it. */
const Line = Paragraph.extend({
  addAttributes() {
    return {
      id: { default: null, renderHTML: (a) => ({ "data-id": a.id }), parseHTML: (el) => el.getAttribute("data-id") },
      authorId: { default: null, renderHTML: () => ({}), parseHTML: () => null },
      createdAt: { default: 0, renderHTML: () => ({}), parseHTML: () => 0 },
      struck: {
        default: false,
        renderHTML: (a) => (a.struck ? { class: "is-struck" } : {}),
        parseHTML: (el) => el.classList.contains("is-struck"),
      },
      authorName: { default: null, renderHTML: () => ({}), parseHTML: () => null },
      /** who struck it through; striking someone else's line means correcting it */
      struckBy: { default: null, renderHTML: () => ({}), parseHTML: () => null },
    };
  },
});

/** The text style of a piece of text: up to two style keys (+ sticker emoji). */
const StyleMark = Mark.create({
  name: "st",
  inclusive: true,
  addAttributes() {
    return {
      styles: { default: "" },
      sticker: { default: null },
    };
  },
  parseHTML: () => [{ tag: "span[data-st]" }],
  renderHTML({ mark }) {
    const styles = (mark.attrs.styles as string).split(" ").filter(Boolean) as StyleKey[];
    const sticker = styles.includes("sticker") ? mark.attrs.sticker : null;
    return [
      "span",
      { "data-st": mark.attrs.styles, class: textStyleClass(styles), ...(sticker ? { "data-sticker": sticker } : {}) },
      0,
    ];
  },
});

// ---------- helpers ----------

function nameTag(name: string, color: string): HTMLElement {
  const el = document.createElement("span");
  el.className = "name-tag";
  el.contentEditable = "false";
  el.textContent = name;
  el.style.background = color;
  return el;
}

/** Someone else's line struck through by me or another person: it needs a correction below. */
export const needsFix = (p: PMNode) => !!p.attrs.struck && !!p.attrs.struckBy && p.attrs.struckBy !== p.attrs.authorId;

/**
 * The first struck-through line (someone else's) that has no correction written right
 * below it by the person who struck it. Returns the position just after it.
 */
export function missingFix(doc: PMNode): { id: string; after: number } | null {
  let found: { id: string; after: number } | null = null;
  const lines: { p: PMNode; pos: number }[] = [];
  doc.forEach((p, pos) => lines.push({ p, pos }));
  lines.forEach(({ p, pos }, i) => {
    if (found || !needsFix(p)) return;
    const next = lines[i + 1]?.p;
    if (!next || !next.textContent.trim() || next.attrs.authorId !== p.attrs.struckBy) {
      found = { id: p.attrs.id, after: pos + p.nodeSize };
    }
  });
  return found;
}

export const isForeign = (p: PMNode, me: string) => !!p.attrs.authorId && p.attrs.authorId !== me;

/** Every character written by someone else, with its style, in page order. */
function foreignSignature(doc: PMNode, me: string): string {
  const out: string[] = [];
  doc.forEach((p) => {
    if (!isForeign(p, me)) return;
    p.forEach((t) => {
      const key = t.marks.map((m) => `${m.attrs.styles}/${m.attrs.sticker ?? ""}`).join(",");
      for (const ch of t.text ?? "") out.push(ch + key);
    });
  });
  return out.join("\u0001");
}

/** Is any line someone else wrote inside [from, to]? */
export function touchesForeign(state: EditorState, from: number, to: number, me: string): PMNode | null {
  let hit: PMNode | null = null;
  state.doc.nodesBetween(from, Math.max(from, to), (node) => {
    if (hit) return false;
    if (node.type.name === "paragraph") {
      if (isForeign(node, me)) hit = node;
      return false;
    }
    return true;
  });
  if (!hit && from === to) {
    const p = state.doc.resolve(from).parent;
    if (p.type.name === "paragraph" && isForeign(p, me)) hit = p;
  }
  return hit;
}

export function styleMarkFor(state: EditorState, styles: StyleKey[], sticker: string): PMMark[] {
  if (styles.length === 0) return [];
  return [
    state.schema.marks.st.create({ styles: styles.join(" "), sticker: styles.includes("sticker") ? sticker : null }),
  ];
}

/** Ranges of the final doc that these transactions newly inserted by typing. */
function typedRanges(trs: readonly Transaction[]): [number, number][] {
  const out: [number, number][] = [];
  trs.forEach((t, ti) => {
    if (!t.docChanged || t.getMeta(ALLOW_FOREIGN) || isHistoryTransaction(t)) return;
    if (t.getMeta("uiEvent") === "drop") return;
    const maps = t.mapping.maps;
    maps.forEach((map, mi) => {
      map.forEach((_os, _oe, ns, ne) => {
        let from = ns;
        let to = ne;
        for (let k = mi + 1; k < maps.length; k++) {
          from = maps[k].map(from, -1);
          to = maps[k].map(to, 1);
        }
        for (let tj = ti + 1; tj < trs.length; tj++) {
          from = trs[tj].mapping.map(from, -1);
          to = trs[tj].mapping.map(to, 1);
        }
        if (to > from) out.push([from, to]);
      });
    });
  });
  return out;
}

const sameMarks = (a: readonly PMMark[] | null, b: readonly PMMark[]) =>
  (a ?? []).length === b.length && b.every((m, i) => (a ?? [])[i]?.eq(m));

// ---------- behavior ----------

const plannerKey = new PluginKey("planner");

export function plannerExtensions(ctx: PlannerContext) {
  const Behavior = Extension.create({
    name: "planner",
    addProseMirrorPlugins() {
      // While an IME (Korean, Japanese…) is composing a character, the page must not be
      // touched, or the IME loses its place and leaves every half-built syllable behind
      // ("ㅊ치치"). Text typed meanwhile is remembered and styled once composing ends.
      let view: EditorView | null = null;
      let pending: [number, number][] = [];
      let pendingLines = false;
      const flushLater = () =>
        window.setTimeout(() => {
          if (view && !view.composing && (pending.length || pendingLines)) {
            view.dispatch(view.state.tr.setMeta(plannerKey, "flush").setMeta("addToHistory", false));
          }
        }, 0);

      return [
        new Plugin({
          key: plannerKey,

          view(v) {
            view = v;
            return { destroy: () => void (view = null) };
          },

          // Someone else's words can't be changed: only split into lines or struck through.
          filterTransaction(tr, state) {
            if (!tr.docChanged || tr.getMeta(ALLOW_FOREIGN)) return true;
            const me = ctx.me();
            return foreignSignature(state.doc, me) === foreignSignature(tr.doc, me);
          },

          appendTransaction(trs, _old, state) {
            const me = ctx.me();
            const tr = state.tr;
            let changed = false;

            const docChanged = trs.some((t) => t.docChanged);
            pending = pending.map(([a, b]) =>
              trs.reduce<[number, number]>(([x, y], t) => [t.mapping.map(x, -1), t.mapping.map(y, 1)], [a, b]),
            );
            const typed = typedRanges(trs);
            if (view?.composing) {
              pending.push(...typed);
              pendingLines ||= docChanged;
              return null;
            }
            const ranges = [...pending, ...typed];
            const linesChanged = docChanged || pendingLines;
            pending = [];
            pendingLines = false;

            // New lines (Enter copies the old line's attributes): give them their own id;
            // an empty line always belongs to whoever is writing.
            if (linesChanged) {
              const seen = new Set<string>();
              state.doc.forEach((p, pos) => {
                const attrs = { ...p.attrs };
                let dirty = false;
                if (!attrs.id || seen.has(attrs.id)) {
                  attrs.id = newId();
                  attrs.createdAt = Date.now();
                  dirty = true;
                }
                if (p.content.size === 0 && (attrs.authorId !== me || attrs.struck)) {
                  attrs.authorId = me;
                  attrs.authorName = ctx.myName() || null;
                  attrs.struck = false;
                  attrs.struckBy = null;
                  dirty = true;
                }
                if (!attrs.authorId) {
                  attrs.authorId = me;
                  dirty = true;
                }
                if (attrs.authorId === me && attrs.authorName !== (ctx.myName() || null)) {
                  attrs.authorName = ctx.myName() || null;
                  dirty = true;
                }
                seen.add(attrs.id);
                if (dirty) {
                  tr.setNodeMarkup(pos, undefined, attrs);
                  changed = true;
                }
              });
            }

            const cur = ctx.current();
            const want = styleMarkFor(state, cur.styles, cur.sticker);

            // Text just typed gets the chosen style, even where the browser put it
            // outside any styled span (e.g. the first letter of a new line).
            for (const [from0, to0] of ranges) {
              const from = Math.max(0, Math.min(from0, tr.doc.content.size));
              const to = Math.max(from, Math.min(to0, tr.doc.content.size));
              tr.doc.nodesBetween(from, to, (n, pos) => {
                if (!n.isText) return true;
                const a = Math.max(from, pos);
                const b = Math.min(to, pos + n.nodeSize);
                const p = tr.doc.resolve(a).parent;
                if (b <= a || isForeign(p, me) || sameMarks(n.marks, want)) return false;
                tr.removeMark(a, b, state.schema.marks.st);
                for (const m of want) tr.addMark(a, b, m);
                changed = true;
                return false;
              });
            }

            // Keep typing in the chosen style, wherever the caret goes.
            if (state.selection.empty) {
              if (!sameMarks(state.storedMarks, want)) {
                tr.setStoredMarks(want);
                changed = true;
              }
            }
            if (changed) tr.setMeta("addToHistory", false);
            return changed ? tr : null;
          },

          props: {
            decorations(state) {
              const me = ctx.me();
              const cur = ctx.current();
              const flash = ctx.flashIds();
              const head = state.selection.$head;
              const onlyBlank = state.doc.childCount === 1 && state.doc.firstChild!.content.size === 0;
              const decos: Decoration[] = [];
              let prev: PMNode | null = null;
              state.doc.forEach((p, pos) => {
                const after = prev;
                prev = p;
                // Name tag before every line: who wrote it, in that person's color.
                // (alone again after the others left: still on the lines they wrote)
                const theirs = p.attrs.authorId !== me && p.attrs.authorName;
                if ((ctx.showNames() || theirs) && p.content.size > 0 && p.attrs.authorId) {
                  const id = p.attrs.authorId as string;
                  const name =
                    (id === me ? ctx.myName() : null) ||
                    // the name they have now; the one kept with the line is for people who left
                    ctx.memberName(id) ||
                    (p.attrs.authorName as string | null) ||
                    (id === me ? L("나", "Me") : "?");
                  const color = authorColor(id);
                  decos.push(
                    Decoration.widget(pos + 1, () => nameTag(name, color), {
                      side: -1,
                      ignoreSelection: true,
                      key: `n:${name}:${color}`,
                    }),
                  );
                }
                const attrs: Record<string, string> = {};
                const classes: string[] = [];
                const t = parseTime(p.textContent);
                if (t) attrs["data-time"] = formatMinutes(t.minutes);
                if (isForeign(p, me)) {
                  classes.push("is-others");
                  attrs.style = `--author:${authorColor(p.attrs.authorId)}`;
                }
                if (flash.has(p.attrs.id)) classes.push("is-moved");
                if (p.content.size === 0 && head.parent === p) {
                  classes.push("is-current", textStyleClass(cur.styles.filter((s) => s !== "highlight")));
                  if (cur.styles.includes("highlight")) classes.push("is-current-hl");
                  attrs["data-placeholder"] =
                    (cur.styles.includes("sticker") ? cur.sticker + " " : "") + styleLabel(cur.styles);
                }
                if (p.content.size === 0 && after && needsFix(after) && after.attrs.struckBy === me) {
                  classes.push("is-fix");
                  attrs["data-placeholder"] = L("정정 내용을 써 주세요 (필수)", "Write the correction here (required)");
                }
                if (onlyBlank) {
                  classes.push("is-empty-doc");
                  attrs["data-placeholder"] = L("여기에 쭉 써 내려가세요", "Just start writing here");
                }
                if (classes.length) attrs.class = classes.join(" ");
                if (Object.keys(attrs).length) decos.push(Decoration.node(pos, pos + p.nodeSize, attrs));
              });
              return DecorationSet.create(state.doc, decos);
            },

            // Block typing into someone else's line before the browser changes the page.
            handleDOMEvents: {
              compositionend() {
                flushLater();
                return false;
              },
              beforeinput(view, event) {
                const e = event as InputEvent;
                if (e.inputType === "insertParagraph" || e.inputType === "insertCompositionText") return false;
                const { from, to } = view.state.selection;
                if (!touchesForeign(view.state, from, to, ctx.me())) return false;
                // Deleting an empty line of mine right after someone else's line is fine.
                if (from === to && e.inputType === "deleteContentBackward") {
                  const $from = view.state.selection.$from;
                  if ($from.parent.content.size === 0 && !isForeign($from.parent, ctx.me())) return false;
                }
                e.preventDefault();
                return true;
              },
            },
          },
        }),
      ];
    },
  });

  return [Document, Line, Text, StyleMark, UndoRedo, Behavior];
}

// ---------- doc <-> entries ----------

function runsOfLine(p: PMNode): Run[] {
  const runs: Run[] = [];
  p.forEach((t) => {
    const m = t.marks.find((x) => x.type.name === "st");
    const styles = (m ? (m.attrs.styles as string).split(" ").filter(Boolean) : []) as StyleKey[];
    const sticker = styles.includes("sticker") ? (m!.attrs.sticker as string) : undefined;
    const last = runs[runs.length - 1];
    if (last && last.styles.join() === styles.join() && last.sticker === sticker) last.text += t.text ?? "";
    else runs.push({ text: t.text ?? "", styles, ...(sticker ? { sticker } : {}) });
  });
  return runs;
}

export function docToEntries(doc: PMNode): Entry[] {
  const out: Entry[] = [];
  doc.forEach((p) => {
    out.push({
      id: p.attrs.id ?? newId(),
      text: p.textContent,
      runs: runsOfLine(p),
      createdAt: p.attrs.createdAt || Date.now(),
      authorId: p.attrs.authorId ?? undefined,
      ...(p.attrs.authorName ? { authorName: p.attrs.authorName } : {}),
      struck: !!p.attrs.struck,
      ...(p.attrs.struckBy ? { struckBy: p.attrs.struckBy } : {}),
    });
  });
  return out;
}

export function entriesToDoc(entries: Entry[], me: string): JSONContent {
  const lines = entries.length ? entries : [{ id: newId(), text: "", createdAt: Date.now(), authorId: me }];
  return {
    type: "doc",
    content: lines.map((e) => ({
      type: "paragraph",
      attrs: {
        id: e.id,
        authorId: e.authorId ?? me,
        authorName: e.authorName ?? null,
        createdAt: e.createdAt,
        struck: !!e.struck,
        struckBy: e.struckBy ?? null,
      },
      content: runsOf(e)
        .filter((r) => r.text)
        .map((r) => ({
          type: "text",
          text: r.text,
          ...(r.styles.length
            ? { marks: [{ type: "st", attrs: { styles: r.styles.join(" "), sticker: r.sticker ?? null } }] }
            : {}),
        })),
    })),
  };
}

/** Trim a line's outer spaces without losing its styles. */
export function trimEntry(e: Entry): Entry {
  const runs = runsOf(e).map((r) => ({ ...r }));
  while (runs.length && !runs[0].text.trimStart()) runs.shift();
  while (runs.length && !runs[runs.length - 1].text.trimEnd()) runs.pop();
  if (runs.length) {
    runs[0].text = runs[0].text.trimStart();
    runs[runs.length - 1].text = runs[runs.length - 1].text.trimEnd();
  }
  return { ...e, runs, text: runs.map((r) => r.text).join(""), styles: undefined, sticker: undefined };
}
