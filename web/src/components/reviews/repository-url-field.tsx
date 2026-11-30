import { Field } from "@/components/ui/field/field";
import { FieldLabel } from "@/components/ui/field/field-label";
import { Input } from "@/components/ui/input";

// A pasted GitHub repository URL, for any public repository.
const RepositoryUrlField = () => (
    <Field>
        <FieldLabel htmlFor="repo_url">Repository URL</FieldLabel>
        <Input
            id="repo_url"
            name="repo_url"
            type="url"
            inputMode="url"
            placeholder="https://github.com/owner/repo"
            maxLength={2048}
            required
        />
    </Field>
);

export { RepositoryUrlField };
