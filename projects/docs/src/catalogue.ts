import {
  Buttons,
  Cards,
  DateTime,
  DeveloperInterfaces,
  Dialogs,
  Fields,
  Files,
  GuidedForms,
  Inspection,
  LiveActivity,
  Menus,
  Metrics,
  Notifications,
  Outcomes,
  Quantities,
  Reading,
  RecordInspector,
  Records,
  Reorder,
  Review,
  SearchableSelection,
  Start,
  Surfaces,
  Tabs,
  Trends,
  Workspace,
} from "./pages";

export const sections = [
  {
    label: "Foundations",
    id: "topic-foundations",
    pages: [
      {
        path: "start",
        label: "Getting started",
        component: Start,
        api: "Installation",
        icon: "M5 3l15 9-15 9Z",
      },
      {
        path: "display",
        label: "Display settings",
        component: Surfaces,
        api: "JsySurface · JsyDisplayControls",
        icon: "M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0c0-5-5-9-7-13Z",
      },
    ],
  },
  {
    label: "Actions and icons",
    id: "topic-actions-and-icons",
    pages: [
      {
        path: "buttons",
        label: "Buttons",
        component: Buttons,
        api: "JsyButton",
        icon: "M3 6h18v12H3zM8 12h8",
      },
    ],
  },
  {
    label: "Forms and input",
    id: "topic-forms-and-input",
    pages: [
      {
        path: "fields",
        label: "Labelled fields",
        component: Fields,
        api: "JsyField · JsyFieldControl",
        icon: "M4 6h16v12H4zM8 9v6m4-3h4",
      },
      {
        path: "searchable-selection",
        label: "Searchable selection",
        component: SearchableSelection,
        api: "JsySearchSelect",
        icon: "M14 9a5 5 0 1 1-10 0 5 5 0 0 1 10 0m-1 4 5 5m-14 2h7M17 5l2 2 2-2",
      },
      {
        path: "quantities",
        label: "Quantity input",
        component: Quantities,
        api: "JsyQuantity",
        icon: "M2 5h20v14H2zM5 12h4m6 0h4m-2-2v4",
      },
      {
        path: "date-time",
        label: "Date and time",
        component: DateTime,
        api: "JsyDateTime",
        icon: "M7 3v4m9-4v4M3 10h18m-12 10H3V5h18v5m-5 4v3l2 1m3-1a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
      },
      {
        path: "guided-forms",
        label: "Guided forms",
        component: GuidedForms,
        api: "JsyGuidedForm · JsyFormStep",
        icon: "M4 5h16v14H4zM8 9h8M8 14h4m2-2 2 2-2 2",
      },
      {
        path: "files",
        label: "File chooser",
        component: Files,
        api: "JsyFileChooser",
        icon: "M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6",
      },
    ],
  },
  {
    label: "Status and feedback",
    id: "topic-status-and-feedback",
    pages: [
      {
        path: "notifications",
        label: "Result announcements",
        component: Notifications,
        api: "JsyAnnouncements",
        icon: "M6 10a6 6 0 1 1 12 0v4l2 3H4l2-3zM10 20q2 2 4 0M12 2v2",
      },
    ],
  },
  {
    label: "Panels and menus",
    id: "topic-panels-and-menus",
    pages: [
      {
        path: "dialogs",
        label: "Dialogs",
        component: Dialogs,
        api: "JsyDialog",
        icon: "M3 4h18v16H3zM3 9h18m-8 7h4",
      },
      {
        path: "tabs",
        label: "Tabs",
        component: Tabs,
        api: "JsyTabs",
        icon: "M2 5h7v4h13v11H2ZM12 5h3m3 0h3",
      },
      {
        path: "menus",
        label: "Command menus",
        component: Menus,
        api: "JsyCommandMenu",
        icon: "M3 4h18v16H3zM7 8h7M7 12h4m5-2 2 2-2 2M7 16h6",
      },
    ],
  },
  {
    label: "Tables and filters",
    id: "topic-tables-and-filters",
    pages: [
      {
        path: "records",
        label: "Sortable results",
        component: Records,
        api: "JsyResultWindow · JsySort",
        icon: "M2 5h12M2 11h9M2 17h6M18 5v14m-4-4 4 4 4-4",
      },
      {
        path: "record-inspector",
        label: "Selection and inspection",
        component: RecordInspector,
        api: "JsyScopedSelection",
        icon: "M3 4h18v16H3zM10 4v16M6 9h1m-1 4h1m6-4h5m-5 4h3",
      },
      {
        path: "reorder",
        label: "Reorderable lists",
        component: Reorder,
        api: "JsyReorder",
        icon: "M3 6h10M3 12h8M3 18h10M18 4v16m-3-13 3-3 3 3m-6 10 3 3 3-3",
      },
    ],
  },
  {
    label: "App layout",
    id: "topic-app-layout",
    pages: [
      {
        path: "workspace",
        label: "Resizable workspace",
        component: Workspace,
        api: "JsyWorkspace",
        icon: "M2 4h7v16H2zM15 4h7v16h-7zM12 9v6",
      },
      {
        path: "cards",
        label: "Application panels",
        component: Cards,
        api: "Cards · Fields · Dialogs",
        icon: "M3 4h18v16H3zM3 12h18M7 16h6",
      },
    ],
  },
  {
    label: "Developer tools",
    id: "topic-developer-tools",
    pages: [
      {
        path: "developer",
        label: "Developer interfaces",
        component: DeveloperInterfaces,
        api: "JsyDeveloper · JsyCodeBlock",
        icon: "M3 4h18v16H3zM3 9h18M9 9v11M6 6.5h1m2 0h1",
      },
    ],
  },
  {
    label: "Monitoring",
    id: "topic-monitoring",
    pages: [
      {
        path: "metrics",
        label: "Measurement status",
        component: Metrics,
        api: "JsyMetric · JsyMetricSnapshot",
        icon: "M3 19V5m0 14h18M6 13l4-5 4 4 6-7M6 16h14",
      },
      {
        path: "trends",
        label: "Trend inspection",
        component: Trends,
        api: "JsyTrend · JsyTrendSample",
        icon: "M3 4v16h18M4 13l4-4 4 5 8-9M4 17l4-2m4 3 3-2m3-2 2-1",
      },
      {
        path: "inspection",
        label: "Inspection findings",
        component: Inspection,
        api: "JsyInspection · JsyInspectionReport · Evidence",
        icon: "M5 3h10l4 4v5M5 3v18h7M14 3v5h5M8 9h3M8 13h3M19 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0m-1 2 3 2",
      },
      {
        path: "live-logs",
        label: "Live activity",
        component: LiveActivity,
        api: "JsyLiveLog",
        icon: "M3 4h18v16H3zM6 8l3 3-3 3m6 1h5",
      },
    ],
  },
  {
    label: "Change and recovery",
    id: "topic-change-and-recovery",
    pages: [
      {
        path: "review",
        label: "Review and confirmation",
        component: Review,
        api: "JsyReview",
        icon: "m3 6 2 2 4-5M12 6h9M3 12l2 2 4-5M12 12h9M4 19h3m5 0h9",
      },
      {
        path: "outcomes",
        label: "Outcomes and recovery",
        component: Outcomes,
        api: "JsyOutcomes",
        icon: "M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4",
      },
    ],
  },
  {
    label: "Reading",
    id: "topic-reading",
    pages: [
      {
        path: "reading",
        label: "Reading progress",
        component: Reading,
        api: "JsyReading · JsyReadingSection",
        icon: "M5 3h14v18l-7-5-7 5zM9 8h6",
      },
    ],
  },
];

export const pages = sections.flatMap(({ id, label, pages }) =>
  pages.map((page) => ({ ...page, section: label, sectionId: id })),
);
