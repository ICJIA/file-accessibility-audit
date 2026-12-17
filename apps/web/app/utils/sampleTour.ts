/**
 * The guided tour of /sample-report (2026-12-17): its stops, and the address
 * that starts it from a real report.
 *
 * The stops point at `data-tour` hooks in ReportVisualView and ActionPlan, so
 * restyling a section does not lose its stop. sampleTour.test.ts fails when a
 * hook goes missing from the sample report. The words name no figure from the
 * sample, so regenerating sampleReport.json cannot make them wrong.
 */
export interface SampleTourStep {
  id: string;
  /** CSS selector of the part of the report this stop frames. */
  selector: string;
  /** A smaller part to frame on a narrow screen, where the card covers the
   *  lower half of the window and the whole section would not be seen. */
  narrowSelector?: string;
  title: string;
  body: string;
  /** Where the card sits beside the frame on a wide screen. */
  side: "right" | "bottom" | "left";
}

/** The page starts the tour itself only when it is opened with this query. */
export const TOUR_QUERY = "tour";
export const TOUR_HREF = `/sample-report?${TOUR_QUERY}=start`;

export const SAMPLE_TOUR_STEPS: SampleTourStep[] = [
  {
    id: "answer",
    selector: '[data-tour="answer"]',
    narrowSelector: '[data-tour="verdict"]',
    title: "Start with the answer",
    body: "The grade, and in plain words whether the document is ready to publish. Under it: how many problems there are, and how serious.",
    side: "bottom",
  },
  {
    id: "counts",
    selector: '[data-tour="counts"]',
    title: "What the grade counts",
    body: "Only WCAG 2.1 A and AA, the standard the law points to. Anything marked extra credit, such as PDF/UA, is reported but never lowers the grade.",
    side: "bottom",
  },
  {
    id: "fixes",
    selector: "#action-plan ol > li",
    title: "What to fix, in order",
    body: "This is your to-do list. Start at number 1, the most serious. “Show how” opens the steps for that fix.",
    side: "right",
  },
  {
    id: "where",
    selector: '#action-plan [data-tour="where"]',
    title: "Where to find it",
    body: "When the report knows the exact place, it says so here: the page, the table cell or the picture to change.",
    side: "right",
  },
  {
    id: "points",
    selector: '[data-tour="points"]',
    title: "Where the points went",
    body: "Each category is scored out of 100, and the ones with something to fix come first. Each of those links to its fix.",
    side: "left",
  },
  {
    id: "by-hand",
    selector: '[data-tour="by-hand"]',
    title: "Still worth checking by hand",
    body: "Software can test only part of accessibility. These are the checks a person still has to make, even when the grade is an A.",
    side: "right",
  },
];
