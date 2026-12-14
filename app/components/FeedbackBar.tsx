const defaultFeedbackFormUrl =
  "https://docs.google.com/forms/d/e/1FAIpQLScHq98ISRzCJ86IY4tsSNSCng0Cjv6heTEI30HwrZ1ikjdEDQ/viewform?usp=publish-editor";
const feedbackFormUrl =
  process.env.NEXT_PUBLIC_FEEDBACK_FORM_URL?.trim() || defaultFeedbackFormUrl;

export default function FeedbackBar() {
  return (
    <section
      id="feedback"
      className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:p-6"
    >
      <div>
        <h2 className="font-semibold">Help us improve CrossPay</h2>
      </div>
      <a
        href={feedbackFormUrl}
        target="_blank"
        rel="noreferrer"
        className="whitespace-nowrap rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-fg transition hover:opacity-90"
      >
        Give feedback
      </a>
    </section>
  );
}
