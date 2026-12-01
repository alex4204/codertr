import { BrandLink } from "@/components/navigation/brand-link";

// Auth pages stand alone, without the site navigation or footer: the logo and
// the form, centred on the screen. The landing page does the selling.
const AuthLayout = ({ children }: LayoutProps<"/">) => (
    <main
        id="main-content"
        className="flex min-h-dvh flex-col items-center justify-center gap-8 px-4 py-10"
    >
        <BrandLink />
        <div className="w-full max-w-md">{children}</div>
    </main>
);

export default AuthLayout;
