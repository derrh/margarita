import type { JsonValue } from "./experiment";

export const sample: JsonValue = {
  project: {
    name: "Margherita",
    repository: "https://github.com/derrh/margherita",
    visibility: "public",
    archived: false,
    updatedAt: "2026-09-18T15:42:10Z",
  },
  owner: {
    login: "derrh",
    avatar: "https://avatars.githubusercontent.com/u/1066160?v=4",
    role: "Maintainer",
  },
  pullRequests: [
    {
      id: 6,
      title: "Harden dependency updates and production deployment",
      state: "MERGED",
      author: "derrh",
      mergedAt: "2026-09-17T22:08:41Z",
      changedFiles: 7,
    },
    {
      id: 5,
      title: "Initialize pnpm TanStack and Cloudflare foundation",
      state: "MERGED",
      author: "derrh",
      mergedAt: "2026-09-17T18:30:12Z",
      changedFiles: 21,
    },
  ],
  incidents: [
    {
      id: "inc-17",
      title: "Checkout failures",
      severity: "Critical",
      startedAt: "2026-09-18T09:14:00Z",
      resolved: false,
      detail: "Payment requests are timing out after 30 seconds.",
    },
    {
      id: "inc-42",
      title: "Slow search responses",
      severity: "Critical",
      startedAt: "2026-09-18T11:02:00Z",
      resolved: true,
      detail: "Search latency increased after the latest release.",
    },
    {
      id: "inc-43",
      title: "Login latency",
      severity: "Minor",
      startedAt: "2026-09-18T12:40:00Z",
      resolved: true,
      detail: "Resolved by warming the session cache.",
    },
    {
      id: "inc-44",
      title: "Email delays",
      severity: "Minor",
      startedAt: "2026-09-18T13:05:00Z",
      resolved: false,
      detail: "Queue backlog in the EU region.",
    },
  ],
  today: {
    date: "2026-09-18",
    meetings: ["Design review at 14:00", "Release check-in at 16:30"],
    requests: 18420,
    errorRate: "0.7%",
  },
};
