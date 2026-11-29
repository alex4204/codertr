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

// Chat-style sidebar. Read-only for now; it follows the conversation as new
// turns arrive.
const ReviewTranscript = ({
    turns,
    className,
}: {
    turns: Pick<TranscriptTurn, "role" | "message">[];
    className?: string;
}) => {
    const end = useRef<HTMLDivElement>(null);

    useEffect(() => {
        end.current?.scrollIntoView({ block: "end" });
    }, [turns.length]);

    return (
        <Card className={cn(className)}>
            <CardHeader>
                <CardTitle>
                    <h2>Transcript</h2>
                </CardTitle>
            </CardHeader>
            <CardContent className="min-h-0 flex-1">
                <ScrollArea className="h-full">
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
                    <div ref={end} />
                </ScrollArea>
            </CardContent>
        </Card>
    );
};

export { ReviewTranscript };
