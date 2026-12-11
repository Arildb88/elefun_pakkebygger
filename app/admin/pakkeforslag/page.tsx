import AssistantReviewClient from "./review-client";

export const metadata = {
  title: "Pakkeforslag · Admin",
  robots: { index: false, follow: false },
};

export default function AdminPackageSuggestionsPage() {
  return <AssistantReviewClient />;
}
