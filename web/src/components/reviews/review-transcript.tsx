"use client";

import { cn } from "cn";
import { useEffect, useRef } from "react";

import { Bubble } from "@/components/ui/bubble/bubble";
import { BubbleContent } from "@/components/ui/bubble/bubble-content";
import { Card } from "@/components/ui/card/card";
import { CardContent } from "@/components/ui/card/card-content";
import { CardHeader } from "@/components/ui/card/card-header";
import { CardTitle } from "@/components/ui/card/card-title";
import { Message } from "@/components/ui/message/message";
import { MessageContent } from "@/components/ui/message/message-content";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { TranscriptTurn } from "@/lib/types/reviews";

// The conversation as chat bubbles, read-only. It opens at the start and
// scrolls itself to the latest turn only as new ones arrive (during a call),
// moving only its own scroll area, never the page.
const ReviewTranscript = ({
    turns,
    className,
}: {
    turns: Pick<TranscriptTurn, "role" | "message">[];
    className?: string;
}) => {
    const area = useRef<HTMLDivElement>(null);
    const shownTurns = useRef(turns.length);

    useEffect(() => {
        if (turns.length > shownTurns.current && area.current)
            area.current.scrollTop = area.current.scrollHeight;
        shownTurns.current = turns.length;
    }, [turns.length]);

    return (
        <Card className={cn(className)}>
            <CardHeader>
                <CardTitle>
                    <h2>Transcript</h2>
                </CardTitle>
            </CardHeader>
            <CardContent className="flex min-h-0 flex-1 flex-col">
                <ScrollArea ref={area} className="min-h-0 flex-1">
                    {turns.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            The conversation will appear here.
                        </p>
                    ) : (
                        <ul className="flex flex-col gap-3 pr-2">
                            {turns.map((turn, index) => (
                                <li key={index}>
                                    <Message
                                        align={
                                            turn.role === "user"
                                                ? "end"
                                                : "start"
                                        }
                                    >
                                        <MessageContent>
                                            <Bubble
                                                variant={
                                                    turn.role === "user"
                                                        ? "default"
                                                        : "muted"
                                                }
                                                align={
                                                    turn.role === "user"
                                                        ? "end"
                                                        : "start"
                                                }
                                            >
                                                <BubbleContent>
                                                    <span className="sr-only">
                                                        {turn.role === "user"
                                                            ? "You: "
                                                            : "Reviewer: "}
                                                    </span>
                                                    {turn.message}
                                                </BubbleContent>
                                            </Bubble>
                                        </MessageContent>
                                    </Message>
                                </li>
                            ))}
                        </ul>
                    )}
                </ScrollArea>
            </CardContent>
        </Card>
    );
};

export { ReviewTranscript };
