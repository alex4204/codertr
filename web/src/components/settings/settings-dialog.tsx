"use client";

import { Suspense, useState } from "react";

import { VoiceSettings } from "@/components/settings/voice-settings";
import { Dialog } from "@/components/ui/dialog/dialog";
import { DialogTitle } from "@/components/ui/dialog/dialog-title";
import { ListButton } from "@/components/ui/list-button";
import { Skeleton } from "@/components/ui/skeleton";
import {
    loadVoiceSettings,
    settingsSections,
    type SettingsSection,
} from "@/lib/utils/settings/settings-sections";

// The Settings window, opened from the avatar menu: a sidebar with the title
// and the sections (a row above on small screens), and the chosen section
// beside it, scrolling on its own. Mount it only while open: it loads the
// voice settings as it opens.
const SettingsDialog = ({ onClose }: { onClose: () => void }) => {
    const [sectionId, setSectionId] = useState<SettingsSection>("voice");
    const [voiceSettings, setVoiceSettings] = useState(loadVoiceSettings);
    const section =
        settingsSections.find(({ id }) => id === sectionId) ??
        settingsSections[0];

    return (
        <Dialog
            isOpen
            onOpenChange={(isOpen) => !isOpen && onClose()}
            className="h-[min(36rem,calc(100dvh-2rem))] gap-0 p-0 sm:max-w-3xl"
        >
            <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] sm:grid-cols-[13rem_minmax(0,1fr)] sm:grid-rows-1">
                <aside className="flex flex-col gap-4 border-b bg-muted/40 p-4 sm:border-e sm:border-b-0">
                    <DialogTitle className="px-2 pt-1 text-base">
                        Settings
                    </DialogTitle>
                    <nav
                        aria-label="Settings sections"
                        className="flex gap-1 sm:flex-col"
                    >
                        {settingsSections.map(({ id, label }) => (
                            <ListButton
                                key={id}
                                isActive={id === sectionId}
                                onPress={() => setSectionId(id)}
                            >
                                {label}
                            </ListButton>
                        ))}
                    </nav>
                </aside>
                <section
                    aria-labelledby="settings-section"
                    className="min-h-0 space-y-6 overflow-y-auto p-6"
                >
                    <div className="space-y-1 pe-8">
                        <h3
                            id="settings-section"
                            className="text-lg font-medium"
                        >
                            {section.title}
                        </h3>
                        <p className="text-muted-foreground">
                            {section.description}
                        </p>
                    </div>
                    <Suspense
                        fallback={
                            <div className="space-y-3" aria-busy="true">
                                <Skeleton className="h-20 rounded-lg" />
                                <Skeleton className="h-20 rounded-lg" />
                                <Skeleton className="h-20 rounded-lg" />
                            </div>
                        }
                    >
                        <VoiceSettings
                            settings={voiceSettings}
                            onReload={() =>
                                setVoiceSettings(loadVoiceSettings())
                            }
                        />
                    </Suspense>
                </section>
            </div>
        </Dialog>
    );
};

export { SettingsDialog };
