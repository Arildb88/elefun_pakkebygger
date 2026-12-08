export type AssistantLine = {
  productId: string;
  name: string;
  kind: string;
  price: number;
  quantity: number;
};

export type AssistantCandidate = {
  id: string;
  total: number;
  lines: AssistantLine[];
  compatibility: "CONFIRMED" | "RULE_DERIVED";
  evidence: string[];
};

export type AssistantDraft = {
  id: string;
  createdAt: string;
  model: string;
  title: string;
  summary: string;
  customer: {
    vehicleName: string;
    budget: number;
    experience: string;
    ageGroup: string;
    needs: string;
  };
  selectedCandidateId: string;
  alternatives: AssistantCandidate[];
  status: "waiting" | "approved" | "rejected";
};

export const ASSISTANT_DRAFTS_KEY = "elefun-assistant-drafts-v1";
