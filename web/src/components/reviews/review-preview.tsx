"use client";

import { MicrophoneIcon, PhoneXMarkIcon } from "@heroicons/react/24/outline";
import { cn } from "cn";

import { VoiceOrb } from "@/components/reviews/voice-orb";
import { Badge } from "@/components/ui/badge/badge";
import { Bubble } from "@/components/ui/bubble/bubble";
import { BubbleContent } from "@/components/ui/bubble/bubble-content";
import { Button } from "@/components/ui/button/button";
import { Card } from "@/components/ui/card/card";
import { Message } from "@/components/ui/message/message";
import { MessageContent } from "@/components/ui/message/message-content";

// Sample file and conversation for the preview only.
const code = [
    "export const getSession = async (request: Request) => {",
    "    const id = readSessionCookie(request);",
    "    if (!id) return null;",
    "",
    "    const session = await sessions.find(id);",
    "    if (!session || session.expiresAt < Date.now()) return null;",
    "",
    "    return session.user;",
    "};",
];

// The lines the reviewer is pointing at, one-based like the real viewer.
const highlighted = { start: 5, end: 6 };

const turns = [
    { role: "user", message: "Where does the session get checked?" },
    {
        role: "agent",
        message: "In getSession. Lines 5 and 6 reject expired sessions.",
    },
] as const;

// A gentle fake "speaking" level so the orb breathes like it does in a call.
const level = () => 0.12 + 0.08 * Math.sin(Date.now() / 700);

// A decorative, non-interactive miniature of the review room: the target and
// timer, the code the reviewer has opened with its highlighted lines, the orb
// and the transcript (only once the card is wide enough, so the code is never
// squashed) and the call controls. It sizes itself from its own width, so it
// looks right on any screen.
const ReviewPreview = () => (
    <Card aria-hidden="true" className="@container gap-4 p-4 shadow-lg">
        <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
                <Badge variant="secondary">acme/api</Badge>
                <Badge variant="secondary">Pull request #42</Badge>
            </div>
            <span className="flex shrink-0 items-center gap-2 font-mono text-xs">
                <span className="size-2 animate-pulse rounded-full bg-destructive" />
                03:18 / 10:00
            </span>
        </div>
        <div className="grid gap-3 @lg:grid-cols-[minmax(0,1fr)_minmax(10rem,32%)]">
            <div className="min-w-0 overflow-hidden rounded-lg border bg-muted/40">
                <p className="border-b px-3 py-2 font-mono text-xs text-muted-foreground">
                    src/auth/session.ts
                </p>
                <pre className="overflow-hidden py-2 font-mono text-[10px] leading-5 @md:text-xs">
                    {code.map((line, index) => {
                        const number = index + 1;
                        const isHighlighted =
                            number >= highlighted.start &&
                            number <= highlighted.end;
                        return (
                            <div
                                key={number}
                                className={cn(
                                    "flex border-l-2 border-transparent pr-3",
                                    isHighlighted &&
                                        "border-primary bg-primary/10",
                                )}
                            >
                                <span className="w-8 shrink-0 pr-3 text-right text-muted-foreground select-none">
                                    {number}
                                </span>
                                <span className="truncate">{line || " "}</span>
                            </div>
                        );
                    })}
                </pre>
            </div>
            <div className="hidden min-h-0 flex-col gap-3 @lg:flex">
                <VoiceOrb
                    name="Reviewer"
                    live
                    speaking
                    getLevel={level}
                    orbClassName="aspect-square w-1/2"
                    className="w-full"
                />
                <ul className="flex flex-col gap-2">
                    {turns.map((turn) => (
                        <li key={turn.message}>
                            <Message
                                align={turn.role === "user" ? "end" : "start"}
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
                                        <BubbleContent className="text-xs">
                                            {turn.message}
                                        </BubbleContent>
                                    </Bubble>
                                </MessageContent>
                            </Message>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
        <div className="flex justify-center gap-2">
            <Button variant="outline" size="sm" className="pointer-events-none">
                <MicrophoneIcon />
                Mute
            </Button>
            <Button
                variant="destructive"
                size="sm"
                className="pointer-events-none"
            >
                <PhoneXMarkIcon />
                End review
            </Button>
        </div>
    </Card>
);

export { ReviewPreview };
