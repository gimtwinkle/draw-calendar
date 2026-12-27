import { getTouch } from "./device";
import { L } from "./lang";

/**
 * Inviting through KakaoTalk. With a Kakao JavaScript key on the server (KAKAO_JS_KEY) a message with a button goes
 * out through Kakao's own friend picker. Without one: the phone's share window, or the text copied to paste in a chat.
 */
interface KakaoSdk {
  init(key: string): void;
  isInitialized(): boolean;
  Share: { sendDefault(message: object): void | Promise<unknown> };
}
declare global {
  interface Window {
    Kakao?: KakaoSdk;
  }
}

const SDK = "https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js";
const SDK_HASH = "sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj";

let loading: Promise<void> | null = null;

/** Get Kakao's script ready ahead of the tap: opening KakaoTalk has to follow the tap closely. */
export function readyKakao(key: string): Promise<void> {
  return (loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SDK;
    s.integrity = SDK_HASH;
    s.crossOrigin = "anonymous";
    s.onload = () => {
      try {
        if (!window.Kakao!.isInitialized()) window.Kakao!.init(key);
        resolve();
      } catch (e) {
        reject(e);
      }
    };
    s.onerror = () => reject(new Error("kakao script"));
    document.head.append(s);
  }).catch((e) => {
    loading = null; // may work next time
    throw e;
  }));
}

/** sent: handed to KakaoTalk or the share window; copied: to paste; again: the browser wants a fresh tap. */
export type Invited = "sent" | "copied" | "again" | "cancelled";

export async function inviteByKakao(link: string, from: string, group: string, key?: string): Promise<Invited> {
  const text = L(`${from}님이 whatev ‘${group}’ 그룹에 초대했어요. 같이 써요!`, `${from} invited you to “${group}” on whatev. Let's plan together!`);
  if (key) {
    try {
      await readyKakao(key);
      const to = { mobileWebUrl: link, webUrl: link };
      await window.Kakao!.Share.sendDefault({
        objectType: "feed",
        content: {
          title: text,
          description: L("카카오로 로그인하면 바로 함께 쓸 수 있어요. 링크는 14일 동안 쓸 수 있어요.", "Sign in and you can write on it together. The link works for 14 days."),
          imageUrl: `${window.location.origin}/icon-512.png`,
          imageWidth: 512,
          imageHeight: 512,
          link: to,
        },
        buttons: [{ title: L("초대 받기", "Join"), link: to }],
      });
      return "sent";
    } catch {
      // blocked, offline or not set up at Kakao: the other ways still work
    }
  }
  if (getTouch() && "share" in navigator) {
    try {
      await navigator.share({ title: L("whatev 초대", "whatev invitation"), text, url: link });
      return "sent";
    } catch (e) {
      const name = (e as Error).name;
      if (name === "AbortError") return "cancelled";
      if (name === "NotAllowedError") return "again";
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${link}`);
    return "copied";
  } catch {
    return "again";
  }
}
