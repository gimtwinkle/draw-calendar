"use client";

import { useEffect, useRef, useState } from "react";
import type { ColorKey, StyleKey } from "../lib/types";
import {
  COLORS,
  DECO_OPTIONS,
  FONT_OPTIONS,
  MAX_STYLES,
  PEN_OPTIONS,
  STICKERS,
  colorOf,
  hasStyle,
  normalizeStyles,
  penFor,
  toggleStyle,
  withColor,
  type Option,
} from "../lib/styles";
import { textStyleClass } from "./textStyles";
import { L } from "../lib/lang";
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
  // Why a style couldn't be added (two already, or 형광펜 with 색연필).
  const [alert, setAlert] = useState<string | null>(null);
  /** something was pressed since this opened */
  const pressed = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (alert) setAlert(null);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, alert]);

  const norm = normalizeStyles(styles);
  const color = colorOf(norm);

  /** The style key an option stands for (색깔 → the chosen or first color). */
  const keyFor = (o: Option): StyleKey => (o.key === "color" ? `color-${color ?? "red"}` : o.key);

  const toggle = (o: Option) => {
    const r = toggleStyle(norm, keyFor(o));
    if (r.ok) onChange(r.styles, sticker);
    else
      setAlert(
        r.reason === "clash"
          ? L("형광펜과 색연필은 둘 중 하나만 선택할 수 있어요.", "Highlighter and color pencil can't be used together.")
          : L("최대 2개까지 선택할 수 있어요. 하나를 해제하고 골라 주세요.", "You can pick up to 2. Turn one off first."),
      );
  };
  const full = norm.length >= MAX_STYLES;

  // Any two of all the options; 얇은 + 두꺼운 together show as 두꺼운.
  const group = (options: Option[]) => {
    return (
      <section className={css.group}>
        <ul className={css.list}>
          {options.map((o) => {
            const checked = hasStyle(norm, o.key);
            const sample: StyleKey[] = [keyFor(o)];
            return (
              <li key={o.key}>
                <label className={`${css.row} ${full && !checked ? css.disabled : ""}`}>
                  <span className={textStyleClass(sample)}>
                    {o.key === "sticker" ? `${sticker} ${o.label}` : o.label}
                  </span>
                  <input type="checkbox" checked={checked} onChange={() => toggle(o)} />
                  <span className={css.check} aria-hidden>
                    ✓
                  </span>
                </label>
                {o.key === "color" && checked && (
                  <Swatches value={color} onPick={(c) => onChange(withColor(norm, c), sticker)} />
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
    // Phones: a full-screen popup with 완료 pinned to the bottom. Wider screens: a sheet.
    <div
      className={`${css.backdrop} ${css.fullBackdrop}`}
      onClick={onClose}
      onPointerDownCapture={() => (pressed.current = true)}
      onClickCapture={(e) => {
        // The second of the two taps that opened this can still land here as a click: not meant for a style.
        // (detail 0: from a keyboard, no press before it)
        if (pressed.current || e.detail === 0) return;
        e.preventDefault();
        e.stopPropagation();
      }}
      data-nogesture
    >
      <div
        className={`${css.sheet} ${css.full}`}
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
              {L(`${norm.length}/${MAX_STYLES} 선택`, `${norm.length} of ${MAX_STYLES}`)}
              {norm.length === 0 ? L(" · 지금은 기본 글씨", " · plain for now") : ""}
            </span>
          )}
        </div>

        <div className={css.body}>
          {subtitle && <p className={css.subtitle}>{subtitle}</p>}

          {!locked && (
            <div className={css.preview}>
              {pen ? (
                <PenPreview styles={norm} sticker={sticker} />
              ) : (
                <>
                  {norm.includes("sticker") && <span className={css.previewSticker}>{sticker}</span>}
                  <span className={`${textStyleClass(norm)} ${struck ? css.struck : ""}`}>{L("미리보기 · 3시 병원", "Preview · 3pm Dentist")}</span>
                </>
              )}
            </div>
          )}

          {locked && <p className={css.lockNote}>{L("다른 사람이 쓴 줄이에요. 줄바꿈과 취소선만 할 수 있어요.", "Someone else wrote this line. You can cross it out or write below it.")}</p>}

          {onStrike && (
            <label className={`${css.row} ${css.strikeRow}`}>
              <span className={css.struck}>{L("이 줄 취소선", "Cross out this line")}</span>
              <input type="checkbox" checked={!!struck} onChange={() => onStrike(!struck)} />
              <span className={css.check} aria-hidden>
                ✓
              </span>
            </label>
          )}

          {locked && onAddBelow && (
            <button type="button" className={css.addBelow} onClick={onAddBelow}>
              {L("↵ 이 줄 아래에 새 줄 쓰기", "↵ Write a new line below")}
            </button>
          )}

          {!locked && pen && penList}
          {!locked && !pen && (
            <div className={css.groups}>
              {group(FONT_OPTIONS)}
              {group(DECO_OPTIONS)}
            </div>
          )}

          {!locked && !pen && (
            <p className={css.hint}>
              {L(
                "최대 2개까지 함께 적용돼요. 얇은·두꺼운 글씨를 같이 고르면 두꺼운 글씨로 보이고, 형광펜과 색연필은 둘 중 하나만 돼요.",
                "Up to 2 at once. Thin with bold shows as bold, and only one of highlighter and color pencil works at a time.",
              )}
            </p>
          )}
        </div>
        <div className={css.footer}>
          <button type="button" className={css.done} onClick={onClose}>
            {L("완료", "Done")}
          </button>
        </div>

        {alert && (
          <div className={css.alertCatch} onClick={() => setAlert(null)}>
            <div className={css.alert} role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
              <p>{alert}</p>
              <button type="button" onClick={() => setAlert(null)} autoFocus>
                {L("확인", "OK")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
