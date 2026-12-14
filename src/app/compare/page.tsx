import type { Metadata } from "next";
import { Suspense } from "react";
import { CompareWorkspace } from "./CompareWorkspace";

export const metadata: Metadata = { title: "Compare colleges" };

export default function ComparePage() {
  return (
    <Suspense>
      <CompareWorkspace />
    </Suspense>
  );
}
