import type { DataRecord } from "./records";

export const sample: DataRecord[] = [
  {
    id: "issue-17",
    type: "Issue",
    title: "Checkout failures",
    status: "Critical",
    events: 128,
    detail: "Payment requests are timing out after 30 seconds.",
  },
  {
    id: "issue-42",
    type: "Issue",
    title: "Slow search responses",
    status: "Investigating",
    events: 36,
    detail: "Search latency increased after the latest release.",
  },
  {
    id: "meeting-1",
    type: "Meeting",
    title: "Design review",
    time: "14:00",
    duration: "45 minutes",
    attendees: ["Avery", "Sam"],
  },
  {
    id: "meeting-2",
    type: "Meeting",
    title: "Release check-in",
    time: "16:30",
    duration: "20 minutes",
    attendees: ["Riley", "Sam"],
  },
  {
    id: "metric-1",
    type: "Metric",
    title: "Requests today",
    value: 18420,
    change: "+12%",
  },
  {
    id: "metric-2",
    type: "Metric",
    title: "Error rate",
    value: "0.7%",
    change: "−0.2%",
  },
];
