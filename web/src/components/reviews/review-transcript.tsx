"use client";

import { CheckIcon } from "@heroicons/react/24/outline";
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
import { Spinner } from "@/components/ui/spinner";
import type { CaptionLine } from "@/lib/types/realtime";

// The conversation as chat bubbles, read-only. It opens at the start and
// scrolls itself to the latest line only as lines arrive or grow (during a
// call), moving only its own scroll area, never the page. The room shows it
// as the call's live captions, titled and sized to sit beside the call
// tiles, with the reviewer's lookups as small pills on its side: a spinner
// while one runs, a tick once it's done.
const ReviewTranscript = ({
    turns,
    title = "Transcript",
    size,
    className,
}: {
    turns: Pick<CaptionLine, "role" | "message" | "running">[];
    title?: string;
    size?: "default" | "sm";
    className?: string;
}) => {
    const area = useRef<HTMLDivElement>(null);
    const latest = turns.at(-1)?.message;
    const shown = useRef({ count: turns.length, latest });

    useEffect(() => {
        const changed =
            turns.length !== shown.current.count ||
            latest !== shown.current.latest;
        if (changed && area.current)
            area.current.scrollTop = area.current.scrollHeight;
        shown.current = { count: turns.length, latest };
    }, [turns.length, latest]);

    return (
        <Card size={size} className={cn(className)}>
            <CardHeader>
                <CardTitle>
                    <h2>{title}</h2>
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
                                    {turn.role === "tool" ? (
                                        <span
                                            role={
                                                turn.running
                                                    ? "status"
                                                    : undefined
                                            }
                                            className="inline-flex max-w-full items-center gap-2 rounded-full border border-dashed px-3 py-1 text-xs text-muted-foreground"
                                        >
                                            {turn.running ? (
                                                <Spinner
                                                    aria-hidden="true"
                                                    className="size-3 shrink-0"
                                                />
                                            ) : (
                                                <CheckIcon
                                                    aria-hidden="true"
                                                    className="size-3 shrink-0"
                                                />
                                            )}
                                            <span className="truncate">
                                                {turn.message}
                                            </span>
                                        </span>
                                    ) : (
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
                                                            {turn.role ===
                                                            "user"
                                                                ? "You: "
                                                                : "Reviewer: "}
                                                        </span>
                                                        {turn.message}
                                                    </BubbleContent>
                                                </Bubble>
                                            </MessageContent>
                                        </Message>
                                    )}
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
