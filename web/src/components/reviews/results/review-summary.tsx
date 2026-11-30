import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import type { Summary } from "@/lib/types/reviews";

// The reviewer's summary: an overview, then its lists, skipping empty ones.
const ReviewSummary = ({ summary }: { summary: Summary }) => (
    <Card>
        <CardHeader>
            <CardTitle>
                <h2>Summary</h2>
            </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
            <p>{summary.overview}</p>
            {(
                [
                    ["Topics", summary.topics],
                    ["Suggestions", summary.suggestions],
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
        </CardContent>
    </Card>
);

export { ReviewSummary };
