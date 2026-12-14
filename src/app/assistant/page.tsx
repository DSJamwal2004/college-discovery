import type { Metadata } from "next";
import { Assistant } from "./Assistant";

export const metadata: Metadata = { title: "Ask AdmitIQ" };

export default function AssistantPage() {
  return <Assistant />;
}
