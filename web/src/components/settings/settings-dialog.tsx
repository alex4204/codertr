"use client";

import { Suspense, useState } from "react";

import { VoiceSettings } from "@/components/settings/voice-settings";
import { Dialog } from "@/components/ui/dialog/dialog";
import { DialogDescription } from "@/components/ui/dialog/dialog-description";
import { DialogHeader } from "@/components/ui/dialog/dialog-header";
import { DialogTitle } from "@/components/ui/dialog/dialog-title";
import { ListButton } from "@/components/ui/list-button";
import { Skeleton } from "@/components/ui/skeleton";
import {
    loadVoiceSettings,
    settingsSections,
    type SettingsSection,
} from "@/lib/utils/settings/settings-sections";

// The Settings window, opened from the avatar menu: its sections listed on
// the left (above, on small screens) and the chosen one beside them. Mount it
// only while open: it loads the voice settings as it opens.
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
            className="sm:max-w-3xl"
        >
            <DialogHeader>
                <DialogTitle>
                    <h2>Settings</h2>
                </DialogTitle>
            </DialogHeader>
            <div className="grid min-h-0 gap-6 overflow-y-auto sm:grid-cols-[10rem_minmax(0,1fr)]">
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
                <section
                    aria-labelledby="settings-section"
                    className="space-y-4"
                >
                    <DialogHeader>
                        <h3 id="settings-section" className="font-medium">
                            {section.title}
                        </h3>
                        <DialogDescription>
                            {section.description}
                        </DialogDescription>
                    </DialogHeader>
                    <Suspense
                        fallback={
                            <div className="space-y-3" aria-busy="true">
                                <Skeleton className="h-16" />
                                <Skeleton className="h-16" />
                                <Skeleton className="h-16" />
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
