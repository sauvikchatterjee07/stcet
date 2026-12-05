export const SUPPORT_SOURCE = "STCET";

export const CATEGORIES = [
  { id: "TECHNICAL", label: "Technical", hint: "A page, login, or test is broken" },
  { id: "OPERATIONAL", label: "Operational", hint: "Access, timing, or the batch" },
  { id: "DOUBT", label: "Doubt", hint: "A question about a test" },
  { id: "FEATURE", label: "Feature", hint: "Something you want added" },
];

export const STATUS_LABELS = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  WAITING_ON_STUDENT: "Waiting on you",
  RESOLVED: "Resolved",
};

export const RESOLUTION_LABELS = {
  DOUBT_ANSWERED: "Doubt answered",
  ACCESS_FIXED: "Access restored",
  CONTENT_FIXED: "Lesson or test content fixed",
  PAYMENT_SORTED: "Payment or fee sorted",
  BUG_FIXED: "Bug fixed",
  WORKAROUND_SHARED: "Workaround shared",
  FEATURE_NOTED: "Feature saved for later",
  FEATURE_DECLINED: "Feature will not be added",
  DUPLICATE: "Duplicate",
};

export function categoryLabel(id) {
  return CATEGORIES.find((item) => item.id === id)?.label || "Support";
}

export function formatWhen(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function mergeTicket(list, ticket, source) {
  if (!ticket || ticket.source !== source) return list;
  const previous = list.find((item) => item.id === ticket.id);
  const next = previous
    ? { ...previous, ...ticket, preview: ticket.preview || previous.preview }
    : ticket;
  return [next, ...list.filter((item) => item.id !== ticket.id)].sort(
    (a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt),
  );
}

export function appendMessage(messages, message) {
  if (!message || message.isInternal) return messages;
  if (messages.some((item) => item.id === message.id)) return messages;
  return [...messages, message];
}
