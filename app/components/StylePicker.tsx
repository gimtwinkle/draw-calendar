"use client";

import { useEffect } from "react";
import type { ColorKey, StyleKey } from "../lib/types";
import {
  COLORS,
  DECO_OPTIONS,
  FONT_OPTIONS,
  MAX_STYLES,
  PEN_OPTIONS,
  STICKERS,
  colorOf,
  normalizeStyles,
  penFor,
  pickStyle,
  pickedIn,
  type Group,
  type Option,
} from "../lib/styles";
import { textStyleClass } from "./textStyles";
import css from "./StylePicker.module.css";

interface Props {
  title: string;
  subtitle?: string;
  styles: StyleKey[];
  sticker: string;
  onChange: (styles: StyleKey[], sticker: string) => void;
  onClose: () => void;
  /** Strikethrough toggle; omitted for the pen. */
  struck?: boolean;
  onStrike?: (struck: boolean) => void;
  /** Someone else's line: only strikethrough and adding a line below are allowed. */
  locked?: boolean;
  onAddBelow?: () => void;
  /** Choosing a pen for handwriting: one pen at a time (radio buttons). */
  pen?: boolean;
}

function PenPreview({ styles, sticker }: { styles: StyleKey[]; sticker: string }) {
  const p = penFor(styles);
  const onlySticker = styles.length === 1 && styles[0] === "sticker";
  return (
    <svg width="180" height="34" viewBox="0 0 180 34" aria-hidden>
      {!onlySticker && (
        <path
          d="M8 24 C 30 4, 50 4, 64 18 S 100 32, 116 14 S 150 6, 164 20"
          fill="none"
          stroke={p.color}
          strokeWidth={p.size * 0.9}
          strokeLinecap="round"
          strokeDasharray={p.pencil ? "1 1.5" : undefined}
          opacity={p.highlighter ? 0.75 : p.pencil ? 0.7 : 1}
        />
      )}
      {onlySticker && (
        <text x="20" y="25" fontSize="22" textAnchor="middle">
          {sticker}
        </text>
      )}
    </svg>
  );
}

function Swatches({ value, onPick }: { value: ColorKey | null; onPick: (c: ColorKey) => void }) {
  return (
    <div className={css.swatches}>
      {COLORS.map((c) => (
        <button
          key={c.key}
          type="button"
          className={c.key === value ? css.swatchOn : ""}
          style={{ background: c.hex }}
          onClick={() => onPick(c.key)}
          aria-label={c.label}
          title={c.label}
        />
      ))}
    </div>
  );
}

function StickerRow({ value, onPick }: { value: string; onPick: (s: string) => void }) {
  return (
    <div className={css.stickers}>
      {STICKERS.map((st) => (
        <button key={st} type="button" className={st === value ? css.stickerOn : ""} onClick={() => onPick(st)}>
          {st}
        </button>
      ))}
    </div>
  );
}

export default function StylePicker({
  title,
  subtitle,
  styles,
  sticker,
  onChange,
  onClose,
  struck,
  onStrike,
  locked,
  onAddBelow,
  pen,
}: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const norm = normalizeStyles(styles);
  const color = colorOf(norm);

  /** The style key an option stands for (색깔 → the chosen or first color). */
  const keyFor = (o: Option): StyleKey => (o.key === "color" ? `color-${color ?? "red"}` : o.key);

  const group = (g: Group, label: string, options: Option[]) => {
    const picked = pickedIn(norm, g);
    return (
      <section className={css.group}>
        <h3 className={css.groupTitle}>
          {label} <span>하나만</span>
        </h3>
        <ul className={css.list}>
          {options.map((o) => {
            const checked = picked === o.key;
            const sample: StyleKey[] = [keyFor(o)];
            return (
              <li key={o.key}>
                <label className={css.row}>
                  <span className={textStyleClass(sample)}>
                    {o.key === "sticker" ? `${sticker} ${o.label}` : o.label}
                  </span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onChange(pickStyle(norm, g, checked ? null : keyFor(o)), sticker)}
                  />
                  <span className={css.check} aria-hidden>
                    ✓
                  </span>
                </label>
                {o.key === "color" && checked && (
                  <Swatches value={color} onPick={(c) => onChange(pickStyle(norm, g, `color-${c}`), sticker)} />
                )}
                {o.key === "sticker" && checked && <StickerRow value={sticker} onPick={(st) => onChange(norm, st)} />}
              </li>
            );
          })}
        </ul>
      </section>
    );
  };

  // The pen: one choice. 색깔 펜 keeps whichever color was picked.
  const penKey = norm.length === 0 ? "normal" : norm[0].startsWith("color-") ? "color-red" : norm[0];
  const penList = (
    <ul className={css.list}>
      {PEN_OPTIONS.map((o) => {
        const checked = penKey === o.key;
        const k: StyleKey[] = o.key === "normal" ? [] : o.key === "color-red" ? [`color-${color ?? "red"}`] : [o.key];
        return (
          <li key={o.key}>
            <label className={css.row}>
              <span className={css.penOption}>
                <PenPreview styles={k} sticker={sticker} />
                {o.label}
              </span>
              <input type="radio" name="pen" checked={checked} onChange={() => onChange(k, sticker)} />
              <span className={css.radio} aria-hidden />
            </label>
            {o.key === "color-red" && checked && (
              <Swatches value={color} onPick={(c) => onChange([`color-${c}`], sticker)} />
            )}
            {o.key === "sticker" && checked && <StickerRow value={sticker} onPick={(st) => onChange(k, st)} />}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className={css.backdrop} onClick={onClose} data-nogesture>
      <div
        className={css.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={css.grip} />
        <div className={css.head}>
          <strong>{title}</strong>
          {!locked && !pen && (
            <span className={css.count}>
              {norm.length}/{MAX_STYLES} 선택{norm.length === 0 ? " · 지금은 기본 글씨" : ""}
            </span>
          )}
        </div>

        {subtitle && <p className={css.subtitle}>{subtitle}</p>}

        {!locked && (
          <div className={css.preview}>
            {pen ? (
              <PenPreview styles={norm} sticker={sticker} />
            ) : (
              <>
                {norm.includes("sticker") && <span className={css.previewSticker}>{sticker}</span>}
                <span className={`${textStyleClass(norm)} ${struck ? css.struck : ""}`}>미리보기 · 3시 병원</span>
              </>
            )}
          </div>
        )}

        {locked && <p className={css.lockNote}>다른 사람이 쓴 줄이에요. 줄바꿈과 취소선만 할 수 있어요.</p>}

        {onStrike && (
          <label className={`${css.row} ${css.strikeRow}`}>
            <span className={css.struck}>이 줄 취소선</span>
            <input type="checkbox" checked={!!struck} onChange={() => onStrike(!struck)} />
            <span className={css.check} aria-hidden>
              ✓
            </span>
          </label>
        )}

        {locked && onAddBelow && (
          <button type="button" className={css.addBelow} onClick={onAddBelow}>
            ↵ 이 줄 아래에 새 줄 쓰기
          </button>
        )}

        {!locked && pen && penList}
        {!locked && !pen && (
          <div className={css.groups}>
            {group("font", "글씨", FONT_OPTIONS)}
            {group("deco", "꾸미기", DECO_OPTIONS)}
          </div>
        )}

        {!locked && !pen && <p className={css.hint}>글씨에서 하나, 꾸미기에서 하나 — 최대 2개가 함께 적용돼요.</p>}
        <button type="button" className={css.done} onClick={onClose}>
          완료
        </button>
      </div>
    </div>
  );
}
