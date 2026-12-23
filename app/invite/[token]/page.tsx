import { Suspense } from "react";
import InviteView from "../../components/InviteView";

export default function InvitePage() {
  return (
    <Suspense fallback={null}>
      <InviteView />
    </Suspense>
  );
}
