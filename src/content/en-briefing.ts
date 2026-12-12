import type { Briefing } from "./types.ts";

export const enBriefing: Briefing = {
  title: "Recruiter Briefing",
  classification: "Short version · about 1 minute",
  subtitle: "Experience, selected projects, technical strengths, and contact, on one page.",
  entry: {
    heading: "How would you like to explore?",
    intro: "Choose a quick introduction or explore the complete portfolio.",
    briefing: {
      title: "Short Version",
      time: "About 1 minute.",
      body: "A quick look at my experience, selected projects, technical strengths, and contact information.",
      action: "Read the Recruiter Briefing",
    },
    dossier: {
      title: "Full Dossier",
      body: "Explore the complete portfolio: engineering experience, projects, technical capabilities, academic background, and technical notes.",
      action: "Open Full Dossier",
    },
  },
  identity: {
    heading: "Professional identity",
    employer: "PT Transportasi Jakarta (Transjakarta)",
    summary:
      "I build interfaces for data-heavy, workflow-heavy applications. Right now that is the frontend of Transjakarta's staff dashboard, used to handle citizen reports and monitor SLAs and transactions. I work mainly in React and TypeScript, with TanStack Query for server state.",
  },
  snapshot: {
    heading: "Career snapshot",
    roleLabel: "Current role",
    educationLabel: "Education",
    focusLabel: "Primary focus",
    focus: "Data-heavy operational and admin interfaces",
    ecosystemLabel: "Main ecosystem",
    ecosystem: "React, TypeScript, TanStack Query",
  },
  achievement: {
    heading: "Selected achievement",
    lead: "The staff dashboard behind Transjakarta's passenger services. My own work is listed apart from what the product covers.",
    responsibilities: {
      heading: "My responsibilities",
      items: [
        "Sole Frontend Engineer in the product squad, alongside five Backend Engineers and two Mobile Engineers.",
        "Built the dashboard in React and TypeScript, from data tables to staff workflow screens.",
        "Structured the code by feature area, so one domain can change without unsettling the others.",
        "Handled role-based views, plus server state with TanStack Query (loading, error, refetch).",
      ],
    },
    capabilities: {
      heading: "Product capabilities",
      note: "What the product covers. Product scope, not personal output.",
      items: [
        "Citizen reporting (Laporan)",
        "SLA monitoring",
        "Transaction monitoring",
        "TJ Pass B2B and B2C",
        "Marketing and loyalty backoffice",
        "Tickets, engagement, and other operational workflows",
      ],
    },
    context: {
      heading: "Operational context",
      items: [
        "Used by the teams behind Jakarta's public transport operations.",
        "Sits between the passenger app and field operations, and replaces neither.",
      ],
    },
  },
  projects: {
    heading: "Selected projects",
    roleLabel: "Role",
    stackLabel: "Stack",
    transjakarta: {
      description:
        "Staff dashboard for the operational domains behind Transjakarta's passenger services.",
      role: "Sole Frontend Engineer",
    },
    mern: {
      description: "Full-stack record of an online printing service and its dashboard.",
    },
  },
  strengths: {
    heading: "Technical strengths",
    groups: [
      {
        heading: "Frontend engineering",
        items: ["TypeScript", "React", "TanStack Query for server state", "React Router"],
      },
      {
        heading: "Dashboards & data tables",
        items: [
          "React Table",
          "Tables as the staff workspace",
          "Loading, empty, and error states",
        ],
      },
      {
        heading: "UI engineering",
        items: [
          "Role-based views",
          "Domain / feature-area structure",
          "Reusable components",
        ],
      },
      {
        heading: "Backend development",
        items: ["Node and Express", "MongoDB", "One archived full-stack MERN project"],
      },
      {
        heading: "Development tools",
        items: ["Vite", "Tailwind CSS", "ESLint and Prettier", "Git"],
      },
    ],
  },
  contact: {
    heading: "Contact",
    body: "For questions, or to talk about a role, reach me by email or LinkedIn.",
    emailAction: "Email me",
    sheetLink: "View the correspondence sheet",
  },
  closing: {
    heading: "Want to explore further?",
    body: "This is just a quick introduction. Explore the complete dossier for more details about my work, projects, and engineering experience.",
    action: "Open Full Dossier",
  },
};
