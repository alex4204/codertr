import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import { Spinner } from "@/components/ui/spinner";
import type { ReviewResults } from "@/lib/types/reviews";

// The reviewer's summary: an overview, then its lists, suggestions first as
// the most actionable, skipping empty ones.
// The card is always there, so the page keeps its shape while the summary is
// being saved or when there isn't one.
const ReviewSummary = ({
    results,
}: {
    results: Pick<ReviewResults, "state" | "summary" | "summary_status">;
}) => {
    const { state, summary, summary_status: status } = results;

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <h2>Summary</h2>
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
                {status === "available" && summary ? (
                    <>
                        <p className="text-base">{summary.overview}</p>
                        {(
                            [
                                ["Suggestions", summary.suggestions],
                                ["Topics", summary.topics],
                                ["Open questions", summary.open_questions],
                            ] as const
                        ).map(
                            ([title, items]) =>
                                items.length > 0 && (
                                    <section key={title} className="space-y-2">
                                        <h3 className="font-medium">{title}</h3>
                                        <ul className="list-disc space-y-1 ps-5 text-muted-foreground">
                                            {items.map((item, index) => (
                                                <li key={index}>{item}</li>
                                            ))}
                                        </ul>
                                    </section>
                                ),
                        )}
                    </>
                ) : status === "pending" ? (
                    <p
                        role="status"
                        className="flex items-center gap-2 text-muted-foreground"
                    >
                        <Spinner aria-hidden="true" />
                        {state === "ready"
                            ? "This review hasn't started yet."
                            : state === "completed"
                              ? "Writing the summary…"
                              : "Waiting for the call to finish…"}
                    </p>
                ) : (
                    <p className="text-muted-foreground">
                        {state === "interrupted"
                            ? "The call ended early, so there's no summary. The transcript and the code it showed are still here."
                            : "There's no summary for this review: the call was too short, or it couldn't be written. The transcript and the code it showed are still here."}
                    </p>
                )}
            </CardContent>
        </Card>
    );
};

export { ReviewSummary };
