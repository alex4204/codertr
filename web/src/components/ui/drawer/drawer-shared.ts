"use client";

import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import * as React from "react";

type DrawerContextProps = {
    hasSnapPoints: boolean;
    modal: DrawerPrimitive.Root.Props["modal"];
    showSwipeHandle: boolean;
    swipeDirection: NonNullable<DrawerPrimitive.Root.Props["swipeDirection"]>;
};

const DrawerContext = React.createContext<DrawerContextProps | null>(null);

const useDrawer = () => {
    const context = React.useContext(DrawerContext);
    if (!context) {
        throw new Error("useDrawer must be used within a Drawer.");
    }
    return context;
};

export { type DrawerContextProps, DrawerContext, useDrawer };
