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
import { Spinner } from "@/components/ui/spinner";
import type { TranscriptTurn } from "@/lib/types/reviews";

// The conversation as chat bubbles, read-only. It opens at the start and
// scrolls itself to the latest turn only as new ones arrive (during a call),
// moving only its own scroll area, never the page. The room shows it as the
// call's live captions, titled and sized to sit beside the call tiles, with
// `status` (what the reviewer is looking up) as a small working indicator on
// the reviewer's side after the last turn, where its reply will appear. It
// takes no space when empty, and the captions scroll to it when it appears.
const ReviewTranscript = ({
    turns,
    title = "Transcript",
    size,
    status,
    className,
}: {
    turns: Pick<TranscriptTurn, "role" | "message">[];
    title?: string;
    size?: "default" | "sm";
    status?: string;
    className?: string;
}) => {
    const area = useRef<HTMLDivElement>(null);
    const shownTurns = useRef(turns.length);

    useEffect(() => {
        if ((turns.length > shownTurns.current || status) && area.current)
            area.current.scrollTop = area.current.scrollHeight;
        shownTurns.current = turns.length;
    }, [turns.length, status]);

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
                    {status !== undefined && (
                        <p role="status" className="pt-3 empty:hidden">
                            {status && (
                                <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-dashed px-3 py-1 text-xs text-muted-foreground">
                                    <Spinner
                                        aria-hidden="true"
                                        className="size-3 shrink-0"
                                    />
                                    <span className="truncate">{status}</span>
                                </span>
                            )}
                        </p>
                    )}
                </ScrollArea>
            </CardContent>
        </Card>
    );
};

export { ReviewTranscript };
