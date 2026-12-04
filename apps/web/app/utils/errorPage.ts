/**
 * What the site's error page (app/error.vue) says for a status code.
 *
 * Plain wording only, and never the error's own message: for a server fault
 * that message is an exception's text, which helps nobody reading it and can
 * say more about the server than a visitor should be told.
 */
export interface ErrorPageView {
  status: number;
  heading: string;
  message: string;
}

export function errorPageView(statusCode: number | null | undefined): ErrorPageView {
  const status =
    typeof statusCode === "number" && statusCode >= 400 && statusCode <= 599 ? statusCode : 500;
  if (status === 404) {
    return {
      status,
      heading: "Page not found",
      message:
        "There is no page at this address. The link may be mistyped or out of date. Nothing is wrong with your file or your report.",
    };
  }
  if (status === 410) {
    return {
      status,
      heading: "This page is gone",
      message: "The page at this address has been removed and will not come back.",
    };
  }
  if (status === 429) {
    return {
      status,
      heading: "Too many requests",
      message:
        "This network has sent too many requests in a short time. Wait a minute, then try again.",
    };
  }
  if (status >= 500) {
    return {
      status,
      heading: "Something went wrong",
      message:
        "The page could not be shown because of a fault on our side. Try again in a minute. If it keeps happening, tell us with the Report an issue link below.",
    };
  }
  return {
    status,
    heading: "This page cannot be shown",
    message:
      "The request for this address could not be answered. Check the link, or start again from the home page.",
  };
}
