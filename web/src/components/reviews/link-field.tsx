import { Field } from "@/components/ui/field/field";
import { FieldLabel } from "@/components/ui/field/field-label";
import { Input } from "@/components/ui/input";
import type { ReviewMode } from "@/lib/types/reviews";
import { linkFields } from "@/lib/utils/reviews/link-fields";

// A pasted GitHub link, checked as it is typed. It isn't submitted itself:
// what the link resolves to fills the form's fields.
const LinkField = ({
    mode,
    value,
    onChange,
}: {
    mode: ReviewMode;
    value: string;
    onChange: (value: string) => void;
}) => (
    <Field>
        <FieldLabel htmlFor="github_link">{linkFields[mode].label}</FieldLabel>
        <Input
            id="github_link"
            type="url"
            inputMode="url"
            placeholder={linkFields[mode].placeholder}
            maxLength={2048}
            autoComplete="off"
            spellCheck={false}
            aria-describedby="github_link-check"
            value={value}
            onChange={(event) => onChange(event.target.value)}
        />
    </Field>
);

export { LinkField };
