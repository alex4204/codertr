"use client";

import { Form as FormPrimitive, type FormProps } from "react-aria-components";

const Form = (props: FormProps) => (
    <FormPrimitive data-slot="form" {...props} />
);

export { Form };
