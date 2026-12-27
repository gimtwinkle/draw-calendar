import type { Metadata } from "next";
import { Suspense } from "react";
import InviteView from "../../components/InviteView";

/** What a chat shows under the link. */
const title = "whatev 스케줄에 초대받았어요 · You're invited";
const description = "눌러서 로그인하면 같은 달력에 함께 쓸 수 있어요. Sign in to plan together.";
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, siteName: "whatev", type: "website", images: [{ url: "/icon-512.png", width: 512, height: 512 }] },
};

export default function InvitePage() {
  return (
    <Suspense fallback={null}>
      <InviteView />
    </Suspense>
  );
}
