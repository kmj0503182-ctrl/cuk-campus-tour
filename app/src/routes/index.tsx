import { createFileRoute } from "@tanstack/react-router";

import { TourApp } from "../components/tour/tour-app";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  return (
    <main>
      <h1 className="ct-sr">가톨릭대학교 성심교정 3D 캠퍼스 투어</h1>
      <TourApp />
    </main>
  );
}
