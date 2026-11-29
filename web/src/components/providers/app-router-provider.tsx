"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { RouterProvider } from "react-aria-components";

// React Aria links (LinkButton and friends) navigate with the Next.js router,
// so they move between pages client-side instead of reloading the document.
const AppRouterProvider = ({ children }: { children: ReactNode }) => {
    const router = useRouter();
    return <RouterProvider navigate={router.push}>{children}</RouterProvider>;
};

export { AppRouterProvider };
