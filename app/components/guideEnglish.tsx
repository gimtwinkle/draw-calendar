import type { Chapter } from "./GuideSheet";

/** The guide's chapters in English (the Korean ones: GuideSheet). Keep the two in step. */
export function englishChapters({
  touch,
  phone,
  pad,
  canShare,
  canInstall,
}: {
  touch: boolean;
  phone: boolean;
  pad: boolean;
  canShare: boolean;
  canInstall: boolean;
}): (Chapter | false)[] {
  const tap = touch ? "Double-tap" : "Double-click";
  const press = touch ? "Tap" : "Click";
  return [
    {
      icon: "✏️",
      title: "Write your plans",
      about: "Open a day and start writing",
      lines: [
        <>{press} a day on the calendar to open its page.</>,
        <>
          {touch ? "Tap an empty spot and write" : "Just write"} one plan per line, like <b>3pm Dentist</b>. Enter starts a new
          line.
        </>,
        !touch ? (
          <>
            Save with <b>Ctrl+S</b> (<b>⌘S</b> on a Mac).
          </>
        ) : (
          <>
            When you&apos;re done, tap <b>✓ Save</b> {phone ? "at the bottom right" : "next to your words"}.
          </>
        ),
        <>Lines with a time are put in order, and the calendar shows them shortened.</>,
      ],
    },
    {
      icon: "📷",
      title: "Add a photo",
      about: "One a day",
      lines: [
        <>
          Use the <b>Photo</b> button at the bottom of a day&apos;s page.
        </>,
        <>{press} the photo to see it large. You can replace or delete it there.</>,
      ],
    },
    {
      icon: "🎨",
      title: "Style your words",
      about: "Colors, highlighter, color pencil, stickers",
      lines: [
        <>
          <b>{tap}</b> an empty spot to pick a style, up to two at once. It applies to what you write next.
        </>,
        !touch && (
          <>
            To change a word you already wrote, <b>double-click</b> it. For several words, select them first and then double-click.
          </>
        ),
        <>
          Turn on <b>Cross out this line</b> in the same window to strike a plan through.
        </>,
      ],
    },
    pad && {
      icon: "🖊️",
      title: "Handwriting",
      about: "With a pencil or your finger",
      lines: [
        <>Write right on the page with the pencil.</>,
        <>
          To write with your finger, tap <b>Draw</b> below. To use the keyboard, tap <b>Type</b>.
        </>,
        <>
          Double-tap while drawing to choose a pen. <b>Eraser</b> rubs out, and <b>↶</b> undoes the last stroke.
        </>,
      ],
    },
    {
      icon: "📅",
      title: "Get around the calendar",
      about: "Month, week, year",
      lines: [
        touch ? (
          <>Swipe up or down for the next or last month. On a day&apos;s page, swipe left or right for the next or previous day.</>
        ) : (
          <>Scroll for the next or last month. On a day&apos;s page, ‹ › at the top go a day at a time.</>
        ),
        <>
          <b>Week</b> at the top shows one week, larger.
        </>,
        <>{press} the month or the year at the top to jump anywhere.</>,
        <>
          {touch && "Pinch the calendar, or "}
          {touch ? "tap" : "Click"} the year and choose <b>See the whole year</b> for all twelve months.
        </>,
        <>The calendar icon with a pointing hand goes to this month. Once more, and it opens today.</>,
        phone ? (
          <>
            Turn lunar dates on or off in <b>⋯</b> at the top right.
          </>
        ) : (
          <>
            Turn lunar dates on or off with the <b>Lunar</b> switch at the top.
          </>
        ),
      ],
    },
    {
      icon: "🧳",
      title: "Multi-day events",
      about: "Trips, holidays and anything over several days",
      lines: [
        touch ? <>Press and hold a day, then drag to the last day.</> : <>Press on a day and drag to the last day.</>,
        <>
          For a single day, press and hold it, let go, and choose <b>Add a multi-day event</b>.
        </>,
        <>
          Pick a name and a color, then <b>Add event</b>. It shows as a bar on the calendar.
        </>,
        <>Drag either end of the bar to make it longer or shorter. {touch ? "Hold and drag" : "Drag"} the middle to move it.</>,
        <>{press} the bar to rename, recolor or delete it.</>,
      ],
    },
    {
      icon: "💼",
      title: "Mark shifts",
      about: "Day, night, off, or labels of your own",
      lines: [
        <>{press} the calendar icon with a person on it.</>,
        <>
          Choose a shift below, then {touch ? "tap" : "click"} days to mark them. {touch ? "Hold and drag" : "Drag"} to mark
          several at once.
        </>,
        <>
          The same day once more clears it. Finish with <b>Done</b>.
        </>,
        <>
          <b>Edit labels</b> changes names and colors, and adds labels such as Early or On call.
        </>,
        canShare && <>On a shared schedule, everyone marks their own shifts.</>,
      ],
    },
    {
      icon: "🎉",
      title: "Special days",
      about: "Birthdays and other days that come back",
      lines: [
        <>
          Use <b>Special day</b> at the top right of a day&apos;s page.
        </>,
        <>Give it a name and choose the solar or lunar calendar. It shows up every year.</>,
      ],
    },
    {
      icon: "🧹",
      title: "Clear things",
      about: "A day or a whole month",
      lines: [
        <>
          Press and hold a day, let go, and choose <b>Clear this day</b>.
        </>,
        <>
          <b>Clear</b> above the month clears that whole month. Special days and events that run into another month stay.
        </>,
        canShare && <>On a shared schedule, only what you wrote is cleared.</>,
        <>
          Changed your mind? <b>Undo</b> shows for 10 seconds.
        </>,
      ],
    },
    {
      icon: "🖼️",
      title: "Save as a picture",
      about: "Send a month, or make it your wallpaper",
      lines: [
        phone ? (
          <>
            Choose <b>Save as a picture</b> in <b>⋯</b> at the top right, or hold the month and year for a second.
          </>
        ) : (
          <>
            {press} the picture icon at the top.{touch && " Holding the month and year for a second works too."}
          </>
        ),
        <>
          <b>Share</b> it right away, or use <b>Save to photos</b> or <b>Save as wallpaper</b>.
        </>,
        canShare && <>Pick one person below the calendar first, and the picture has only their plans.</>,
      ],
    },
    {
      icon: "🌈",
      title: "Text size, themes and language",
      about: "Make it yours",
      lines: [
        phone ? (
          <>
            Open <b>Theme</b> in <b>⋯</b> at the top right to change the text size, the colors and the language.
          </>
        ) : (
          <>The palette icon at the top changes the text size, the colors and the language.</>
        ),
        <>Write in any language you like. Nothing you write is translated.</>,
      ],
      link: { to: "theme", label: "Open themes" },
    },
    canShare && {
      icon: "👨‍👩‍👧",
      title: "Plan together",
      about: "Share one schedule with family and friends",
      lines: [
        <>{press} the people icon at the top and sign in.</>,
        <>
          Send an invitation with <b>Invite with KakaoTalk</b>, or use <b>Just make a link</b> for a text or an email. The link
          works for 14 days.
        </>,
        <>Whoever opens the link and signs in writes on the same schedule. Each line carries its writer&apos;s name.</>,
        <>
          You can&apos;t change someone else&apos;s line, but you can <b>{tap.toLowerCase()}</b> it to cross it out and write
          below.
        </>,
        <>
          Signed in, you have <b>🔒 My calendar</b>, which only you can see, and one to share.
        </>,
        <>
          For other people, like work, press <b>+ New group</b> in Account &amp; sharing. Switch groups with the name below the
          calendar. You can delete a group you made, and leave one you were invited to.
        </>,
        <>
          You choose your name when you invite someone, and can change it any time with <b>Change name</b> in Account &amp;
          sharing. Lines you wrote before show the new name too.
        </>,
        <>{press} a name below the calendar to see only that person&apos;s plans. All brings everyone back.</>,
        <>
          Switch on <b>New plan notifications</b> in Account &amp; sharing to hear when someone else adds something. On iPhone
          and iPad, install the app first.
        </>,
      ],
      link: { to: "account", label: "Open account & sharing" },
    },
    canShare && {
      icon: "📱",
      title: "Use it on all your devices",
      about: "Phone, tablet and computer",
      lines: [
        <>
          Sign in with <b>the same account</b> on each one, the same way each time.
        </>,
        <>What you write on one shows up on the others right away.</>,
        <>If you wrote something on a device before signing in, it asks whether to add it.</>,
      ],
      link: { to: "account", label: "Open account & sharing" },
    },
    canInstall && {
      icon: "⬇️",
      title: "Install the app",
      about: touch ? "Put it on your home screen" : "Its own window, no address bar",
      lines: [
        <>Open it from its icon, with more room and no address bar.</>,
        canShare && touch && (
          <>On iPhone and iPad the app may start out empty. Sign in with the same account and everything is there.</>
        ),
      ],
      link: { to: "install", label: "See how to install" },
    },
  ];
}
